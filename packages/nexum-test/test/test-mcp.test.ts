import { expect, test } from "bun:test"
import { createSqliteRuntime } from "@nexum/application"
import { createMcpRegistry } from "@nexum/core"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createTestMcpFixture, createTestMcpStdioConfig, parseTestMcpScenario } from "../src/test-mcp/index.ts"

test("returns parameterized search results with structured content", async () => {
  const fixture = createTestMcpFixture()

  const result = await fixture.connection.callTool({
    serverID: "test-mcp",
    toolName: "search_documents",
    input: { query: "retry", category: "architecture", limit: 1, includeContent: true },
  })
  const output = JSON.parse(result.output) as { structuredContent: { items: Array<{ category: string; content: string }>; nextCursor: string | null } }

  expect(result.ok).toBe(true)
  expect(output.structuredContent.items).toHaveLength(1)
  expect(output.structuredContent.items[0]).toMatchObject({ category: "architecture" })
  expect(output.structuredContent.items[0]?.content).toContain("retry")
  expect(output.structuredContent.nextCursor).toBe("documents:1")
  expect(fixture.controller.calls()).toHaveLength(1)
})

test("created records are returned by later parameterized searches", async () => {
  const fixture = createTestMcpFixture()

  const created = await fixture.connection.callTool({
    serverID: "test-mcp",
    toolName: "create_test_record",
    input: { title: "Retry budget", category: "testing", tags: ["mcp", "retry"], metadata: { priority: "high" } },
  })
  const record = JSON.parse(created.output) as { structuredContent: { id: string } }
  const searched = await fixture.connection.callTool({
    serverID: "test-mcp",
    toolName: "search_documents",
    input: { query: "Retry budget", category: "testing", includeContent: false },
  })
  const output = JSON.parse(searched.output) as { structuredContent: { items: Array<{ id: string; tags: string[]; metadata: Record<string, string> }> } }

  expect(created.ok).toBe(true)
  expect(record.structuredContent.id).toBe("record-001")
  expect(output.structuredContent.items).toEqual([
    { id: "record-001", tags: ["mcp", "retry"], metadata: { priority: "high" } },
  ])
})

test("uses the cursor parameter to return the next search page", async () => {
  const fixture = createTestMcpFixture()

  const result = await fixture.connection.callTool({
    serverID: "test-mcp",
    toolName: "search_documents",
    input: { query: "retry", limit: 1, cursor: "documents:1" },
  })
  const output = JSON.parse(result.output) as { structuredContent: { items: Array<{ id: string }>; nextCursor: string | null } }

  expect(output.structuredContent.items).toEqual([{ id: "doc-mcp-lifecycle", title: "MCP Lifecycle", category: "architecture", summary: "说明 MCP 注册、连接、发现和失败恢复。", score: 0.88 }])
  expect(output.structuredContent.nextCursor).toBeNull()
})

test("rejects invalid tool arguments with a stable error result", async () => {
  const fixture = createTestMcpFixture()

  const result = await fixture.connection.callTool({
    serverID: "test-mcp",
    toolName: "calculate_metrics",
    input: { projectID: "nexum", from: "2026-01-01", groupBy: "hour" },
  })

  expect(result).toMatchObject({ ok: false, errorCode: "invalid_input", status: "failed" })
  expect(JSON.parse(result.output)).toMatchObject({ isError: true, code: "invalid_input" })
})

test("exposes rich tools, resources and prompts with argument schemas", async () => {
  const fixture = createTestMcpFixture()

  const [tools, resources, prompts] = await Promise.all([
    fixture.connection.listTools(),
    fixture.connection.listResources(),
    fixture.connection.listPrompts(),
  ])

  expect(tools.map((tool) => tool.name)).toEqual([
    "search_documents",
    "get_document",
    "calculate_metrics",
    "create_test_record",
    "slow_operation",
    "flaky_operation",
    "fail_operation",
  ])
  expect(tools.find((tool) => tool.name === "search_documents")?.inputSchema).toMatchObject({
    required: ["query"],
  })
  expect(resources.map((resource) => resource.uri)).toEqual([
    "test://catalog",
    "test://reports/weekly",
    "test://records/{id}",
  ])
  expect(prompts.find((prompt) => prompt.name === "summarize_document")?.arguments).toEqual(["documentID", "style"])
})

test("exposes the fixture as a network-free connector for Registry injection", async () => {
  const fixture = createTestMcpFixture()
  const registry = createMcpRegistry({ connector: fixture.connector, autoConnect: false })

  await registry.register({ id: "test-mcp", name: "Test MCP", url: "http://test-mcp.local/mcp" })
  await registry.connect("test-mcp")
  const tools = await registry.listTools("test-mcp")

  expect(tools.map((tool) => tool.name)).toContain("search_documents")
  await registry.close()
})

test("covers error, flaky recovery, cancellation and authorization scenarios", async () => {
  const errorFixture = createTestMcpFixture({ scenario: "error" })
  const error = await errorFixture.connection.callTool({ serverID: "test-mcp", toolName: "search_documents", input: { query: "retry" } })
  expect(error).toMatchObject({ ok: false, errorCode: "tool_failed" })

  const flakyFixture = createTestMcpFixture({ scenario: "flaky" })
  const attempts = await Promise.all([
    flakyFixture.connection.callTool({ serverID: "test-mcp", toolName: "flaky_operation", input: { operationID: "sync", failUntilAttempt: 2 } }),
    flakyFixture.connection.callTool({ serverID: "test-mcp", toolName: "flaky_operation", input: { operationID: "sync", failUntilAttempt: 2 } }),
    flakyFixture.connection.callTool({ serverID: "test-mcp", toolName: "flaky_operation", input: { operationID: "sync", failUntilAttempt: 2 } }),
  ])
  expect(attempts.map((attempt) => attempt.ok)).toEqual([false, false, true])
  expect(JSON.parse(attempts[2]?.output ?? "{}")).toMatchObject({ structuredContent: { attempt: 3 } })

  const slowFixture = createTestMcpFixture({ scenario: "slow" })
  const abortController = new AbortController()
  const pending = slowFixture.connection.callTool({ serverID: "test-mcp", toolName: "search_documents", input: { query: "retry" }, signal: abortController.signal })
  abortController.abort()
  expect(await pending).toMatchObject({ ok: false, status: "cancelled", errorCode: "cancelled" })

  const authFixture = createTestMcpFixture({ scenario: "needs-auth" })
  await expect(authFixture.connector.connect({ id: "test-mcp", name: "Test MCP", url: "http://test-mcp.local/mcp" }, new AbortController().signal)).rejects.toMatchObject({ code: "needs_auth" })
})

test("parses scenarios and creates an injectable stdio config", () => {
  expect(parseTestMcpScenario(undefined)).toBe("normal")
  expect(parseTestMcpScenario("flaky")).toBe("flaky")
  expect(parseTestMcpScenario("unknown")).toBe("normal")
  expect(createTestMcpStdioConfig({ cwd: "/tmp/test-mcp", scenario: "slow" })).toMatchObject({
    id: "test-mcp",
    transport: "stdio",
    cwd: "/tmp/test-mcp",
    env: { NEXUM_TEST_MCP_SCENARIO: "slow" },
  })
})

test("injects the stdio fixture into a real application runtime", async () => {
  const dataDirectory = await mkdtemp(join(tmpdir(), "nexum-test-mcp-"))
  const runtime = await createSqliteRuntime({
    databasePath: join(dataDirectory, "nexum.db"),
    mcpServers: [createTestMcpStdioConfig()],
  })

  try {
    if (!runtime.mcp || !runtime.mcpReady) throw new Error("Runtime MCP 未初始化")
    await runtime.mcpReady
    await Bun.sleep(100)
    const servers = await runtime.mcp.listServers()
    const tools = await runtime.mcp.listTools("test-mcp")
    const result = await runtime.mcp.callTool({
      serverID: "test-mcp",
      toolName: "calculate_metrics",
      input: { projectID: "nexum", from: "2026-01-01", to: "2026-01-07", groupBy: "day" },
    })

    expect(servers).toMatchObject([{ id: "test-mcp", transport: "stdio", status: "connected" }])
    expect(tools.map((tool) => tool.name)).toContain("calculate_metrics")
    expect(result.ok).toBe(true)
    expect(result.output).toContain('"projectID":"nexum"')
    expect(result.output).toContain('"groupBy":"day"')
  } finally {
    await runtime.close()
    await rm(dataDirectory, { recursive: true, force: true })
  }
})
