# Tasks

## 1. 交付 CSV/XLSX 附件上下文能力

- [x] 1.1 以失败测试覆盖 CSV 引号/换行、XLSX 多工作表、空/损坏/超限文件、ChatSurface 校验和 Prompt 上下文。
- [x] 1.2 增加 `xlsx` 依赖和表格解析模块，将 CSV/XLSX 转换为带工作表边界的 TSV 文本，并接入现有附件分发。
- [x] 1.3 更新文件选择器可访问名称、ChatSurface/根 README/中文 README，明确表格限制、普通 LLM 路由和不解析内嵌图片/图表的边界。
- [x] 1.4 通过 ChatSurface 包测试、typecheck、构建、根目录 `bun run check`、`git diff --check` 和 `openspec validate table-attachment-parsing --strict`，完成审计后提交并合并到 `dev-v0.0.1`。
