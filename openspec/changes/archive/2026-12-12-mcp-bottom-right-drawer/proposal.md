# Proposal

## Why

当前 MCP 状态信息放在左侧 Runtime 管理卡片中，占用工作区导航空间，且入口同时展示了过多 Global/Session 和生命周期统计。用户更需要在主工作区底部快速知道“当前有多少 MCP 已连接”，并在需要时通过抽屉集中管理和恢复连接。

## What Changes

- 删除左侧 MCP Servers 管理卡片，释放侧栏空间。
- 在主内容底部右下角增加统一 MCP 连接入口，只显示连接数量和总体状态，不区分 Global/Session。
- 点击入口打开右侧 MCP 列表抽屉，展示名称、状态、transport、Scope、工具数量和安全错误摘要。
- 在抽屉中支持重试、启用和禁用；Global MCP 禁用前显示会影响所有 Session 的确认提示。
- 为 MCP Runtime 增加 Scope-aware 的启用/禁用更新能力，并保证 Global 配置持久化、Session 配置临时生效。
- 保持 pending/retrying 轮询、可见性恢复刷新、稳定列表合并和 MCP Server/Tool 数量分离。

## Capabilities

### New Capabilities

- `mcp-runtime-control-surface`: 定义底部状态入口、右侧 MCP 管理抽屉及启用/禁用交互。

### Modified Capabilities

- `mcp-runtime-registration`: 增加已注册 MCP 的 Scope-aware 启用/禁用更新语义，并明确 Global 持久化与 Session 临时生命周期。

## Impact

- 修改 `packages/nexum-test/src/main.tsx`、`packages/nexum-test/src/styles.css` 和相关 Web 状态测试。
- 扩展 Core MCP Registry、Protocol、Server、Client 的启用/禁用更新路径。
- 更新 CLI/API 契约测试和 MCP 文档/规格；不新增外部依赖。
