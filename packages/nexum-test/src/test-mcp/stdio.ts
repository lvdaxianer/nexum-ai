import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js"
import { z } from "zod"
import type { ToolResult } from "@nexum/core"
import { createTestMcpFixture, parseTestMcpScenario, type TestMcpFixture } from "./index.ts"

const SERVER_INFO = { name: "nexum-test-mcp", version: "0.0.1" }

/**
 * 启动使用官方 MCP SDK 的 stdio 测试 Server。
 *
 * @returns MCP Server 连接完成后的 Promise。
 */
export async function startTestMcpStdio(): Promise<void> {
  const server = createTestMcpServer(createTestMcpFixture({ scenario: parseTestMcpScenario(process.env.NEXUM_TEST_MCP_SCENARIO) }))
  const transport = new StdioServerTransport()
  transport.onclose = () => {
    void server.close()
  }
  await server.connect(transport)
}

export function createTestMcpServer(fixture = createTestMcpFixture()): McpServer {
  const server = new McpServer(SERVER_INFO)
  registerTools(server, fixture)
  registerResources(server, fixture)
  registerPrompts(server)
  return server
}

function registerTools(server: McpServer, fixture: TestMcpFixture): void {
  server.registerTool("search_documents", {
    description: "按关键词、分类和分页查询测试文档与记录。",
    inputSchema: {
      query: z.string(),
      category: z.enum(["architecture", "api", "testing"]).optional(),
      limit: z.number().int().min(1).max(20).optional(),
      cursor: z.string().optional(),
      includeContent: z.boolean().optional(),
    },
  }, (input) => callFixtureTool(fixture, "search_documents", input))
  server.registerTool("get_document", {
    description: "读取一份测试文档或记录。",
    inputSchema: { documentID: z.string(), section: z.string().optional() },
  }, (input) => callFixtureTool(fixture, "get_document", input))
  server.registerTool("calculate_metrics", {
    description: "根据项目和时间范围生成确定性的指标。",
    inputSchema: { projectID: z.string(), from: z.string(), to: z.string(), groupBy: z.enum(["day", "category", "status"]) },
  }, (input) => callFixtureTool(fixture, "calculate_metrics", input))
  server.registerTool("create_test_record", {
    description: "创建一条可被后续搜索读取的测试记录。",
    inputSchema: { title: z.string(), category: z.string(), tags: z.array(z.string()), metadata: z.record(z.string(), z.string()).optional() },
  }, (input) => callFixtureTool(fixture, "create_test_record", input))
  server.registerTool("slow_operation", {
    description: "执行可配置延迟的测试操作。",
    inputSchema: { task: z.string(), delayMs: z.number().int().optional() },
  }, (input, extra) => callFixtureTool(fixture, "slow_operation", input, extra.signal))
  server.registerTool("flaky_operation", {
    description: "模拟前 N 次失败后恢复的操作。",
    inputSchema: { operationID: z.string(), failUntilAttempt: z.number().int().optional() },
  }, (input) => callFixtureTool(fixture, "flaky_operation", input))
  server.registerTool("fail_operation", {
    description: "稳定返回 MCP Tool error。",
    inputSchema: { code: z.string().optional(), message: z.string().optional() },
  }, (input) => callFixtureTool(fixture, "fail_operation", input))
}

function registerResources(server: McpServer, fixture: TestMcpFixture): void {
  server.registerResource("test-catalog", "test://catalog", { description: "测试 MCP 的工具和数据目录。", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, text: JSON.stringify({ tools: await fixture.connection.listTools() }) }],
  }))
  server.registerResource("weekly-report", "test://reports/weekly", { description: "确定性的周报数据。", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, text: JSON.stringify({ projectID: "nexum", completed: 42, successRate: 0.93, trend: [5, 6, 8, 7, 9, 7] }) }],
  }))
  server.registerResource("test-record", new ResourceTemplate("test://records/{id}", { list: undefined }), { description: "按 ID 读取测试记录。", mimeType: "application/json" }, async (uri, variables) => {
    const id = variables.id
    const result = await fixture.connection.callTool({ serverID: "test-mcp", toolName: "get_document", input: { documentID: id } })
    return { contents: [{ uri: uri.href, text: result.output }] }
  })
}

function registerPrompts(server: McpServer): void {
  server.registerPrompt("summarize_document", {
    description: "生成文档摘要提示词。",
    argsSchema: { documentID: z.string(), style: z.string() },
  }, ({ documentID, style }) => promptResult(`请用 ${style} 风格总结文档 ${documentID}，列出关键结论和待办事项。`))
  server.registerPrompt("investigate_issue", {
    description: "生成问题排查提示词。",
    argsSchema: { issueID: z.string(), severity: z.string() },
  }, ({ issueID, severity }) => promptResult(`请排查问题 ${issueID}，当前严重级别为 ${severity}，输出复现步骤、证据和修复建议。`))
  server.registerPrompt("generate_weekly_report", {
    description: "生成周报提示词。",
    argsSchema: { projectID: z.string(), week: z.string() },
  }, ({ projectID, week }) => promptResult(`请为项目 ${projectID} 生成 ${week} 周报，包含完成项、风险和下周计划。`))
}

function callFixtureTool(fixture: TestMcpFixture, toolName: string, input: object, signal?: AbortSignal): Promise<CallToolResult> {
  return callFixtureToolAsync(fixture, toolName, input, signal)
}

async function callFixtureToolAsync(fixture: TestMcpFixture, toolName: string, input: object, signal?: AbortSignal): Promise<CallToolResult> {
  const result = await fixture.connection.callTool({ serverID: "test-mcp", toolName, input: Object.fromEntries(Object.entries(input)), ...(signal ? { signal } : {}) })
  return toSdkResult(result)
}

function toSdkResult(result: ToolResult): CallToolResult {
  const envelope = JSON.parse(result.output) as Record<string, unknown>
  const structuredContent = isRecord(envelope.structuredContent) ? envelope.structuredContent : undefined
  return {
    content: [{ type: "text" as const, text: result.output }],
    ...(structuredContent ? { structuredContent } : {}),
    ...(result.ok ? {} : { isError: true }),
  }
}

function promptResult(text: string): { messages: Array<{ role: "user"; content: { type: "text"; text: string } }> } {
  return { messages: [{ role: "user", content: { type: "text", text } }] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

if (import.meta.main) await startTestMcpStdio()
