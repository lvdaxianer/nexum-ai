/** PostgreSQL Persistence 的稳定错误。 */

export type NexumPostgresPersistenceErrorCode =
  | "invalid_config"
  | "connection_failed"
  | "query_failed"
  | "query_timeout"
  | "transaction_failed"
  | "transaction_timeout"
  | "closed"
  | "close_failed"
  | "schema_unsupported"
  | "schema_checksum_mismatch"
  | "migration_failed"
  | "invalid_payload"
  | "not_found"
  | "record_limit"
  | "not_ready"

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
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = "NexumPostgresPersistenceError"
  }
}
