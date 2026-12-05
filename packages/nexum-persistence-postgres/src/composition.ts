import { NexumPostgresPersistenceError } from "./errors.ts"
import type { NexumPersistence } from "@nexum/persistence"

export interface PostgresPersistenceOptions {
  readonly databaseUrl?: string
}

/**
 * 创建 PostgreSQL Persistence 组合。
 *
 * @param options - PostgreSQL 连接配置
 * @returns PostgreSQL Persistence 组合
 * @author lvdaxianer@yeah.net
 * @date 2026-12-05
 */
export async function createPostgresPersistence(_options: PostgresPersistenceOptions = {}): Promise<NexumPersistence> {
  throw new NexumPostgresPersistenceError("not_ready", "PostgreSQL Persistence 尚未完成初始化")
}
