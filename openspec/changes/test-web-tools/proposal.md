# Proposal

## Why

测试工作台在配置 DeepSeek API Key 后目前只暴露 `web_search`，没有暴露已经实现的安全 `web_fetch`，导致模型无法沿着搜索结果继续读取网页内容。

## What Changes

- 在有 `NEXUM_AI_USE` 时同时注册 DeepSeek Search 和 HTTP Web Fetch Provider。
- 为 Runtime 同时绑定 `web_search` 与 `web_fetch`。
- 保持无 API Key 时两个 Web Tool 都默认关闭。
- 增加配置测试和文档说明。

## Capabilities

### New Capabilities

- 无。

### Modified Capabilities

- `test-deepseek-search`: 将测试工作台的显式启用范围从仅搜索扩展为搜索和网页读取。

## Impact

- 影响 `packages/nexum-test/src/web-config.ts`、测试和测试工作台 README。
- 复用现有 `HttpWebFetchProvider`，不新增依赖，不改变生产 Runtime 默认行为。
