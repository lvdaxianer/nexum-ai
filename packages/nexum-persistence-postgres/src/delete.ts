import type { PostgresDatabase } from "./database.ts"

/** 在一个 PostgreSQL 事务中删除 Session 及其全部持久化子资源。 */
export async function atomicDeletePostgresSession(database: PostgresDatabase, sessionID: string): Promise<void> {
  await database.transaction(async (sql) => {
    await sql`delete from nexum_record where payload->>'sessionID' = ${sessionID} or payload->>'namespace' = ${sessionID} or (namespace = 'memory' and record_key like ${`${sessionID}:%`})`
    await sql`delete from nexum_session_tool_binding where session_id = ${sessionID}`
    await sql`delete from nexum_session_skill_binding where session_id = ${sessionID}`
    await sql`delete from nexum_subagent where parent_session_id = ${sessionID} or child_session_id = ${sessionID}`
    await sql`delete from nexum_event where session_id = ${sessionID}`
    await sql`delete from nexum_event_sequence where session_id = ${sessionID}`
    await sql`delete from nexum_session where id = ${sessionID}`
  })
}
