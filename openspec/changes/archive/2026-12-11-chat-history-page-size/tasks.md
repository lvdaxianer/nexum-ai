# Tasks

## 1. ChatSurface 配置与文档

执行方式：由主 agent 直接完成。本任务只涉及同一 ChatSurface 模块及其文档，改动边界小且共享测试/README 文件，不适合拆分为并行实现 agent。

边界：允许修改 `packages/nexum-chat-surface/src/chat-surface.tsx`、`packages/nexum-chat-surface/test/`、`packages/nexum-chat-surface/README.md`、本 change 的 OpenSpec 文件和 brainstorming 设计文档；不修改 Server、Protocol、Client 生成代码或子代理 transcript 策略。

依赖：已确认 integration branch 为 `develop`，任务 worktree 已创建；实现前须先完成 focused RED。

验证命令：`bun test test/history-page-size.test.ts` 和 `bun test`（在 `packages/nexum-chat-surface`）；`bun typecheck`（同目录）；`bun run verify:docs` 和根目录 `bun run check`。

交接证据：测试证明默认值为 20、自定义值贯穿初始化/刷新/恢复/向上翻页且子代理仍为 5；README 包含属性、默认值、范围和分页行为；OpenSpec validate 通过。

- [x] 1.1 先补充默认值和自定义值的 focused RED 测试，然后实现 `historyPageSize` 属性（默认 20）并让主会话初始化、刷新、恢复和加载更早历史统一使用该值；更新 `packages/nexum-chat-surface/README.md` 说明属性、默认值、1～100 范围、向上翻页行为和保持 50 条兼容写法；完成 plan-implementation consistency audit、code-review-spec、前端交互审查和 per-task audit，并验证 focused tests、完整 ChatSurface tests、包级 typecheck、文档校验、根目录 `bun run check` 与 OpenSpec validate 全部通过

## Workflow follow-up

- 在任务审计通过后标记对应 checkbox，并按项目 commit skill 创建原子提交。
- 将任务分支以 `--no-ff` 合并回 `develop`，完成 worktree closure gate。
- 完成最终审计后归档 OpenSpec change。
