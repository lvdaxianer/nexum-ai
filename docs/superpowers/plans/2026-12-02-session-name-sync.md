# Session 首次自动命名与前端同步 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 首条 Prompt 后生成一次 Session 名称，并通过 SSE 同步到宿主前端。

**Architecture:** Core 持久化名称来源并提供原子生成更新；Application 复用当前模型生成标题；Server 在 admission 成功后后台保存并发布有序名称事件；ChatSurface 通过回调把事件增量合并到宿主 Session 列表。

**Tech Stack:** Bun、TypeScript、Nexum Core/Protocol/Server、Solid ChatSurface、Bun Test、SSE。

---

### Task 1: 扩展 Protocol 事件契约

**Files:**
- Modify: `packages/nexum-protocol/src/index.ts`
- Test: `packages/nexum-protocol/test/protocol.test.ts`

- [ ] 写失败测试：构造 `NexumEvent<"session.name.updated">`，验证类型数据包含 `name` 与 `updatedAt`。
- [ ] 运行 `cd packages/nexum-protocol && bun test test/protocol.test.ts`，确认新事件类型尚不存在而失败。
- [ ] 添加事件常量和数据类型映射，保持旧事件兼容。
- [ ] 运行同一测试确认通过，并执行 `bun run generate`（按项目规则从 `packages/client`）。

### Task 2: 实现 Core 名称来源和原子自动命名

**Files:**
- Modify: `packages/nexum-core/src/index.ts`
- Test: `packages/nexum-core/test/session.test.ts`

- [ ] 写失败测试：默认名称可生成、显式名称不可生成、手工更新阻止迟到生成、重复生成不改变名称。
- [ ] 运行 `cd packages/nexum-core && bun test test/session.test.ts` 确认 RED。
- [ ] 实现 `nameSource` 内部字段、`updateGeneratedName` 串行更新和旧记录兼容推断。
- [ ] 运行测试确认 GREEN，并执行 `cd packages/nexum-core && bun typecheck`。

### Task 3: 实现 Application 标题生成器

**Files:**
- Create: `packages/nexum-application/src/session-title.ts`
- Modify: `packages/nexum-application/src/index.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Test: `packages/nexum-application/test/session-title.test.ts`

- [ ] 写失败测试：只返回文本 chunk、清理引号/换行、拒绝空值和超过 40 字符，并传入固定系统提示。
- [ ] 运行 `cd packages/nexum-application && bun test test/session-title.test.ts` 确认 RED。
- [ ] 实现 `NexumSessionTitleGenerator` 和 Runtime 默认组合，失败以 `undefined` 表示。
- [ ] 运行测试确认 GREEN，并执行 Application typecheck。

### Task 4: Server 触发生成并发布 SSE 事件

**Files:**
- Modify: `packages/nexum-server/src/index.ts`
- Test: `packages/nexum-server/test/server.test.ts`

- [ ] 写失败集成测试：首条 Prompt 后最终收到 `session.name.updated`；第二条 Prompt 不增加标题模型调用；手工改名后迟到结果不覆盖。
- [ ] 运行 `cd packages/nexum-server && bun test test/server.test.ts` 确认 RED。
- [ ] 在 admission 成功后异步调用生成器，原子持久化后发布事件；标题失败不影响 Prompt。
- [ ] 运行测试确认 GREEN，并执行 Server typecheck。

### Task 5: ChatSurface 与宿主 UI 消费名称事件

**Files:**
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/test/chat-projection.test.ts`
- Modify: `packages/nexum-test/src/main.tsx`
- Test: `packages/nexum-test/test/permission.smoke.spec.ts` 或对应 UI 合约测试

- [ ] 写失败测试：名称事件触发 typed callback，宿主按 ID 更新对应项而保留其他项。
- [ ] 运行 ChatSurface 定向测试确认 RED。
- [ ] 添加 `onSessionNameChange`，在现有 SSE 处理处消费事件；宿主合并返回名称和更新时间。
- [ ] 运行组件测试、UI smoke test 和 package typecheck。

### Task 6: 全量验证与交付

- [ ] 运行受影响包测试、`bun run generate`、根目录 `bun run check` 和 OpenSpec validate。
- [ ] 执行代码审查、计划一致性审计、项目卫生检查和敏感数据扫描。
- [ ] 更新 OpenSpec tasks 完成标记，提交中文 Conventional Commit，合并回 `dev-v0.0.1`。
