import type { NexumCodingLoop, RuntimeEvent } from "@nexum/core"
import { createNexumSessionService } from "../../nexum-core/test/test-ports.ts"
import { createInMemoryMessageStore } from "../../nexum-persistence/src/message-store.ts"
import { createInMemorySubagentStore } from "../../nexum-persistence/src/subagent-store.ts"
import { createNexumSubagentRuntime } from "../../nexum-application/src/subagent-runtime.ts"

export type SubagentWatchdogFixtureMode = "active" | "silent"

export async function createSubagentWatchdogFixture(mode: SubagentWatchdogFixtureMode) {
  const sessions = createNexumSessionService({ directoryValidator: { async validate() {} } })
  const parent = await sessions.create({ directory: "/tmp/nexum-watchdog-fixture", name: "parent" })
  const events: RuntimeEvent[] = []
  const sequences = new Map<string, number>()
  const publish = async (event: RuntimeEvent) => {
    events.push(event)
    sequences.set(event.sessionID, Math.max(sequences.get(event.sessionID) ?? 0, event.sequence))
  }
  const loop: NexumCodingLoop = {
    async run(input) {
      await sessions.setStatus(input.sessionID, "running")
      if (mode === "silent") return new Promise(() => undefined)
      await publish({
        sessionID: input.sessionID,
        sequence: 1,
        runID: input.executionID,
        type: "assistant.text",
        data: { content: "fixture activity" },
      })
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
    events: {
      publish,
      lastSequence: (sessionID) => sequences.get(sessionID) ?? 0,
    },
    codingLoop: () => loop,
    responseWindowMs: 1,
    maxMissedAttempts: 3,
  })
  return { parent, runtime, events }
}
