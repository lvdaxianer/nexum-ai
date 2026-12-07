# Subagent Live Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将子代理实时活动窗口改造成与主 Agent 一致的消息流式实时工作台。

**Architecture:** 复用现有 child Session SSE 与 REST 快照，不改变协议。扩展事件投影和实时条目视觉层级，并在 `SubagentLiveTail` 内部维护“跟随底部/暂停跟随/新活动计数”状态；宽屏抽屉和窄屏 inline panel 共用同一套条目组件。

**Tech Stack:** SolidJS, TypeScript, CSS container queries, Bun test, Vite.

---

### Task 1: Build the subagent live workbench

**Files:**
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Modify: `packages/nexum-chat-surface/src/i18n.ts`
- Modify: `packages/nexum-chat-surface/test/chat-projection.test.ts`
- Modify: `packages/nexum-chat-surface/test/subagent-permission-drawer.test.ts`
- Create: `packages/nexum-chat-surface/test/subagent-live-workbench.test.ts`

- [x] **Step 1: Write the failing projection and source contracts**
- [x] **Step 2: Run RED**
- [x] **Step 3: Implement the event projection and interaction state**
- [x] **Step 4: Implement the main-Agent visual hierarchy**
- [x] **Step 5: Add localized interaction copy and accessibility states**
- [x] **Step 6: Run focused GREEN verification**
- [x] **Step 7: Run broader verification**
- [x] **Step 8: Audit and commit**

## Verification evidence

- `bun test`: 78 pass, 0 fail in `packages/nexum-chat-surface`.
- `bun typecheck`: pass in `packages/nexum-chat-surface`.
- `bun run check`: 15 packages successful.
- `bun run build`: successful Vite build.
- `openspec validate 'subagent-live-workbench' --strict`: valid.
