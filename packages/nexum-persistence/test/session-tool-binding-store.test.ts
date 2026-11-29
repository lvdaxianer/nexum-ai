import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createFileSessionToolBindingStore, createInMemorySessionToolBindingStore } from "../src/session-tool-binding-store.ts"

const binding = {
  sessionID: "session-a",
  skillID: "dip-workflow",
  providerID: "dix",
  names: ["dx_create_dip", "dx_validate_dip"],
  skillDigest: "digest-1",
  revision: 1,
  status: "active" as const,
  updatedAt: "2026-11-29T00:00:00.000Z",
}

const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("memory binding store isolates Sessions and replaces current state", async () => {
  const store = createInMemorySessionToolBindingStore()

  await store.replace(binding.sessionID, [binding])
  await store.replace("session-b", [{ ...binding, sessionID: "session-b" }])

  expect(await store.list("session-a")).toEqual([binding])
  expect(await store.list("session-b")).toMatchObject([{ sessionID: "session-b" }])
  await store.replace("session-a", [{ ...binding, names: ["dx_new_tool"], revision: 2 }])
  expect(await store.list("session-a")).toMatchObject([{ names: ["dx_new_tool"], revision: 2 }])
  await store.delete("session-a")
  expect(await store.list("session-a")).toEqual([])
})

test("file binding store restores metadata without executable values", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-session-tool-binding-"))
  directories.push(directory)
  const filePath = join(directory, "bindings.json")
  const first = createFileSessionToolBindingStore({ filePath })

  await first.replace(binding.sessionID, [binding])
  const second = createFileSessionToolBindingStore({ filePath })

  expect(await second.list(binding.sessionID)).toEqual([binding])
  expect(await readFile(filePath, "utf8")).not.toContain("execute")
})

test("binding store rejects a replacement containing another Session", async () => {
  const store = createInMemorySessionToolBindingStore()

  await expect(store.replace(binding.sessionID, [{ ...binding, sessionID: "session-b" }])).rejects.toThrow("不属于目标 Session")
})
