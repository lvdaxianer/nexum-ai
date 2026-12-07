import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import type { NexumSubagentEntry } from "@nexum/core"
import { createSqlitePersistence } from "../src/index.ts"

const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("round-trips the subagent directory across SQLite reopen", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-sqlite-subagent-"))
  directories.push(directory)
  const databasePath = join(directory, "runtime.db")
  const entry: NexumSubagentEntry = {
    parentSessionID: "sqlite_parent",
    childSessionID: "sqlite_child",
    name: "researcher",
    mode: "one_shot",
    status: "running",
    depth: 1,
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:01.000Z",
    result: {
      resultID: "sqlite_child:execution_001",
      parentSessionID: "sqlite_parent",
      childSessionID: "sqlite_child",
      executionID: "execution_001",
      status: "completed",
      summary: "SQLite result",
      completedAt: "2026-12-06T00:00:02.000Z",
      version: 1,
    },
  }
  const first = await createSqlitePersistence({ databasePath })
  await first.subagentStore.save(entry)
  first.close()

  const second = await createSqlitePersistence({ databasePath })
  expect(await second.subagentStore.get(entry.childSessionID)).toEqual(entry)
  expect(await second.subagentStore.list(entry.parentSessionID)).toEqual([entry])
  expect(await second.subagentStore.listChildSessionIDs()).toEqual([entry.childSessionID])
  second.close()
})
