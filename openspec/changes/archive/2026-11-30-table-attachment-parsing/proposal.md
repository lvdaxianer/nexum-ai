# Proposal

## Why

当前 ChatSurface 可以读取 Markdown、TXT、PDF 和 DOCX，但用户上传 CSV 或 XLSX 时会被当作不支持的附件。表格是常见的业务输入，应该在发送 Prompt 前转换为模型可理解的结构化文本，而不是要求用户手动复制内容。

## What Changes

- 增加 CSV 附件的本地结构化文本解析。
- 增加 XLSX 工作簿的本地解析，保留工作表边界和显示值。
- 扩展 ChatSurface 的文件选择器、大小校验和错误反馈。
- 将解析后的表格文本复用现有附件 Prompt 上下文交给默认普通 LLM。
- 保持图片附件的多模态路由不变，不在本次变更解析表格内嵌图片或图表。
- 更新 ChatSurface、根 README 和中文 README 的支持范围与限制说明。

## Capabilities

### New Capabilities

无。本次变更扩展现有聊天附件上下文能力，不创建新的独立能力边界。

### Modified Capabilities

- `chat-surface`: 将本地表格附件纳入现有文本附件上下文要求。

## Impact

- 影响 `packages/nexum-chat-surface` 的附件解析、文件选择器和测试。
- 新增 `xlsx` 浏览器解析依赖，更新 workspace lockfile。
- 不修改 Protocol、Client、Server、Core 或公开 HTTP API。
- 解析在浏览器端完成，CSV/XLSX 内容随已有 Prompt 文本上下文保存和回放。
