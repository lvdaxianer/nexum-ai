# Subagent Watchdog Protocol Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Nexum 子代理建立可恢复的心跳/超时/接管/关闭协议，并通过真实浏览器证明页面不会把已完成子代理长期显示为执行中。

**Architecture:** Core Coordinator 通过 EventHub 的 child `lastSequence` 每 2 秒观察活动；十次连续无活动后持久化失败并把控制权交给父代理。终态结果持久化后由 parent-scoped close 释放运行资源，Server/Client 暴露同一契约，Chat Surface 只把仍可交互的子代理留在活动目录中。

**Tech Stack:** TypeScript, Bun, Nexum Protocol, Nexum Core, EventHub, React/Chat Surface, Playwright.

---

## 1. Protocol contract

**Files:**

- Modify: `packages/nexum-protocol/src/index.ts`
- Regenerate: `packages/client/`
- Test: `packages/nexum-protocol/test/`

- [ ] Add the new event names and data mappings:

```ts
"subagent.heartbeat"
"subagent.progress"
"subagent.fallback.started"
"subagent.close.requested"
"subagent.closed"
```

- [ ] Add `executionEpoch`, `attempt`, `missedAttempts`, `lastEventAt`, `failureCode`, and close metadata to public subagent DTOs without exposing child transcript content.
- [ ] Run the Protocol tests and then regenerate the client:

```bash
cd packages/nexum-protocol && bun test
cd ../client && bun run generate && bun typecheck
```

> 当前仓库没有 `packages/client` 或 `generate` 脚本；实际客户端目录是 `packages/nexum-client`，它直接依赖 `@nexum/protocol`。若该目录结构保持不变，使用 `cd packages/nexum-client && bun test && bun typecheck` 替代生成步骤。

## 2. Core watchdog and close lifecycle

**Files:**

- Modify: `packages/nexum-core/src/subagent.ts`
- Modify: `packages/nexum-core/src/subagent-coordinator.ts`
- Test: `packages/nexum-core/test/subagent-coordinator.test.ts`

- [ ] Extend the Core ports with optional response-window configuration and a parent-scoped close operation. The production event port uses the existing `lastSequence(sessionID)` capability:

```ts
readonly responseWindowMs?: number
readonly maxMissedAttempts?: number
readonly close: (input: { parentSessionID: string; childSessionID: string }) => Promise<NexumSubagentEntry>
```

- [ ] Write RED tests for activity reset, permission pause, ten missed windows, late result isolation, successful close, repeated close, and parent mismatch.
- [ ] Implement the watchdog with defaults `responseWindowMs = 2000` and `maxMissedAttempts = 10`; use test overrides so focused tests complete in milliseconds.
- [ ] On timeout, cancel the child, persist `failed` with `no_response_after_10_attempts`, publish the parent fallback summary, and make `collect({ wait: true })` return the durable failure result exactly once.
- [ ] On result-ready plus terminal state, close runtime resources idempotently while retaining Session, result, and event history.
- [ ] Run:

```bash
cd packages/nexum-core && bun test && bun typecheck
```

## 3. Application and Server integration

**Files:**

- Modify: `packages/nexum-application/src/subagent-runtime.ts`
- Modify: `packages/nexum-application/src/index.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Test: `packages/nexum-application/test/subagent-runtime.test.ts`
- Test: `packages/nexum-application/test/subagent-runtime.integration.test.ts`
- Test: `packages/nexum-server/test/subagent-api.test.ts`

- [ ] Pass EventHub sequence observation and the Runner close/cancel port from Application into Core.
- [ ] Add the parent-scoped HTTP route:

```http
POST /api/experimental/nexum/session/:parentSessionID/subagents/:childSessionID/close
```

- [ ] Validate parent-child ownership, make repeated closes return a stable success response, and map Core errors to the existing public error vocabulary.
- [ ] Add API documentation for the route and run focused Application/Server tests and typechecks.

## 4. Chat Surface and browser fixture

**Files:**

- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/i18n.ts`
- Test: `packages/nexum-chat-surface/test/chat-projection.test.ts`
- Modify/Test: `packages/nexum-test/src/fixtures/`
- Test: `packages/nexum-test/test/`

- [ ] Project `waiting_permission`, `waiting_response`, `fallback`, `failed`, and `closed` states from the event stream while preserving the newer terminal state over stale catalog refreshes.
- [ ] Remove closed one-shot children from the active rail, retain continuable history, and keep the parent settled receipt.
- [ ] Add controllable browser fixture modes for a child that emits activity and completes, and a child that stops emitting activity until takeover.
- [ ] Run Surface and test-package tests before starting the browser.

## 5. Full verification and delivery

- [ ] Use Playwright against the real local `packages/nexum-test` page to verify dispatch, activity, permission waiting, 10/10 takeover, normal completion cleanup, and reopening preserved child history.
- [ ] Run the canonical checks:

```bash
cd packages/nexum-test && bun test
cd ../.. && bun run check
git diff --check
openspec validate subagent-watchdog-protocol --type change --strict
```

- [ ] Run code-review, backend-reliability, frontend-interaction, REST API documentation, and verification audits; fix findings and re-run affected checks.
- [ ] Commit each completed task with a Conventional Commit message, preserve unrelated user changes, verify `develop`, and push only when explicitly requested.
