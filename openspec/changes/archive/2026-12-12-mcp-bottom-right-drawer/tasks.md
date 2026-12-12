# Tasks

## 1. Core 与 Application 生命周期

- [x] 1.1 为 MCP Registry 增加 `setDisabled(serverID, scope, disabled)`，覆盖 Global/Session、停止连接、重新启用连接和 Scope+ID 隔离；运行 Core MCP 测试验证。
- [x] 1.2 为 `NexumMcpRuntime` 增加启用/禁用适配，Global 更新写入 ConfigStore，Session 更新保持临时；运行 Application Runtime MCP 测试和 typecheck 验证。

## 2. Protocol、Server 与 Client 契约

- [x] 2.1 增加 `PATCH /api/experimental/nexum/mcp/:id` 的 disabled 输入和 Scope-aware Client 方法；运行 Client/Protocol 契约测试验证请求方法、路径、query 和 body。
- [x] 2.2 实现 Server PATCH handler，校验布尔值、复用 Application Runtime 持久化边界，并覆盖 Global/Session 启用禁用 HTTP 集成测试。

## 3. Web 底部入口与 MCP 抽屉

- [x] 3.1 删除左侧 MCP 管理卡片，在主内容底部右下角显示统一 `connected/total` MCP 入口，不展示 Global/Session 拆分；运行 Web state 测试验证摘要。
- [x] 3.2 复用现有 Drawer 展示 MCP 列表、状态、transport、Scope、工具数量和安全错误摘要；支持空、加载、失败、重试和授权状态，运行 Web typecheck/build 验证。
- [x] 3.3 支持逐行 Retry、Authorize、Enable/Disable；Global Disable 使用 ConfirmDialog 提示会影响所有 Session，Session Disable 不显示全局影响提示；运行交互状态测试验证 busy key、确认和稳定行更新。
- [x] 3.4 补充 Drawer 遮罩点击关闭、Escape 关闭、键盘焦点和深色/窄屏样式，保持 pending/retrying 轮询与背景刷新不闪烁；运行 Web 定向测试验证。

## 4. 集成验证与交付

- [ ] 4.1 运行 Core、Application、Server、Client、Web 的 MCP 定向测试和真实 HTTP 集成测试，确认 Global 禁用持久化、Session 禁用隔离、工具目录不被误计入 Server 数量。
- [ ] 4.2 运行 `bun run check`、`bun run typecheck:tsc`、`git diff --check` 和 `bunx openspec validate mcp-bottom-right-drawer --strict`，完成前端交互清单与敏感信息审计。

## Workflow follow-up

- 完成代码审查、验证和任务勾选后提交并合并回 `develop`。
- 归档 `mcp-bottom-right-drawer`，并确认 `develop` 工作区干净。
