import type { PostgresDatabase } from "./database.ts"

const SESSION_DELETE_LOCK_TIMEOUT_MS = 5_000

/** 在一个 PostgreSQL 事务中删除 Session 及其全部持久化子资源。 */
export async function atomicDeletePostgresSession(database: PostgresDatabase, sessionID: string): Promise<void> {
  await database.transaction(async (sql) => {
    await sql`select set_config('lock_timeout', ${`${SESSION_DELETE_LOCK_TIMEOUT_MS}ms`}, true)`
    await sql`delete from nexum_session where id = ${sessionID}`
    await sql`delete from nexum_record where payload->>'sessionID' = ${sessionID} or payload->>'namespace' = ${sessionID} or (namespace = 'memory' and record_key like ${`${sessionID}:%`})`
  })
}
