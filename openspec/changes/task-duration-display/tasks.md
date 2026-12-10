# Tasks

## 1. Core 与执行持久化

- [x] 1.1 在 Core 的执行记录契约和任务准入/结算路径中加入可选的 `taskStartedAt`、`taskCompletedAt`、`taskElapsedMs`，确保同一 `executionID` 覆盖目标模式的所有内部步骤，并先为完成、失败、取消、超时和重复结算编写并运行 RED/GREEN focused tests。
- [x] 1.2 更新内存、文件、SQLite 和 PostgreSQL 执行持久化适配器，兼容缺少新字段的旧记录；运行各适配器的恢复、重启和重复终态测试确认字段不会丢失。

## 2. Protocol、Server 与公共文档

- [x] 2.1 扩展 Protocol 的任务计时事件和 Session 状态类型，补充 Server 的任务状态映射与重连恢复测试，确认旧客户端可忽略新增字段且重复终态保持幂等。
- [x] 2.2 更新 `apis/nexum.md` 中受影响的 Session state、Prompt 和事件端点，补充字段表、状态码、鉴权/请求头、完整 JSON 和 curl 示例；运行 REST API 文档覆盖检查确认所有受影响路由仍归属于同一模块文档。
- [x] 2.3 仓库不存在 `packages/client` 或 `bun run generate` 目标；按实际的 `packages/nexum-client` 手写客户端执行测试、类型检查，并显式导出 `NexumTaskTimingSummary`，未编辑任何生成文件。

## 3. ChatSurface 实时耗时展示

- [x] 3.1 在 ChatSurface 状态投影中加入任务计时状态机和格式化逻辑，覆盖运行、等待、完成、失败、取消、新 Prompt、刷新和 SSE 重连；先运行 focused RED/GREEN tests 验证计时器只创建一次并由服务端终态冻结。
- [x] 3.2 在截图橙框对应的输入框上方区域渲染任务耗时，加入中英文文案、语义状态标识和响应式样式；使用 `data-task-timer` 与 `data-task-status` 增加组件测试，确认窄屏/宽屏不遮挡输入和取消操作。
- [x] 3.3 更新 ChatSurface 事件重放、状态恢复和页面生命周期清理逻辑，验证断线重连、页面卸载、任务等待和重复终态不会产生泄漏、归零或重复状态项。

## 4. 项目约定与集成验证

- [x] 4.1 将根目录 `AGENTS.md` 中关于默认分支、基线分支、PR 目标和 diff 基线的当前约定从 `dev` 改为 `develop`，保留历史文档中的旧分支事实；运行 `git diff --check` 和项目卫生检查确认没有新增敏感文件或产物。
- [x] 4.2 运行受影响包的 focused tests/typechecks、根目录 `bun run check`、OpenSpec 严格校验和最终实现一致性审计；受影响包、文档和 OpenSpec 均通过，根 `bun run check` 唯一失败为基线未改动的 `packages/nexum-cli/src/repl.ts:162` 类型错误。

## Workflow follow-up

- 任务完成后按项目流程执行 code-review-spec、后端可靠性、前端交互、TDD、REST API 文档和 per-task audit 门禁。
- 使用中文 Conventional Commit 提交并带 `Refs: OpenSpec task-duration-display task <id>` footer。
- 所有任务完成后归档 OpenSpec change，并将任务分支以 `--no-ff` 合并回 `develop`；远端 Git 托管平台默认分支需另行在仓库设置中确认。
