import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { Nexum } from "@nexum/client"
import { createLocalRuntime } from "@nexum/application"
import { createInMemoryMcpServerConfigStore } from "@nexum/persistence-memory"
import { startNexumServer } from "@nexum/server"
import type { McpConnection } from "@nexum/core"
import { mergeMcpServers, summarizeMcpServers } from "../src/mcp-state.ts"

const servers: Array<{ stop(force?: boolean): Promise<void> }> = []
const directories: string[] = []

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop(true)))
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

test("shares scoped Runtime MCP state across HTTP Client and Web state", async () => {
  const directory = await mkdtemp(join(tmpdir(), "nexum-mcp-runtime-integration-"))
  directories.push(directory)
  const runtime = createLocalRuntime({
    dataDirectory: join(directory, ".nexum"),
    mcpConfigStore: createInMemoryMcpServerConfigStore(),
    mcpConnector: { connect: async () => createConnection() },
  })
  const session = await runtime.sessions.create({ directory })
  const server = await startNexumServer({ port: 0, runtime })
  servers.push(server)
  const client = Nexum.make({ baseUrl: server.url.toString() })
  const scope = { kind: "session" as const, sessionID: session.sessionID }

  await client.experimental.nexum.mcp.add({ id: "remote-global", name: "Remote Global", url: "https://remote.example.test/mcp" })
  await client.experimental.nexum.mcp.add({
    id: "stdio-global",
    name: "Stdio Global",
    transport: "stdio",
    command: process.execPath,
    args: ["--version"],
  })
  await client.experimental.nexum.mcp.add({
    id: "stdio-session",
    name: "Stdio Session",
    transport: "stdio",
    command: process.execPath,
    args: ["--version"],
    scope,
  })

  const all = (await client.experimental.nexum.mcp.list()).data
  const sessionView = (await client.experimental.nexum.mcp.list({ scope })).data
  const webSnapshot = mergeMcpServers([], sessionView)
  const webSummary = summarizeMcpServers(webSnapshot)
  const tools = (await client.experimental.nexum.mcp.tools({ id: "remote-global" })).data

  expect(all.map((server) => `${server.scope?.kind ?? "global"}:${server.id}`)).toEqual([
    "global:remote-global",
    "global:stdio-global",
    "session:stdio-session",
  ])
  expect(sessionView).toHaveLength(3)
  expect(webSummary).toMatchObject({ total: 3, global: 2, session: 1 })
  expect(webSnapshot.find((server) => server.id === "stdio-global")).toMatchObject({ transport: "stdio" })
  expect(tools).toMatchObject([{ name: "search" }])

  await runtime.sessions.delete(session.sessionID)
  const afterDelete = (await client.experimental.nexum.mcp.list()).data
  expect(afterDelete.map((server) => server.id)).toEqual(["remote-global", "stdio-global"])
})

function createConnection(): McpConnection {
  return {
    listTools: async () => [{ name: "search", description: "Search", inputSchema: { type: "object" } }],
    listResources: async () => [],
    listPrompts: async () => [],
    callTool: async () => ({ ok: true, output: "ok" }),
    close: async () => {},
  }
}
