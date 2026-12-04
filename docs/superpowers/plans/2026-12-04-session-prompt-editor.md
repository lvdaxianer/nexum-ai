# Session Prompt Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 ChatSurface 顶部提供当前 Session 提示词的查看、编辑、保存和清除能力。

**Architecture:** ChatSurface 从 `loadState` 得到当前 Session 提示词，在本地维护编辑草稿和保存状态；可选的 `updateSessionPrompt` 适配器能力将保存请求委托给默认 Nexum Client。弹出面板只更新当前组件快照，不重新加载消息历史。

**Tech Stack:** SolidJS、TypeScript、现有 Nexum Client/Surface Adapter、CSS、Bun test。

---

### Task 1: 扩展适配器更新契约

**Files:**
- Modify: `packages/nexum-surface-adapter/src/index.ts`
- Modify: `packages/nexum-chat-surface/src/index.ts`
- Test: `packages/nexum-surface-adapter/test/adapter-contract.test.ts`

- [ ] **Step 1: Write the failing adapter test**

为默认适配器增加一个受控 fetch 测试，调用 `updateSessionPrompt({ sessionID: "session_001", sessionPrompt: "只输出结论" })`，断言请求为 `PUT /api/nexum/session/session_001` 且 body 为 `{ sessionPrompt: "只输出结论" }`；再用 `sessionPrompt: null` 断言清除请求 body。

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `bun test test/adapter-contract.test.ts` from `packages/nexum-surface-adapter`.
Expected: FAIL because `ChatProtocolAdapter` and the default adapter do not expose `updateSessionPrompt`.

- [ ] **Step 3: Implement the minimal adapter method**

在 `ChatProtocolAdapter` 增加可选方法：

```ts
updateSessionPrompt?(input: { readonly sessionID: ChatSessionID; readonly sessionPrompt: string | null }): Promise<void>
```

默认适配器调用 `client.experimental.nexum.session.update({ sessionID: input.sessionID, sessionPrompt: input.sessionPrompt })` 并通过已有 `readData` 处理响应。

- [ ] **Step 4: Run the focused test and typecheck**

Run: `bun test test/adapter-contract.test.ts && bun typecheck` from `packages/nexum-surface-adapter`.
Expected: all adapter tests pass and TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add packages/nexum-surface-adapter/src/index.ts packages/nexum-chat-surface/src/index.ts packages/nexum-surface-adapter/test/adapter-contract.test.ts
git commit -m "✨ feat(surface): 增加会话提示词更新能力"
```

### Task 2: 添加 ChatSurface 提示词编辑面板

**Files:**
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Modify: `packages/nexum-chat-surface/src/i18n.ts`
- Test: `packages/nexum-chat-surface/test/chat-surface.test.tsx`

- [ ] **Step 1: Write failing interaction tests**

覆盖这些可观察行为：点击顶部入口打开当前提示词；无提示词显示空状态；保存调用适配器并显示新值；清除发送 `null`；保存期间重复点击不增加调用次数；适配器失败后输入仍保留；有未保存修改时 Escape 不关闭面板。

- [ ] **Step 2: Run focused tests to verify they fail**

Run: `bun test test/chat-surface.test.tsx` from `packages/nexum-chat-surface`.
Expected: FAIL because the editor entry, adapter update method, and panel are not present.

- [ ] **Step 3: Implement state and event lifecycle**

新增 `sessionPrompt`, `sessionPromptDraft`, `sessionPromptOpen`, `sessionPromptBusy`、`sessionPromptError` 信号；`applyState` 从 `state.session.sessionPrompt` 同步已保存值；切换 Session 时 `resetState` 清理草稿。保存函数在开始时设置 busy，调用 `adapter.updateSessionPrompt`，成功后更新已保存值并关闭，失败后保留草稿并设置错误。

- [ ] **Step 4: Implement accessible panel markup**

顶部按钮使用 `aria-expanded`、`aria-controls` 和当前状态文案；弹出面板使用带标题的 dialog 区域、关联 label 的 textarea、字符计数、保存/取消/清除按钮。Escape 和外部点击只有在草稿未变化时关闭；取消按钮明确丢弃草稿。

- [ ] **Step 5: Add responsive styles and localized copy**

沿用现有 CSS 变量，在 header 右侧定位面板；限制宽度并在窄容器下切换为占满可用宽度。为 zh-CN、en-US、ja-JP 增加入口、标题、空状态、保存、清除、错误、未保存和不支持更新文案。

- [ ] **Step 6: Run focused tests and typecheck**

Run: `bun test test/chat-surface.test.tsx && bun test && bun typecheck` from `packages/nexum-chat-surface`.
Expected: all ChatSurface tests pass, no type errors.

- [ ] **Step 7: Commit**

```bash
git add packages/nexum-chat-surface/src/chat-surface.tsx packages/nexum-chat-surface/src/styles.css packages/nexum-chat-surface/src/i18n.ts packages/nexum-chat-surface/test/chat-surface.test.tsx
git commit -m "✨ feat(chat): 增加会话提示词编辑器"
```

### Task 3: 集成验证与交付

**Files:**
- Verify: `packages/nexum-client`, `packages/nexum-surface-adapter`, `packages/nexum-chat-surface`
- Verify: `openspec/changes/session-prompt-editor/`

- [ ] **Step 1: Run package checks**

Run `bun run check` from the repository root and rerun affected package tests if the root check does not execute tests.

- [ ] **Step 2: Audit interaction behavior**

确认保存 pending 禁止重复提交、错误保留草稿、空值清除、Escape/外部点击不丢失修改、窄屏不溢出，以及 `aria-expanded`、label、focus-visible 和状态文案可被键盘/辅助技术识别。

- [ ] **Step 3: Mark the OpenSpec task complete and commit integration evidence**

在 `openspec/changes/session-prompt-editor/tasks.md` 标记完成，运行 `openspec validate session-prompt-editor --strict`，提交并合入 `dev-v0.0.1`。
