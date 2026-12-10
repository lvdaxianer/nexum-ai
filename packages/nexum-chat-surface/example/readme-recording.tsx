import { render } from "solid-js/web"
import { ChatSurface } from "../src/index.ts"
import type { ChatProtocolAdapter, NexumEvent } from "../src/index.ts"
import "../src/styles.css"

const sessionID = "session_readme_recording"
const now = Date.now()
const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString()

const sequences = new Map<string, number>()
const childEvents = (session: string, type: NexumEvent["type"], data: Record<string, unknown>): NexumEvent => {
  const sequence = (sequences.get(session) ?? 0) + 1
  sequences.set(session, sequence)
  return {
    eventID: `event_${session}_${sequence}`,
    runID: `run_${session}`,
    type,
    sessionID: session,
    sequence,
    occurredAt: iso(0),
    data,
  }
}

const child = (childSessionID: string, name: string, label: string, taskPreview: string, depth: number) => ({
  parentSessionID: sessionID,
  childSessionID,
  name,
  label,
  taskPreview,
  mode: "continuable" as const,
  depth,
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const waitAbort = (signal?: AbortSignal) => new Promise<void>((resolve) => signal?.addEventListener("abort", () => resolve()))

/** 父 Session 流：reasoning + subagent.* 摘要事件 + 收尾文本。 */
async function* parentStream(input: { readonly signal?: AbortSignal }): AsyncIterable<NexumEvent> {
  await sleep(720)
  yield childEvents(sessionID, "assistant.reasoning", { content: "先梳理 core 模块的改动范围，确认哪些部分适合并行处理。" })
  await sleep(1680)
  yield childEvents(sessionID, "assistant.reasoning", { content: "审查和冒烟测试互不依赖，可以派生两个子代理同时进行。" })
  await sleep(960)
  yield childEvents(sessionID, "subagent.started", { ...child("child_review", "reviewer", "Core 审查", "审查 packages/nexum-core 的子代理协调器改动", 1) })
  await sleep(1200)
  yield childEvents(sessionID, "subagent.started", { ...child("child_smoke", "smoke-tester", "冒烟测试", "运行 dev workbench 冒烟测试并汇总结果", 1) })
  await sleep(11040)
  yield childEvents(sessionID, "subagent.completed", { ...child("child_review", "reviewer", "Core 审查", "", 1), elapsedMs: 5600 })
  await sleep(2880)
  yield childEvents(sessionID, "subagent.failed", { ...child("child_smoke", "smoke-tester", "冒烟测试", "", 1), failureCode: "recovery_exhausted", elapsedMs: 6400 })
  await sleep(960)
  yield childEvents(sessionID, "assistant.text", { content: "两个子代理都已结束：Core 审查通过但建议补充 fencing，冒烟测试失败已保留现场日志。" })
  yield childEvents(sessionID, "run.settled", { result: "completed" })
  await waitAbort(input.signal)
}

/** child 观察流：模拟真实的思考、工具调用和流式输出；已结算的 child 像真实 SSE 一样保持静默。 */
const settledChildren = new Set<string>()

async function* childStream(childSessionID: string, input: { readonly signal?: AbortSignal }): AsyncIterable<NexumEvent> {
  if (settledChildren.has(childSessionID)) {
    await waitAbort(input.signal)
    return
  }
  const emit = (type: NexumEvent["type"], data: Record<string, unknown>) => childEvents(childSessionID, type, data)
  if (childSessionID === "child_review") {
    await sleep(720)
    yield emit("assistant.thinking", { message: "正在思考" })
    await sleep(1680)
    yield emit("tool.request", { toolCallID: "tool_1", toolName: "shell" })
    await sleep(1920)
    yield emit("tool.result", { toolCallID: "tool_1", toolName: "shell", ok: true, output: "diff --git a/subagent-coordinator.ts" })
    await sleep(1440)
    yield emit("tool.request", { toolCallID: "tool_2", toolName: "read" })
    await sleep(2160)
    yield emit("tool.result", { toolCallID: "tool_2", toolName: "read", ok: true, output: "coordinator source" })
    await sleep(1680)
    yield emit("assistant.text", { content: "审查完成：协调器的幂等键处理正确，但恢复路径有一个并发窗口，建议补充 fencing。" })
    settledChildren.add(childSessionID)
    yield emit("run.settled", { result: "completed" })
    return
  }
  await sleep(960)
  yield emit("assistant.thinking", { message: "正在思考" })
  await sleep(1920)
  yield emit("tool.request", { toolCallID: "tool_9", toolName: "shell" })
  await sleep(2400)
  yield emit("tool.result", { toolCallID: "tool_9", toolName: "shell", ok: false, output: "timeout" })
  await sleep(1680)
  yield emit("assistant.text", { content: "冒烟测试在第 3 个用例处超时，正在重试…" })
  await sleep(2640)
  settledChildren.add(childSessionID)
  yield emit("run.settled", { result: "failed" })
}

const summaries: Record<string, { status: "completed" | "failed"; summary: string }> = {
  child_review: { status: "completed", summary: "审查完成：幂等键处理正确；恢复路径存在一个并发窗口，建议补充 fencing。" },
  child_smoke: { status: "failed", summary: "冒烟测试失败：第 3 个用例超时（recovery_exhausted），已保留现场日志。" },
}

const adapter: ChatProtocolAdapter = {
  async loadHistory() {
    return {
      messages: [
        { index: 1, message: { role: "user", content: "同时审查 core 模块改动，并跑一次冒烟测试。" } },
        {
          index: 2,
          message: {
            role: "assistant",
            content: [
              "好的，我派生两个子代理并行处理。先给你一份模块结构：",
              "",
              "| 模块 | 职责 | 规模 | 验证方式 |",
              "| --- | --- | --- | --- |",
              "| ├── application/ | 用例编排：AuthApplicationService、TodoApplicationService、Command/Query 对象 | 19 个文件 | 实际读取 |",
              "| ├── infrastructure/ | 技术实现：JPA 适配器 + Spring Data、JWT、事件发布 | 适配器与配置类 | 实际读取 |",
              "| └── interfaces/rest/ | HTTP 入口：AuthController、TodoController、请求/响应 DTO | Controller 类 | 实际读取 |",
            ].join("\n"),
          },
        },
        {
          index: 3,
          message: {
            role: "assistant",
            reasoningContent: "我先启动一个子代理来查看工作目录里的项目情况，再决定怎么拆分任务。",
            content: "我先启动一个子代理来查看工作目录里的项目情况。",
            toolCalls: [{ id: "tool_s1", name: "subagent", input: { name: "explorer", text: "查看工作目录项目情况" } }],
          },
        },
        { index: 4, message: { role: "tool", toolCallID: "tool_s1", content: '{"parentSessionID":"dfae0986-e5b1-4b46-b5cf-c99a6b9442f6","childSessionID":"child_9f31","status":"started","executionID":"exec_77aa"}' } },
        {
          index: 5,
          message: {
            role: "assistant",
            reasoningContent: "子代理已经启动，接下来收集它的结果。",
            content: "子代理已启动，我来收集它的结果。",
            toolCalls: [{ id: "tool_s2", name: "subagent_collect", input: { childSessionID: "child_9f31" } }],
          },
        },
        { index: 6, message: { role: "tool", toolCallID: "tool_s2", content: '{"status":"completed","summary":"项目是一个 DDD 分层的 Todo 应用"}' } },
      ],
      total: 6,
      hasMore: false,
      snapshotID: "snapshot_demo",
    }
  },
  async loadState(id) {
    return {
      session: {
        id,
        name: "子代理演示",
        directory: "/workspace/nexum-ai",
        status: "idle",
        mode: "build",
        createdAt: iso(-60_000),
        updatedAt: iso(0),
      },
      canContinue: false,
      canCancel: false,
      pendingPermissions: [],
      pendingQuestions: [],
      lastSequence: 0,
    }
  },
  subscribeEvents(input) {
    if (input.sessionID === sessionID) return parentStream(input)
    return childStream(input.sessionID, input)
  },
  async listSkills() {
    return []
  },
  async listSubagents() {
    return []
  },
  async getSubagent(input) {
    return { ...child(input.childSessionID, "reviewer", "子代理", "演示", 1), mode: "continuable", status: "completed", createdAt: iso(-30_000), updatedAt: iso(0) }
  },
  async getSubagentResult(input) {
    const result = summaries[input.childSessionID] ?? { status: "completed" as const, summary: "" }
    return {
      resultID: `result_${input.childSessionID}`,
      parentSessionID: sessionID,
      childSessionID: input.childSessionID,
      executionID: `exec_${input.childSessionID}`,
      status: result.status,
      summary: result.summary,
      completedAt: iso(0),
      version: 1 as const,
    }
  },
  async sendMessage() {
    return { accepted: true }
  },
  async replyPermission() {},
  async replyQuestion() {},
  async cancelQuestion() {},
  async cancelRun() {
    return {}
  },
  async continueRun() {
    return {}
  },
}

render(
  () => (
    <ChatSurface
      sessionID={sessionID}
      adapter={adapter}
      locale="zh-CN"
      theme="light"
      title="子代理 UI 演示"
      onOpenSubagent={() => undefined}
    />
  ),
  document.getElementById("root")!,
)
