# Session Fork Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Nexum 增加完整 Session Fork 能力，复制可恢复对话上下文并返回新的 Session ID，同时更新协议、客户端、API 和使用文档。

**Architecture:** Fork 保持在 Server 编排：从现有 Session Service 读取源元数据，从 MessageStore 读取历史，调用现有创建流程生成新 ID，再保存历史副本。新 Session 不复制事件、execution、interaction；跨 Store 失败通过补偿删除处理。

**Tech Stack:** Bun、TypeScript、Nexum Protocol/Client/Core/Server、内存/File/SQLite persistence、Bun test、OpenSpec。

---

### Task 1: Protocol and Client contract

**Files:**
- Modify: `packages/nexum-protocol/src/index.ts`
- Modify: `packages/nexum-client/src/index.ts`
- Test: `packages/nexum-client/test/client.test.ts`

- [ ] **Step 1: Write the failing client contract test**

Add a test using the existing fetch recorder that calls `client.experimental.nexum.session.fork({ sessionID: "session/001", name: "Forked" })` and asserts `POST /api/experimental/nexum/session/session%2F001/fork`, JSON `{ name: "Forked" }`, and the returned Session envelope. Add a second assertion for an omitted name if the existing test style supports table-driven cases.

- [ ] **Step 2: Run the focused test and verify RED**

Run `bun test test/client.test.ts` from `packages/nexum-client`. It must fail because `session.fork` is not present.

- [ ] **Step 3: Add the public protocol input and client method**

Define `NexumSessionForkInput` with optional `name` beside the existing Session input types. Import it in the client and add:

```ts
fork: (input: { readonly sessionID: string } & NexumSessionForkInput) =>
  experimentalRequest<NexumSession>(`/session/${encodeURIComponent(input.sessionID)}/fork`, {
    method: "POST",
    body: JSON.stringify(input.name === undefined ? {} : { name: input.name }),
  })
```

- [ ] **Step 4: Run the focused test and verify GREEN**

Run `bun test test/client.test.ts` from `packages/nexum-client`; the fork contract assertions must pass and existing client tests must remain green.

- [ ] **Step 5: Commit the client slice**

Run `git add packages/nexum-protocol/src/index.ts packages/nexum-client/src/index.ts packages/nexum-client/test/client.test.ts` and commit with a Chinese Conventional Commit containing a body and `Refs: OpenSpec session-fork task 1`.

### Task 2: Server fork orchestration

**Files:**
- Modify: `packages/nexum-server/src/index.ts`
- Test: `packages/nexum-server/test/server.test.ts` or the existing Session API test file selected after inspection

- [ ] **Step 1: Write failing Server tests**

Add real-store tests that create a source Session, save representative user/assistant/tool messages, call the experimental Fork route, and assert the new ID differs, the metadata is copied, the status is `idle`, and `messageStore.load(newID)` equals the source history. Add tests for default/custom name, missing source (`404 NEXUM_SESSION_NOT_FOUND`), blank name (`400 NEXUM_INVALID_REQUEST`), and a failing destination message save that leaves no new Session.

- [ ] **Step 2: Run the focused Server tests and verify RED**

Run the selected test file from `packages/nexum-server` with `bun test <file>`. The new cases must fail because the route is not implemented.

- [ ] **Step 3: Add the experimental route**

In `handleRequest`, match `POST ${NEXUM_EXPERIMENTAL_API_PREFIX}/session/:sessionID/fork` before the generic Session update route. Pass the request, decoded source ID, `sessionService`, `messageStore`, `traceId`, and existing request diagnostics to a dedicated handler.

- [ ] **Step 4: Implement the handler with compensation**

Parse an optional object body; reject a non-string or blank `name`. Load the source Session and return the existing not-found error if absent. Load source history, create a new Session using source `directory`, `mode`, and `promptProfile`, defaulting the name to `${source.name} (Fork)` when omitted, then save the history under the new ID. On any post-create error, delete destination history and Session while preserving the stable `NEXUM_SESSION_FORK_FAILED` response. Do not copy event, execution, interaction, policy, memory, MCP, or tool-binding state.

- [ ] **Step 5: Run Server tests and package typecheck**

Run the focused Server tests and `bun typecheck` from `packages/nexum-server`. Both must exit successfully.

- [ ] **Step 6: Commit the Server slice**

Run `git add packages/nexum-server/src/index.ts packages/nexum-server/test/<selected-file>` and commit with a Chinese Conventional Commit containing a body and `Refs: OpenSpec session-fork task 2`.

### Task 3: Documentation and integration verification

**Files:**
- Modify: `apis/nexum.md`
- Modify: `docs/capabilities/session.md`
- Modify: `docs/zh-CN/capabilities/session.md`
- Modify: `docs/modules/nexum-client.md`
- Modify: `docs/zh-CN/modules/nexum-client.md`
- Modify: `openspec/changes/session-fork/tasks.md`

- [ ] **Step 1: Document the endpoint and client method**

Update the Nexum API module route coverage, Session resource table, endpoint index, and detailed request sections with the complete Fork contract: path ID, optional JSON name, no authentication/cookie assumptions beyond current API conventions, `NexumSession` success response with `data.id`, `400/404/500` errors, non-idempotent retry semantics, and a runnable curl example. Update both language capability and client method tables to list `session.fork` and its full-history/isolated-runtime behavior.

- [ ] **Step 2: Validate documentation and OpenSpec**

Run `rg -n "fork|Fork" apis/nexum.md docs/capabilities/session.md docs/zh-CN/capabilities/session.md docs/modules/nexum-client.md docs/zh-CN/modules/nexum-client.md` and `openspec validate session-fork --type change --strict`. Update `tasks.md` only after the corresponding implementation and verification are complete.

- [ ] **Step 3: Run broad verification**

From each affected package directory run the relevant tests and `bun typecheck`; then run `bun run check` from the repository root. Inspect `git diff --check`, review only this change's tracked diff, and resolve every failure before claiming completion.

- [ ] **Step 4: Complete workflow review and commit docs**

Apply code-review-spec, backend reliability, REST API documentation, and verification-before-completion checks. Commit documentation and OpenSpec task updates with a Chinese Conventional Commit containing a body and `Refs: OpenSpec session-fork task 3`.

