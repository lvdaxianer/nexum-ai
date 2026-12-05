/** Nexum Chat Runtime 的 PostgreSQL 幂等 Store。 */

import type {
  NexumIdempotencyClaimResult,
  NexumIdempotencyRecord,
  NexumIdempotencyStore,
} from "@nexum/core"
import { NexumIdempotencyStoreError } from "@nexum/persistence"
import type { PostgresDatabase, PostgresTransaction } from "./database.ts"

/** 创建使用 PostgreSQL 唯一键和事务 claim 的幂等 Store。 */
export function createPostgresIdempotencyStore(database: PostgresDatabase): NexumIdempotencyStore {
  return {
    async get(input) {
      const [row] = await database.query((sql) => sql<IdempotencyRow[]>`
        select operation, scope, idempotency_key, request_hash, status, execution_id, target_session_id, response, error_code, created_at, updated_at
        from nexum_idempotency
        where operation = ${input.operation} and scope = ${input.scope} and idempotency_key = ${input.key}
      `)
      return row ? toRecord(row) : undefined
    },
    async claim(input): Promise<NexumIdempotencyClaimResult> {
      return database.transaction(async (sql) => {
        const timestamp = new Date().toISOString()
        const inserted = await sql<IdempotencyRow[]>`
          insert into nexum_idempotency (operation, scope, idempotency_key, request_hash, status, execution_id, target_session_id, created_at, updated_at)
          values (${input.operation}, ${input.scope}, ${input.key}, ${input.requestHash}, 'pending', ${input.executionID ?? null}, ${input.targetSessionID ?? null}, ${timestamp}, ${timestamp})
          on conflict (operation, scope, idempotency_key) do nothing
          returning operation, scope, idempotency_key, request_hash, status, execution_id, target_session_id, response, error_code, created_at, updated_at
        `
        if (inserted[0]) return { created: true, record: toRecord(inserted[0]) }
        const current = await selectForUpdate(sql, input)
        if (!current) throw new NexumIdempotencyStoreError("not_found", "幂等请求不存在")
        if (current.requestHash !== input.requestHash) return { created: false, conflict: true, record: current }
        return { created: false, record: current }
      })
    },
    async settle(input) {
      return database.transaction(async (sql) => {
        const current = await selectForUpdate(sql, input)
        if (!current) throw new NexumIdempotencyStoreError("not_found", "幂等请求不存在")
        if (current.requestHash !== input.requestHash) throw new NexumIdempotencyStoreError("conflict", "幂等请求指纹冲突")
        const timestamp = new Date().toISOString()
        const response = input.response === undefined ? null : JSON.stringify(input.response)
        const [row] = await sql<IdempotencyRow[]>`
          update nexum_idempotency
          set status = ${input.status}, response = ${response}::jsonb, error_code = ${input.errorCode ?? null}, updated_at = ${timestamp}
          where operation = ${input.operation} and scope = ${input.scope} and idempotency_key = ${input.key}
          returning operation, scope, idempotency_key, request_hash, status, execution_id, target_session_id, response, error_code, created_at, updated_at
        `
        if (!row) throw new NexumIdempotencyStoreError("not_found", "幂等请求不存在")
        return toRecord(row)
      })
    },
    async deleteSession(sessionID) {
      const prefix = `session:${sessionID}`
      await database.query((sql) => sql`
        delete from nexum_idempotency
        where scope = ${prefix} or left(scope, ${prefix.length + 1}) = ${`${prefix}:`}
      `)
    },
  }
}

interface IdempotencyRow {
  readonly operation: NexumIdempotencyRecord["operation"]
  readonly scope: string
  readonly idempotency_key: string
  readonly request_hash: string
  readonly status: NexumIdempotencyRecord["status"]
  readonly execution_id: string | null
  readonly target_session_id: string | null
  readonly response: unknown
  readonly error_code: string | null
  readonly created_at: string | Date
  readonly updated_at: string | Date
}

async function selectForUpdate(
  sql: PostgresTransaction,
  input: Pick<NexumIdempotencyRecord, "operation" | "scope" | "key">,
): Promise<NexumIdempotencyRecord | undefined> {
  const [row] = await sql<IdempotencyRow[]>`
    select operation, scope, idempotency_key, request_hash, status, execution_id, target_session_id, response, error_code, created_at, updated_at
    from nexum_idempotency
    where operation = ${input.operation} and scope = ${input.scope} and idempotency_key = ${input.key}
    for update
  `
  return row ? toRecord(row) : undefined
}

function toRecord(row: IdempotencyRow): NexumIdempotencyRecord {
  return {
    operation: row.operation,
    scope: row.scope,
    key: row.idempotency_key,
    requestHash: row.request_hash,
    status: row.status,
    ...(row.execution_id ? { executionID: row.execution_id } : {}),
    ...(row.target_session_id ? { targetSessionID: row.target_session_id } : {}),
    ...(isRecord(row.response) ? { response: row.response } : {}),
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  }
}

function toIsoString(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
