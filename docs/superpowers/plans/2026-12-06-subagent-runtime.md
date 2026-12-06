# 子代理 Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:test-driven-development and follow the OpenSpec task checklist in `openspec/changes/subagent-runtime/tasks.md` task-by-task.

**Goal:** 将本地 `spawn/fork` 子代理能力移植到 Nexum-AI，并保持 Core、Protocol、Application 的单向依赖和可恢复执行语义。

**Architecture:** Core 定义子代理领域模型、持久化 Port、状态机和恢复协调器；Application 组合已有 Session/Coding Loop/Execution/Event 能力并注册 Agent Tools；Protocol/Server/Client 只负责公共 DTO、路由、错误和 SSE；ChatSurface 只消费 Adapter 投影，不直接依赖 Core。

**Tech Stack:** TypeScript、Bun、SolidJS、Nexum Core Coding Loop、Nexum EventHub、Memory/File/SQLite/Postgres Persistence、HTTP JSON、SSE、OpenSpec。

---

## Task 1: Core domain and stores

**Files:**

- Create: `packages/nexum-core/src/subagent.ts`
- Create: `packages/nexum-core/src/subagent-coordinator.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Modify: `packages/nexum-persistence/src/index.ts`
- Modify: `packages/nexum-persistence-memory/src/index.ts`
- Modify: `packages/nexum-persistence-file/src/index.ts`
- Modify: `packages/nexum-persistence-sqlite/src/index.ts`
- Modify: `packages/nexum-persistence-postgres/src/index.ts`
- Test: `packages/nexum-core/test/subagent-coordinator.test.ts`
- Test: `packages/nexum-core/test/subagent-recovery.test.ts`
- Test: each persistence package's SubagentStore test

- [ ] Write failing tests for spawn, fork history isolation, catalog persistence, duplicate activation, child cancellation, and recovery.
- [ ] Run `cd packages/nexum-core && bun test test/subagent-coordinator.test.ts test/subagent-recovery.test.ts`; confirm failures are caused by missing subagent behavior.
- [ ] Implement the minimum Core types, store contract, coordinator, state transitions, and safe summary projection.
- [ ] Add adapter implementations and round-trip tests for memory, file, SQLite, and Postgres.
- [ ] Run package tests, `bun run typecheck`, and `bunx oxlint src test`; refactor only after green.

## Task 2: Application runtime and tools

**Files:**

- Create: `packages/nexum-application/src/subagent-runtime.ts`
- Modify: `packages/nexum-application/src/local-tools.ts`
- Modify: `packages/nexum-application/src/index.ts`
- Modify: `packages/nexum-application/src/configured-loop.ts`
- Modify: `packages/nexum-application/README.md`
- Test: `packages/nexum-application/test/subagent-runtime.test.ts`
- Test: `packages/nexum-application/test/local-tools.test.ts`

- [ ] Write failing tests for Tool definitions, parent validation, async activation receipt, runtime startup recovery, and parent summary events.
- [ ] Run the focused Application tests and confirm the expected missing registration/runtime failures.
- [ ] Inject the Core coordinator through a narrow runner Port and register `subagent`/`subagent_fork` without duplicating Coding Loop logic.
- [ ] Verify ordinary Session/Fork and Tool catalog behavior remains unchanged.
- [ ] Run `cd packages/nexum-application && bun test && bun run typecheck`.

## Task 3: Protocol, Server, Client

**Files:**

- Modify: `packages/nexum-protocol/src/index.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Modify: `packages/nexum-server/src/events.ts`
- Modify: `packages/nexum-client/src/index.ts`
- Modify: `apis/nexum.md`
- Test: `packages/nexum-protocol/test/subagent.test.ts`
- Test: `packages/nexum-server/test/subagent-api.test.ts`
- Test: `packages/nexum-client/test/subagent-client.test.ts`

- [ ] Write failing contract tests for catalog/detail/prompt/cancel DTOs, stable errors, parent-child authorization, and event correlation.
- [ ] Run the focused Protocol/Server/Client tests and confirm missing routes/types fail.
- [ ] Add pure Protocol types, Server mappings, parent summary event bridge, and Client methods.
- [ ] Run `cd packages/client && bun run generate` equivalent for this repository's client generation path, then verify generated files rather than editing them directly.
- [ ] Update API docs and run Protocol/Server/Client tests and typechecks.

## Task 4: ChatSurface

**Files:**

- Modify: `packages/nexum-surface-adapter/src/index.ts`
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/index.ts`
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Create if needed: `packages/nexum-chat-surface/src/subagent-panel.tsx`
- Test: `packages/nexum-chat-surface/test/subagent-surface.test.tsx`

- [ ] Write failing component tests for activation receipt, running/completed/failed/cancelled states, empty catalog, child navigation, follow-up Prompt, and Stop.
- [ ] Run focused UI tests to confirm the new behavior is absent.
- [ ] Add Adapter methods and projection logic; keep parent transcript separate from child history and deduplicate event updates by stable IDs.
- [ ] Add accessible loading, disabled, empty, error, retry, and connection-recovery states; preserve drafts on failures.
- [ ] Run Surface tests, typecheck, responsive interaction checks, and lint.

## Task 5: Integration and closeout

- [ ] Add a real in-memory integration fixture covering Tool → Core coordinator → child Coding Loop → parent settled event → UI catalog.
- [ ] Run all affected package tests, `bun run check`, `git diff --check`, generated-client verification, and `openspec validate subagent-runtime --strict`.
- [ ] Run code-review-spec, backend reliability, frontend interaction, logging-boundary, per-task audit, and final verification; record evidence in the review report.
- [ ] Mark OpenSpec tasks complete, commit each independently verifiable task with Chinese Conventional Commit + `Refs: OpenSpec subagent-runtime task ...`, then merge into `develop`.

