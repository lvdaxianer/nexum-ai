/** Nexum Chat Runtime 的幂等请求内存与 JSON 文件存储。 */

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import type {
  NexumIdempotencyClaimResult,
  NexumIdempotencyRecord,
  NexumIdempotencyStore,
} from "@nexum/core"

export class NexumIdempotencyStoreError extends Error {
  constructor(
    readonly code: "not_found" | "conflict" | "invalid",
    message: string,
  ) {
    super(message)
    this.name = "NexumIdempotencyStoreError"
  }
}

/** 创建进程内幂等 Store，适合测试和不需要重启恢复的 Runtime。 */
export function createInMemoryIdempotencyStore(): NexumIdempotencyStore {
  const records = new Map<string, NexumIdempotencyRecord>()
  return createIdempotencyStore({
    async read() {
      return new Map(records)
    },
    async write(next) {
      records.clear()
      next.forEach((record, key) => records.set(key, record))
    },
  })
}

export interface FileIdempotencyStoreOptions {
  readonly filePath: string
}

/** 创建可跨 Runtime 重启读取的 JSON 文件幂等 Store。 */
export function createFileIdempotencyStore(options: FileIdempotencyStoreOptions): NexumIdempotencyStore {
  let loaded: Promise<Map<string, NexumIdempotencyRecord>> | undefined
  let writeQueue = Promise.resolve()

  const read = async () => {
    if (!loaded) loaded = readIdempotencyFile(options.filePath)
    await writeQueue
    return loaded
  }
  const write = async (next: Map<string, NexumIdempotencyRecord>) => {
    const operation = writeQueue.then(async () => {
      await persistIdempotencyFile(options.filePath, next)
      loaded = Promise.resolve(new Map(next))
    })
    writeQueue = operation.then(() => undefined, () => undefined)
    await operation
  }
  return createIdempotencyStore({ read, write })
}

function createIdempotencyStore(options: {
  readonly read: () => Promise<Map<string, NexumIdempotencyRecord>>
  readonly write: (records: Map<string, NexumIdempotencyRecord>) => Promise<void>
}): NexumIdempotencyStore {
  return {
    async get(input) {
      const record = (await options.read()).get(recordKey(input))
      return record ? cloneRecord(record) : undefined
    },
    async claim(input): Promise<NexumIdempotencyClaimResult> {
      const records = await options.read()
      const key = recordKey(input)
      const current = records.get(key)
      if (current) {
        if (current.requestHash !== input.requestHash) {
          return { created: false, conflict: true, record: cloneRecord(current) }
        }
        return { created: false, record: cloneRecord(current) }
      }

      const timestamp = new Date().toISOString()
      const record: NexumIdempotencyRecord = {
        ...input,
        status: "pending",
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      records.set(key, record)
      await options.write(records)
      return { created: true, record: cloneRecord(record) }
    },
    async settle(input) {
      const records = await options.read()
      const key = recordKey(input)
      const current = records.get(key)
      if (!current) throw new NexumIdempotencyStoreError("not_found", "幂等请求不存在")
      if (current.requestHash !== input.requestHash) throw new NexumIdempotencyStoreError("conflict", "幂等请求指纹冲突")
      const record: NexumIdempotencyRecord = {
        ...current,
        status: input.status,
        updatedAt: new Date().toISOString(),
        ...(input.response ? { response: input.response } : {}),
        ...(input.errorCode ? { errorCode: input.errorCode } : {}),
      }
      records.set(key, record)
      await options.write(records)
      return cloneRecord(record)
    },
    async deleteSession(sessionID) {
      const records = await options.read()
      const prefix = `session:${sessionID}`
      Array.from(records.entries())
        .filter(([, record]) => record.scope === prefix || record.scope.startsWith(`${prefix}:`))
        .forEach(([key]) => records.delete(key))
      await options.write(records)
    },
  }
}

interface StoredIdempotencyFile {
  readonly version: 1
  readonly records: readonly NexumIdempotencyRecord[]
}

async function readIdempotencyFile(filePath: string): Promise<Map<string, NexumIdempotencyRecord>> {
  const text = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isMissingFile(error)) return undefined
    throw error
  })
  if (text === undefined) return new Map()
  const payload = JSON.parse(text) as unknown
  if (!isStoredIdempotencyFile(payload)) throw new NexumIdempotencyStoreError("invalid", "幂等文件格式无效")
  return new Map(payload.records.map((record) => [recordKey(record), record]))
}

async function persistIdempotencyFile(filePath: string, records: Map<string, NexumIdempotencyRecord>): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  const payload: StoredIdempotencyFile = { version: 1, records: Array.from(records.values()) }
  await writeFile(temporaryPath, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(temporaryPath, filePath)
}

function recordKey(input: Pick<NexumIdempotencyRecord, "operation" | "scope" | "key">): string {
  return `${input.operation}\u0000${input.scope}\u0000${input.key}`
}

function cloneRecord(record: NexumIdempotencyRecord): NexumIdempotencyRecord {
  return { ...record, ...(record.response ? { response: { ...record.response } } : {}) }
}

function isStoredIdempotencyFile(value: unknown): value is StoredIdempotencyFile {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return record.version === 1 && Array.isArray(record.records)
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"
}
