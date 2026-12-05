import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createFileIdempotencyStore, createInMemoryIdempotencyStore } from "../src/idempotency-store.ts"

const input = {
  operation: "prompt" as const,
  scope: "session:session_001",
  key: "prompt_001",
  requestHash: "sha256:prompt",
  executionID: "run_001",
}

test("claims an idempotency key once and rejects a fingerprint conflict", async () => {
  const store = createInMemoryIdempotencyStore()

  const first = await store.claim(input)
  const duplicate = await store.claim(input)
  const conflict = await store.claim({ ...input, requestHash: "sha256:other" })

  expect(first.created).toBe(true)
  expect(duplicate).toMatchObject({ created: false, record: first.record })
  expect(conflict).toMatchObject({ created: false, conflict: true })
})

test("persists settled idempotency records across file store instances", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-idempotency-store-"))
  const filePath = join(directory, "idempotency.json")
  const first = createFileIdempotencyStore({ filePath })

  await first.claim(input)
  await first.settle({ ...input, status: "completed", response: { executionID: input.executionID } })

  const second = createFileIdempotencyStore({ filePath })
  await expect(second.get(input)).resolves.toMatchObject({
    operation: "prompt",
    scope: "session:session_001",
    key: "prompt_001",
    status: "completed",
    response: { executionID: "run_001" },
  })

  await rm(directory, { recursive: true, force: true })
})

test("serializes concurrent file claims for one idempotency key", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-idempotency-concurrent-"))
  const store = createFileIdempotencyStore({ filePath: join(directory, "idempotency.json") })
  const input = {
    operation: "prompt" as const,
    scope: "session:session_concurrent",
    key: "prompt_001",
    requestHash: "sha256:prompt",
  }

  const claims = await Promise.all(Array.from({ length: 8 }, () => store.claim(input)))
  expect(claims.filter((claim) => claim.created)).toHaveLength(1)
  expect(claims.filter((claim) => !claim.created)).toHaveLength(7)
  await rm(directory, { recursive: true, force: true })
})
