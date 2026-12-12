# Proposal

## Why

当前 ChatSurface 只能通过文件选择器添加图片，用户从截图工具、浏览器或设计工具复制图片后仍需先落盘再上传，操作链路较长。剪贴板中的图片已经具备现有图片附件所需的数据形态，因此应直接接入已有附件解析和发送流程。

## What Changes

- 在 ChatSurface 主输入框支持粘贴剪贴板图片。
- 仅拦截剪贴板中的图片数据；普通文本粘贴保持原有输入行为。
- 为没有文件名的剪贴板图片生成可读文件名，并复用现有图片类型、大小、解析、移除、重试和发送状态。
- 为粘贴图片增加自动化行为测试，不新增服务端接口或协议字段。

## Capabilities

### New Capabilities

- 无

### Modified Capabilities

- `chat-surface`: 允许用户通过剪贴板图片创建下一条 Prompt 的图片附件，同时保持文本粘贴行为不变。

## Impact

- 影响 `packages/nexum-chat-surface/src/chat-surface.tsx` 及其交互测试。
- 不改变 `AttachmentContext`、Prompt API、服务端接口或 SDK 数据结构。
- 浏览器只读取剪贴板提供的图片 Blob，并继续使用现有图片大小上限和错误恢复路径。
