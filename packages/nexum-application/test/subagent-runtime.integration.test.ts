import { expect, test } from "bun:test"
import type { NexumCodingLoop, RuntimeEvent } from "@nexum/core"
import { createNexumSessionService } from "../../nexum-core/test/test-ports.ts"
import { createInMemoryMessageStore } from "../../nexum-persistence/src/message-store.ts"
import { createInMemorySubagentStore } from "../../nexum-persistence/src/subagent-store.ts"
import { createNexumToolRegistry } from "../src/local-tools.ts"
import { createNexumSubagentRuntime } from "../src/subagent-runtime.ts"

test("runs the parent Tool to child Session to parent summary event and catalog chain", async () => {
  const sessions = createNexumSessionService({ directoryValidator: { async validate() {} } })
  const parent = await sessions.create({ directory: "/tmp/nexum-integration", name: "parent" })
  const events: RuntimeEvent[] = []
  const loop: NexumCodingLoop = {
    async run(input) {
      await sessions.setStatus(input.sessionID, "running")
      return sessions.setStatus(input.sessionID, "completed")
    },
    async cancel(sessionID) {
      return sessions.setStatus(sessionID, "cancelled")
    },
  }
  const runtime = createNexumSubagentRuntime({
    store: createInMemorySubagentStore(),
    sessions,
    messageStore: createInMemoryMessageStore(),
    events: { publish: async (event) => { events.push(event) } },
    codingLoop: () => loop,
  })
  const tools = createNexumToolRegistry({ sessions, subagent: runtime })

  const result = await tools.port.execute({
    sessionID: parent.sessionID,
    toolName: "subagent",
    action: "subagent",
    resource: "subagent",
    input: { name: "reviewer", text: "检查代码", mode: "continuable", idempotencyKey: "integration_001" },
  })
  const receipt = JSON.parse(result.output) as { readonly childSessionID: string }
  await waitForTerminal(runtime, receipt.childSessionID)

  const catalog = await runtime.list(parent.sessionID)
  const child = await sessions.get(receipt.childSessionID)
  expect(result.ok).toBe(true)
  expect(catalog[0]).toMatchObject({ childSessionID: receipt.childSessionID, status: "completed", taskPreview: "检查代码" })
  expect(child?.sessionID).toBe(receipt.childSessionID)
  expect(events.map((event) => event.type)).toEqual(["subagent.started", "subagent.completed", "subagent.result.ready"])
  expect(events.every((event) => event.sessionID === parent.sessionID)).toBe(true)
})

test("forwards effective child activity through subagent collection", async () => {
  const sessions = createNexumSessionService({ directoryValidator: { async validate() {} } })
  const parent = await sessions.create({ directory: "/tmp/nexum-integration", name: "parent" })
  let childSequence = 0
  let childSessionID = ""
  let releaseChild!: () => void
  const childGate = new Promise<void>((resolve) => { releaseChild = resolve })
  const loop: NexumCodingLoop = {
    async run(input) {
      await sessions.setStatus(input.sessionID, "running")
      await childGate
      return sessions.setStatus(input.sessionID, "completed")
    },
    async cancel(sessionID) {
      return sessions.setStatus(sessionID, "cancelled")
    },
  }
  const runtime = createNexumSubagentRuntime({
    store: createInMemorySubagentStore(),
    sessions,
    messageStore: createInMemoryMessageStore(),
    events: { publish: async () => undefined, lastSequence: () => childSequence },
    codingLoop: () => loop,
    responseWindowMs: 5,
    maxMissedAttempts: 10,
  })
  const tools = createNexumToolRegistry({ sessions, subagent: runtime })
  const started = await tools.port.execute({
    sessionID: parent.sessionID,
    toolName: "subagent",
    action: "subagent",
    resource: "subagent",
    input: { name: "worker", text: "执行任务" },
  })
  childSessionID = (JSON.parse(started.output) as { readonly childSessionID: string }).childSessionID
  let activityReports = 0
  const collection = tools.port.execute({
    sessionID: parent.sessionID,
    toolName: "subagent_collect",
    action: "subagent_collect",
    resource: "subagent_collect",
    input: { childSessionID },
    onActivity: () => { activityReports += 1 },
  })
  setTimeout(() => { childSequence = 1 }, 12)
  setTimeout(releaseChild, 35)

  const result = await collection
  expect(result.ok).toBe(true)
  expect(activityReports).toBeGreaterThan(0)
})

async function waitForTerminal(runtime: { readonly get: (childSessionID: string) => Promise<{ readonly status: string } | undefined> }, childSessionID: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const entry = await runtime.get(childSessionID)
    if (entry?.status === "completed" || entry?.status === "failed") return
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  throw new Error("子代理没有完成")
}
