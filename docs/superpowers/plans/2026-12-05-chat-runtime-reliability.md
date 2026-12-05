# Chat Runtime Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 Nexum-AI 成为可重试、可恢复、可审计的 Chat Runtime，覆盖 Prompt/Fork 幂等、模型快照、交互恢复、SSE gap 恢复和 PostgreSQL 生产边界。

**Architecture:** 在 Protocol 定义稳定的请求、状态、错误和事件契约；Core 通过持久化 Port 负责幂等、模型快照和交互生命周期；Server 负责 HTTP admission、SSE cursor 和兼容路由；各 Persistence adapter 实现原子 claim 与重启读取。Craft Bridge、业务归档和用户租户权限不在本计划内。

**Tech Stack:** Bun, TypeScript, Nexum Protocol/Core/Server, SQLite, PostgreSQL, Bun test, TypeScript 6, OpenSpec。

---

## Task 1: Protocol and persistence contracts

**Files:**
- Modify: `packages/nexum-protocol/src/index.ts`
- Modify: `packages/nexum-core/src/index.ts`, `packages/nexum-core/src/model-config.ts`
- Create/modify: `packages/nexum-persistence/src/*`
- Modify: `packages/nexum-persistence-file/src/*`, `packages/nexum-persistence-memory/src/*`, `packages/nexum-persistence-sqlite/src/*`, `packages/nexum-persistence-postgres/src/*`
- Test: corresponding package `test/` files

- [ ] **Step 1: Write failing protocol tests**

Add tests for idempotency request fields, conflict error, model snapshot, interaction recovery states, and cursor-expired payload. Assert the required fields and literal error codes rather than implementation classes.

- [ ] **Step 2: Run the focused protocol tests and verify RED**

Run:

```bash
cd packages/nexum-protocol
bun test
```

Expected: the new contract assertions fail because the types and error constants do not exist.

- [ ] **Step 3: Add the minimal Protocol types**

Add stable types/constants for idempotency, model snapshots, interaction recovery, event retention boundaries, and public errors. Keep credentials and internal storage fields out of public types.

- [ ] **Step 4: Add domain Ports and adapter-neutral records**

Define ports for idempotency claim/get/settle, model snapshot persistence, and recoverable interaction records. Keep Core independent of SQLite/File/PostgreSQL implementation types.

- [ ] **Step 5: Implement adapter persistence and atomic claim tests**

Implement memory/file behavior first, then SQLite/PostgreSQL storage and migrations. Add tests for duplicate claim, fingerprint conflict, restart read, Session isolation, and terminal response replay.

- [ ] **Step 6: Run focused and package checks**

Run `bun test` and `bun typecheck` from each affected package. Expected: all tests pass and no package imports a concrete adapter from Core/Application.

- [ ] **Step 7: Commit the contract task**

```bash
git add packages/nexum-protocol packages/nexum-core packages/nexum-persistence packages/nexum-persistence-file packages/nexum-persistence-memory packages/nexum-persistence-sqlite packages/nexum-persistence-postgres
git commit -m "feat(core): add chat runtime reliability contracts"
```

## Task 2: Prompt idempotency

**Files:**
- Modify: `packages/nexum-server/src/index.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Modify: `packages/nexum-client/src/index.ts`
- Test: `packages/nexum-server/test/server.test.ts`, `packages/nexum-core/test/run-lifecycle.test.ts`, `packages/nexum-client/test/client.test.ts`

- [ ] **Step 1: Add RED tests for retry and concurrent Prompt**

Cover lost response retry, concurrent same key, same key with different body, retry after Runtime restart, and no duplicate canonical user message.

- [ ] **Step 2: Run the new tests and verify the expected failure**

Run `bun test test/server.test.ts` in `packages/nexum-server`. Expected: duplicate Prompt requests currently either return a new execution or only receive a run conflict; no durable replay exists.

- [ ] **Step 3: Claim idempotency before Coding Loop admission**

Generate execution identity and request fingerprint after validation, claim the persistent record, and pass the stable execution identity into the Coding Loop. Duplicate requests must read the existing record and never append a second user message.

- [ ] **Step 4: Persist accepted and terminal response snapshots**

Record accepted, failed, cancelled, timeout, and completed states with safe error fields and trace correlation. Do not persist credentials, raw model responses, or exception stacks.

- [ ] **Step 5: Expose the stable Client field**

Add the idempotency field and execution response to the client contract. Keep old callers compatible only when capabilities explicitly advertise legacy mode.

- [ ] **Step 6: Run focused tests and broader checks**

Run `bun test` in `packages/nexum-server`, `packages/nexum-core`, and `packages/nexum-client`, then `bun run check` from the repository root.

- [ ] **Step 7: Commit**

```bash
git add packages/nexum-server packages/nexum-core packages/nexum-client packages/nexum-persistence
git commit -m "fix(server): make prompt admission idempotent"
```

## Task 3: Fork and Continue idempotency

**Files:**
- Modify: `packages/nexum-server/src/index.ts`, `packages/nexum-client/src/index.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Test: `packages/nexum-server/test/server.test.ts`, `packages/nexum-core/test/run-lifecycle.test.ts`

- [ ] **Step 1: Add RED tests for duplicate Fork and Continue**
- [ ] **Step 2: Implement preallocated target/execution identity and reservation reconciliation**
- [ ] **Step 3: Add stable versioned routes while retaining experimental aliases**
- [ ] **Step 4: Run `bun run generate` from `packages/client` if public Protocol/Server HttpApi changed**
- [ ] **Step 5: Run focused tests and commit with `feat(server): stabilize chat continuation`**

## Task 4: Session model snapshot

**Files:**
- Modify: `packages/nexum-core/src/index.ts`, `packages/nexum-core/src/model-config.ts`
- Modify: `packages/nexum-application/src/configured-loop.ts`, `packages/nexum-integrations/src/openai-model.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Test: Core/Application/Server model and runtime tests

- [ ] **Step 1: Add RED tests for default changes and restart**
- [ ] **Step 2: Persist the non-secret model snapshot on Session admission**
- [ ] **Step 3: Resolve all later executions from the snapshot**
- [ ] **Step 4: Add idle-only Session model change and audit event**
- [ ] **Step 5: Verify unavailable model errors preserve history and snapshot**
- [ ] **Step 6: Run package tests and commit with `feat(core): bind sessions to model snapshots`**

## Task 5: Permission and Question recovery

**Files:**
- Modify: `packages/nexum-core/src/permission.ts`, `packages/nexum-application/src/context.ts`
- Modify: persistence interaction stores and Server interaction routes
- Test: permission, question, server restart, and cross-Session tests

- [ ] **Step 1: Add RED restart and repeated-reply tests**
- [ ] **Step 2: Separate durable interaction records from in-process waiters**
- [ ] **Step 3: Restore waiters where safe and expose `recovery_required` where not safe**
- [ ] **Step 4: Make reply/cancel state transitions idempotent and Session-scoped**
- [ ] **Step 5: Run interaction tests, `bun run check`, and commit with `fix(core): recover chat interactions safely`**

## Task 6: Event cursor and gap recovery

**Files:**
- Modify: `packages/nexum-persistence/src/events.ts`, SQLite/PostgreSQL event hubs
- Modify: `packages/nexum-server/src/index.ts`, `packages/nexum-client/src/index.ts`
- Test: event hub, server SSE, client reconnect tests

- [ ] **Step 1: Add RED tests for expired cursors and sequence gaps**
- [ ] **Step 2: Persist and expose oldest/latest sequence boundaries**
- [ ] **Step 3: Return stable cursor-expired errors from SSE and history replay**
- [ ] **Step 4: Make Client pause and rebuild from state/history on gap**
- [ ] **Step 5: Verify heartbeat, cancellation, subscriber cleanup, and terminal event behavior**
- [ ] **Step 6: Run focused tests and commit with `fix(client): recover chat event gaps`**

## Task 7: PostgreSQL and runtime boundary hardening

**Files:**
- Modify: `packages/nexum-persistence-postgres/src/*`
- Modify: `packages/nexum-server/src/index.ts`, `packages/nexum-core/src/index.ts`
- Test: PostgreSQL integration/load tests and directory security tests

- [ ] **Step 1: Add real PostgreSQL recovery and multi-process event tests**
- [ ] **Step 2: Implement notification adapter or explicit capability/readiness limitation**
- [ ] **Step 3: Add configurable Session directory root boundary**
- [ ] **Step 4: Run PostgreSQL tests with `NEXUM_TEST_POSTGRES_URL` and record environment evidence**
- [ ] **Step 5: Run full check and commit with `fix(persistence): harden runtime production boundaries`**

## Task 8: Integration verification and release contract

**Files:**
- Modify: the existing Runtime API module documentation
- Verify: all changed packages and OpenSpec artifacts

- [ ] **Step 1: Update one module-level API document with stable/experimental routes, idempotency, errors, cursor recovery, model snapshot, and interaction recovery**
- [ ] **Step 2: Run all focused tests, real PostgreSQL tests when configured, and root `bun run check`**
- [ ] **Step 3: Run OpenSpec validation and consistency audit against `chat-runtime-reliability`**
- [ ] **Step 4: Run code review, backend reliability, REST API documentation, and final audit gates**
- [ ] **Step 5: Commit with `docs: document chat runtime reliability contract`**

