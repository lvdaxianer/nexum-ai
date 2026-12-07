# 聊天字体紧凑化设计

## 目标

缩小截图中消息流的正文与执行状态字体，让桌面端内容更紧凑；保留标题、控件和移动端正文的可读性。

## 设计

- 新增独立的 `--nexum-chat-fs-transcript: 13px`，让对话正文收紧而不影响 Composer 与 Session prompt 输入框的 14px。
- 将 `.nexum-chat-execution` 从 12.5px 调整到 12px。
- 将 `.nexum-chat-turn-main` 与 `.nexum-chat-copy` 的行高从 1.75 调整到 1.68，保留 Markdown 标题、代码块和表格的专属样式。
- 在 `@container (max-width: 480px)` 中将正文、用户气泡和 Markdown 内容保护为 14px；不改 Composer 控件尺寸。

## 验收标准

- 桌面正文和用户气泡使用 13px。
- 执行状态行使用 12px。
- 桌面正文行高更紧凑。
- 移动端正文不低于 14px。
- 其他字号层级和交互行为不变。
