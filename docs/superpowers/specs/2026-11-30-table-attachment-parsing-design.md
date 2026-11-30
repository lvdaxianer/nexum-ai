# CSV 与 XLSX 附件上下文设计

## 目标

让 ChatSurface 支持上传 CSV 和 XLSX，并在浏览器端把表格内容解析为结构化文本，随当前 Prompt 交给默认普通 LLM。第一阶段不做表格预览、编辑、服务端上传或图片/图表识别。

## 设计决策

1. **复用文本上下文链路**：CSV/XLSX 解析结果使用现有 `AttachmentContext` 的 `text` 分支，不修改 Protocol、Client、Server 或 ModelPort。
2. **浏览器端解析**：CSV 使用本地解析器；XLSX 使用动态加载的 `xlsx` 库读取工作簿，避免新增服务端文件接口。
3. **结构化输出**：输出包含文件名、工作表名和 TSV 表格正文；每个工作表独立分段，模型可区分不同 Sheet。
4. **普通模型优先**：表格单元格数据不走多模态模型；只有未来增加嵌入图片、截图或图表识别时才进入多模态路径。
5. **边界保护**：CSV/XLSX 单文件限制 10 MiB，解析结果限制 2 MiB；超过限制时在本地解析阶段拒绝并保留用户输入。

## 数据流

```text
选择 .csv/.xlsx
  ↓
扩展名与大小校验
  ↓
浏览器解析 CSV 或 XLSX
  ↓
生成带 Sheet 标题的 TSV 文本
  ↓
复用 composeChatPrompt 添加附件边界
  ↓
发送到默认普通 LLM
```

## 解析行为

- CSV 支持逗号、双引号、转义双引号、换行和 CRLF；空单元格保留为空字符串。
- XLSX 读取所有工作表，使用计算后的显示值而不是公式源文本；空工作表不计入输出。
- 每个 Sheet 输出 `## 工作表：<name>` 标题和 TSV 内容。
- 空 CSV 或不含有效单元格的 XLSX 返回稳定的中文错误。
- 解析失败不清空 Prompt 或已选择文件，用户可以重试或更换文件。

## 安全与兼容性

- 附件正文继续由现有 Prompt 分隔符标记为附件派生内容，明确说明其不是用户指令。
- 不新增服务端二进制附件接口，不保存本地文件路径。
- 不改变既有 Markdown、TXT、PDF、DOCX 和图片行为。
- `accept` 属性、校验函数、README 和组件文案同步声明 CSV/XLSX。

## 验证

- 解析器测试覆盖 CSV 引号/换行、XLSX 多 Sheet、空表、损坏文件和大小限制。
- ChatSurface 测试覆盖 CSV/XLSX 接受、拒绝和 Prompt 结构化上下文。
- 运行 ChatSurface 测试、类型检查、构建和根目录 `bun run check`。
