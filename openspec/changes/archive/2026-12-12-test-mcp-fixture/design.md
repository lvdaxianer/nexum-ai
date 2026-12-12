# Design

## Context

See `proposal.md` - Why。

当前 `@nexum/test` 已依赖 Application、Integrations、Server 和 Persistence，并通过 `src/dev.ts` 创建 Runtime 与 HTTP Server。Core 已定义 `McpServerConfig`、`McpConnector`、`McpConnection` 和 MCP Registry；Application 已支持 `mcpServers` 初始配置和 `mcpConnector` 注入。现有测试中存在局部连接对象，但测试数据、错误注入和调用观测没有统一边界。

## Goals / Non-Goals

**Goals:**

- 让 MCP Tool 的返回内容由输入参数决定，并保持测试数据确定性。
- 用同一套场景模型驱动进程内、真实 stdio 和本地 HTTP 三种传输。
- 覆盖 Tool、Resource、Prompt、连接、重试、授权、超时、取消、动态目录和 Scope 相关测试。
- 让 Test Workbench 默认拥有一个可交互的 `test-mcp`，且不访问外网或使用真实凭据。
- 暴露测试所需的调用记录、失败次数和状态控制，但不把测试控制能力暴露给生产包。

**Non-Goals:**

- 不把 `test-mcp` 发布为生产运行时能力或新的公共 Protocol API。
- 不模拟真实第三方 MCP Provider 的业务数据或网络不稳定性；HTTP Server 只作为本地协议 fixture。
- 不在本变更中重构生产 MCP Registry、权限模型或 OAuth 实现。

## Decisions

### 1. 以场景引擎作为唯一行为来源

定义 `TestMcpScenario` 和 `TestMcpController`，统一维护内置数据、参数校验、动态记录、调用历史、失败计数和延迟配置。三种传输只负责把 MCP 请求映射到场景引擎，不各自复制业务逻辑。

选择该方式，是为了保证相同输入在不同传输下得到相同结果，并让测试可以在快速进程内模式与真实协议模式之间切换。只写静态 `McpConnection` 会漏掉参数和生命周期问题；为每种传输单独写 fixture 会造成行为漂移。

### 2. Tools / Resources / Prompts 使用真实参数和确定性数据

默认 Catalog 包含 `search_documents`、`get_document`、`calculate_metrics`、`create_test_record`、`slow_operation`、`flaky_operation` 和 `fail_operation` 等工具，并提供文档、报告和记录资源，以及摘要和排障 Prompt。查询支持关键词、分类、分页和是否包含全文；计算支持项目、时间区间和分组方式；写入工具会影响后续查询。

所有输入在 fixture 边界校验。成功返回包含可读文本和结构化数据；业务失败返回稳定的 MCP `isError` 结果；非法参数返回稳定错误摘要。时间、随机 ID 和排序采用固定规则，避免测试抖动。

### 3. 三种传输适配器

- 进程内模式实现 `McpConnector`，直接创建共享场景引擎的 `McpConnection`，用于 Core/Application 快速测试。
- stdio 模式提供独立 Bun 入口，使用官方 MCP SDK 的 stdio transport，通过 `Bun.spawn` 启动，覆盖真实初始化、工具目录、调用、退出和重连。
- HTTP 模式启动本地 loopback MCP Server，使用官方 MCP SDK 的 Streamable HTTP transport，支持测试连接、断开、重试和授权边界，但默认不监听公网。

真实传输 fixture 的关闭函数必须由创建者持有并在测试或 Runtime 关闭时调用；不得让子进程或 HTTP Server 泄漏到后续测试。

### 4. Test Workbench 默认注入与场景选择

`src/dev.ts` 创建 Runtime 时注入 `test-mcp` 的 stdio 配置。默认场景为成功连接，使用工作区内确定性的 fixture 入口。`NEXUM_TEST_MCP_SCENARIO` 选择 `normal`、`slow`、`flaky`、`error` 或 `needs-auth` 等预置场景；未识别的值回退为 `normal` 并保持启动可用。

Workbench 只通过 Runtime/Client 观察真实状态，不直接调用测试控制器；控制器只在 fixture 和测试代码内部使用。

### 5. 测试边界分层

- Fixture 单元测试验证参数到返回结果的映射、状态、计数和重置。
- Application/Core 测试使用进程内 Connector，验证 Registry、Tool Bridge、Permission、超时和取消。
- Integrations/Server 集成测试使用 stdio 和 HTTP fixture，验证真实 MCP SDK transport、注册、重连、资源和 Prompt。
- Workbench 测试只验证默认注入、状态快照和用户可见的调用结果，不重复验证 SDK 协议细节。

## Risks / Trade-offs

- [真实 stdio/HTTP fixture 增加测试时长和清理复杂度] → 所有真实 fixture 暴露显式 `close`，快速测试默认使用进程内模式，并为 stdio/HTTP 单独设置集成测试。
- [参数化数据过于复杂导致测试难以理解] → 内置数据集保持小而有语义，工具返回同时提供简短文本摘要和结构化字段。
- [Workbench 默认 MCP 影响已有测试状态] → 使用固定 ID、独立测试数据目录和可配置注入开关；现有无 MCP 测试保持显式关闭注入。
- [故障场景可能让 Runtime 启动长期等待] → 延迟和失败次数有上限，所有场景支持 AbortSignal 和关闭清理。
- [测试包直接使用 SDK 造成依赖重复] → 仅在私有 `@nexum/test` 声明直接依赖，生产包不引入该依赖。

## Migration Plan

1. 在 task worktree 中先建立 fixture API 和场景测试。
2. 接入进程内、stdio、HTTP 三种 transport，并补充对应集成测试。
3. 将 Test Workbench 默认 Runtime 接入 `test-mcp`，运行现有 MCP 和 Workbench 测试。
4. 更新 README，确认所有 fixture 可关闭、无网络访问和无凭据泄漏。
5. 回滚时移除 Workbench 注入和 fixture 文件即可，不需要数据迁移或生产配置迁移。
