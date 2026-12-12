# MCP 底部入口与右侧管理抽屉设计

## 背景

现有 Web Workbench 已经能够读取 MCP Runtime 快照、轮询 pending/retrying 状态并在左侧卡片展示统计，但左侧卡片同时承担入口、统计和管理职责。项目已有通用 `Drawer`、`ConfirmDialog` 和稳定列表合并逻辑，本次沿用这些边界，不再引入新的 UI 组件库或状态管理依赖。

## 目标与非目标

目标：

- 在主内容底部右下角提供统一 MCP Server 连接数入口。
- 通过右侧抽屉展示 MCP 列表、状态、transport、Scope、工具数和错误摘要。
- 支持重试、授权、启用和禁用；Global 禁用必须确认影响范围。
- 让启用/禁用在 Runtime 层持久化并保持 Scope 隔离。

非目标：

- 不改变 MCP Tool 与本地 Function Calling Tool 的目录语义。
- 不在入口处展示 Global/Session 拆分。
- 不新增 MCP 注册表之外的第二套连接状态机。

## 设计决策

1. **复用现有 Drawer 与 ConfirmDialog。** `Drawer` 已覆盖右侧面板、焦点语义和 Escape 关闭；补充遮罩点击关闭，并通过 `ConfirmDialog` 处理 Global 禁用确认，避免重复实现叠层行为。
2. **增加 Scope-aware 的 `setDisabled` 端口。** Core Registry 修改当前 scoped entry 的配置并关闭或重新连接 transport；Application Runtime 只对 Global 写回 ConfigStore，Session 更新保持临时。API 使用现有实验性 MCP 资源路径的 `PATCH /mcp/:id`，body 仅包含 `{ disabled }`。
3. **入口只读派生状态。** Web 从同一份 `mcpServers` 快照派生 `connected/total`，点击入口只打开抽屉，不额外请求；抽屉打开时复用现有 polling 和增量 merge。
4. **列表动作按稳定 Scope+ID 锁定。** 每个 action 的 busy key 使用 `scope + id`，避免 Global 与 Session 同 ID 时互相禁用；成功响应只替换对应行，失败保留原状态并显示可重试错误。

## 风险与取舍

- [Risk] Global 禁用会影响多个 Session → [Mitigation] 只在 Global scope 的禁用动作前弹出明确确认，并在列表中持续显示 disabled 状态。
- [Risk] 抽屉刷新期间列表闪烁 → [Mitigation] 保留现有 rows，使用 `mergeMcpServers` 的稳定引用合并，刷新只更新变化行。
- [Risk] 新 API 与手写 Client 契约不同步 → [Mitigation] 同步修改 Protocol/Client/Server 测试，并运行仓库现有 `generate` 约束检查；本仓库没有 `packages/client` 生成包。

## 迁移与回滚

旧的 MCP 配置无需迁移；缺省 `disabled` 仍表示启用。回滚 UI 时可以保留 API 和 Core 能力，不影响旧 Client；回滚 API/Core 时应同时回滚 UI 的启用/禁用操作，列表读取和重试不受影响。
