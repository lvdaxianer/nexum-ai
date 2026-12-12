# MCP Bottom-Right Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the left MCP card and provide a bottom-right unified connection indicator with a right-side MCP management drawer and persistent Scope-aware enable/disable actions.

**Architecture:** Extend the existing Core MCP Registry with `setDisabled`, let Application Runtime persist only Global config changes, expose a `PATCH /api/experimental/nexum/mcp/:id` Client path, and render the existing Web `Drawer` from the footer status area. The drawer reuses the current `mcpServers` snapshot, stable merge path, polling, and `ConfirmDialog`.

**Tech Stack:** TypeScript, Bun tests, SolidJS, existing Drawer/ConfirmDialog primitives, hand-written `@nexum/client`, Nexum experimental HTTP API.

---

### Task 1: Core and Application disable lifecycle

**Files:**
- Modify: `packages/nexum-core/src/mcp.ts`
- Modify: `packages/nexum-application/src/index.ts`
- Test: `packages/nexum-core/test/mcp.test.ts`
- Test: `packages/nexum-application/test/runtime.test.ts`

- [ ] **Step 1: Write the failing Core test**

Add a test that registers one Global and one Session MCP with `autoConnect: false`, calls `setDisabled` on each, verifies the returned status is `disabled`, then enables the Global and verifies the connector is called again while the Session remains disabled.

- [ ] **Step 2: Run the focused Core test and verify RED**

Run `bun test test/mcp.test.ts` from `packages/nexum-core`. Expected failure: `setDisabled` is not part of the Registry contract.

- [ ] **Step 3: Implement the Core port**

Add `setDisabled(serverID, scope, disabled)` to `McpRegistry`. Make the entry config mutable, update only the scoped entry, call the existing stop path when disabling, and call the existing connection path when enabling. Preserve the same `scope + id` key and publish the resulting snapshot.

- [ ] **Step 4: Add Application persistence behavior**

Add `setDisabled` to `NexumMcpRuntime`. Resolve the scoped config, call Core, save the updated normalized Global config only when scope is Global, and leave Session registrations in memory.

- [ ] **Step 5: Run Core/Application tests and typecheck**

Run `bun test test/mcp.test.ts` and `bun typecheck` in `packages/nexum-core`; run `bun test test/runtime.test.ts` and `bun typecheck` in `packages/nexum-application`. Expected: all focused tests pass.

- [ ] **Step 6: Commit**

Run `git add packages/nexum-core packages/nexum-application` and commit `feat(mcp): 🔁 支持按 Scope 启用禁用 MCP`.

### Task 2: Protocol, Server, and Client update contract

**Files:**
- Modify: `packages/nexum-protocol/src/index.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Modify: `packages/nexum-client/src/index.ts`
- Test: `packages/nexum-server/test/mcp-api.test.ts`
- Test: `packages/nexum-client/test/mcp.test.ts`

- [ ] **Step 1: Write RED contract tests**

Add Server tests for `PATCH /api/experimental/nexum/mcp/:id` with `{disabled:true}` and `{disabled:false}` for Global and Session scopes. Assert Global config persistence, Session isolation, and no credential fields in responses. Add Client request assertions for method, path, query scope, and body.

- [ ] **Step 2: Run focused API/Client tests and verify RED**

Run `bun test test/mcp-api.test.ts` from `packages/nexum-server` and `bun test test/mcp.test.ts` from `packages/nexum-client`. Expected failure: method not allowed or missing Client method.

- [ ] **Step 3: Implement the Protocol and Client method**

Add a disabled update input type with `disabled: boolean`, expose `mcp.update({ id, disabled, scope })`, and serialize it as `PATCH /mcp/:id` with `sessionID` query when needed.

- [ ] **Step 4: Implement the Server handler**

Add the PATCH route before the existing operation matching, validate a JSON object containing only a boolean `disabled`, call `mcpRuntime.setDisabled` when available, and otherwise call the Registry port. Persist only Global config through the Application Runtime path.

- [ ] **Step 5: Run focused contract tests and typecheck**

Run Server/Client MCP tests and `bun typecheck` in `packages/nexum-protocol`, `packages/nexum-server`, and `packages/nexum-client`. The repository has no `packages/client` generation script; do not edit generated files.

- [ ] **Step 6: Commit**

Run `git add packages/nexum-protocol packages/nexum-server packages/nexum-client` and commit `feat(mcp): 🔌 暴露 Scope-aware 启用禁用 API`.

### Task 3: Bottom-right indicator and MCP drawer

**Files:**
- Modify: `packages/nexum-test/src/main.tsx`
- Modify: `packages/nexum-test/src/drawer.tsx`
- Modify: `packages/nexum-test/src/styles.css`
- Test: `packages/nexum-test/test/mcp-state.test.ts`

- [ ] **Step 1: Add state-model tests first**

Cover the unified bottom-right label (`connected/total`), stable Scope+ID action keys, disabled/enable action labels, and that a Global row can be identified for confirmation without changing the summary shape.

- [ ] **Step 2: Run the focused Web state test and verify RED**

Run `bun test test/mcp-state.test.ts` from `packages/nexum-test`. Expected failure for the new summary/action helpers.

- [ ] **Step 3: Move the rendered entry**

Remove the `#mcp` sidebar section. Add a button in the existing footer bottom-right status area with `MCP · <connected> 已连接 / <total>`, `aria-expanded`, and `aria-haspopup="dialog"`. Keep the previous workspace status text on the left.

- [ ] **Step 4: Render the drawer list**

Reuse `Drawer` and render each MCP row with status, transport, Scope detail, URL/command-safe endpoint, tool count, error summary, retry/authorize, and enable/disable actions. Load tool counts only for connected rows and keep them in a stable signal keyed by Scope+ID.

- [ ] **Step 5: Add safe actions and lifecycle states**

Use per-row busy keys. Call `mcp.update` for enable/disable, use `ConfirmDialog` only for Global disable, preserve rows during refresh, keep polling pending/retrying, close on Escape/overlay, and announce action success/failure through the existing notice/status regions.

- [ ] **Step 6: Style responsive states**

Add bottom-right indicator and drawer list styles for light/dark themes, narrow screens, empty state, loading state, disabled row, and error/retry controls. Keep the drawer width bounded and ensure the footer action remains keyboard reachable.

- [ ] **Step 7: Run Web tests and build**

Run `bun test test/mcp-state.test.ts`, `bun typecheck`, and `bun run build` from `packages/nexum-test`. Expected: focused tests and build pass.

- [ ] **Step 8: Commit**

Run `git add packages/nexum-test` and commit `feat(web): 🧰 将 MCP 管理移入右侧抽屉`.

### Task 4: Integration verification and delivery

**Files:**
- Modify: `openspec/changes/mcp-bottom-right-drawer/tasks.md`
- Verify: all affected package tests, `bun run check`, `bun run typecheck:tsc`, OpenSpec validation

- [ ] **Step 1: Run cross-layer MCP tests**

Run Core, Application, Server, Client, and Web focused MCP tests plus the existing HTTP integration test. Confirm Global disable survives Runtime recreation and Session disable does not affect Global.

- [ ] **Step 2: Run repository checks**

Run `bun run check`, `bun run typecheck:tsc`, `git diff --check`, and `bunx openspec validate mcp-bottom-right-drawer --strict` from the repository root.

- [ ] **Step 3: Review interaction behavior**

Verify empty, loading, failed, retrying, connected, disabled, Global confirmation, repeated-click busy state, Escape, overlay click, and narrow-screen drawer behavior against the frontend interaction checklist.

- [ ] **Step 4: Mark tasks and commit**

Mark all completed tasks in `tasks.md`, run the final diff and secret audit, then commit `chore(mcp): ✅ 完成底部入口与抽屉交付`.
