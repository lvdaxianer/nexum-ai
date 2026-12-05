/** PostgreSQL Persistence 的稳定错误。 */

export type NexumPostgresPersistenceErrorCode = "not_ready"

/**
 * PostgreSQL Persistence 的稳定边界错误。
 *
 * @author lvdaxianer@yeah.net
 * @date 2026-12-05
 */
export class NexumPostgresPersistenceError extends Error {
  constructor(
    readonly code: NexumPostgresPersistenceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "NexumPostgresPersistenceError"
  }
}
