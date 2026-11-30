import { expect, test } from "bun:test"
import { createNexumRuntime, NexumRuntimeError, type EventSink } from "../src/index.ts"
import { createNexumSessionService } from "./test-ports.ts"

test("discovers optional capabilities and rejects work after close", async () => {
  const sessions = createNexumSessionService()
  const events: EventSink = { async publish() {} }
  const loop = {
    async run() {
      throw new Error("not expected")
    },
    async cancel() {
      throw new Error("not expected")
    },
  }
  const runtime = createNexumRuntime({ sessions, loop, events })

  expect(runtime.status()).toBe("ready")
  expect(runtime.capabilities().find((item) => item.id === "memory")?.status).toBe("disabled")
  expect(runtime.capabilities().find((item) => item.id === "session")?.operations).toContain("delete")
  await runtime.close()
  expect(runtime.status()).toBe("closed")
  await expect(runtime.prompt({ sessionID: "missing", text: "hello" })).rejects.toBeInstanceOf(NexumRuntimeError)
})

test("closes the optional MCP owner exactly once with the runtime", async () => {
  let closes = 0
  const sessions = createNexumSessionService()
  const events: EventSink = { async publish() {} }
  const loop = {
    async run() {
      throw new Error("not expected")
    },
    async cancel() {
      throw new Error("not expected")
    },
  }
  const mcp = {
    listServers: async () => [],
    listTools: async () => [],
    listResources: async () => [],
    listPrompts: async () => [],
    callTool: async () => ({ ok: true, output: "ok" }),
    close: async () => {
      closes += 1
    },
  }
  const runtime = createNexumRuntime({ sessions, loop, events, mcp })

  await runtime.close()
  await runtime.close()

  expect(closes).toBe(1)
})

test("prompt, cancel, and codingLoop use the same replacement loop", async () => {
  const sessions = createNexumSessionService()
  const events: EventSink = { async publish() {} }
  const calls: string[] = []
  const firstLoop = {
    async run() {
      calls.push("first.run")
      throw new Error("unexpected first loop")
    },
    async cancel() {
      calls.push("first.cancel")
      throw new Error("unexpected first loop")
    },
  }
  const secondLoop = {
    async run() {
      calls.push("second.run")
      return { status: "completed" } as never
    },
    async cancel() {
      calls.push("second.cancel")
      return { status: "cancelled" } as never
    },
  }
  const runtime = createNexumRuntime({ sessions, loop: firstLoop, events })

  runtime.codingLoop = secondLoop
  await runtime.prompt({ sessionID: "session-001", text: "hello" })
  await runtime.cancel("session-001")

  expect(runtime.codingLoop).toBe(secondLoop)
  expect(calls).toEqual(["second.run", "second.cancel"])
})
