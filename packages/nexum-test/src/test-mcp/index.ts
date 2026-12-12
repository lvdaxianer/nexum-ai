import { McpError, type McpConnection, type McpConnector, type McpPrompt, type McpResource, type McpTool, type McpToolCall, type ToolResult } from "@nexum/core"

const TEST_MCP_ID = "test-mcp"
const DEFAULT_LIMIT = 10
const MAX_LIMIT = 20

export type TestMcpScenarioName = "normal" | "slow" | "flaky" | "error" | "needs-auth"

export interface TestMcpCall {
  readonly method: "tools/call"
  readonly toolName: string
  readonly input: Record<string, unknown>
  readonly outcome: "success" | "error" | "cancelled"
}

export interface TestMcpController {
  readonly calls: () => readonly TestMcpCall[]
  readonly attempts: (operationID: string) => number
  readonly reset: () => void
  readonly setScenario: (scenario: TestMcpScenarioName) => void
}

export interface TestMcpFixture {
  readonly connection: McpConnection
  readonly connector: McpConnector
  readonly controller: TestMcpController
}

export interface TestMcpFixtureOptions {
  readonly scenario?: TestMcpScenarioName
}

export function parseTestMcpScenario(value: string | undefined): TestMcpScenarioName {
  if (value === undefined || value === "") return "normal"
  if (value === "normal" || value === "slow" || value === "flaky" || value === "error" || value === "needs-auth") return value
  return "normal"
}

export function createTestMcpStdioConfig(options: { readonly cwd?: string; readonly scenario?: TestMcpScenarioName } = {}) {
  return {
    id: TEST_MCP_ID,
    name: "Test MCP",
    transport: "stdio" as const,
    command: process.execPath,
    args: [`${import.meta.dir}/stdio.ts`],
    ...(options.cwd ? { cwd: options.cwd } : {}),
    env: { NEXUM_TEST_MCP_SCENARIO: options.scenario ?? "normal" },
  }
}

interface TestDocument {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly summary: string
  readonly content: string
  readonly tags: readonly string[]
  readonly score: number
}

interface TestRecord {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly tags: readonly string[]
  readonly metadata: Readonly<Record<string, string>>
}

interface FixtureState {
  scenario: TestMcpScenarioName
  calls: TestMcpCall[]
  records: TestRecord[]
  nextRecordNumber: number
  attempts: Map<string, number>
}

interface SuccessEnvelope {
  readonly content: readonly [{ readonly type: "text"; readonly text: string }]
  readonly structuredContent: Record<string, unknown>
  readonly isError: false
}

interface ErrorEnvelope {
  readonly content: readonly [{ readonly type: "text"; readonly text: string }]
  readonly isError: true
  readonly code: "invalid_input" | "tool_failed"
  readonly message: string
}

const BASE_DOCUMENTS: readonly TestDocument[] = [
  {
    id: "doc-session-recovery",
    title: "Session Recovery Design",
    category: "architecture",
    summary: "说明 Session 执行恢复、重试和执行声明。",
    content: "Session recovery keeps retry ownership explicit and records each retry boundary.",
    tags: ["session", "retry", "recovery"],
    score: 0.96,
  },
  {
    id: "doc-mcp-lifecycle",
    title: "MCP Lifecycle",
    category: "architecture",
    summary: "说明 MCP 注册、连接、发现和失败恢复。",
    content: "MCP lifecycle covers registration, discovery, retry, authorization and cleanup.",
    tags: ["mcp", "retry", "lifecycle"],
    score: 0.88,
  },
  {
    id: "doc-test-contracts",
    title: "Testing Contracts",
    category: "testing",
    summary: "说明如何用参数化 fixture 验证工具契约。",
    content: "Parameterized fixtures make tool inputs, outputs and errors observable.",
    tags: ["testing", "fixture", "contract"],
    score: 0.84,
  },
]

const TEST_TOOLS: readonly McpTool[] = [
  tool("search_documents", "按关键词、分类和分页查询测试文档与记录。", {
    query: { type: "string" },
    category: { type: "string", enum: ["architecture", "api", "testing"] },
    limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT },
    cursor: { type: "string" },
    includeContent: { type: "boolean" },
  }, ["query"]),
  tool("get_document", "读取一份测试文档或记录。", {
    documentID: { type: "string" },
    section: { type: "string" },
  }, ["documentID"]),
  tool("calculate_metrics", "根据项目和时间范围生成确定性的指标。", {
    projectID: { type: "string" },
    from: { type: "string" },
    to: { type: "string" },
    groupBy: { type: "string", enum: ["day", "category", "status"] },
  }, ["projectID", "from", "to", "groupBy"]),
  tool("create_test_record", "创建一条可被后续搜索读取的测试记录。", {
    title: { type: "string" },
    category: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
    metadata: { type: "object" },
  }, ["title", "category", "tags"]),
  tool("slow_operation", "执行可配置延迟的测试操作。", { task: { type: "string" }, delayMs: { type: "integer" } }, ["task"]),
  tool("flaky_operation", "模拟前 N 次失败后恢复的操作。", { operationID: { type: "string" }, failUntilAttempt: { type: "integer" } }, ["operationID"]),
  tool("fail_operation", "稳定返回 MCP Tool error。", { code: { type: "string" }, message: { type: "string" } }, []),
]

const TEST_RESOURCES: readonly McpResource[] = [
  { uri: "test://catalog", name: "Test Catalog", description: "测试 MCP 的工具和数据目录。", mimeType: "application/json" },
  { uri: "test://reports/weekly", name: "Weekly Report", description: "确定性的周报数据。", mimeType: "application/json" },
  { uri: "test://records/{id}", name: "Test Record", description: "按 ID 读取测试记录。", mimeType: "application/json" },
]

const TEST_PROMPTS: readonly McpPrompt[] = [
  { name: "summarize_document", description: "生成文档摘要提示词。", arguments: ["documentID", "style"] },
  { name: "investigate_issue", description: "生成问题排查提示词。", arguments: ["issueID", "severity"] },
  { name: "generate_weekly_report", description: "生成周报提示词。", arguments: ["projectID", "week"] },
]

/**
 * 创建共享场景引擎的进程内测试 MCP。
 *
 * @param options 场景初始配置。
 * @returns 测试连接和仅供测试使用的控制器。
 */
export function createTestMcpFixture(options: TestMcpFixtureOptions = {}): TestMcpFixture {
  const state: FixtureState = {
    scenario: options.scenario ?? "normal",
    calls: [],
    records: [],
    nextRecordNumber: 1,
    attempts: new Map(),
  }
  const connection = createConnection(state)
  const connector = createConnector(connection, state)
  const controller = createController(state)
  return { connection, connector, controller }
}

function createConnection(state: FixtureState): McpConnection {
  return {
    listTools: async () => TEST_TOOLS,
    listResources: async () => TEST_RESOURCES,
    listPrompts: async () => TEST_PROMPTS,
    callTool: (input) => callTool(state, input),
    close: async () => undefined,
  }
}

function createConnector(connection: McpConnection, state: FixtureState): McpConnector {
  return {
    async connect(config, signal) {
      if (config.id !== TEST_MCP_ID) throw new McpError("server_not_found", `测试 MCP 不支持 Server: ${config.id}`)
      if (signal.aborted) throw new McpError("connection_failed", "测试 MCP 连接已取消")
      if (state.scenario === "needs-auth") throw new McpError("needs_auth", "测试 MCP 需要授权")
      return connection
    },
  }
}

function createController(state: FixtureState): TestMcpController {
  return {
    calls: () => state.calls.map((call) => ({ ...call, input: { ...call.input } })),
    attempts: (operationID) => state.attempts.get(operationID) ?? 0,
    reset: () => resetState(state),
    setScenario: (scenario) => {
      state.scenario = scenario
    },
  }
}

async function callTool(state: FixtureState, input: McpToolCall): Promise<ToolResult> {
  const call = recordCall(state, input)
  const validation = validateCall(input)
  if (validation) return finishCall(state, call, validation)
  if (state.scenario === "needs-auth") return finishCall(state, call, errorResult("tool_failed", "测试 MCP 需要授权"))
  if (state.scenario === "error") return finishCall(state, call, errorResult("tool_failed", "测试 MCP 场景主动失败"))
  if (state.scenario === "slow") {
    const delayed = await scenarioDelay(input.signal)
    if (delayed) return finishCall(state, call, delayed)
  }
  const result = await dispatchTool(state, input.toolName, input.input, input.signal)
  return finishCall(state, call, result)
}

function recordCall(state: FixtureState, input: McpToolCall): TestMcpCall {
  const call: TestMcpCall = { method: "tools/call", toolName: input.toolName, input: { ...input.input }, outcome: "success" }
  state.calls.push(call)
  return call
}

function validateCall(input: McpToolCall): ToolResult | undefined {
  if (input.serverID !== TEST_MCP_ID) return errorResult("invalid_input", "MCP Server 不存在")
  if (!TEST_TOOLS.some((tool) => tool.name === input.toolName)) return errorResult("invalid_input", `未知测试工具: ${input.toolName}`)
  return undefined
}

async function dispatchTool(state: FixtureState, toolName: string, input: Record<string, unknown>, signal?: AbortSignal): Promise<ToolResult> {
  if (toolName === "search_documents") return searchDocuments(state, input)
  if (toolName === "get_document") return getDocument(state, input)
  if (toolName === "calculate_metrics") return calculateMetrics(input)
  if (toolName === "create_test_record") return createTestRecord(state, input)
  if (toolName === "slow_operation") return slowOperation(input, signal)
  if (toolName === "flaky_operation") return flakyOperation(state, input)
  return failOperation(input)
}

function finishCall(state: FixtureState, call: TestMcpCall, result: ToolResult): ToolResult {
  const outcome = result.status === "cancelled" ? "cancelled" : result.ok ? "success" : "error"
  const callIndex = state.calls.indexOf(call)
  if (callIndex >= 0) state.calls[callIndex] = { ...call, outcome }
  return result
}

function searchDocuments(state: FixtureState, input: Record<string, unknown>): ToolResult {
  const query = readRequiredString(input, "query")
  if (!query.ok) return query.error
  const category = readOptionalString(input, "category")
  const limit = readLimit(input.limit)
  if (!limit.ok) return limit.error
  const includeContent = readOptionalBoolean(input, "includeContent") ?? false
  const matches = [...BASE_DOCUMENTS.filter((document) => matchesDocument(document, query.value, category)), ...state.records.filter((record) => matchesRecord(record, query.value, category))]
  const offset = readCursor(input.cursor)
  const items = matches.slice(offset, offset + limit.value).map((item) => toSearchItem(item, includeContent))
  const nextOffset = offset + limit.value
  return successResult(`找到 ${matches.length} 条匹配记录`, { items, total: matches.length, nextCursor: nextOffset < matches.length ? `documents:${nextOffset}` : null })
}

function getDocument(state: FixtureState, input: Record<string, unknown>): ToolResult {
  const documentID = readRequiredString(input, "documentID")
  if (!documentID.ok) return documentID.error
  const item = findDocument(state, documentID.value)
  if (!item) return errorResult("tool_failed", `文档不存在: ${documentID.value}`)
  return successResult(`已读取 ${documentID.value}`, { ...item, section: readOptionalString(input, "section") ?? null })
}

function calculateMetrics(input: Record<string, unknown>): ToolResult {
  const projectID = readRequiredString(input, "projectID")
  const from = readRequiredString(input, "from")
  const to = readRequiredString(input, "to")
  const groupBy = readRequiredEnum(input, "groupBy", ["day", "category", "status"])
  if (!projectID.ok) return projectID.error
  if (!from.ok) return from.error
  if (!to.ok) return to.error
  if (!groupBy.ok) return groupBy.error
  return successResult("指标计算完成", {
    projectID: projectID.value,
    from: from.value,
    to: to.value,
    groupBy: groupBy.value,
    total: 42,
    average: 7,
    trend: [5, 6, 8, 7, 9, 7],
    groups: [{ key: groupBy.value, count: 42, successRate: 0.93 }],
  })
}

function createTestRecord(state: FixtureState, input: Record<string, unknown>): ToolResult {
  const title = readRequiredString(input, "title")
  const category = readRequiredString(input, "category")
  const tags = readStringArray(input, "tags")
  const metadata = readStringMap(input, "metadata")
  if (!title.ok) return title.error
  if (!category.ok) return category.error
  if (!tags.ok) return tags.error
  if (!metadata.ok) return metadata.error
  const record: TestRecord = { id: `record-${String(state.nextRecordNumber++).padStart(3, "0")}`, title: title.value, category: category.value, tags: tags.value, metadata: metadata.value }
  state.records.push(record)
  return successResult(`已创建测试记录 ${record.id}`, { ...record, tags: [...record.tags], metadata: { ...record.metadata } })
}

async function slowOperation(input: Record<string, unknown>, signal?: AbortSignal): Promise<ToolResult> {
  const task = readRequiredString(input, "task")
  if (!task.ok) return task.error
  const delayMs = readOptionalInteger(input, "delayMs") ?? 10
  if (signal?.aborted) return cancelledResult()
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, delayMs)))
  if (signal?.aborted) return cancelledResult()
  return successResult(`任务完成: ${task.value}`, { task: task.value, delayMs })
}

function flakyOperation(state: FixtureState, input: Record<string, unknown>): ToolResult {
  const operationID = readRequiredString(input, "operationID")
  if (!operationID.ok) return operationID.error
  const failUntilAttempt = readOptionalInteger(input, "failUntilAttempt") ?? 2
  const attempt = (state.attempts.get(operationID.value) ?? 0) + 1
  state.attempts.set(operationID.value, attempt)
  if (state.scenario === "flaky" && attempt <= Math.max(0, failUntilAttempt)) return errorResult("tool_failed", `操作暂时失败: ${operationID.value}`)
  return successResult(`操作完成: ${operationID.value}`, { operationID: operationID.value, attempt })
}

function failOperation(input: Record<string, unknown>): ToolResult {
  const message = readOptionalString(input, "message") ?? "测试 MCP 主动失败"
  return errorResult("tool_failed", message)
}

function matchesDocument(document: TestDocument, query: string, category: string | undefined): boolean {
  if (category && document.category !== category) return false
  const haystack = [document.title, document.summary, document.content, ...document.tags].join(" ").toLowerCase()
  return haystack.includes(query.toLowerCase())
}

function matchesRecord(record: TestRecord, query: string, category: string | undefined): boolean {
  if (category && record.category !== category) return false
  return [record.title, record.category, ...record.tags].join(" ").toLowerCase().includes(query.toLowerCase())
}

function findDocument(state: FixtureState, id: string): TestDocument | TestRecord | undefined {
  return BASE_DOCUMENTS.find((document) => document.id === id) ?? state.records.find((record) => record.id === id)
}

function toSearchItem(item: TestDocument | TestRecord, includeContent: boolean): Record<string, unknown> {
  if ("content" in item) return includeContent ? { ...item } : { id: item.id, title: item.title, category: item.category, summary: item.summary, score: item.score }
  return { id: item.id, tags: [...item.tags], metadata: { ...item.metadata } }
}

function resetState(state: FixtureState): void {
  state.scenario = "normal"
  state.calls.length = 0
  state.records.length = 0
  state.nextRecordNumber = 1
  state.attempts.clear()
}

async function scenarioDelay(signal?: AbortSignal): Promise<ToolResult | undefined> {
  if (signal?.aborted) return cancelledResult()
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve(undefined)
    }, 100)
    const onAbort = () => {
      clearTimeout(timer)
      resolve(cancelledResult())
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function tool(name: string, description: string, properties: Record<string, unknown>, required: readonly string[]): McpTool {
  return { name, description, inputSchema: { type: "object", properties, required, additionalProperties: false } }
}

function successResult(text: string, structuredContent: Record<string, unknown>): ToolResult {
  const envelope: SuccessEnvelope = { content: [{ type: "text", text }], structuredContent, isError: false }
  return { ok: true, output: JSON.stringify(envelope) }
}

function errorResult(code: "invalid_input" | "tool_failed", message: string): ToolResult {
  const envelope: ErrorEnvelope = { content: [{ type: "text", text: message }], isError: true, code, message }
  return { ok: false, output: JSON.stringify(envelope), errorCode: code, status: "failed" }
}

function cancelledResult(): ToolResult {
  return { ok: false, output: JSON.stringify({ isError: true, code: "cancelled", message: "测试 MCP 调用已取消" }), errorCode: "cancelled", status: "cancelled" }
}

function readRequiredString(input: Record<string, unknown>, key: string): { readonly ok: true; readonly value: string } | { readonly ok: false; readonly error: ToolResult } {
  const value = input[key]
  if (typeof value === "string" && value.trim()) return { ok: true, value: value.trim() }
  return { ok: false, error: errorResult("invalid_input", `${key} 必须是非空字符串`) }
}

function readOptionalString(input: Record<string, unknown>, key: string): string | undefined {
  return typeof input[key] === "string" && input[key].trim() ? input[key].trim() : undefined
}

function readOptionalBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
  return typeof input[key] === "boolean" ? input[key] : undefined
}

function readOptionalInteger(input: Record<string, unknown>, key: string): number | undefined {
  return typeof input[key] === "number" && Number.isInteger(input[key]) ? input[key] : undefined
}

function readLimit(value: unknown): { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: ToolResult } {
  if (value === undefined) return { ok: true, value: DEFAULT_LIMIT }
  if (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_LIMIT) return { ok: true, value }
  return { ok: false, error: errorResult("invalid_input", `limit 必须是 1 到 ${MAX_LIMIT} 的整数`) }
}

function readCursor(value: unknown): number {
  if (typeof value !== "string") return 0
  const [prefix, rawOffset] = value.split(":")
  const offset = Number(rawOffset)
  if (prefix !== "documents" || !Number.isInteger(offset) || offset < 0) return 0
  return offset
}

function readRequiredEnum(input: Record<string, unknown>, key: string, values: readonly string[]): { readonly ok: true; readonly value: string } | { readonly ok: false; readonly error: ToolResult } {
  const value = input[key]
  if (typeof value === "string" && values.includes(value)) return { ok: true, value }
  return { ok: false, error: errorResult("invalid_input", `${key} 必须是 ${values.join("、")} 之一`) }
}

function readStringArray(input: Record<string, unknown>, key: string): { readonly ok: true; readonly value: readonly string[] } | { readonly ok: false; readonly error: ToolResult } {
  const value = input[key]
  if (Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim())) return { ok: true, value: value.map((item) => item.trim()) }
  return { ok: false, error: errorResult("invalid_input", `${key} 必须是字符串数组`) }
}

function readStringMap(input: Record<string, unknown>, key: string): { readonly ok: true; readonly value: Readonly<Record<string, string>> } | { readonly ok: false; readonly error: ToolResult } {
  const value = input[key]
  if (value === undefined) return { ok: true, value: {} }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, error: errorResult("invalid_input", `${key} 必须是字符串对象`) }
  const entries = Object.entries(value)
  if (entries.every(([, item]) => typeof item === "string")) return { ok: true, value: Object.fromEntries(entries) }
  return { ok: false, error: errorResult("invalid_input", `${key} 必须是字符串对象`) }
}
