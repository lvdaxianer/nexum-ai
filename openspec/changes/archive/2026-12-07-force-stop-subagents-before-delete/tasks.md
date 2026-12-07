# Tasks

## 1. 删除冲突与强制停止交互

- [x] 1.1 为父 Session 删除遇到活动子 Session 的场景补充 Playwright smoke 测试，验证二次确认、逐个取消、终态等待、删除重试、按钮忙碌态和失败后保留 Session
- [x] 1.2 在工作台实现运行冲突识别、活动子 Session 列表读取、停止并等待终态、删除重试及 caller-safe 错误恢复，并验证上述 smoke 测试通过

## 2. 集成验证

- [x] 2.1 运行前端类型检查、OpenSpec 严格校验、差异检查和根目录 canonical check，确认无 API/数据库回归

## Workflow follow-up

- 完成代码审查与每任务审计后，将任务标记为完成并提交。
- 将任务分支以 no-ff 合并回 `develop`，验证 ancestry 后清理 worktree。
- 归档 OpenSpec change，并确认集成分支包含完整变更。
