# Tasks

## 1. Session 卡片 Fork 交互

- [x] 1.1 在 `packages/nexum-test` 完成 Session 卡片 Fork 菜单：先以浏览器 smoke 行为证明菜单缺失时失败，再实现 Kobalte 菜单、按 Session ID 的 pending 防重复、成功后返回快照增量追加并自动选中、失败保留原工作区和可重试反馈；通过 focused smoke/等价浏览器验证、`bun run typecheck`、`bun run build`、根目录 `bun run check` 和 `openspec validate session-fork-ui --strict`。

## Workflow follow-up

- 通过代码审查、前端交互检查、TDD RED/GREEN、计划一致性审计和 per-task audit 后，将本任务标记完成并提交。
- 将任务分支合并回 `SOURCE_BRANCH=dev-v0.0.1`，验证 ancestry 后清理任务 worktree。
- 完成最终审计并按仓库 OpenSpec 流程归档 `session-fork-ui`。

## Execution note

本任务由主代理直接执行：`main.tsx` 的卡片 DOM、Fork 状态和浏览器 smoke test 共享同一个交互边界，拆分实现会产生重叠写集；当前直接执行更安全且更快。
