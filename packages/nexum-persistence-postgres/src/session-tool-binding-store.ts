import type { NexumSessionToolBinding, NexumSessionToolBindingStore } from "@nexum/core"
import type { PostgresDatabase, PostgresTransaction } from "./database.ts"
import { NexumPostgresPersistenceError } from "./errors.ts"

/** 创建 PostgreSQL Session Tool binding Store。 */
export function createPostgresSessionToolBindingStore(database: PostgresDatabase): NexumSessionToolBindingStore {
  return {
    list: async (sessionID) => {
      const rows = await database.query((sql) => sql`select payload from nexum_session_tool_binding where session_id = ${sessionID} order by payload->>'skillID', payload->>'providerID'`)
      return (rows as unknown as PayloadRow[]).map((row) => parsePayload<NexumSessionToolBinding>(row.payload))
    },
    replace: (sessionID, bindings) => database.transaction(async (sql) => {
      if (bindings.some((binding) => binding.sessionID !== sessionID)) {
        throw new NexumPostgresPersistenceError("invalid_payload", "Session Tool binding 不属于目标 Session")
      }
      await sql`delete from nexum_session_tool_binding where session_id = ${sessionID}`
      await bindings.reduce((chain, binding) => chain.then(() => upsertBinding(sql, binding)), Promise.resolve())
    }),
    delete: (sessionID) => database.query((sql) => sql`delete from nexum_session_tool_binding where session_id = ${sessionID}`).then(() => undefined),
  }
}

interface PayloadRow { readonly payload: unknown }

async function upsertBinding(sql: PostgresTransaction, binding: NexumSessionToolBinding): Promise<void> {
  const payload = JSON.stringify(binding)
  await sql`insert into nexum_session_tool_binding (session_id, tool_id, revision, payload, updated_at) values (${binding.sessionID}, ${binding.skillID + ":" + binding.providerID}, ${binding.revision}, ${payload}::jsonb, ${binding.updatedAt}) on conflict (session_id, tool_id) do update set revision = excluded.revision, payload = excluded.payload, updated_at = excluded.updated_at`
}

function parsePayload<T>(value: unknown): T {
  return typeof value === "string" ? JSON.parse(value) as T : value as T
}
