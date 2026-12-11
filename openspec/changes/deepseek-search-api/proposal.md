# Proposal

## Why

Test Workbench 的 DeepSeek `web_search` 当前持续返回上游失败，而同一 Runtime 的 `web_fetch` 正常。原因是 DeepSeek Search Provider 使用了旧 API 路径和请求字段，无法命中官方 Search API。

## What Changes

- 将 DeepSeek Search 默认 endpoint 修正为官方 Search API endpoint。
- 将搜索数量字段从旧的 `max_results` 修正为 DeepSeek API 使用的 `count`。
- 增加 endpoint、请求体和官方响应字段的回归测试。

## Capabilities

### New Capabilities

- `deepseek-search-provider`: DeepSeek Search Provider 对官方 Search API 的请求和结果规范化行为。

### Modified Capabilities

- 无。

## Impact

- 影响 `packages/nexum-integrations/src/web-search.ts` 及其测试。
- 不改变 `nexum-ai/web` 公共工具 schema，不影响 Tavily、Exa、SearXNG 或 Web Fetch。
