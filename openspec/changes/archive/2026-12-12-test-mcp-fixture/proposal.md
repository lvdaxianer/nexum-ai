# Proposal

## Why

当前 MCP 测试主要通过零散的 `McpConnection` 假实现或固定 HTTP 响应验证单条链路，无法稳定覆盖真实 MCP 的参数输入、结构化返回、资源与 Prompt、失败重试、超时取消以及进程生命周期。Test Workbench 也缺少一个可以直接交互的、内容丰富且不依赖外网的 MCP Server。

现在需要建立统一的 `test-mcp` 测试能力，让同一组可控场景同时支持快速单元测试和真实 stdio/HTTP 集成测试，并在 Test Workbench 启动时注入一个可操作的测试 MCP。

## What Changes

- 新增场景驱动的测试 MCP fixture，使用参数驱动的查询、计算、创建和失败行为生成 MCP 返回结果。
- 提供丰富的 Tools、Resources 和 Prompts，覆盖文本、结构化 JSON、列表、分页、嵌套对象和错误响应。
- 提供进程内 Connector、真实 stdio MCP 子进程和本地 HTTP MCP Server 三种测试传输，共享同一套场景和数据。
- 提供可观测的调用记录、计数器、场景切换、重置和等待调用控制器。
- 在 `@nexum/test` 的 Test Workbench Runtime 中默认注入确定性的 `test-mcp`，支持通过环境变量切换故障场景。
- 增加 Application、Server、Client、stdio 生命周期和 Workbench 相关测试。
- 更新 `@nexum/test` MCP 使用说明；不修改生产运行时 API 和生成客户端文件。

## Capabilities

### New Capabilities

- `test-mcp-fixture`: 提供可复用、参数化、多传输的测试 MCP Server 和 Test Workbench 注入行为。

### Modified Capabilities

无。

## Impact

- 主要影响 `packages/nexum-test` 的测试 fixture、Runtime 启动入口和测试用例。
- 可能为私有测试包增加 `@modelcontextprotocol/sdk` 直接依赖，用于真实 stdio/HTTP fixture。
- 不新增生产 HTTP 路由，不改变 Protocol、Server 公共契约，不需要生成 Client 文件。
