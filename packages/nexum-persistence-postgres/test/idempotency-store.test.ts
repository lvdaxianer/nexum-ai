import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { createPostgresDatabase } from "../src/database.ts"
import { createPostgresIdempotencyStore } from "../src/idempotency-store.ts"
import { migratePostgresDatabase } from "../src/migrations.ts"

const testDatabaseUrl = process.env.NEXUM_TEST_POSTGRES_URL

describe("PostgreSQL idempotency store", () => {
  if (!testDatabaseUrl) {
    test("requires NEXUM_TEST_POSTGRES_URL for idempotency tests", () => {
      expect(testDatabaseUrl).toBeUndefined()
    })
    return
  }

  test("claims once, persists settlement, and rejects a fingerprint conflict", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    const store = createPostgresIdempotencyStore(database)
    const sessionID = `idempotency-${randomUUID()}`
    const input = {
      operation: "prompt" as const,
      scope: `session:${sessionID}`,
      key: "prompt_001",
      requestHash: "sha256:prompt",
      executionID: "run_001",
    }

    try {
      await migratePostgresDatabase(database)
      await expect(store.claim(input)).resolves.toMatchObject({ created: true })
      await expect(store.claim(input)).resolves.toMatchObject({ created: false, record: { status: "pending" } })
      await store.settle({ ...input, status: "completed", response: { executionID: "run_001" } })
      await expect(store.get(input)).resolves.toMatchObject({ status: "completed", response: { executionID: "run_001" } })
      await expect(store.claim({ ...input, requestHash: "sha256:other" })).resolves.toMatchObject({ created: false, conflict: true })
    } finally {
      await database.query((sql) => sql`delete from nexum_idempotency where scope = ${`session:${sessionID}`}`)
      await database.close()
    }
  })
})
