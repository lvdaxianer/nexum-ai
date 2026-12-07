# Tasks

## 1. 聊天字体紧凑化

- [x] 1.1 在 `packages/nexum-chat-surface/src/styles.css` 中将桌面正文/用户气泡调整为 13px、执行行调整为 12px，并略收紧正文行高；为桌面字号与 `max-width: 480px` 移动端保护补充 focused 样式契约测试，先验证 RED，再实现 GREEN，最后确认 ChatSurface 测试、typecheck、构建和根目录 check 全部通过。

## Workflow follow-up

- 完成实现审计、代码审查、OpenSpec 严格校验和最终验证。
- 归档 `chat-typography-scale`，并将任务分支合并回 `develop`。
