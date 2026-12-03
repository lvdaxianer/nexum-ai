# Session Fork UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在工作台左侧每个 Session 卡片的 `⋯` 菜单中提供 Fork，会把新 Session 加入列表并自动选中。

**Architecture:** 复用 `@nexum/client` 已存在的实验性 Fork 请求，不修改服务端契约。工作台在 Session 卡片层维护当前 Fork 的 Session ID，成功响应直接作为新快照写入列表和当前选择；菜单使用 Kobalte 的可访问 DropdownMenu，卡片主体改为可聚焦的非按钮容器以避免嵌套按钮。

**Tech Stack:** SolidJS、TypeScript、Kobalte DropdownMenu、Playwright smoke test、Bun。

---

### Task 1: Add the failing Fork card-menu smoke test

**Files:**
- Modify: `packages/nexum-test/test/permission.smoke.spec.ts`

- [ ] **Step 1: Write the failing test**

在 `describe.serial("Nexum UI smoke")` 中增加：

```ts
test.serial("forks a Session from its card menu", { timeout: 15_000 }, async () => {
  browser = await chromium.launch({ nexum: true })
  const page = await browser.newPage()
  const sessionService = createNexumSessionService({ store: createInMemorySessionStore() })
  directory = await mkdtemp(join(tmpdir(), "nexum-ui-fork-"))
  const source = await sessionService.create({ directory, name: "原会话" })
  apiServer = await startNexumServer({ port: apiPort, corsOrigins: [uiOrigin], sessionService })
  uiServer = Bun.serve({ hostname: "127.0.0.1", port: uiPort, fetch: serveBuiltUi })

  await page.goto(uiOrigin)
  const forkRequest = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().includes(`/session/${source.sessionID}/fork`),
  )
  await page.getByRole("button", { name: "会话操作：原会话" }).click()
  await page.getByRole("menuitem", { name: "Fork 会话" }).click()
  const request = await forkRequest

  expect(request.postDataJSON()).toEqual({})
  await expect(page.locator(".session-item").filter({ hasText: "原会话 (Fork)" })).toBeVisible()
  await expect(page.locator(".current-session-directory")).toHaveText(directory)
  await expect(page.locator(".session-id")).toContainText("session_")
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run from `packages/nexum-test`:

```bash
bun run build && bun test test/permission.smoke.spec.ts -t "forks a Session from its card menu"
```

Expected: FAIL because the current UI exposes only one global `会话操作` button and no per-card `Fork 会话` menu item.

### Task 2: Implement the per-card Fork action

**Files:**
- Modify: `packages/nexum-test/src/main.tsx`
- Modify: `packages/nexum-test/src/styles.css`

- [ ] **Step 1: Implement the smallest behavior that makes the test pass**

在 `main.tsx` 中导入 `DropdownMenu`，增加 `forkingSessionID` signal 和 `forkSession(sessionID)` handler。handler 调用：

```ts
const forked = await client.experimental.nexum.session.fork({ sessionID: sourceID })
setSessions((current) => [...current, forked.data])
setSessionID(forked.data.id)
setDirectory(forked.data.directory)
sessionStorage.setItem("nexum.sessionID", forked.data.id)
setNotice(`Session「${forked.data.name}」已 Fork`)
```

用 `DropdownMenu.Root`、`Trigger`、`Portal`、`Content` 和 `Item` 为每个卡片渲染独立菜单；卡片主体使用 `article[role="button"]`，在 Enter/Space 时调用现有 `selectSession`，菜单触发器阻止冒泡。Fork pending 期间仅禁用当前卡片的菜单项，`finally` 清理 pending；错误写入 notice 并恢复可重试状态。

- [ ] **Step 2: Run the focused test to verify it passes**

```bash
bun run build && bun test test/permission.smoke.spec.ts -t "forks a Session from its card menu"
```

Expected: PASS；请求体为空，新卡片出现，当前目录保持一致且当前 Session ID 已切换。

### Task 3: Verify interaction and integration quality

**Files:**
- No additional files unless a verification failure requires a focused fix.

- [ ] **Step 1: Run focused package checks**

```bash
bun run --cwd packages/nexum-test typecheck
bun run --cwd packages/nexum-test build
```

- [ ] **Step 2: Run the complete repository check**

```bash
bun run check
```

Expected: lint and all package type checks pass；不得从仓库根目录运行 Bun test。

- [ ] **Step 3: Review the diff against the OpenSpec acceptance criteria**

确认仅修改工作台 UI、测试和相关样式；Fork 使用已有客户端方法；同一卡片 pending 防重复；成功自动选中；失败不清空原状态；未修改 Protocol/Server/生成客户端。

### Task 4: Commit the completed task

**Files:**
- All files from Tasks 1–3.

- [ ] **Step 1: Run the task audit and commit**

```bash
git diff --check
git status --short
git add packages/nexum-test/src/main.tsx packages/nexum-test/src/styles.css packages/nexum-test/test/permission.smoke.spec.ts openspec/changes/session-fork-ui docs/superpowers/specs/2026-12-03-session-fork-ui-design.md docs/superpowers/plans/2026-12-03-session-fork-ui.md
git commit -m "feat(nexum-test): add session fork menu"
```

提交前必须确认没有暂存 `.playwright-mcp/`、`.superpowers/` 临时文件或凭据，并在提交正文/footer 中记录 OpenSpec 变更。
