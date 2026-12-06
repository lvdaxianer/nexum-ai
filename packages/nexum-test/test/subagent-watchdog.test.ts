import { expect, test } from "bun:test"
import { createSubagentWatchdogFixture } from "../src/subagent-watchdog-fixture.ts"

test("watchdog fixture completes a child that keeps publishing activity", async () => {
  const fixture = await createSubagentWatchdogFixture("active")
  const receipt = await fixture.runtime.spawn({
    parentSessionID: fixture.parent.sessionID,
    name: "active-child",
    text: "publish activity",
    mode: "one_shot",
  })
  const result = await fixture.runtime.collect({
    parentSessionID: fixture.parent.sessionID,
    childSessionID: receipt.childSessionID,
    wait: true,
  })

  expect(result.status).toBe("completed")
  expect(fixture.events.map((event) => event.type)).toEqual([
    "subagent.started",
    "assistant.text",
    "subagent.completed",
    "subagent.result.ready",
    "subagent.close.requested",
    "subagent.closed",
  ])
})

test("watchdog fixture takes over a silent child after the configured windows", async () => {
  const fixture = await createSubagentWatchdogFixture("silent")
  const receipt = await fixture.runtime.spawn({
    parentSessionID: fixture.parent.sessionID,
    name: "silent-child",
    text: "stop publishing activity",
    mode: "one_shot",
  })
  const result = await fixture.runtime.collect({
    parentSessionID: fixture.parent.sessionID,
    childSessionID: receipt.childSessionID,
    wait: true,
  })

  expect(result).toMatchObject({ status: "failed", failureCode: "no_response_after_10_attempts" })
  expect(fixture.events.map((event) => event.type)).toContain("subagent.fallback.started")
  expect((await fixture.runtime.get(receipt.childSessionID))?.activityState).toBe("closed")
})
