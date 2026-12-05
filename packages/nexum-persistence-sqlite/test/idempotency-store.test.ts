import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createSqlitePersistence } from "../src/index.ts"

const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("persists and atomically claims idempotency records across SQLite reopen", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-sqlite-idempotency-"))
  directories.push(directory)
  const databasePath = join(directory, "runtime.db")
  const first = await createSqlitePersistence({ databasePath })
  const input = {
    operation: "prompt" as const,
    scope: "session:ses_sqlite",
    key: "prompt_001",
    requestHash: "sha256:prompt",
    executionID: "run_001",
  }

  await expect(first.idempotencyStore.claim(input)).resolves.toMatchObject({ created: true })
  await expect(first.idempotencyStore.claim(input)).resolves.toMatchObject({ created: false, record: { status: "pending" } })
  await first.idempotencyStore.settle({ ...input, status: "completed", response: { executionID: "run_001" } })
  first.close()

  const second = await createSqlitePersistence({ databasePath })
  await expect(second.idempotencyStore.get(input)).resolves.toMatchObject({ status: "completed", response: { executionID: "run_001" } })
  await expect(second.idempotencyStore.claim({ ...input, requestHash: "sha256:other" })).resolves.toMatchObject({
    created: false,
    conflict: true,
  })
  second.close()
})
