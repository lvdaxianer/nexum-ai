/** Session Skill binding 的内存和 JSON 文件持久化实现。 */

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import type { NexumSessionSkillBinding, NexumSessionSkillBindingStore } from "@nexum/core"

const fileVersion = 1

export interface FileSessionSkillBindingStoreOptions {
  readonly filePath: string
}

export function createInMemorySessionSkillBindingStore(): NexumSessionSkillBindingStore {
  let bindings = new Map<string, readonly NexumSessionSkillBinding[]>()
  return {
    async list(sessionID) {
      return cloneBindings(bindings.get(sessionID) ?? [])
    },
    async replace(sessionID, next) {
      validateBindings(sessionID, next)
      bindings = new Map(bindings).set(sessionID, cloneBindings(next))
    },
    async delete(sessionID) {
      bindings = new Map(bindings)
      bindings.delete(sessionID)
    },
  }
}

export function createFileSessionSkillBindingStore(options: FileSessionSkillBindingStoreOptions): NexumSessionSkillBindingStore {
  let loaded: Promise<Map<string, readonly NexumSessionSkillBinding[]>> | undefined
  let writeQueue: Promise<void> = Promise.resolve()

  const load = async () => {
    if (!loaded) loaded = readBindingFile(options.filePath)
    return loaded
  }

  return {
    async list(sessionID) {
      return cloneBindings((await load()).get(sessionID) ?? [])
    },
    async replace(sessionID, next) {
      validateBindings(sessionID, next)
      const operation = writeQueue.then(async () => {
        const bindings = new Map(await load())
        bindings.set(sessionID, cloneBindings(next))
        await writeBindingFile(options.filePath, bindings)
        loaded = Promise.resolve(bindings)
      })
      writeQueue = operation.then(
        () => undefined,
        () => undefined,
      )
      await operation
    },
    async delete(sessionID) {
      const operation = writeQueue.then(async () => {
        const bindings = new Map(await load())
        bindings.delete(sessionID)
        await writeBindingFile(options.filePath, bindings)
        loaded = Promise.resolve(bindings)
      })
      writeQueue = operation.then(
        () => undefined,
        () => undefined,
      )
      await operation
    },
  }
}

async function readBindingFile(filePath: string): Promise<Map<string, readonly NexumSessionSkillBinding[]>> {
  const text = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isMissingFile(error)) return undefined
    throw error
  })
  if (text === undefined) return new Map()
  const payload = JSON.parse(text) as unknown
  if (!isBindingFile(payload)) throw new Error("Session Skill binding 文件格式无效")
  return payload.bindings.reduce(
    (groups, binding) => groups.set(binding.sessionID, [...(groups.get(binding.sessionID) ?? []), binding]),
    new Map<string, readonly NexumSessionSkillBinding[]>(),
  )
}

async function writeBindingFile(
  filePath: string,
  bindings: ReadonlyMap<string, readonly NexumSessionSkillBinding[]>,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  const payload = JSON.stringify({ version: fileVersion, bindings: [...bindings.values()].flat().sort(sortBindings) }, null, 2)
  await writeFile(temporaryPath, `${payload}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(temporaryPath, filePath)
}

function validateBindings(sessionID: string, bindings: readonly NexumSessionSkillBinding[]): void {
  if (!sessionID.trim()) throw new Error("Session ID 不能为空")
  if (bindings.some((binding) => binding.sessionID !== sessionID)) throw new Error("Session Skill binding 不属于目标 Session")
  if (bindings.some((binding) => !binding.skillID || !binding.skillDigest || !binding.updatedAt || !isBindingStatus(binding.status))) {
    throw new Error("Session Skill binding 元数据无效")
  }
}

function cloneBindings(bindings: readonly NexumSessionSkillBinding[]): NexumSessionSkillBinding[] {
  return bindings.map((binding) => ({ ...binding })).sort(sortBindings)
}

function sortBindings(left: NexumSessionSkillBinding, right: NexumSessionSkillBinding): number {
  return left.skillID.localeCompare(right.skillID)
}

function isBindingFile(value: unknown): value is { readonly version: 1; readonly bindings: readonly NexumSessionSkillBinding[] } {
  return isRecord(value) && value.version === fileVersion && Array.isArray(value.bindings) && value.bindings.every(isBinding)
}

function isBinding(value: unknown): value is NexumSessionSkillBinding {
  return (
    isRecord(value) &&
    typeof value.sessionID === "string" &&
    typeof value.skillID === "string" &&
    typeof value.skillDigest === "string" &&
    isBindingStatus(value.status) &&
    typeof value.updatedAt === "string"
  )
}

function isBindingStatus(value: unknown): value is NexumSessionSkillBinding["status"] {
  return value === "enabled" || value === "unavailable"
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isMissingFile(error: unknown): boolean {
  return isRecord(error) && error.code === "ENOENT"
}
