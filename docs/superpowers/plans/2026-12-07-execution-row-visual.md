# Execution Row Visual Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make model attempt and retry rows transparent, full-width, and hover-stable without changing other execution-row behavior.

**Architecture:** Reuse the existing execution-row component and event projection. Add a semantic class only for model process events, then apply a narrowly scoped CSS override so tool and permission rows retain their current card treatment.

**Tech Stack:** Solid JSX, CSS, Bun test, TypeScript.

---

### Task 1: Add the process-row regression contract

**Files:**
- Modify: `packages/nexum-chat-surface/test/chat-projection.test.ts`
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/styles.css`

- [x] **Step 1: Write the failing test**

  Add a focused assertion that model attempt/retry records expose the process-row semantic marker while tool results do not. Keep the existing event projection as the source of truth and do not duplicate production logic in the test.

- [x] **Step 2: Run the focused test and confirm RED**

  Run `bun test test/chat-projection.test.ts` from `packages/nexum-chat-surface`.

  Expected: the new assertion fails because the execution-row markup/class contract is not present yet.

- [x] **Step 3: Implement the minimal GREEN change**

  In `AgentItemBody`, add `is-model-process` only when `item.eventType` is `model.attempt` or `model.retry`. In CSS, set that variant to `width: 100%`, `max-width: none`, `background: transparent`, and keep its hover background transparent. Leave the base execution-row and mobile grid rules unchanged.

- [x] **Step 4: Run focused verification**

  Run `bun test test/chat-projection.test.ts` from `packages/nexum-chat-surface` and confirm it passes.

- [x] **Step 5: Run broader verification**

  Run `bun typecheck` from `packages/nexum-chat-surface`, then `bun run check` from the repository root. Inspect the diff to confirm only the planned UI files and planning artifacts changed.

- [x] **Step 6: Commit**

  Create one Chinese Conventional Commit with a non-empty body and footer after all workflow gates pass.
