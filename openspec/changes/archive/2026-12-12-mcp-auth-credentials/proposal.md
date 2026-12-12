# Proposal

## Why

MCP 的连接生命周期与凭证生命周期目前只在部分路径上有约束：Runtime 已经能够保存 OAuth 凭证并执行有限重试，但“用户主动禁用”和“连接失败”没有在产品契约中明确区分，控制面在 Runtime 不可用时还可能继续显示旧的已连接状态。随着 MCP 支持需要凭证的远程服务，系统需要一个统一的、面向抽象的认证与连接策略，避免把 Context7 或某个认证协议写死在单一实现中。

## What Changes

- 将 `disabled` 定义为持久化的 Runtime 管理意图；禁用后不得自动连接、自动重试或由手动 Retry 绕过启用状态。
- 将普通网络连接失败与凭证缺失、OAuth 未授权、认证失败区分开；只有可恢复的连接失败进入有限退避重试。
- 引入通用 MCP Credential Reference 和 Auth Adapter 边界，配置只保存非敏感引用，凭证继续由独立 Credential Store 管理。
- 保留现有 OAuth 流程，并为 API Key、Bearer Token 和其他受控认证方式提供可扩展适配点；禁止 Agent、公开 API、状态快照和日志接触凭证原文。
- 让 Agent MCP Registry、HTTP API 和右侧抽屉使用同一 Runtime 状态事实；Runtime 请求失败时不得把旧的已连接状态继续当作当前事实展示。
- 增加 Core、Application、Persistence、Server/Client 和工作台测试，覆盖禁用竞态、重试分类、凭证隔离和错误状态恢复。

## Capabilities

### New Capabilities

- `mcp-credential-management`: 定义 MCP 凭证引用、凭证存储、认证适配器和安全状态视图。

### Modified Capabilities

- `mcp-runtime-registration`: 增加禁用状态对自动连接/重试的强约束，并细化失败、授权和凭证缺失的生命周期。
- `mcp-runtime-control-surface`: 修正 Runtime 不可用时的陈旧状态展示，并让操作按钮严格遵循当前状态。

## Impact

- Core：MCP 配置模型、状态机、连接和重试边界。
- Application：Runtime 装配、Credential Store、Agent `mcp_registry` 操作和错误分类。
- Persistence：File、SQLite、PostgreSQL 的凭证引用与凭证分离存储。
- Integrations：MCP SDK Connector 的认证适配器和 OAuth/API Key 注入边界。
- Server/Client：凭证状态、授权和安全错误的 HTTP/SDK 合约。
- Workbench：右下角 MCP 抽屉的状态、授权、凭证配置和失败恢复交互。
