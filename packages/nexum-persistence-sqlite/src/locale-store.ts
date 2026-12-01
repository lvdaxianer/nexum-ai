/** Nexum SQLite 全局 locale Store。 */

import {
  NEXUM_DEFAULT_LOCALE,
  requireNexumLocale,
  type NexumLocale,
  type NexumLocaleStore,
} from "@nexum/core"
import type { Database } from "bun:sqlite"
import { readRecord, writeRecord } from "./records.ts"

const LOCALE_NAMESPACE = "settings"
const LOCALE_RECORD_KEY = "locale"

/**
 * 创建 SQLite 全局 locale Store。
 *
 * @param database - 已打开的 SQLite 数据库
 * @param initialLocale - 数据库没有记录时使用的 locale
 * @returns SQLite locale Store
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function createSqliteLocaleStore(
  database: Database,
  initialLocale: NexumLocale = NEXUM_DEFAULT_LOCALE,
): NexumLocaleStore {
  const fallback = requireNexumLocale(initialLocale)
  return {
    async get() {
      const value = readRecord<unknown>(database, LOCALE_NAMESPACE, LOCALE_RECORD_KEY)
      return typeof value === "string" ? requireNexumLocale(value) : fallback
    },
    async set(locale) {
      const nextLocale = requireNexumLocale(locale)
      database.transaction(() => writeRecord(database, LOCALE_NAMESPACE, LOCALE_RECORD_KEY, nextLocale))()
      return nextLocale
    },
  }
}
