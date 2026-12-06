import { expect, test } from "bun:test"
import { ChatProtocolError, createChatProtocolAdapter } from "../src/index.ts"

const traceId = "trace_chat_surface"

test("default adapter maps Nexum HTTP and SSE operations to the ChatSurface contract", async () => {
  const requests: Request[] = []
  const event = {
    eventID: "event_001",
    runID: "run_001",
    type: "session.completed",
    sessionID: "session_001",
    sequence: 8,
    occurredAt: "2026-11-24T00:00:00.000Z",
    data: { content: "你好" },
  } as const
  const adapter = createChatProtocolAdapter({
    baseUrl: "http://nexum.test",
    fetch: async (input, init) => {
      const request = new Request(typeof input === "string" ? input : input.toString(), init)
      requests.push(request)
      if (request.url.includes("/events")) {
        return new Response(`data: ${JSON.stringify(event)}\n\n`, {
          headers: { "content-type": "text/event-stream" },
        })
      }
      return Response.json({ data: responseData(request), meta: { protocolVersion: "nexum.runtime.v1", traceId } })
    },
  })

  const history = await adapter.loadHistory({ sessionID: "session_001", before: 10, limit: 20, snapshotID: "snapshot_001" })
  const state = await adapter.loadState("session_001")
  const events = []
  for await (const nextEvent of adapter.subscribeEvents({ sessionID: "session_001", afterSequence: 7 })) events.push(nextEvent)
  await adapter.listSkills()
  await adapter.loadSessionSkills?.("session_001")
  await adapter.enableSessionSkill?.({ sessionID: "session_001", skillID: "review" })
  await adapter.disableSessionSkill?.({ sessionID: "session_001", skillID: "review" })
  await adapter.sendMessage({ sessionID: "session_001", text: "看图", skills: [], attachments: [{ name: "diagram.png", mime: "image/png", base64: "AQID" }] })
  await adapter.replyPermission({ sessionID: "session_001", requestID: "permission_001", decision: "allow_once" })
  await adapter.replyQuestion({ sessionID: "session_001", requestID: "question_001", answers: [["是"]] })
  await adapter.cancelQuestion({ sessionID: "session_001", requestID: "question_001" })
  await adapter.cancelRun("session_001")
  await adapter.continueRun("session_001")
  await adapter.listSubagents!("session_001")
  await adapter.getSubagent!({ parentSessionID: "session_001", childSessionID: "child_001" })
  await adapter.startSubagent!({ parentSessionID: "session_001", kind: "spawn", name: "reviewer", text: "检查代码", mode: "continuable" })
  await adapter.promptSubagent!({ parentSessionID: "session_001", childSessionID: "child_001", text: "继续" })
  await adapter.cancelSubagent!({ parentSessionID: "session_001", childSessionID: "child_001" })

  expect(history.snapshotID).toBe("snapshot_001")
  expect(state.session.id).toBe("session_001")
  expect(events).toEqual([event])
  expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
    ["GET", "/api/experimental/nexum/session/session_001/messages"],
    ["GET", "/api/nexum/session/session_001/state"],
    ["GET", "/api/nexum/session/session_001/events"],
    ["GET", "/api/nexum/skills"],
    ["GET", "/api/nexum/session/session_001/skills"],
    ["PUT", "/api/nexum/session/session_001/skills/review"],
    ["DELETE", "/api/nexum/session/session_001/skills/review"],
    ["POST", "/api/nexum/session/session_001/prompt"],
    ["POST", "/api/nexum/session/session_001/permission/permission_001/reply"],
    ["POST", "/api/nexum/session/session_001/question/question_001/reply"],
    ["POST", "/api/nexum/session/session_001/question/question_001/cancel"],
    ["POST", "/api/nexum/session/session_001/cancel"],
    ["POST", "/api/experimental/nexum/session/session_001/continue"],
    ["GET", "/api/experimental/nexum/session/session_001/subagents"],
    ["GET", "/api/experimental/nexum/session/session_001/subagents/child_001"],
    ["POST", "/api/experimental/nexum/session/session_001/subagents"],
    ["POST", "/api/experimental/nexum/session/session_001/subagents/child_001/prompt"],
    ["POST", "/api/experimental/nexum/session/session_001/subagents/child_001/cancel"],
  ])
  expect(new URL(requests[0]!.url).search).toBe("?before=10&limit=20&snapshot=snapshot_001")
  expect(new URL(requests[2]!.url).search).toBe("?afterSequence=7")
  expect(await requests[7]?.json()).toEqual({ text: "看图", skills: [], attachments: [{ name: "diagram.png", mime: "image/png", base64: "AQID" }] })
  expect(await requests[15]?.json()).toEqual({ kind: "spawn", name: "reviewer", text: "检查代码", mode: "continuable" })
  expect(await requests[16]?.json()).toEqual({ text: "继续" })
})

test("default adapter keeps stable Nexum error details", async () => {
  const adapter = createChatProtocolAdapter({
    fetch: async () =>
      Response.json(
        {
          errorCode: "SESSION_NOT_FOUND",
          message: "Session 不存在",
          traceId,
          meta: { protocolVersion: "nexum.runtime.v1", traceId },
        },
        { status: 404 },
      ),
  })

  await expect(adapter.loadState("missing")).rejects.toBeInstanceOf(ChatProtocolError)
  await expect(adapter.loadState("missing")).rejects.toMatchObject({
    status: 404,
    code: "SESSION_NOT_FOUND",
    traceId,
    message: "Session 不存在",
  })
})

function responseData(request: Request) {
  if (request.url.includes("/messages")) return { messages: [], total: 0, hasMore: false, snapshotID: "snapshot_001" }
  if (request.url.includes("/state")) {
    return {
      session: {
        id: "session_001",
        name: "测试 Session",
        directory: "/tmp/nexum",
        status: "idle",
        createdAt: "2026-11-24T00:00:00.000Z",
        updatedAt: "2026-11-24T00:00:00.000Z",
      },
      pendingPermissions: [],
      pendingQuestions: [],
      canContinue: false,
      canCancel: false,
      lastSequence: 7,
    }
  }
  if (request.url.includes("/skills")) return []
  if (request.url.endsWith("/subagents")) return { parentSessionID: "session_001", subagents: [] }
  if (request.url.includes("/subagents/child_001") && request.url.endsWith("/prompt")) {
    return { parentSessionID: "session_001", childSessionID: "child_001", name: "reviewer", mode: "continuable", status: "started", executionID: "execution_001", idempotent: false }
  }
  if (request.url.includes("/subagents/child_001") && request.url.endsWith("/cancel")) return { childSessionID: "child_001", status: "cancelled" }
  if (request.url.includes("/subagents/child_001")) return { parentSessionID: "session_001", childSessionID: "child_001", name: "reviewer", mode: "continuable", status: "completed", depth: 1, createdAt: "2026-11-24T00:00:00.000Z", updatedAt: "2026-11-24T00:00:00.000Z" }
  if (request.url.includes("/subagents")) return { parentSessionID: "session_001", childSessionID: "child_001", name: "reviewer", mode: "continuable", status: "started", executionID: "execution_001", idempotent: false }
  return { status: "accepted" }
}
