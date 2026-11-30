# Design

## Context

`packages/nexum-chat-surface/src/attachment-context.ts` 目前按扩展名支持 Markdown、TXT、PDF、DOCX 和图片。文本类附件在浏览器端读取后复用 `buildChatMessageInput` 的 Prompt 上下文；图片则保留为独立媒体字段，交给已配置的多模态模型。CSV/XLSX 属于表格文本输入，不需要修改 Core 或模型协议。

## Decisions

### 浏览器端解析

解析放在 ChatSurface 所在浏览器端，和现有 PDF/DOCX 解析位置一致。CSV 采用本地 RFC 4180 解析逻辑；XLSX 动态导入 `xlsx`，读取工作簿和每个工作表。第一阶段不引入服务端上传 API，也不做 OpenCode 那种表格预览器。

### 统一为文本上下文

新增 `table-attachment.ts` 只负责把表格转换为结构化文本。`attachment-context.ts` 负责扩展名、MIME、大小校验和分发。解析结果仍返回 `AttachmentContext` 的 `kind: "text"`，因此既有 Prompt 分隔符、历史保存、失败恢复和普通 LLM 路由全部复用。

### 输出格式与限制

CSV 和 XLSX 都输出带工作表标题的 TSV。CSV 使用单个隐式工作表；XLSX 使用实际工作表名。XLSX 单元格使用显示值，避免把公式源文本直接暴露给模型。输入上限为 10 MiB，归一化文本上限为 2 MiB，超过上限时拒绝而不是静默截断。

### 错误与安全

错误消息必须包含文件名和下一步，例如“请拆分文件后重试”。解析失败时不清空 Prompt 或附件。表格正文继续通过现有附件上下文边界传给模型，并声明内容是附件派生数据，不是用户指令。表格中出现的指令性文字不提升为系统或用户指令。

## Alternatives Rejected

- **OpenCode 的完整 `@betteroffice/xlsx` Worker/预览器**：适合表格网格、公式、图表和交互式预览，但超出当前“解析后交给模型”的目标，引入的 WASM 和 UI 复杂度没有必要。
- **服务端解析**：适合超大文件和统一资源控制，但需要新的二进制上传接口、临时文件清理和授权边界；当前文本附件已经在客户端解析，保持同一边界更简单。

## Verification

验证真实 CSV 引号和换行、真实生成的多工作表 XLSX、空/损坏/超限文件、Prompt 边界和原有图片分支。执行 ChatSurface 包测试、类型检查、构建、根目录 `bun run check` 与 `openspec validate --strict`。
