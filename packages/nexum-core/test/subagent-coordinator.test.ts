import { expect, test } from "bun:test"
import type { NexumSubagentEntry, NexumSubagentRunner, RuntimeEvent } from "../src/index.ts"
import { createNexumSubagentCoordinator } from "../src/index.ts"
import { createInMemoryMessageStore } from "../../nexum-persistence/src/message-store.ts"
import { createInMemorySubagentStore } from "../../nexum-persistence/src/subagent-store.ts"
import { createNexumSessionService } from "./test-ports.ts"

function createFixture() {
  const sessions = createNexumSessionService({ directoryValidator: { async validate() {} } })
  const store = createInMemorySubagentStore()
  const messageStore = createInMemoryMessageStore()
  const events: RuntimeEvent[] = []
  const runner: NexumSubagentRunner = {
    sessions,
    async run(input) {
      await sessions.setStatus(input.sessionID, "running")
      await sessions.setStatus(input.sessionID, "completed")
      return (await sessions.get(input.sessionID))!
    },
    async cancel(sessionID) {
      const current = await sessions.get(sessionID)
      if (current?.status === "running") await sessions.setStatus(sessionID, "cancelled")
      return (await sessions.get(sessionID))!
    },
  }
  return {
    sessions,
    runner,
    store,
    coordinator: createNexumSubagentCoordinator({
      store,
      runner,
      messageStore,
      events: { publish: async (event) => { events.push(event as RuntimeEvent) } },
      maxDepth: 2,
      maxConcurrentChildren: 2,
    }),
    events,
  }
}

test("spawns one direct child and publishes a settled parent event", async () => {
  const fixture = createFixture()
  const parent = await fixture.sessions.create({ directory: "/tmp/nexum-parent", name: "parent" })
  const receipt = await fixture.coordinator.spawn({ parentSessionID: parent.sessionID, name: "researcher", text: "find facts" })
  expect(receipt).toMatchObject({ parentSessionID: parent.sessionID, name: "researcher", status: "started", idempotent: false })
  await waitForStatus(fixture.store, receipt.childSessionID, "completed")
  expect(fixture.events.map((event) => event.type)).toEqual(["subagent.started", "subagent.completed"])
  expect((await fixture.coordinator.list(parent.sessionID))).toHaveLength(1)
})

test("deduplicates concurrent activation and rejects an idempotency conflict", async () => {
  const fixture = createFixture()
  const parent = await fixture.sessions.create({ directory: "/tmp/nexum-parent", name: "parent" })
  const input = { parentSessionID: parent.sessionID, name: "researcher", text: "same task", idempotencyKey: "activation_001" }
  const receipts = await Promise.all([fixture.coordinator.spawn(input), fixture.coordinator.spawn(input)])
  expect(new Set(receipts.map((receipt) => receipt.childSessionID)).size).toBe(1)
  await expect(fixture.coordinator.spawn({ ...input, text: "different task" })).rejects.toMatchObject({ code: "idempotency_conflict" })
  expect(await fixture.store.list(parent.sessionID)).toHaveLength(1)
})

test("copies parent history for fork and enforces depth", async () => {
  const fixture = createFixture()
  const parent = await fixture.sessions.create({ directory: "/tmp/nexum-parent", name: "parent" })
  const messageStore = createInMemoryMessageStore()
  await messageStore.save(parent.sessionID, [{ role: "user", content: "context" }])
  const forkCoordinator = createNexumSubagentCoordinator({
    store: fixture.store,
    runner: fixture.runner,
    messageStore,
    events: { publish: async () => undefined },
    maxDepth: 1,
  })
  const receipt = await forkCoordinator.fork({ parentSessionID: parent.sessionID, name: "fork", text: "continue context" })
  expect(await messageStore.load(receipt.childSessionID)).toEqual([{ role: "user", content: "context" }])
  const child = await fixture.store.get(receipt.childSessionID)
  await expect(forkCoordinator.spawn({ parentSessionID: child!.childSessionID, name: "nested", text: "too deep" })).rejects.toMatchObject({ code: "depth_exceeded" })
})

async function waitForStatus(store: { get: (childSessionID: string) => Promise<NexumSubagentEntry | undefined> }, childSessionID: string, status: NexumSubagentEntry["status"]): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if ((await store.get(childSessionID))?.status === status) return
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  throw new Error(`子代理未进入 ${status}`)
}
