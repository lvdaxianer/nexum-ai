import { describe, expect, test } from "bun:test"
import { createPostgresPersistence } from "../src/index.ts"

describe("PostgreSQL persistence package", () => {
  test("exports the PostgreSQL persistence factory", () => {
    expect(typeof createPostgresPersistence).toBe("function")
  })
})
