/** PostgreSQL Session Skill binding Port 的未就绪实现边界。 */

import type { NexumSessionSkillBindingStore } from "@nexum/core"
import { NexumPostgresPersistenceError } from "./errors.ts"

/**
 * 暴露 PostgreSQL Session Skill binding Store 的契约边界。
 *
 * 当前 PostgreSQL 适配器仍未完成连接池和 migration；调用时返回稳定的 not_ready 错误，
 * 不会退回到 SQLite、File 或 Memory，也不会让上层绕过 Persistence Port。
 */
export function createPostgresSessionSkillBindingStore(): NexumSessionSkillBindingStore {
  return {
    async list() {
      throw notReady()
    },
    async replace() {
      throw notReady()
    },
    async delete() {
      throw notReady()
    },
  }
}

function notReady(): NexumPostgresPersistenceError {
  return new NexumPostgresPersistenceError("not_ready", "PostgreSQL Session Skill binding Store 尚未完成初始化")
}
