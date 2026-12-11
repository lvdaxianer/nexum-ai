# Proposal

## Why

`@nexum/test` 当前只能验证基础 Runtime 和 UI 流程，无法在本地工作台中直接验证真实的 DeepSeek Web Search。需要一个不改变默认行为的可选入口，让开发者只通过 `NEXUM_AI_USE` 注入凭据即可启用搜索联调。

## What Changes

- `@nexum/test` 启动时检测 `NEXUM_AI_USE`，有值时注册 DeepSeek Search Provider。
- 使用 Web Binding 的 `env` credential source 读取 `NEXUM_AI_USE`，不复制或持久化原始密钥。
- 为 Runtime 绑定 `web_search`，使工作台创建的 Session 可以使用 DeepSeek 搜索。
- 未设置变量时保持 Web Search 默认关闭，不创建 Provider。
- 更新测试模块 README 和 `.env.example`，说明启用方式和占位符。
- 增加配置单元测试，覆盖默认关闭、环境变量绑定和凭据不泄漏。

## Capabilities

### New Capabilities

- `test-deepseek-search`: 为测试工作台提供基于显式环境变量的 DeepSeek Search 可选注入。

### Modified Capabilities

- 无。

## Impact

- 影响 `packages/nexum-test` 启动配置、测试和 README。
- 依赖现有 `@nexum/web` Binding Registry 与 `@nexum/integrations` 的 `DeepSeekSearchProvider`，不新增第三方依赖。
- 不修改生产 Runtime 的默认 Web 行为，不改变公共 Web 契约。
