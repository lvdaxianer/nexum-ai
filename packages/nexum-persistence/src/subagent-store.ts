/** Nexum 本地子代理目录的内存与 JSON 文件持久化实现。 */

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import type { NexumSubagentEntry, NexumSubagentStore } from "@nexum/core"

/** 创建不跨进程保留状态的子代理目录 Store。 */
export function createInMemorySubagentStore(): NexumSubagentStore {
  const records = new Map<string, NexumSubagentEntry>()
  return createSubagentStore({
    read: async () => new Map(records),
    write: async (next) => {
      records.clear()
      next.forEach((entry, childSessionID) => records.set(childSessionID, entry))
    },
  })
}

/** JSON 文件子代理目录配置。 */
export interface FileSubagentStoreOptions {
  readonly filePath: string
}

/** 创建可跨 Runtime 重启恢复的子代理目录 Store。 */
export function createFileSubagentStore(options: FileSubagentStoreOptions): NexumSubagentStore {
  let loaded: Promise<Map<string, NexumSubagentEntry>> | undefined
  let writeQueue = Promise.resolve()
  const read = async () => {
    if (!loaded) loaded = readSubagentFile(options.filePath)
    await writeQueue
    return loaded
  }
  const write = async (next: Map<string, NexumSubagentEntry>) => {
    const operation = writeQueue.then(async () => {
      await persistSubagentFile(options.filePath, next)
      loaded = Promise.resolve(new Map(next))
    })
    writeQueue = operation.then(() => undefined, () => undefined)
    await operation
  }
  return createSubagentStore({ read, write })
}

/** 复用相同的排序、复制和幂等读取逻辑，保证各适配器行为一致。 */
function createSubagentStore(options: {
  readonly read: () => Promise<Map<string, NexumSubagentEntry>>
  readonly write: (records: Map<string, NexumSubagentEntry>) => Promise<void>
}): NexumSubagentStore {
  return {
    async list(parentSessionID) {
      return Array.from(await options.read(), ([, entry]) => ({ ...entry }))
        .filter((entry) => entry.parentSessionID === parentSessionID)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.childSessionID.localeCompare(right.childSessionID))
    },
    async listChildSessionIDs() {
      return Array.from((await options.read()).keys()).sort()
    },
    async get(childSessionID) {
      const entry = (await options.read()).get(childSessionID)
      return entry ? { ...entry } : undefined
    },
    async getByIdempotency(parentSessionID, idempotencyKey) {
      const entry = Array.from((await options.read()).values()).find(
        (candidate) => candidate.parentSessionID === parentSessionID && candidate.idempotencyKey === idempotencyKey,
      )
      return entry ? { ...entry } : undefined
    },
    async save(entry) {
      const records = await options.read()
      records.set(entry.childSessionID, { ...entry })
      await options.write(records)
    },
    async update(childSessionID, entry) {
      const records = await options.read()
      if (!records.has(childSessionID)) throw new Error("子代理目录项不存在")
      records.set(childSessionID, { ...entry })
      await options.write(records)
    },
    async delete(childSessionID) {
      const records = await options.read()
      records.delete(childSessionID)
      await options.write(records)
    },
  }
}

interface StoredSubagentFile {
  readonly version: 1
  readonly entries: readonly NexumSubagentEntry[]
}

async function readSubagentFile(filePath: string): Promise<Map<string, NexumSubagentEntry>> {
  const text = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isMissingFile(error)) return undefined
    throw error
  })
  if (text === undefined) return new Map()
  const payload = JSON.parse(text) as unknown
  if (!isStoredSubagentFile(payload)) throw new Error("子代理目录文件格式无效")
  return new Map(payload.entries.map((entry) => [entry.childSessionID, { ...entry }]))
}

async function persistSubagentFile(filePath: string, records: Map<string, NexumSubagentEntry>): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  const payload: StoredSubagentFile = { version: 1, entries: Array.from(records.values()) }
  await writeFile(temporaryPath, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(temporaryPath, filePath)
}

function isStoredSubagentFile(value: unknown): value is StoredSubagentFile {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return record.version === 1 && Array.isArray(record.entries)
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"
}
