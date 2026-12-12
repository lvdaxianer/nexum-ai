import { expect, test } from "bun:test"
import {
  createMcpRegistry,
  McpError,
  normalizeMcpServerConfig,
  type McpConnection,
  type McpServerConfig,
} from "../src/index.ts"

const config: McpServerConfig = {
  id: "remote",
  name: "Remote MCP",
  url: "https://mcp.example.test/server",
}

function connection(overrides: Partial<McpConnection> = {}): McpConnection {
  return {
    listTools: async () => [],
    listResources: async () => [],
    listPrompts: async () => [],
    callTool: async () => ({ ok: true, output: "ok" }),
    close: async () => {},
    ...overrides,
  }
}

test("registers remote servers and rejects invalid or duplicate definitions", async () => {
  const registry = createMcpRegistry({ connector: { connect: async () => connection() }, autoConnect: false })

  await expect(registry.register(config)).resolves.toMatchObject({
    id: "remote",
    name: "Remote MCP",
    status: "pending",
  })
  await expect(registry.register({ ...config, id: "other", name: "", url: "file:///tmp/mcp" })).rejects.toMatchObject({
    code: "invalid_config",
  })
  await expect(registry.register(config)).resolves.toMatchObject({ id: "remote", status: "pending" })
})

test("deduplicates equivalent MCP identities and rejects conflicting configuration", async () => {
  const registry = createMcpRegistry({ connector: { connect: async () => connection() }, autoConnect: false })
  await registry.register({ ...config, id: "context7", name: "Context 7" })
  await expect(registry.register({ ...config, id: "context-7", name: "context7" })).resolves.toMatchObject({
    id: "context7",
    name: "Context 7",
    status: "pending",
  })
  await expect(registry.listServers()).resolves.toHaveLength(1)
  await expect(registry.register({ ...config, id: "context7", name: "context7", url: "https://other.example.test/mcp" })).rejects.toMatchObject({
    code: "server_exists",
  })
  await registry.close()
})

test("normalizes local stdio server definitions without accepting remote fields", () => {
  expect(normalizeMcpServerConfig({
    id: "local",
    name: "Local MCP",
    transport: "stdio",
    command: "bun",
    args: ["run", "server.ts"],
    cwd: "/workspace/tools",
  })).toMatchObject({
    id: "local",
    transport: "stdio",
    scope: { kind: "global" },
    command: "bun",
    args: ["run", "server.ts"],
    cwd: "/workspace/tools",
  })

  expect(() => normalizeMcpServerConfig({
    id: "mixed",
    name: "Mixed MCP",
    transport: "stdio",
    command: "bun",
    args: [],
    url: "https://example.test/mcp",
  } as McpServerConfig)).toThrow("MCP Server transport 配置无效")

  expect(() => normalizeMcpServerConfig({
    id: "secret-env",
    name: "Secret Environment",
    transport: "stdio",
    command: "bun",
    args: ["server.ts"],
    env: { API_TOKEN: "secret" },
  })).toThrow("不得持久化凭据环境变量")
})

test("isolates same-id MCP registrations by global and session scope", async () => {
  const calls: string[] = []
  const changes: string[] = []
  const registry = createMcpRegistry({
    connector: {
      connect: async (input) => {
        calls.push(`${input.id}:${input.scope?.kind ?? "global"}`)
        return connection()
      },
    },
    autoConnect: false,
  })
  const unsubscribe = registry.subscribeToolsChanged((serverID, scope) => changes.push(`${serverID}:${scope?.kind ?? "global"}`))
  const global = await registry.register({ ...config, id: "shared" })
  const session = await registry.register({ ...config, id: "shared", scope: { kind: "session", sessionID: "session-a" } })

  expect(global.scope).toEqual({ kind: "global" })
  expect(session.scope).toEqual({ kind: "session", sessionID: "session-a" })
  expect((await registry.listServers()).map((server) => server.scope)).toEqual([
    { kind: "global" },
    { kind: "session", sessionID: "session-a" },
  ])
  expect((await registry.listServers({ sessionID: "session-a" })).length).toBe(2)
  expect((await registry.listServers({ sessionID: "session-b" })).map((server) => server.scope)).toEqual([{ kind: "global" }])

  await registry.connect("shared")
  await registry.connect("shared", { kind: "session", sessionID: "session-a" })
  await expect(registry.callTool({
    serverID: "shared",
    scope: { kind: "session", sessionID: "session-a" },
    toolName: "search",
    input: {},
    sessionID: "session-b",
  })).rejects.toMatchObject({ code: "server_not_visible" })
  expect(calls).toEqual(["shared:global", "shared:session"])
  await registry.remove("shared", { kind: "session", sessionID: "session-a" })
  expect(changes).toEqual(["shared:global", "shared:session", "shared:session"])
  await expect(registry.listServers({ sessionID: "session-a" })).resolves.toMatchObject([{ id: "shared", scope: { kind: "global" } }])
  unsubscribe()
  await registry.close()
})

test("updates disabled state by scoped identity and reconnects only when enabled", async () => {
  const calls: string[] = []
  let closed = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async (input) => {
        calls.push(`${input.id}:${input.scope?.kind ?? "global"}`)
        return connection({ close: async () => { closed += 1 } })
      },
    },
    autoConnect: false,
  })
  const sessionScope = { kind: "session" as const, sessionID: "session-a" }
  await registry.register({ ...config, id: "shared" })
  await registry.register({ ...config, id: "shared", scope: sessionScope })
  await registry.connect("shared")
  await registry.connect("shared", sessionScope)

  await expect(registry.setDisabled("shared", undefined, true)).resolves.toMatchObject({ status: "disabled" })
  await expect(registry.get("shared", sessionScope)).resolves.toMatchObject({ status: "connected" })
  await expect(registry.get("shared")).resolves.toMatchObject({ status: "disabled" })
  expect(closed).toBe(1)

  await expect(registry.setDisabled("shared", undefined, false)).resolves.toMatchObject({ status: "connected" })
  await expect(registry.setDisabled("shared", sessionScope, true)).resolves.toMatchObject({ status: "disabled" })
  expect(calls).toEqual(["shared:global", "shared:session", "shared:global"])
  expect(closed).toBe(2)
  await registry.close()
})

test("rejects malformed MCP registration scopes with a stable error", () => {
  expect(() => normalizeMcpServerConfig({ ...config, scope: { kind: "unknown" } as never })).toThrow("MCP Session Scope")
  expect(() => normalizeMcpServerConfig({ ...config, scope: { kind: "session", sessionID: "" } })).toThrow("MCP Session Scope")
})

test("keeps transport configuration and credentials out of MCP snapshots", async () => {
  const registry = createMcpRegistry({ connector: { connect: async () => connection() }, autoConnect: false })
  await registry.register({
    ...config,
    headers: { "X-Workspace": "demo" },
  })
  const local = await registry.register({
    id: "local",
    name: "Local MCP",
    transport: "stdio",
    command: "bun",
    args: ["server.ts"],
    env: { MODE: "test" },
  })

  expect(await registry.get(config.id)).not.toHaveProperty("headers")
  expect(local).not.toHaveProperty("env")
  expect(local).not.toHaveProperty("MODE")
  await registry.close()
})

test("rejects MCP URLs that can target local resources or carry hidden state", async () => {
  const registry = createMcpRegistry({ connector: { connect: async () => connection() }, autoConnect: false })
  const unsafeUrls = [
    "http://localhost:8080/mcp",
    "http://127.0.0.1:8080/mcp",
    "http://10.0.0.1/mcp",
    "http://[::1]/mcp",
    "http://[fc00::1]/mcp",
    "http://[::ffff:127.0.0.1]/mcp",
    "https://user:password@example.com/mcp",
    "https://example.com/mcp?token=secret",
    "https://example.com/mcp#fragment",
  ]

  for (const [index, url] of unsafeUrls.entries()) {
    await expect(registry.register({ ...config, id: `unsafe-${index}`, url })).rejects.toMatchObject({ code: "invalid_config" })
  }
})

test("connects once, exposes a connected snapshot, and delegates MCP operations", async () => {
  let calls = 0
  const tools = [{ name: "search", description: "Search", inputSchema: { type: "object" } }]
  const session = connection({ listTools: async () => tools })
  const registry = createMcpRegistry({
    connector: {
      connect: async (input) => {
        calls += 1
        expect(input.transport).not.toBe("stdio")
        if (input.transport === "stdio") throw new Error("expected HTTP MCP config")
        expect(input.url).toBe(config.url)
        return session
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  const [first, second] = await Promise.all([registry.connect(config.id), registry.connect(config.id)])

  expect(calls).toBe(1)
  expect(first.status).toBe("connected")
  expect(second.status).toBe("connected")
  expect(await registry.listTools(config.id)).toEqual(tools)
})

test("does not let a stale connection win after disconnect", async () => {
  let resolveConnection: (value: McpConnection) => void = () => {}
  let closed = 0
  const pending = new Promise<McpConnection>((resolve) => {
    resolveConnection = resolve
  })
  const registry = createMcpRegistry({
    connector: { connect: async () => pending },
    autoConnect: false,
  })
  await registry.register(config)

  const connecting = registry.connect(config.id)
  await registry.disconnect(config.id)
  resolveConnection(connection({ close: async () => { closed += 1 } }))
  await connecting

  expect((await registry.get(config.id))?.status).toBe("disabled")
  expect(closed).toBe(1)
})

test("does not reconnect a server after it is disabled during an in-flight connection", async () => {
  let calls = 0
  let closed = 0
  let resolveConnection: (value: McpConnection) => void = () => {}
  const pending = new Promise<McpConnection>((resolve) => {
    resolveConnection = resolve
  })
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        return pending
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  const connecting = registry.connect(config.id)
  await expect(registry.setDisabled(config.id, undefined, true)).resolves.toMatchObject({ status: "disabled" })
  resolveConnection(connection({ close: async () => { closed += 1 } }))
  await connecting
  await Bun.sleep(400)

  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "disabled" })
  expect(calls).toBe(1)
  expect(closed).toBe(1)
  await registry.close()
})

test("stores a safe failure summary and closes owned connections idempotently", async () => {
  let closed = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => connection({ close: async () => { closed += 1 } }),
    },
    autoConnect: false,
  })
  await registry.register(config)
  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "connected" })
  await registry.disconnect(config.id)
  await registry.disconnect(config.id)
  expect(closed).toBe(1)

  const failed = createMcpRegistry({
    connector: {
      connect: async () => {
        throw new McpError("connection_failed", "Authorization: Bearer secret-token")
      },
    },
    autoConnect: false,
  })
  await failed.register(config)
  await expect(failed.connect(config.id)).resolves.toMatchObject({ status: "retrying", retryAttempt: 1 })
  expect((await failed.get(config.id))?.error?.message).not.toContain("secret-token")
  await failed.close()
  await failed.close()
})

test("stops retrying after the bounded connection budget", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new Error("permanent network failure")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)
  await registry.connect(config.id)
  await Bun.sleep(4500)

  await expect(registry.get(config.id)).resolves.toMatchObject({ status: "failed" })
  expect(calls).toBe(4)
  expect((await registry.get(config.id))?.retryAttempt).toBeUndefined()
  expect((await registry.get(config.id))?.nextRetryAt).toBeUndefined()
  await registry.close()
})

test("retries an initial connection failure and resets the retry snapshot after recovery", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        if (calls === 1) throw new Error("temporary network failure")
        return connection()
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  await expect(registry.connect(config.id)).resolves.toMatchObject({
    status: "retrying",
    retryAttempt: 1,
    nextRetryAt: expect.any(Number),
  })
  await Bun.sleep(400)

  await expect(registry.get(config.id)).resolves.toMatchObject({ status: "connected" })
  expect(calls).toBe(2)
  expect((await registry.get(config.id))?.retryAttempt).toBeUndefined()
  expect((await registry.get(config.id))?.nextRetryAt).toBeUndefined()
  await registry.close()
})

test("does not retry an OAuth-required connection", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new McpError("needs_auth", "授权需要用户操作")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "needs_auth" })
  await Bun.sleep(350)

  expect(calls).toBe(1)
  await registry.close()
})

test("does not retry a missing credential and exposes a safe credential state", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new McpError("credential_missing", "MCP 缺少凭证")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "credential_missing", error: { code: "credential_missing" } })
  await Bun.sleep(350)

  expect(calls).toBe(1)
  await registry.close()
})

test("does not retry an authentication failure", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new McpError("auth_failed", "MCP 认证失败")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "auth_failed", error: { code: "auth_failed" } })
  await Bun.sleep(350)

  expect(calls).toBe(1)
  await registry.close()
})

test("does not retry an invalid connection configuration", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new McpError("invalid_config", "MCP transport 配置无效")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)

  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "failed" })
  await Bun.sleep(350)

  expect(calls).toBe(1)
  await registry.close()
})

test("cancels an initial retry when the server is disconnected", async () => {
  let calls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        throw new Error("temporary network failure")
      },
    },
    autoConnect: false,
  })
  await registry.register(config)
  await expect(registry.connect(config.id)).resolves.toMatchObject({ status: "retrying" })
  await registry.disconnect(config.id)
  await Bun.sleep(400)

  expect(calls).toBe(1)
  expect((await registry.get(config.id))?.status).toBe("disabled")
  await registry.close()
})

test("reconnects once after an unexpected close and emits catalog changes", async () => {
  let calls = 0
  let onClose: (() => void) | undefined
  let onToolsChanged: (() => void) | undefined
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        return connection({
          onClose: (listener) => {
            onClose = listener
            return () => {}
          },
          onToolsChanged: (listener) => {
            onToolsChanged = listener
            return () => {}
          },
        })
      },
    },
    autoConnect: false,
  })
  let changes = 0
  const unsubscribe = registry.subscribeToolsChanged((serverID) => {
    if (serverID === config.id) changes += 1
  })
  await registry.register(config)
  await registry.connect(config.id)
  onToolsChanged?.()
  onClose?.()
  await Bun.sleep(600)

  expect(changes).toBe(3)
  expect(calls).toBe(2)
  unsubscribe()
  await registry.close()
})

test("emits a catalog change when the initial connection becomes available", async () => {
  let changes = 0
  const registry = createMcpRegistry({
    connector: { connect: async () => connection() },
    autoConnect: false,
  })
  const unsubscribe = registry.subscribeToolsChanged((serverID) => {
    if (serverID === config.id) changes += 1
  })

  await registry.register(config)
  await registry.connect(config.id)

  expect(changes).toBe(1)
  unsubscribe()
  await registry.close()
})

test("reconnects once when a tool call reports an expired MCP session", async () => {
  let calls = 0
  let toolCalls = 0
  const registry = createMcpRegistry({
    connector: {
      connect: async () => {
        calls += 1
        return connection({
          callTool: async () => {
            toolCalls += 1
            if (toolCalls === 1) throw new Error("MCP session expired")
            return { ok: true, output: "recovered" }
          },
        })
      },
    },
    autoConnect: false,
  })
  await registry.register(config)
  await registry.connect(config.id)

  await expect(registry.callTool({ serverID: config.id, toolName: "search", input: {} })).resolves.toEqual({
    ok: true,
    output: "recovered",
  })
  expect(calls).toBe(2)
})
