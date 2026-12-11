# Tasks

## 1. 双工具注入

- [x] 1.1 修改测试配置测试，要求有 `NEXUM_AI_USE` 时包含 `deepseek` 与 `http-fetch` Provider，以及 `search`/`fetch` 两个 Runtime binding；先运行确认当前实现失败。
- [x] 1.2 注册 `HttpWebFetchProvider` 并绑定 `http-fetch`，验证无 API Key 时仍然关闭、有 Key 时新 Session catalog 同时包含 `web_search` 和 `web_fetch`。

## 2. 文档与验证

- [x] 2.1 更新测试工作台 README，说明 Search 使用 API Key、Fetch 使用本地安全 HTTP Provider。
- [x] 2.2 执行聚焦测试、类型检查、`bun run check`、OpenSpec 严格校验和敏感信息审计。

## Workflow follow-up

- 合并到 `develop` 后归档 `test-web-tools` OpenSpec 变更。
