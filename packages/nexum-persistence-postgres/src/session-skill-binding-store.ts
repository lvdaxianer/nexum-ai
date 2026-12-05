import type { NexumSessionSkillBindingStore } from "@nexum/core"
import type { NexumSessionSkillBinding } from "@nexum/core"
import type { PostgresDatabase, PostgresTransaction } from "./database.ts"
import { NexumPostgresPersistenceError } from "./errors.ts"

/**
 * 暴露 PostgreSQL Session Skill binding Store 的契约边界。
 *
 * 当前 PostgreSQL 适配器仍未完成连接池和 migration；调用时返回稳定的 not_ready 错误，
 * 不会退回到 SQLite、File 或 Memory，也不会让上层绕过 Persistence Port。
 */
export function createPostgresSessionSkillBindingStore(database?: PostgresDatabase): NexumSessionSkillBindingStore {
  if (!database) return notReadyStore()
  return {
    async list(sessionID) {
      const rows = await database.query((sql) => sql`select session_id, skill_id, skill_digest, status, updated_at from nexum_session_skill_binding where session_id = ${sessionID} order by skill_id`)
      return (rows as unknown as SkillBindingRow[]).map((row) => ({ sessionID: row.session_id, skillID: row.skill_id, skillDigest: row.skill_digest, status: row.status, updatedAt: row.updated_at.toISOString() }))
    },
    async replace(sessionID, bindings) {
      if (bindings.some((binding) => binding.sessionID !== sessionID)) throw new NexumPostgresPersistenceError("invalid_payload", "Session Skill binding 不属于目标 Session")
      await database.transaction(async (sql) => {
        await sql`delete from nexum_session_skill_binding where session_id = ${sessionID}`
        await bindings.reduce((chain, binding) => chain.then(() => upsertBinding(sql, binding)), Promise.resolve())
      })
    },
    delete: (sessionID) => database.query((sql) => sql`delete from nexum_session_skill_binding where session_id = ${sessionID}`).then(() => undefined),
  }
}

interface SkillBindingRow {
  readonly session_id: string
  readonly skill_id: string
  readonly skill_digest: string
  readonly status: NexumSessionSkillBinding["status"]
  readonly updated_at: Date
}

function notReadyStore(): NexumSessionSkillBindingStore {
  return { list: async () => { throw notReady() }, replace: async () => { throw notReady() }, delete: async () => { throw notReady() } }
}

async function upsertBinding(sql: PostgresTransaction, binding: NexumSessionSkillBinding): Promise<void> {
  await sql`insert into nexum_session_skill_binding (session_id, skill_id, skill_digest, status, updated_at) values (${binding.sessionID}, ${binding.skillID}, ${binding.skillDigest}, ${binding.status}, ${binding.updatedAt}) on conflict (session_id, skill_id) do update set skill_digest = excluded.skill_digest, status = excluded.status, updated_at = excluded.updated_at`
}

function notReady(): NexumPostgresPersistenceError {
  return new NexumPostgresPersistenceError("not_ready", "PostgreSQL Session Skill binding Store 尚未完成初始化")
}
