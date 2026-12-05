import { describe, expect, test } from "bun:test"
import { createPostgresPersistence, createPostgresSessionSkillBindingStore, NexumPostgresPersistenceError } from "../src/index.ts"

describe("PostgreSQL persistence package", () => {
  test("exports the PostgreSQL persistence factory", () => {
    expect(typeof createPostgresPersistence).toBe("function")
  })

  test("exposes the Session Skill binding port while the adapter remains not ready", async () => {
    const store = createPostgresSessionSkillBindingStore()

    await expect(store.list("session-postgres")).rejects.toMatchObject({
      code: "not_ready",
      name: "NexumPostgresPersistenceError",
    } satisfies Partial<NexumPostgresPersistenceError>)
  })
})
