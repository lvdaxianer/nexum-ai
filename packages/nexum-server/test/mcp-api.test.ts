import { afterEach, expect, test } from "bun:test"
import { createMcpRegistry, type McpConnection, type McpOAuthAttempt, type McpOAuthControlPort, type McpServerConfigStore } from "@nexum/core"
import { createInMemoryMcpCredentialStore, createInMemoryMcpServerConfigStore } from "@nexum/persistence-memory"
import { createLocalRuntime } from "@nexum/application"
import { startNexumServer, type NexumServer } from "../src/index.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"

const servers: NexumServer[] = []
const directories: string[] = []

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop(true)))
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("waits for local MCP config restoration without waiting for remote initialize", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-server-mcp-start-"))
  directories.push(directory)
  const configs = createInMemoryMcpServerConfigStore()
  await configs.save({ id: "slow", name: "Slow MCP", url: "https://slow.example.test/mcp" })
  const delayedConfigs: McpServerConfigStore = {
    ...configs,
    async list() {
      await Bun.sleep(50)
      return configs.list()
    },
  }
  let release: (() => void) | undefined
  const pending = new Promise<McpConnection>((resolve) => {
    release = () => resolve(createConnection())
  })
  const runtime = createLocalRuntime({
    dataDirectory: join(directory, ".nexum"),
    mcpConfigStore: delayedConfigs,
    mcpConnector: { connect: async () => pending },
  })

  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)

  const response = await fetch(new URL("/api/experimental/nexum/mcp", server.url))
  expect(await response.json()).toMatchObject({ data: [{ id: "slow" }] })
  release?.()
})

test("persists MCP registration and removal through the runtime config store", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-server-mcp-store-"))
  directories.push(directory)
  const configs = createInMemoryMcpServerConfigStore()
  const runtime = createLocalRuntime({
    dataDirectory: join(directory, ".nexum"),
    mcpConfigStore: configs,
    mcpConnector: { connect: async () => createConnection() },
  })
  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)

  const addResponse = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "persisted", name: "Persisted MCP", url: "https://persisted.example.test/mcp" }),
  })
  const added = await configs.get("persisted")
  expect(addResponse.status).toBe(200)
  expect(added).toMatchObject({ id: "persisted", url: "https://persisted.example.test/mcp" })

  const removeResponse = await fetch(new URL("/api/experimental/nexum/mcp/persisted", server.url), { method: "DELETE" })
  expect(removeResponse.status).toBe(200)
  await expect(configs.get("persisted")).resolves.toBeUndefined()
  await runtime.close()
})

test("exposes only safe MCP credential status through the Runtime API", async () => {
  const credentials = createInMemoryMcpCredentialStore()
  const runtime = createLocalRuntime({
    mcpCredentialStore: credentials,
    mcpConnector: { connect: async () => createConnection() },
  })
  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)
  await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "credential-status", name: "Credential Status", url: "https://example.test/mcp", disabled: true }),
  })

  const response = await fetch(new URL("/api/experimental/nexum/mcp/credential-status/credential-status", server.url))
  const body = await response.text()
  expect(response.status).toBe(200)
  expect(body).toContain('"status":"missing"')
  expect(body).not.toContain("accessToken")
  expect(body).not.toContain("refreshToken")
  await runtime.close()
})

test("registers and controls a remote MCP server through the experimental API", async () => {
  const connection: McpConnection = {
    listTools: async () => [{ name: "search", description: "Search remote data", inputSchema: { type: "object" } }],
    listResources: async () => [{ uri: "resource://example", name: "Example", mimeType: "text/plain" }],
    listPrompts: async () => [{ name: "summarize", arguments: ["text"] }],
    callTool: async () => ({ ok: true, output: "done" }),
    close: async () => {},
  }
  const mcp = createMcpRegistry({
    autoConnect: false,
    connector: { connect: async () => connection },
  })
  const server = await startNexumServer({ port: 0, mcp })
  servers.push(server)

  const addResponse = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "remote-search", name: "Remote Search", url: "https://example.com/mcp" }),
  })
  const addBody = (await addResponse.json()) as { data: { id: string; status: string; url?: string } }
  const connectResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search/connect", server.url), {
    method: "POST",
  })
  const toolsResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search/tools", server.url))
  const resourcesResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search/resources", server.url))
  const promptsResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search/prompts", server.url))
  const capabilitiesResponse = await fetch(new URL("/api/nexum/capabilities", server.url))
  const capabilitiesBody = (await capabilitiesResponse.json()) as {
    data: { capabilities: Array<{ id: string; status: string }> }
  }
  const disconnectResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search/disconnect", server.url), {
    method: "POST",
  })
  const removeResponse = await fetch(new URL("/api/experimental/nexum/mcp/remote-search", server.url), { method: "DELETE" })

  expect(addResponse.status).toBe(200)
  expect(addBody.data).toMatchObject({ id: "remote-search", status: "pending", url: "https://example.com/mcp" })
  expect(connectResponse.status).toBe(200)
  expect((await toolsResponse.json()) as { data: unknown[] }).toMatchObject({ data: [{ name: "search" }] })
  expect((await resourcesResponse.json()) as { data: unknown[] }).toMatchObject({ data: [{ uri: "resource://example" }] })
  expect((await promptsResponse.json()) as { data: unknown[] }).toMatchObject({ data: [{ name: "summarize" }] })
  expect(capabilitiesBody.data.capabilities.find((capability) => capability.id === "mcp")).toMatchObject({ status: "enabled" })
  expect(disconnectResponse.status).toBe(200)
  expect(await removeResponse.json()).toMatchObject({ data: { id: "remote-search", deleted: true } })
})

test("registers a local stdio MCP server through the experimental API", async () => {
  const mcp = createMcpRegistry({ autoConnect: false, connector: { connect: async () => createConnection() } })
  const server = await startNexumServer({ port: 0, mcp })
  servers.push(server)

  const response = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "local-stdio",
      name: "Local Stdio",
      transport: "stdio",
      command: process.execPath,
      args: ["server.mjs", "--fixture"],
      cwd: process.cwd(),
      env: { MCP_FIXTURE: "1" },
    }),
  })
  const body = (await response.json()) as { data: { id: string; transport?: string; url?: string } }

  expect(response.status).toBe(200)
  expect(body.data).toMatchObject({ id: "local-stdio", transport: "stdio" })
  expect(body.data.url).toBeUndefined()
})

test("keeps global and session MCP registrations in one scoped runtime registry", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-server-mcp-scope-"))
  directories.push(directory)
  const configs = createInMemoryMcpServerConfigStore()
  const runtime = createLocalRuntime({
    dataDirectory: join(directory, ".nexum"),
    mcpConfigStore: configs,
    mcpConnector: { connect: async () => createConnection() },
  })
  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)

  const globalResponse = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "shared", name: "Global MCP", url: "https://global.example.test/mcp", disabled: true }),
  })
  const sessionResponse = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "shared",
      name: "Session MCP",
      transport: "stdio",
      command: "bun",
      args: ["session-server.ts"],
      disabled: true,
      scope: { kind: "session", sessionID: "session-a" },
    }),
  })
  const globalListResponse = await fetch(new URL("/api/experimental/nexum/mcp?sessionID=session-b", server.url))
  const sessionListResponse = await fetch(new URL("/api/experimental/nexum/mcp?sessionID=session-a", server.url))
  const removeSessionResponse = await fetch(new URL("/api/experimental/nexum/mcp/shared?sessionID=session-a", server.url), { method: "DELETE" })
  const remainingSessionListResponse = await fetch(new URL("/api/experimental/nexum/mcp?sessionID=session-a", server.url))

  expect(globalResponse.status).toBe(200)
  expect(sessionResponse.status).toBe(200)
  expect(await globalListResponse.json()).toMatchObject({ data: [{ id: "shared", scope: { kind: "global" } }] })
  expect(await sessionListResponse.json()).toMatchObject({
    data: [
      { id: "shared", scope: { kind: "global" } },
      { id: "shared", scope: { kind: "session", sessionID: "session-a" } },
    ],
  })
  expect(removeSessionResponse.status).toBe(200)
  expect(await remainingSessionListResponse.json()).toMatchObject({ data: [{ id: "shared", scope: { kind: "global" } }] })
  await expect(configs.get("shared")).resolves.toMatchObject({ scope: { kind: "global" } })
})

test("updates Global and Session MCP disabled state through the HTTP API", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-server-mcp-disable-"))
  directories.push(directory)
  const configs = createInMemoryMcpServerConfigStore()
  const runtime = createLocalRuntime({
    dataDirectory: join(directory, ".nexum"),
    mcpConfigStore: configs,
    mcpConnector: { connect: async () => createConnection() },
  })
  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)

  await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "shared", name: "Global MCP", url: "https://global.example.test/mcp", disabled: true }),
  })
  await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "shared",
      name: "Session MCP",
      transport: "stdio",
      command: "bun",
      args: ["session-server.ts"],
      disabled: true,
      scope: { kind: "session", sessionID: "session-a" },
    }),
  })

  const globalResponse = await fetch(new URL("/api/experimental/nexum/mcp/shared", server.url), {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ disabled: false }),
  })
  const sessionResponse = await fetch(new URL("/api/experimental/nexum/mcp/shared?sessionID=session-a", server.url), {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ disabled: false }),
  })
  const globalDisabledResponse = await fetch(new URL("/api/experimental/nexum/mcp/shared", server.url), {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ disabled: true }),
  })

  expect(globalResponse.status).toBe(200)
  expect(sessionResponse.status).toBe(200)
  expect(globalDisabledResponse.status).toBe(200)
  expect(await globalDisabledResponse.json()).toMatchObject({ data: { id: "shared", status: "disabled", scope: { kind: "global" } } })
  await expect(configs.get("shared")).resolves.toMatchObject({ disabled: true, scope: { kind: "global" } })
  await expect(runtime.mcp?.listServers({ sessionID: "session-a" })).resolves.toMatchObject([
    { id: "shared", scope: { kind: "global" }, status: "disabled" },
    { id: "shared", scope: { kind: "session", sessionID: "session-a" }, status: "connected" },
  ])
  await runtime.close()
})

test("rejects malformed local stdio MCP registrations", async () => {
  const mcp = createMcpRegistry({ autoConnect: false, connector: { connect: async () => createConnection() } })
  const server = await startNexumServer({ port: 0, mcp })
  servers.push(server)

  const missingCommand = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "missing-command", name: "Missing Command", transport: "stdio", args: [] }),
  })
  const mixedTransport = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "mixed-transport",
      name: "Mixed Transport",
      transport: "stdio",
      command: process.execPath,
      args: [],
      url: "https://example.com/mcp",
    }),
  })

  expect(missingCommand.status).toBe(400)
  expect(mixedTransport.status).toBe(400)
})

test("does not expose MCP configuration headers through the public server view", async () => {
  const mcp = createMcpRegistry({ autoConnect: false, connector: { connect: async () => { throw new Error("unused") } } })
  const server = await startNexumServer({ port: 0, mcp })
  servers.push(server)

  const response = await fetch(new URL("/api/experimental/nexum/mcp", server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "header-test",
      name: "Header Test",
      url: "https://example.com/mcp",
      headers: { authorization: "Bearer secret" },
    }),
  })

  const body = await response.text()
  expect(response.status).toBe(400)
  expect(body).not.toContain("Bearer secret")
})

test("exposes OAuth authorization attempts without returning credentials", async () => {
  const mcp = createMcpRegistry({ autoConnect: false, connector: { connect: async () => { throw new Error("unused") } } })
  await mcp.register({ id: "oauth-server", name: "OAuth Server", url: "https://oauth.example.com/mcp" })
  let attempt: McpOAuthAttempt = {
    id: "attempt-1",
    serverID: "oauth-server",
    status: "awaiting_user",
    authorizationUrl: "https://issuer.example.com/authorize?state=state-1",
    redirectUrl: "http://127.0.0.1:43123/oauth/callback",
    expiresAt: Date.now() + 60_000,
  }
  const oauth: McpOAuthControlPort = {
    async start() {
      return attempt
    },
    async status() {
      return attempt
    },
    async complete(_attemptID, redirectUrl) {
      expect(redirectUrl).toContain("code=code-1")
      attempt = { ...attempt, status: "authorized", authorizationUrl: undefined }
      return attempt
    },
    async cancel() {
      attempt = { ...attempt, status: "cancelled", authorizationUrl: undefined }
      return attempt
    },
  }
  const server = await startNexumServer({ port: 0, mcp, mcpOAuth: oauth })
  servers.push(server)

  const startResponse = await fetch(new URL("/api/experimental/nexum/mcp/oauth-server/oauth/authorize", server.url), {
    method: "POST",
    body: "{}",
  })
  const started = (await startResponse.json()) as { data: McpOAuthAttempt }
  const statusResponse = await fetch(new URL(`/api/experimental/nexum/mcp/oauth/${started.data.id}`, server.url))
  const completeResponse = await fetch(new URL(`/api/experimental/nexum/mcp/oauth/${started.data.id}/complete`, server.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ redirectUrl: "http://127.0.0.1:43123/oauth/callback?code=code-1&state=state-1" }),
  })

  expect(startResponse.status).toBe(200)
  expect(started.data).toMatchObject({ status: "awaiting_user", serverID: "oauth-server" })
  expect(JSON.stringify(started)).not.toContain("token")
  expect(statusResponse.status).toBe(200)
  expect(completeResponse.status).toBe(200)
  expect(await completeResponse.json()).toMatchObject({ data: { status: "authorized" } })
})

function createConnection(): McpConnection {
  return {
    listTools: async () => [],
    listResources: async () => [],
    listPrompts: async () => [],
    callTool: async () => ({ ok: true, output: "ok" }),
    close: async () => {},
  }
}
