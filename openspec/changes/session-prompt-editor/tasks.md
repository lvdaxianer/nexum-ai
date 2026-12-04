# Tasks

## 1. Surface Adapter 更新能力

- [x] 1.1 为默认 ChatProtocolAdapter 增加 `updateSessionPrompt` 可选能力，复用现有 Client Session update 请求，并用 Adapter 测试验证字符串保存与 `null` 清除的请求体。

## 2. ChatSurface 编辑交互

- [ ] 2.1 在 ChatSurface 顶部增加 Session 提示词入口和弹出编辑面板，支持当前值、空状态、字符计数、保存、取消和清除，并用组件测试验证打开与展示。
- [ ] 2.2 实现保存生命周期和草稿保护：pending 禁止重复提交，成功更新当前状态，失败保留草稿并展示错误，未保存修改不能被 Escape/外部点击静默丢弃；用组件测试覆盖这些场景。
- [ ] 2.3 增加中英文/日文文案和响应式、键盘、焦点样式，并通过 ChatSurface 全量测试和类型检查验证无回归。

## 3. 集成验证

- [ ] 3.1 完成代码审查、OpenSpec 严格校验、根目录 `bun run check` 和受影响包测试，确认 Session 提示词编辑器满足保存、清除、失败恢复和可访问性验收。

## Workflow follow-up

- 每个任务完成 RED、GREEN、审计和 Conventional Commit 后合入 `dev-v0.0.1`。
- 全部任务完成后同步必要规格并归档 `session-prompt-editor` OpenSpec change。
