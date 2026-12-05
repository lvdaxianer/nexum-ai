import { describe, expect, test } from "bun:test"
import { createPostgresDatabase } from "../src/database.ts"

describe("PostgreSQL database lifecycle", () => {
  test("rejects a missing connection string with a stable configuration error", async () => {
    await expect(createPostgresDatabase({})).rejects.toMatchObject({
      code: "invalid_config",
      name: "NexumPostgresPersistenceError",
    })
  })

  test("maps connection failures without exposing the connection string", async () => {
    const databaseUrl = "postgresql://fixture-user:fixture-value@127.0.0.1:1/nexum"

    const error = await createPostgresDatabase({ databaseUrl, connectTimeoutMs: 100 }).catch((value) => value)

    expect(error).toMatchObject({
      code: "connection_failed",
      name: "NexumPostgresPersistenceError",
    })
    expect(error.message).not.toContain(databaseUrl)
    expect(error.message).not.toContain("fixture-value")
  })

  const testDatabaseUrl = process.env.NEXUM_TEST_POSTGRES_URL
  if (testDatabaseUrl) {
    test("bounds query and transaction execution", async () => {
      const database = await createPostgresDatabase({
        databaseUrl: testDatabaseUrl,
        queryTimeoutMs: 50,
        transactionTimeoutMs: 50,
      })

      await expect(database.query((sql) => sql`select pg_sleep(0.2)`)).rejects.toMatchObject({
        code: "query_timeout",
      })
      await expect(database.transaction((sql) => sql`select pg_sleep(0.2)`)).rejects.toMatchObject({
        code: "transaction_timeout",
      })

      await database.close()
    })

    test("closes the pool and rejects new queries", async () => {
      const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })

      await database.close()

      await expect(database.query((sql) => sql`select 1`)).rejects.toMatchObject({
        code: "closed",
        name: "NexumPostgresPersistenceError",
      })
    })
  }
})
