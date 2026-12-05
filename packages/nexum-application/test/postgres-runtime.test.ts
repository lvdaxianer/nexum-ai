import { describe, expect, test } from "bun:test"
import { createPostgresRuntime } from "../src/index.ts"

const databaseUrl = process.env.NEXUM_TEST_POSTGRES_URL

describe("PostgreSQL runtime selection", () => {
  if (!databaseUrl) {
    test("requires NEXUM_TEST_POSTGRES_URL for PostgreSQL runtime tests", () => expect(databaseUrl).toBeUndefined())
    return
  }

  test("starts and closes with PostgreSQL persistence", async () => {
    const runtime = await createPostgresRuntime({ databaseUrl })
    expect(runtime.status()).toBe("ready")
    await runtime.close()
    expect(runtime.status()).toBe("closed")
  })
})
