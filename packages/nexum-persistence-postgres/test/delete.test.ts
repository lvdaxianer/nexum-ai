import { expect, test } from "bun:test"
import type { PostgresDatabase, PostgresTransaction } from "../src/database.ts"
import { atomicDeletePostgresSession } from "../src/delete.ts"

test("删除 PostgreSQL Session 时先设置锁等待上限再清理根记录", async () => {
  const statements: string[] = []
  const sql = ((strings: TemplateStringsArray, ...values: readonly unknown[]) => {
    statements.push(strings.reduce((query, fragment, index) => `${query}${fragment}${index < values.length ? `$${index + 1}` : ""}`, ""))
    return Promise.resolve([])
  }) as unknown as PostgresTransaction
  const database = {
    query: async () => [],
    transaction: async (operation: (client: PostgresTransaction) => Promise<unknown>) => operation(sql),
    close: async () => undefined,
  } as PostgresDatabase

  await atomicDeletePostgresSession(database, "session-delete")

  expect(statements[0]).toContain("set_config('lock_timeout'")
  expect(statements[1]).toContain("delete from nexum_session")
  expect(statements.at(-1)).toContain("delete from nexum_record")
})
