# Task Duration Display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在目标模式下为每次用户 Prompt 提供从服务端受理到最终终态的可恢复端到端耗时，并在 ChatSurface 输入框上方持续显示。

**Architecture:** 以现有 `executionID` 作为一次用户任务的稳定身份，在执行声明中持久化任务开始/结束/耗时摘要。Core/Server 通过现有生命周期事件传播时间，Session 状态提供刷新与重连恢复，ChatSurface 只做实时显示投影。根目录 `AGENTS.md` 同步将当前默认分支约定改为 `develop`。

**Tech Stack:** Bun、TypeScript、Nexum Core/Protocol/Server、内存/文件/SQLite/PostgreSQL Persistence、Solid ChatSurface、Bun test、OpenSpec。

---

## Task 1: Core 执行计时与持久化

**Files:**

- Modify: `packages/nexum-core/src/index.ts`
- Modify: `packages/nexum-persistence/src/execution-store.ts`
- Modify: `packages/nexum-persistence-sqlite/src/store.ts`
- Modify: `packages/nexum-persistence-postgres/src/stores.ts`
- Modify: `packages/nexum-persistence-memory` and `packages/nexum-persistence-file` exports/implementation paths discovered from existing execution-store tests
- Test: existing Core and persistence execution-store test files

- [ ] **Step 1: Write the failing Core timing tests**

  Add focused tests for: one task start time, goal-mode multi-step reuse, waiting time inclusion, completed/failed/cancelled/timeout settlement, duplicate terminal settlement, and recovery retaining the original start time.

- [ ] **Step 2: Run the focused Core tests and confirm RED**

  Run from the affected package directory:

  ```bash
  bun test test/<execution-lifecycle-test>.test.ts
  ```

  Expected: failure because task timing fields and settlement behavior are not present.

- [ ] **Step 3: Implement the minimal Core timing contract**

  Extend the execution record with optional task timing metadata. Capture the server-side UTC start timestamp at admission, carry the same execution ID through the full Coding Loop, and compute a non-negative final duration exactly once at terminal settlement. Do not use Session `createdAt` or `updatedAt`.

- [ ] **Step 4: Update persistence adapters and legacy reads**

  Preserve the new fields in memory, file, SQLite and PostgreSQL adapters. When old payloads omit the fields, keep the existing lifecycle/recovery behavior and return undefined timing rather than guessing a duration.

- [ ] **Step 5: Run focused tests and typechecks**

  ```bash
  cd packages/nexum-core && bun test
  cd ../nexum-persistence && bun test
  bun typecheck
  ```

  Expected: all timing and adapter tests pass with no new type errors.

- [ ] **Step 6: Commit the atomic Core/persistence task**

  Before committing, run `git diff --check` and the project-hygiene `git ls-files` secret/artifact check. Commit only the related implementation, tests and OpenSpec planning files with a Chinese Conventional Commit and `Refs: OpenSpec task-duration-display task 1`.

## Task 2: Protocol, Server state and API documentation

**Files:**

- Modify: `packages/nexum-protocol/src/index.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Modify: `packages/nexum-client/src/index.ts` only if generated source is not the authoritative output
- Modify: `apis/nexum.md`
- Test: `packages/nexum-server/test/*`, `packages/nexum-protocol/test/*`

- [ ] **Step 1: Write failing Protocol/Server contract tests**

  Assert that start and terminal events expose the task timing summary, Session state exposes active or last task timing, duplicate terminal delivery is idempotent, recovery preserves the original start time, and legacy records remain readable.

- [ ] **Step 2: Run the focused tests and confirm RED**

  ```bash
  cd packages/nexum-protocol && bun test
  cd ../nexum-server && bun test test/server.test.ts test/protocol-v1.test.ts
  ```

  Expected: failures identify missing timing fields or state mapping, not test syntax errors.

- [ ] **Step 3: Implement the public timing types and mappings**

  Add the smallest typed public representation for task timing, map it through existing state and lifecycle responses, preserve stable error/status behavior, and do not introduce a new event family when the existing run/session lifecycle can carry the summary.

- [ ] **Step 4: Update the module API document**

  In `apis/nexum.md`, update the existing Session module sections for `GET /api/nexum/session/{sessionID}/state`, `POST /api/nexum/session/{sessionID}/prompt`, and the SSE events route. Document timing fields, status semantics, required headers/cookies as applicable, success and error responses, and runnable curl/JSON examples.

- [ ] **Step 5: Regenerate and verify the client**

  ```bash
  cd packages/client
  bun run generate
  bun typecheck
  bun test
  ```

  Expected: generated client output is produced by the generator and public types match Protocol/Server behavior.

- [ ] **Step 6: Commit the atomic Protocol/Server task**

  Run REST API documentation coverage review, `git diff --check`, and the focused Protocol/Server tests before committing with `Refs: OpenSpec task-duration-display task 2`.

## Task 3: ChatSurface timer and recovery UI

**Files:**

- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/i18n.ts`
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Test: `packages/nexum-chat-surface/test/chat-projection.test.ts` and the relevant UI/component test files

- [ ] **Step 1: Write failing ChatSurface tests**

  Cover: live increment from server start time, waiting state continues incrementing, terminal freeze uses server duration, new Prompt resets only the active timer, reconnect restores by execution ID, duplicate terminal events do not duplicate UI, and interval cleanup occurs on unmount.

- [ ] **Step 2: Run the focused tests and confirm RED**

  ```bash
  cd packages/nexum-chat-surface
  bun test test/chat-projection.test.ts
  ```

  Expected: failures identify the missing timer projection and status rendering.

- [ ] **Step 3: Implement the timer projection**

  Add one task timing state keyed by `executionID`. Start one interval only after server admission/start data is available, calculate display elapsed time from the server timestamp, and replace it with server terminal `taskElapsedMs` when settled. Ensure waiting events change copy without pausing the clock.

- [ ] **Step 4: Render the marked status area and localized copy**

  Render the timer in the existing task status region immediately above the composer, keep Token usage separate, add Chinese/English copy, semantic status feedback and stable `data-task-timer`/`data-task-status` attributes, and preserve narrow-screen input/cancel layout.

- [ ] **Step 5: Verify lifecycle behavior and UI tests**

  ```bash
  bun test test/chat-projection.test.ts
  bun typecheck
  ```

  Also run the relevant browser/component smoke test with a delayed event stream to verify refresh/reconnect, permission wait, completion, failure and cancellation.

- [ ] **Step 6: Commit the atomic ChatSurface task**

  Review the frontend interaction checklist for long-running work, timer cleanup, semantic status and responsive layout. Run `git diff --check` and commit with `Refs: OpenSpec task-duration-display task 3`.

## Task 4: Default branch documentation and integration verification

**Files:**

- Modify: `AGENTS.md`
- Modify: `openspec/changes/task-duration-display/tasks.md` after each task gate passes
- Test/verification: repository status, OpenSpec validator and root checks

- [ ] **Step 1: Update the current branch convention**

  Change only the current project rule in `AGENTS.md` so the default branch, base branch, PR target and diff baseline use `develop`. Do not rewrite historical records that accurately refer to `dev` or alter `.git/config` as a tracked project change.

- [ ] **Step 2: Run project hygiene checks**

  ```bash
  git ls-files | rg '(^|/)(\.env|.*credentials.*|.*\.pem$|.*\.key$)' || true
  git diff --check
  git status --short
  ```

  Expected: no newly tracked secrets or generated artifacts, no whitespace errors, and only scoped files changed.

- [ ] **Step 3: Run broader verification**

  ```bash
  openspec validate task-duration-display --strict
  bun run check
  ```

  Run any package-level checks required by earlier tasks again after all merges.

- [ ] **Step 4: Complete audit and integration**

  Re-read proposal/specs/design/tasks, run plan-implementation consistency review, code-review-spec, backend reliability and frontend interaction reviews, mark this task complete only after the per-task audit passes, then commit with `Refs: OpenSpec task-duration-display task 4`.

## Workflow follow-up

- Archive `task-duration-display` only after all tracked tasks, API docs, generated client, reviews and verification pass.
- Merge every task branch with `--no-ff` into the confirmed `develop` integration branch, verify ancestry, then remove only the clean task worktree and task branch.
- The GitHub repository's remote default branch setting, if still `dev`, must be changed separately in the hosting settings; this repository commit only changes the checked-in project convention.
