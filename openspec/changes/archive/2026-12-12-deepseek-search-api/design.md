# Design

## Context

`DeepSeekSearchProvider` 当前默认请求 `https://api.deepseek.com/v1/search`，并发送 `max_results`；DeepSeek 官方 Search API 使用 `POST /v1/tools/search` 和 `count` 字段，响应结果中的发布时间字段为 `date`。

## Goals / Non-Goals

**Goals:**

- 修正默认 endpoint 和请求字段。
- 保留注入 endpoint 的测试能力和统一结果契约。
- 识别官方 `date` 字段为 `publishedAt`。

**Non-Goals:**

- 不改变其他搜索 Provider。
- 不改变 Web Tool 输入输出 schema。
- 不在本次变更中切换到 DeepSeek server-side model web tools。

## Decisions

- 使用官方 `/v1/tools/search` 作为默认地址，保留 `options.endpoint` 覆盖能力。
- 使用 `count` 映射 `maxResults`；DeepSeek 不支持的 `domains`/`recencyDays` 不伪装成其私有字段。
- 保留统一 `normalizeResult`，并补充 `date` 到 `publishedAt` 的映射。

## Risks / Trade-offs

- [Risk] DeepSeek Search API 可能受余额或账户限额影响 → 继续沿用现有 401/403/429/上游错误映射，并在测试中覆盖稳定错误。

## Migration Plan

无需迁移。重新启动 Test Workbench 后，现有 `NEXUM_AI_USE` 配置会自动使用新 endpoint。
