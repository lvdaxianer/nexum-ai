# 子代理权限审批修复 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让子代理详情抽屉在权限请求等待时始终显示并可靠提交三种审批决策。

**Architecture:** ChatSurface 继续使用现有 parent-child scoped adapter API，不新增协议。权限视图以当前 child 的 pending 查询和 parent/child 有序事件为输入，经版本保护合并到 `subagentPermissions`；抽屉只负责展示和触发父组件已有的回复动作。

**Tech Stack:** Solid JSX、TypeScript、Bun test、Nexum ChatProtocolAdapter、OpenSpec。

---

## 文件结构与职责

- `packages/nexum-chat-surface/src/chat-surface.tsx`：child 权限状态合并、审批动作和详情抽屉控件。
- `packages/nexum-chat-surface/src/styles.css`：抽屉权限区的可见性、窄屏布局和错误提示样式。
- `packages/nexum-chat-surface/test/subagent-permission-drawer.test.ts`：权限抽屉的源级回归契约。
- `openspec/changes/subagent-permission-approval/`：需求、设计和任务追踪。

## Task 1: 子代理权限审批闭环

**边界：** `packages/nexum-chat-surface/**` 与本 change 的 OpenSpec/设计文件；不修改 Core、Protocol、Server、Client、默认权限策略或其他组件。

**实现者：** 主代理直接执行。理由：任务集中在单个 ChatSurface 文件及其紧耦合测试，分派会增加共享状态审查和合并成本。

### Step 1: Write the failing test

在既有 `subagent-permission-drawer.test.ts` 中增加断言：抽屉源码必须包含 `subagentAllowAlways`、三个按钮的 `onPermission` 调用、失败 `role="alert"` 和 parent/child permission event 的同步路径。

运行：

```bash
cd packages/nexum-chat-surface
bun test test/subagent-permission-drawer.test.ts
```

预期：FAIL，原因是当前抽屉只有允许一次和拒绝，且没有抽屉级失败提示契约。

### Step 2: Implement the minimal fix

- 保留 `loadSubagentPermissions` 的生命周期和版本保护。
- 在 child stream 的 `permission.resolved` 中清除对应请求；在 parent stream 中处理 `subagent.permission.requested/resolved` 后再继续其他子代理事件逻辑。
- 在 `SubagentTranscriptModal` 的权限区增加始终允许按钮和可访问的错误提示；使用当前 `busy` 状态禁用三种按钮。
- 仅在 `replySubagentPermission` 成功后清除请求；失败时保持原请求和可重试控件。

### Step 3: Verify focused behavior

```bash
cd packages/nexum-chat-surface
bun test test/subagent-permission-drawer.test.ts
```

预期：PASS，且所有三种决策文案与 parent-scoped reply 调用均存在。

### Step 4: Broader verification and review

```bash
bun test
bun typecheck
bun run check
```

其中 `bun typecheck` 在 `packages/nexum-chat-surface` 目录执行；`bun run check` 在仓库根目录执行。完成后对完整 diff 执行 OpenSpec 一致性检查、`frontend-interaction-guidelines` 检查和 `code-review-spec` 检查。

### Step 5: Commit and integration

确认 focused、broader、审查和 per-task audit 全部通过后，按项目 commit 规范创建原子提交，合并到 `develop`，验证 ancestry，并清理任务工作树。
