import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { NexumSubagentEntry } from "@nexum/core"
import { createFileSubagentStore, createInMemorySubagentStore } from "../src/subagent-store.ts"

const entry: NexumSubagentEntry = {
  parentSessionID: "session_parent",
  childSessionID: "session_child",
  name: "researcher",
  mode: "continuable",
  status: "running",
  depth: 1,
  createdAt: "2026-12-06T00:00:00.000Z",
  updatedAt: "2026-12-06T00:00:01.000Z",
  idempotencyKey: "activation_001",
}

test("round-trips the subagent directory in memory and JSON file stores", async () => {
  const memory = createInMemorySubagentStore()
  await memory.save(entry)
  expect(await memory.getByIdempotency(entry.parentSessionID, "activation_001")).toEqual(entry)
  await memory.update(entry.childSessionID, { ...entry, status: "completed", updatedAt: "2026-12-06T00:00:02.000Z" })
  expect(await memory.list(entry.parentSessionID)).toMatchObject([{ status: "completed" }])

  const directory = await mkdtemp(join(tmpdir(), "nexum-subagent-store-"))
  const filePath = join(directory, "subagents.json")
  const first = createFileSubagentStore({ filePath })
  await first.save(entry)
  const second = createFileSubagentStore({ filePath })
  expect(await second.get(entry.childSessionID)).toEqual(entry)
  await second.delete(entry.childSessionID)
  expect(await second.list(entry.parentSessionID)).toEqual([])
  await rm(directory, { recursive: true, force: true })
})
