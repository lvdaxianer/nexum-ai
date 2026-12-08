import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createNexumEventHub } from "../src/events.ts"

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("serializes concurrent appends for one session", async () => {
  const hub = createNexumEventHub()
  const inputs = Array.from({ length: 32 }, (_, index) => ({
    sessionID: "session_concurrent",
    type: "runtime.progress",
    data: { index },
  }))

  const replay = hub.subscribe("session_concurrent")[Symbol.asyncIterator]()
  const firstPending = replay.next()
  await Promise.resolve()
  const committed = await Promise.all(inputs.map((event) => hub.append!(event)))
  const received = await Promise.all(
    inputs.slice(1).map(async () => {
      const result = await replay.next()
      if (result.done) throw new Error("事件回放提前结束")
      return result.value
    }),
  )
  const first = await firstPending
  if (first.done) throw new Error("事件订阅提前结束")
  const liveEvents = [first.value, ...received]

  const sequences = committed.map((event) => event.sequence).sort((left, right) => left - right)
  expect(sequences).toEqual(Array.from({ length: inputs.length }, (_, index) => index + 1))
  expect(liveEvents.map((event) => event.sequence)).toEqual(sequences)
  await replay.return?.()
})

test("does not consume a sequence when persistence fails and replays after reconnect", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-event-store-"))
  temporaryDirectories.push(directory)
  const filePath = join(directory, "events.json")
  await writeFile(filePath, "not-json", "utf8")
  const broken = createNexumEventHub({ filePath })

  await expect(broken.append({ sessionID: "session-failed", type: "runtime.progress" })).rejects.toThrow("事件文件格式无效")
  await writeFile(filePath, JSON.stringify({ version: 1, sessions: {} }), "utf8")
  const reopened = createNexumEventHub({ filePath })
  const event = await reopened.append({ sessionID: "session-failed", type: "runtime.progress" })

  expect(event.sequence).toBe(1)
  expect((await reopened.oldestSequence?.("session-failed"))).toBe(1)
})

test("returns the original event for a repeated eventID", async () => {
  const hub = createNexumEventHub()
  const first = await hub.append({ eventID: "stable-event", sessionID: "session-idempotent", type: "runtime.progress", data: { value: 1 } })
  const repeated = await hub.append({ eventID: "stable-event", sessionID: "session-idempotent", type: "runtime.progress", data: { value: 2 } })

  expect(repeated).toEqual(first)
  expect(hub.lastSequence("session-idempotent")).toBe(1)
})
