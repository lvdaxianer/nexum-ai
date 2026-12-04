import { expect, test } from "bun:test"
import { createChatProtocolAdapter } from "../src/index.ts"

test("default adapter updates and clears the Session prompt", async () => {
  const requests: Request[] = []
  const adapter = createChatProtocolAdapter({
    baseUrl: "http://nexum.test",
    fetch: async (input, init) => {
      const request = new Request(typeof input === "string" ? input : input.toString(), init)
      requests.push(request)
      return Response.json({
        data: { id: "session_001", sessionPrompt: "只输出结论" },
        meta: { protocolVersion: "nexum.runtime.v1", traceId: "trace_prompt" },
      })
    },
  })

  await adapter.updateSessionPrompt!({ sessionID: "session_001", sessionPrompt: "只输出结论" })
  await adapter.updateSessionPrompt!({ sessionID: "session_001", sessionPrompt: null })

  expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
    ["PUT", "/api/nexum/session/session_001"],
    ["PUT", "/api/nexum/session/session_001"],
  ])
  expect(await requests[0]?.json()).toEqual({ sessionPrompt: "只输出结论" })
  expect(await requests[1]?.json()).toEqual({ sessionPrompt: null })
})
