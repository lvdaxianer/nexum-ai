/** Nexum 全局 locale 的持久化适配器。 */

import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import {
  NEXUM_DEFAULT_LOCALE,
  createNexumLocaleStore,
  requireNexumLocale,
  type NexumLocale,
  type NexumLocaleStore,
} from "@nexum/core"

const LOCALE_FILE_VERSION = 1

export interface FileLocaleStoreOptions {
  readonly filePath: string
  readonly initialLocale?: NexumLocale
}

interface StoredLocaleFile {
  readonly version: number
  readonly locale: string
}

/**
 * 创建不落盘的全局 locale Store。
 *
 * @param initialLocale - 初始 locale
 * @returns 进程内 locale Store
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function createInMemoryLocaleStore(initialLocale: NexumLocale = NEXUM_DEFAULT_LOCALE): NexumLocaleStore {
  return createNexumLocaleStore(initialLocale)
}

/**
 * 创建原子写入的 JSON locale Store。
 *
 * @param options - 文件路径和缺省 locale
 * @returns 文件 locale Store
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function createFileLocaleStore(options: FileLocaleStoreOptions): NexumLocaleStore {
  const initialLocale = requireNexumLocale(options.initialLocale ?? NEXUM_DEFAULT_LOCALE)
  let loaded: Promise<NexumLocale> | undefined
  let writeQueue = Promise.resolve()

  async function load(): Promise<NexumLocale> {
    if (!loaded) loaded = readLocale(options.filePath, initialLocale)
    return loaded
  }

  return {
    get: load,
    async set(locale) {
      const nextLocale = requireNexumLocale(locale)
      const operation = writeQueue.then(async () => {
        await persistLocale(options.filePath, nextLocale)
        loaded = Promise.resolve(nextLocale)
        return nextLocale
      })
      writeQueue = operation.then(() => undefined, () => undefined)
      return operation
    },
  }
}

/**
 * 读取 locale 文件，缺失时返回构造时的缺省值。
 *
 * @param filePath - locale 文件路径
 * @param initialLocale - 文件缺失时的 locale
 * @returns 已校验的 locale
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
async function readLocale(filePath: string, initialLocale: NexumLocale): Promise<NexumLocale> {
  const text = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isMissingFile(error)) return undefined
    throw error
  })
  if (text === undefined) return initialLocale
  const payload = JSON.parse(text) as unknown
  if (!isStoredLocaleFile(payload)) throw new Error("locale 文件格式无效")
  return requireNexumLocale(payload.locale)
}

/**
 * 通过临时文件和原子替换写入 locale。
 *
 * @param filePath - locale 文件路径
 * @param locale - 要保存的 locale
 * @returns 文件写入完成的 Promise
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
async function persistLocale(filePath: string, locale: NexumLocale): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  const payload: StoredLocaleFile = { version: LOCALE_FILE_VERSION, locale }
  await writeFile(temporaryPath, `${JSON.stringify(payload)}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(temporaryPath, filePath)
}

/**
 * 判断持久化数据是否符合 locale 文件结构。
 *
 * @param value - 未信任的文件内容
 * @returns 是否为可解析的 locale 文件
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
function isStoredLocaleFile(value: unknown): value is StoredLocaleFile {
  return isRecord(value) && value.version === LOCALE_FILE_VERSION && typeof value.locale === "string"
}

/**
 * 判断未知值是否为普通对象。
 *
 * @param value - 未知输入
 * @returns 是否为非数组对象
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * 判断文件读取错误是否表示文件尚未创建。
 *
 * @param error - 文件系统错误
 * @returns 是否为 ENOENT
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
function isMissingFile(error: unknown): boolean {
  return isRecord(error) && error.code === "ENOENT"
}
