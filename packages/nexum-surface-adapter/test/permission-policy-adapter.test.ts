import { expect, test } from "bun:test"
import { createChatProtocolAdapter } from "../src/index.ts"

test("permission mode loading uses the configured fetcher and preserves its authorization", async () => {
  const requests: Request[] = []
  const adapter = createChatProtocolAdapter({
    baseUrl: "http://nexum.test",
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers)
      headers.set("authorization", "Bearer test-token")
      const request = new Request(input instanceof Request ? input.url : input.toString(), { ...init, headers })
      requests.push(request)
      return Response.json({ data: { rules: [] } })
    },
  })

  await adapter.loadPermissionMode?.("session_001")

  expect(requests).toHaveLength(1)
  expect(requests[0]?.headers.get("authorization")).toBe("Bearer test-token")
  expect(requests[0]?.headers.get("content-type")).toBe("application/json")
})

test("permission mode updates send authorization on every policy request", async () => {
  const requests: Request[] = []
  const adapter = createChatProtocolAdapter({
    baseUrl: "http://nexum.test",
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers)
      headers.set("authorization", "Bearer test-token")
      const request = new Request(input instanceof Request ? input.url : input.toString(), { ...init, headers })
      requests.push(request)
      const data = request.method === "GET"
        ? { rules: [{ id: "rule_001", scope: "global", resource: "npm *", effect: "allow" }] }
        : { status: "accepted" }
      return Response.json({ data })
    },
  })

  await adapter.applyPermissionMode?.({ sessionID: "session_001", mode: "balanced" })

  expect(requests.map((request) => request.method)).toContainValues(["GET", "DELETE", "POST"])
  expect(requests.every((request) => request.headers.get("authorization") === "Bearer test-token")).toBe(true)
})

test("permission mode loading falls back to the default fetch", async () => {
  const server = Bun.serve({
    port: 0,
    fetch: () => Response.json({ data: { rules: [] } }),
  })

  const adapter = createChatProtocolAdapter({ baseUrl: `http://127.0.0.1:${server.port}` })
  try {
    await expect(adapter.loadPermissionMode?.("session_001")).resolves.toEqual({ mode: "ask", extraGrants: 0 })
  } finally {
    server.stop(true)
  }
})

test("default fetch keeps its global receiver when called through the policy client", async () => {
  const defaultFetch = globalThis.fetch
  let receiver: unknown
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: function (this: unknown, input: string | URL | Request, init?: RequestInit) {
      receiver = this
      if (this !== globalThis) throw new TypeError("Window.fetch receiver is invalid")
      return Promise.resolve(Response.json({ data: { rules: [] } }))
    },
  })
  const adapter = createChatProtocolAdapter({ baseUrl: "http://127.0.0.1:1" })

  try {
    await expect(adapter.loadPermissionMode?.("session_001")).resolves.toEqual({ mode: "ask", extraGrants: 0 })
    expect(receiver).toBe(globalThis)
  } finally {
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: defaultFetch })
  }
})

test("permission policy errors preserve backend messages and missing data diagnostics", async () => {
  const unauthorized = createChatProtocolAdapter({
    fetch: async () => Response.json({ message: "未认证" }, { status: 401 }),
  })
  const missingData = createChatProtocolAdapter({
    fetch: async () => Response.json({ meta: { protocolVersion: "nexum.runtime.v1" } }),
  })

  await expect(unauthorized.loadPermissionMode?.("session_001")).rejects.toThrow("未认证")
  await expect(missingData.loadPermissionMode?.("session_001")).rejects.toThrow("权限策略响应缺少数据")
})
