# Design

## 目标与边界

本变更把附件看成模型输入的一等数据，而不是把所有文件名硬编码到 ChatSurface。目标是支持 PDF/DOCX 正文问答和图片理解；PDF 中的图片、扫描 PDF 的 OCR、DOCX 的完整版式还原、表格语义重建和 `.doc` 老格式不在本次范围。

## 架构

附件在 ChatSurface 选择后先经过 `AttachmentContext` 归一化：Markdown/纯文本直接读取，PDF 使用 PDF.js 汇总页面文字，DOCX 使用 Mammoth 提取纯文本，图片转换为受限大小的 Base64 媒体。解析失败不提交 Prompt，并保留用户输入与可重试的附件状态。

文本文档继续复用当前的分隔符 Prompt 上下文，确保历史消息只需保存可恢复的文本内容。图片不伪装成 Markdown 或文件路径，而是作为 `NexumImageAttachment` 跟随用户消息进入 Protocol 和 Core；OpenAI-compatible 适配器将其编码为 `image_url` 数据 URL。这样宿主可以替换模型适配器，后续也能增加其他 Provider 的媒体 lowering，而不把 Provider 规则塞进 UI。

图片附件和文档正文都保留文件名摘要。图片原始 Base64 会进入消息历史以支持继续运行和刷新恢复，因此服务端在 HTTP 边界限制 MIME、大小和数量，拒绝未知字段和超限请求。

## 关键数据流

```text
File
  -> detectAttachmentKind
  -> readTextContext | encodeImageAttachment
  -> ChatMessageInput
  -> HTTP Prompt
  -> NexumCodingLoopInput
  -> canonical user ModelMessage
  -> OpenAI-compatible multimodal content
```

## 交互状态

上传按钮在读取期间禁用，发送按钮在解析或提交期间禁用，避免重复提交。解析成功显示文件名和类型；解析或发送失败停止 busy 状态、保留 Prompt 与附件并提示重新选择或重试。用户移除附件只清理本地附件，不修改 Prompt 文本。历史和乐观消息均只显示问题与附件摘要，不把长正文或 Base64 渲染到气泡。

## 验证策略

- Parser 单测覆盖 PDF 文字层、DOCX 段落文字、纯文本、图片编码、未知类型、超限和解析失败。
- Protocol/Server/Core 单测覆盖旧 Prompt 兼容、附件边界校验、历史保存与恢复、图片传递。
- Integrations 单测断言图片被编码为 OpenAI-compatible `image_url`，且不泄露文件路径。
- ChatSurface 单测覆盖选择、成功、移除、发送失败保留附件、历史摘要和重复提交保护；运行现有 package test/typecheck 与根目录 `bun run check`。
