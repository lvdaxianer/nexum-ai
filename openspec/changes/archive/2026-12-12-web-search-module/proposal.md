# Proposal

## Why

Nexum 当前没有独立的联网检索能力，模型只能使用已有 Host、MCP 和本地工具。需要增加一个可按 Runtime 或 Session 显式绑定的 Web 能力模块，使 `web_search` 与 `web_fetch` 在默认情况下不进入模型工具目录，同时允许宿主选择 DeepSeek、Tavily、Exa 或 SearXNG 等实现而不让 Core 依赖具体供应商。

## What Changes

- 新增内部 `@nexum/web` 模块，并将其发布为 `nexum-ai/web` subpath。
- 在 Web 模块中定义统一的搜索、网页读取、Provider、凭据来源和 Session 绑定契约。
- 支持 `value`、显式 `env` 引用和服务端 credential reference 三种凭据来源；不自动扫描环境变量。
- 默认不注册 `web_search` 与 `web_fetch`；只有 Runtime 或 Session 显式绑定 Web 能力时才注入对应模型工具。
- 在 Integrations 中增加 DeepSeek、Tavily、Exa、SearXNG 搜索适配器和受安全边界保护的 HTTP Fetch 适配器。
- 将 Web Tool 接入现有 Session Tool Catalog、Permission、取消、超时和 Tool Result 生命周期。
- 不把 Web 凭据写入 SessionRecord、extensionContext、消息、模型 Prompt、事件或普通 API 响应。
- 更新单包发布 manifest、模块索引、模块 README、根 README 和构建/发布验证。

## Capabilities

### New Capabilities

- `web-access`: 提供显式绑定、按 Session 隔离、可插拔 Provider 的 `web_search` 与 `web_fetch` 能力。

### Modified Capabilities

无。现有 Session Tool、Host 安全、发布和文档规范继续作为本能力的集成约束；本 change 只新增 Web 能力契约。

## Impact

- Affected source: `packages/nexum-core`, new `packages/nexum-web`, `packages/nexum-integrations`, `packages/nexum-application`, and release scripts.
- Affected tests: Core Web contract tests, Web binding/catalog tests, Integration provider tests, Application tool/runtime tests, and package/release verification tests.
- Affected public surface: new `nexum-ai/web` subpath and optional Application Runtime/Session Web binding APIs; no Web capability is enabled by default.
- External systems: DeepSeek, Tavily, Exa, SearXNG and arbitrary HTTP(S) page sources are contacted only after an explicit Provider binding and remain behind injected fetch/credential boundaries.
