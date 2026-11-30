# Proposal

## Why

ChatSurface 当前只能把 Markdown 和纯文本文件全文拼接到 Prompt，无法处理用户常见的 PDF、Word 和图片附件。项目希望借鉴 opencode 的附件抽象与模型能力分发方式，让文档问答和图片理解进入同一条可恢复、可测试的聊天链路。

## What Changes

- 新增统一附件上下文模型，区分文本上下文和图片媒体。
- 在浏览器端提取带文字层 PDF 与 DOCX 的正文；不处理 PDF 图片、OCR 或版式还原。
- ChatSurface 支持 `.md`、`.txt`、`.pdf`、`.docx` 和常见图片上传，并提供读取、成功、失败、移除和重试状态。
- 扩展 Session Prompt、Protocol、Core 消息历史和 OpenAI-compatible ModelPort，使图片能够作为多模态用户消息发送。
- 保留文件名和附件摘要，历史消息可以恢复用户问题与附件信息；文档正文继续作为文本上下文持久化。
- 更新公开 HTTP API 文档、依赖和相关契约测试。

## Capabilities

### New Capabilities

- `attachment-context`: 提取 PDF/DOCX 文字、规范化文本附件和图片媒体，并定义大小、类型及错误边界。
- `multimodal-prompt`: 让图片附件通过公开 Prompt 契约进入 Core 消息历史和模型适配器。

### Modified Capabilities

- `chat-surface`: 扩展 ChatSurface 的附件选择、解析、发送、历史回放和失败恢复要求。

## Impact

- 受影响模块：`@nexum/chat-surface`、`@nexum/surface-adapter`、`@nexum/protocol`、`@nexum/client`、`@nexum/server`、`@nexum/core`、`@nexum/integrations`。
- 新增浏览器端 PDF/DOCX 解析依赖；图片以受限大小的 Base64 媒体传输。
- Prompt HTTP 请求和模型消息历史增加可选图片附件字段；旧的纯文本调用保持兼容。
