# 统一 MCP 与 Tool 注册 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让远程 HTTP MCP、本地 stdio MCP、Runtime Tool 和本地 Function Tool 通过清晰的分层适配器进入统一的 Function Calling 目录，并支持 Global/Session 两级 MCP 注册范围。

**Architecture:** Core 定义 MCP 生命周期、Scope 和安全端口；Protocol 定义跨进程契约；Application 组合 Registry、Store、Connector、CredentialStore 和 Tool Catalog；Integrations 实现 HTTP/stdio/OAuth 等适配器；CLI、Client 和 Web 只消费 Runtime 的统一状态。Global MCP 持久化，Session MCP 默认临时并在 Session 关闭时清理。

**Tech Stack:** Bun、TypeScript、`@nexum/core`、`@nexum/protocol`、`@nexum/application`、MCP TypeScript SDK、SolidJS、OpenSpec。

---

## 任务边界

本变更为 L-tier 跨包变更，严格按 OpenSpec `unified-mcp-tool-registration` 执行。默认无 Scope 的 MCP 配置解释为 Global HTTP，以保持旧 Client 和已保存配置兼容。外部 Codex/Claude 配置导入、通过 HTTP 传输 JavaScript 函数闭包不在本次范围内。

## Task 1: Core MCP Scope 与安全身份

**Files:**

- Modify: `packages/nexum-core/src/mcp.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Modify: `packages/nexum-core/src/tools.ts`（仅在权限来源需要时）
- Test: `packages/nexum-core/test/mcp.test.ts`

- [ ] **Step 1: Write the failing Core tests**

覆盖以下行为：缺省 Scope 规范化为 Global；HTTP/stdio 都支持 Global/Session；同一 `scope + serverID` 的等价配置幂等；Global 与 Session 同 ID 不冲突；Session B 不能列出或调用 Session A 的 MCP；安全快照不包含 headers、env token 或 OAuth 凭据。

- [ ] **Step 2: Run focused tests and confirm RED**

Run: `bun test packages/nexum-core/test/mcp.test.ts`

Expected: 新增 Scope 字段、Session 查询和越权调用测试失败，失败原因指向缺少 Scope/Session 行为，而不是测试环境错误。

- [ ] **Step 3: Implement the minimal Core contract**

在 Core 中增加：

```ts
type McpServerScope =
  | { readonly kind: "global" }
  | { readonly kind: "session"; readonly sessionID: string }
```

将 Scope 加入配置和安全 Server 快照；缺省值规范化为 Global；用 `scope + id` 作为 Registry 身份；让 `listServers({ sessionID })` 过滤 Global 与当前 Session；让 `callTool` 在 Connector 前检查 Session 归属。

- [ ] **Step 4: Run focused tests and confirm GREEN**

Run: `bun test packages/nexum-core/test/mcp.test.ts`

Expected: Core MCP 测试全部通过，且现有无 Scope 测试继续通过。

- [ ] **Step 5: Run Core typecheck**

Run: `bun typecheck --cwd packages/nexum-core`

Expected: 无 TypeScript 错误。

## Task 2: Application Runtime 持久化与生命周期

**Files:**

- Modify: `packages/nexum-application/src/index.ts`
- Modify: `packages/nexum-application/src/local-tools.ts`
- Modify: `packages/nexum-application/src/local-functions.ts`（仅补来源绑定）
- Test: `packages/nexum-application/test/mcp-tools.test.ts`
- Test: `packages/nexum-application/test/mcp-runtime.test.ts`（如现有文件不存在则创建）

- [ ] **Step 1: Add failing Runtime tests**

验证 Global 配置写入 Store 并重启恢复；Session 配置只在当前 Registry 存在；Session 关闭后 transport 和 Tool binding 都被释放；HTTP 与 stdio 使用相同 Registry；Session MCP 凭据不会覆盖 Global 凭据。

- [ ] **Step 2: Run focused Runtime tests and confirm RED**

Run: `bun test packages/nexum-application/test/mcp-tools.test.ts packages/nexum-application/test/mcp-runtime.test.ts`

Expected: Session 配置持久化/清理与按 Session Tool Catalog 测试失败。

- [ ] **Step 3: Implement Runtime composition**

Global 配置继续使用现有 `McpServerConfigStore`；Session 配置进入带 Scope 的 Registry，并增加 Session release 操作。release 必须取消 retry timer、关闭 transport、删除 Registry entry，再清理 Tool binding。Tool Catalog 查询必须带当前 `sessionID`。

- [ ] **Step 4: Run focused Runtime tests and confirm GREEN**

Run: `bun test packages/nexum-application/test/mcp-tools.test.ts packages/nexum-application/test/mcp-runtime.test.ts`

Expected: Global/Session 生命周期测试通过，HTTP/stdio 均能进入同一 Runtime。

- [ ] **Step 5: Run Application verification**

Run: `bun typecheck --cwd packages/nexum-application`

Expected: 无 TypeScript 错误。

## Task 3: Protocol、Server 与 Client 适配器

**Files:**

- Modify: `packages/nexum-protocol/src/index.ts`
- Test: `packages/nexum-protocol/test/protocol.test.ts`
- Modify: `packages/nexum-server/src/index.ts`
- Test: `packages/nexum-server/test/mcp-api.test.ts`
- Modify: `packages/nexum-client/src/index.ts`
- Test: `packages/nexum-client/test/mcp.test.ts`
- Docs: 受影响的 `apis/<module>.md` API 模块文档（若公共路由契约改变）

- [ ] **Step 1: Add failing contract tests**

覆盖 HTTP/stdio 输入、Global/Session Scope、默认 Global、公开快照脱敏、Server API 的注册/列表/删除和 Client payload。

- [ ] **Step 2: Run Protocol/Server/Client RED checks**

Run:

```bash
bun test packages/nexum-protocol/test/protocol.test.ts
bun test packages/nexum-client/test/mcp.test.ts
bun test packages/nexum-server/test/mcp-api.test.ts
```

Expected: 新字段和 Session API 测试失败。

- [ ] **Step 3: Implement typed Protocol and HTTP mapping**

Protocol 增加 Scope/transport 类型；Server 将请求映射到 Runtime 注册服务，只对 Global 配置调用 ConfigStore.save；Client 暴露 Scope-aware `mcp.add/list/connect/disconnect/remove`。缺省 Scope 为 Global，缺省 transport 为 HTTP。

- [ ] **Step 4: Run GREEN and API documentation gate**

Run 同上三条测试；若路由请求/响应契约发生变化，按 `rest-api-documentation` 更新一个对应模块文档并验证 Controller-to-module coverage。

- [ ] **Step 5: Run package typechecks**

Run:

```bash
bun typecheck --cwd packages/nexum-protocol
bun typecheck --cwd packages/nexum-client
bun typecheck --cwd packages/nexum-server
```

Expected: 无 TypeScript 错误。

## Task 4: Tool Catalog 与 Function Calling 桥接

**Files:**

- Modify: `packages/nexum-application/src/local-tools.ts`
- Modify: `packages/nexum-application/src/local-functions.ts`
- Test: `packages/nexum-application/test/mcp-tools.test.ts`
- Test: `packages/nexum-application/test/local-functions.test.ts`

- [ ] **Step 1: Add failing catalog tests**

验证 Session A 合并 Global MCP Tool 与 A 的 Session MCP Tool；Session B 只得到 Global Tool；pending/failed/needs_auth MCP 不进入模型目录；MCP、local Function、builtin、plugin 共享 `ModelToolDefinition`，但来源元数据不同。

- [ ] **Step 2: Run RED**

Run: `bun test packages/nexum-application/test/mcp-tools.test.ts packages/nexum-application/test/local-functions.test.ts`

Expected: 当前全量 MCP Tool 加载逻辑会让 Session B 看到 Session A 的 Tool，测试失败。

- [ ] **Step 3: Implement session-aware catalog and source bindings**

`loadMcpTools` 使用当前 Session 查询 MCP；执行绑定保留 MCP transport/server identity；local Function 继续通过进程内执行器工作，不通过 HTTP 序列化；模型 schema 不暴露内部 source 字段。

- [ ] **Step 4: Run GREEN and unauthorized execution checks**

Run focused tests；另验证 Session B 伪造 Session A Tool 名称时在 Connector 前返回 unavailable/permission failure。

## Task 5: CLI 与 Web 状态展示

**Files:**

- Modify: `packages/nexum-cli/src/admin.ts`
- Test: `packages/nexum-cli/test/admin.test.ts`
- Modify: `packages/nexum-test/src/mcp-state.ts`
- Modify: `packages/nexum-test/src/main.tsx`
- Modify: `packages/nexum-test/src/styles.css`
- Test: `packages/nexum-test/test/mcp-state.test.ts`

- [ ] **Step 1: Add failing summary tests**

覆盖 `total/connected/pending/retrying/needs_auth/failed/disabled` 统计、HTTP/stdio、Global/Session 标签，以及 MCP Server 数与 MCP Tool 数分离。

- [ ] **Step 2: Run RED**

Run:

```bash
bun test packages/nexum-cli/test/admin.test.ts
bun test packages/nexum-test/test/mcp-state.test.ts
```

Expected: 当前只显示 Server 总数，缺少 Scope/transport/连接摘要。

- [ ] **Step 3: Implement CLI/Web summaries**

从同一份 MCP 快照派生统计；CLI `mcp list/status` 与 Web Runtime 卡片使用相同语义；Web Session 区域显示当前 Session 的 MCP 摘要；保持 pending/retrying 轮询和页面隐藏清理。

- [ ] **Step 4: Run GREEN and UI typecheck**

Run:

```bash
bun test packages/nexum-cli/test/admin.test.ts
bun test packages/nexum-test/test/mcp-state.test.ts
bun typecheck --cwd packages/nexum-test
```

Expected: 测试和 UI typecheck 全部通过。

## Task 6: 文档与集成验证

**Files:**

- Modify: `docs/zh-CN/capabilities/mcp.md`
- Modify: `docs/capabilities/mcp.md`
- Modify: `packages/nexum-test/README.md`
- Test/Verification: 受影响包和 OpenSpec

- [ ] **Step 1: Document the boundary**

说明 MCP 与 Function Calling 的区别、HTTP/stdio、Global/Session、Runtime 唯一状态源、Tool 命名空间、凭据边界和外部配置不自动导入。

- [ ] **Step 2: Run focused integration tests**

同时启动测试 Runtime，注册 HTTP Global、stdio Global 和 Session MCP，验证 CLI/Client/Web 读取同一快照、Session 隔离、Tool Catalog 和 Session 关闭清理。

- [ ] **Step 3: Run broad verification**

Run:

```bash
bun run check
bun run typecheck:tsc
bun run verify:docs
openspec validate unified-mcp-tool-registration --strict
```

Expected: 所有检查通过，且无敏感信息或工具生成物被纳入提交。

- [ ] **Step 4: Perform final audit**

逐条核对 proposal、两份 spec、design、tasks、代码 diff、API 文档 gate、Core/Application/Server/Client/CLI/Web 测试和运行时行为；修复所有审查问题后再完成任务并提交。

## Commit and integration

每个独立任务通过 RED/GREEN、领域审查、per-task audit 和 secret/artifact 检查后，使用 `commit --style=full` 创建带非空正文、footer 和 OpenSpec 引用的 Conventional Commit，从专用 worktree 合并回 `develop`，验证 ancestry 后再清理 worktree。
