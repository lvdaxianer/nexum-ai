# Tasks

## 1. DeepSeek Search API 修复

- [x] 1.1 先增加 DeepSeek endpoint、`count` 请求字段和 `date` 响应字段的失败测试，确认当前 Provider 不符合官方 API。
- [x] 1.2 修正 Provider 默认 endpoint、请求体和日期映射；运行搜索 Provider 测试和类型检查。

## 2. 验证与交付

- [x] 2.1 执行受影响包测试、`bun run check`、OpenSpec 严格校验和敏感信息审计。
- [ ] 2.2 更新主规格并归档变更，合并到 `develop`。
