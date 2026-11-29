/** Session Tool binding 的内存和 JSON 文件持久化实现。 */

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import type { NexumSessionToolBinding, NexumSessionToolBindingStore } from "@nexum/core"

const fileVersion = 1

export interface FileSessionToolBindingStoreOptions {
  readonly filePath: string
}

export function createInMemorySessionToolBindingStore(): NexumSessionToolBindingStore {
  let bindings = new Map<string, readonly NexumSessionToolBinding[]>()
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

export function createFileSessionToolBindingStore(options: FileSessionToolBindingStoreOptions): NexumSessionToolBindingStore {
  let loaded: Promise<Map<string, readonly NexumSessionToolBinding[]>> | undefined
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

async function readBindingFile(filePath: string): Promise<Map<string, readonly NexumSessionToolBinding[]>> {
  const text = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isMissingFile(error)) return undefined
    throw error
  })
  if (text === undefined) return new Map()
  const payload = JSON.parse(text) as unknown
  if (!isBindingFile(payload)) throw new Error("Session Tool binding 文件格式无效")
  return payload.bindings.reduce(
    (groups, binding) => groups.set(binding.sessionID, [...(groups.get(binding.sessionID) ?? []), binding]),
    new Map<string, readonly NexumSessionToolBinding[]>(),
  )
}

async function writeBindingFile(
  filePath: string,
  bindings: ReadonlyMap<string, readonly NexumSessionToolBinding[]>,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  const payload = JSON.stringify({ version: fileVersion, bindings: [...bindings.values()].flat().sort(sortBindings) }, null, 2)
  await writeFile(temporaryPath, `${payload}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(temporaryPath, filePath)
}

function validateBindings(sessionID: string, bindings: readonly NexumSessionToolBinding[]): void {
  if (!sessionID.trim()) throw new Error("Session ID 不能为空")
  if (bindings.some((binding) => binding.sessionID !== sessionID)) throw new Error("Session Tool binding 不属于目标 Session")
  if (bindings.some((binding) => !binding.skillID || !binding.providerID || binding.names.length === 0)) {
    throw new Error("Session Tool binding 元数据无效")
  }
}

function cloneBindings(bindings: readonly NexumSessionToolBinding[]): NexumSessionToolBinding[] {
  return bindings.map((binding) => ({ ...binding, names: [...binding.names] })).sort(sortBindings)
}

function sortBindings(left: NexumSessionToolBinding, right: NexumSessionToolBinding): number {
  return left.skillID.localeCompare(right.skillID) || left.providerID.localeCompare(right.providerID)
}

function isBindingFile(value: unknown): value is { readonly version: 1; readonly bindings: readonly NexumSessionToolBinding[] } {
  return isRecord(value) && value.version === fileVersion && Array.isArray(value.bindings) && value.bindings.every(isBinding)
}

function isBinding(value: unknown): value is NexumSessionToolBinding {
  return (
    isRecord(value) &&
    typeof value.sessionID === "string" &&
    typeof value.skillID === "string" &&
    typeof value.providerID === "string" &&
    Array.isArray(value.names) &&
    value.names.length > 0 &&
    value.names.every((name) => typeof name === "string") &&
    typeof value.skillDigest === "string" &&
    typeof value.revision === "number" &&
    (value.status === "active" || value.status === "unavailable") &&
    typeof value.updatedAt === "string"
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isMissingFile(error: unknown): boolean {
  return isRecord(error) && error.code === "ENOENT"
}
