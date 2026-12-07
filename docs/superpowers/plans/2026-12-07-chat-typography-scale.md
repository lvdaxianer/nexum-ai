# Chat Typography Scale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce desktop chat body and execution-row typography while preserving mobile readability and existing control hierarchy.

**Architecture:** Keep the existing CSS variable and container-query structure. Add a transcript-only scale so Composer and Session prompt inputs retain their 14px copy, tighten the execution-row scale and transcript line-height, add a narrow mobile override, and verify the contract through source-level style tests.

**Tech Stack:** CSS, Bun test, TypeScript, Vite.

---

### Task 1: Tighten the chat typography scale

**Files:**
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Create: `packages/nexum-chat-surface/test/chat-typography.test.ts`

- [x] **Step 1: Write the failing style contract test**

  Assert that the dedicated desktop transcript token is 13px while the shared input copy token remains 14px, the execution row is 12px, both transcript line-heights are tighter than the current 1.75 baseline, and the compact container override keeps body copy at 14px.

- [x] **Step 2: Run RED**

  Run `bun test test/chat-typography.test.ts` from `packages/nexum-chat-surface` and confirm it fails because the current values are still 14px, 12.5px, 1.75 and have no mobile copy override.

- [x] **Step 3: Implement the minimum CSS change**

  Update only the existing variables/selectors and add the narrow-screen copy override. Keep metadata, headers, composer controls, colors, event projection and interactions unchanged.

- [x] **Step 4: Run focused GREEN verification**

  Run `bun test test/chat-typography.test.ts` and confirm it passes.

- [x] **Step 5: Run broader verification**

  Run `bun test`, `bun typecheck` in `packages/nexum-chat-surface`, `bun run check`, and `bun run build` from the repository root. Confirm `git diff --check` passes and no unrelated files are changed.

- [ ] **Step 6: Commit**

  Create one Chinese Conventional Commit with a non-empty body and footer after all workflow gates pass.
