# Proposal

## Why

Nexum 当前只应被理解为一个产品 `nexum-ai`，但模型会把 Runtime、数据库、配置来源、客户端和环境误判成多个产品或多个 MCP。用户也无法仅通过自然语言让 Agent 使用 Runtime Registry 注册 Context7，导致界面状态与实际能力脱节。

本变更统一产品级上下文、通用领域上下文和 Agent 工具语义，让 Runtime Registry 成为 MCP 注册、去重、连接状态和操作的唯一事实来源。

## What Changes

- 增加不绑定具体 MCP 名称的全局产品上下文，明确系统只有一个产品 `nexum-ai`。
- 增加通用 MCP 领域语义：MCP Server 属于 Runtime Registry；配置来源、数据库、客户端和环境不是 MCP Server；同一 Server 以 canonical identity 去重。
- 增加 Agent 可调用的 `mcp_registry` 工具，支持通过自然语言注册、查看状态、重试、启用、禁用和移除 MCP Server。
- 增加通用注册解析器和 Provider/Adapter 边界，Context7 仅作为可选的具体预设，不进入产品级上下文。
- 保持远程 HTTP 与本地 stdio 使用统一 Runtime 注册模型，并让状态、数量和工具目录以 Runtime Registry 为准。
- 保留现有右下角 MCP 数量入口和抽屉管理能力，统一其数据来源及 Agent 操作后的刷新语义。

## Capabilities

### New Capabilities

- `product-context`: 为所有模型调用提供统一的单产品上下文，并区分产品、运行时层和资源。
- `agent-mcp-registration`: 允许 Agent 通过统一工具调用 Runtime Registry 管理 MCP Server，并通过通用解析器适配具体 Provider。

### Modified Capabilities

无。现有 Runtime 注册、Session Tool 和右下角控制面能力作为本变更的既有基础复用；新增行为分别由上述两个能力定义。

## Impact

- `packages/nexum-core`：新增产品上下文、通用 MCP 领域上下文和模型调用注入测试。
- `packages/nexum-application`：新增 MCP 注册解析器、Agent 管理工具及 Runtime 控制适配。
- `packages/nexum-test`：补充统一上下文、工具注册和状态快照测试辅助能力。
- `packages/nexum-server`/客户端：若不改变既有 HTTP 契约则仅复用现有 Runtime 控制面；如需修改公开接口，按项目要求生成客户端并补充 API 文档。
- 运行时安全：产品上下文、工具描述和状态快照不得包含 API Key、Authorization、Cookie、环境变量值或其他凭据。
