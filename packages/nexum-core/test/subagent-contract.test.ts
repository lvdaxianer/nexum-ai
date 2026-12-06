import { expect, test } from "bun:test"
import {
  NEXUM_SUBAGENT_MODES,
  NEXUM_SUBAGENT_STATUSES,
  NexumSubagentError,
  isNexumSubagentTerminalStatus,
} from "../src/index.ts"

test("exports the local subagent modes and lifecycle statuses", () => {
  expect(NEXUM_SUBAGENT_MODES).toEqual(["continuable", "one_shot"])
  expect(NEXUM_SUBAGENT_STATUSES).toEqual([
    "starting",
    "running",
    "completed",
    "failed",
    "cancelled",
    "inactive",
  ])
  expect(isNexumSubagentTerminalStatus("completed")).toBe(true)
  expect(isNexumSubagentTerminalStatus("running")).toBe(false)
})

test("subagent errors keep a stable code and optional child identity", () => {
  const error = new NexumSubagentError("idempotency_conflict", "子代理激活请求冲突", "child-1")

  expect(error).toBeInstanceOf(Error)
  expect(error.code).toBe("idempotency_conflict")
  expect(error.childSessionID).toBe("child-1")
})

