# Proposal

## Why

目标模式下的 Coding Prompt 可能持续数分钟甚至更久，当前界面只能看到运行状态和 Token 用量，用户无法知道任务已经运行了多久，也无法在任务完成后确认从提交到最终结果的真实耗时。现在已有运行生命周期和恢复机制，适合补充一套以服务端任务准入为起点的端到端耗时能力。

## What Changes

- 为每次用户 Prompt 建立独立的任务耗时记录，并以服务端确认准入时间作为起点。
- 让目标模式下的同一任务覆盖模型调用、工具调用、子代理、权限确认和用户问题等待，不因内部步骤重置计时。
- 在任务运行、等待、完成、失败和取消状态中暴露安全的开始时间、结束时间和总耗时。
- 在 ChatSurface 输入框上方的任务状态区域持续显示实时耗时，并在终态冻结最终耗时。
- 支持刷新、SSE 重连和执行恢复后的计时恢复与终态校准。
- 为内存、文件、SQLite 和 PostgreSQL 执行持久化适配器补充兼容处理。
- 将仓库当前“默认分支为 `dev`”的项目约定改为 `develop`；远端托管平台的默认分支设置不在仓库代码变更内。

## Capabilities

### New Capabilities

- `task-duration`: 记录、恢复并展示一次用户任务从服务端准入到终态的端到端耗时。

### Modified Capabilities

- `chat-surface`: 增加任务耗时的实时、终态和恢复展示要求。
- `nexum-run-lifecycle`: 终态事件携带任务耗时摘要，并保证同一任务的计时边界稳定。
- `session-execution-recovery`: 执行恢复继续使用原任务的开始时间，不重新开始计时。

## Impact

- Core：任务准入、运行生命周期和执行结算。
- Protocol/Client：任务计时事件、Session 状态类型和生成客户端。
- Persistence：执行记录的时间字段及旧记录兼容。
- Server：任务状态读取、事件映射和恢复信息。
- ChatSurface：计时器、状态文案、断线恢复和响应式布局。
- Project documentation：根目录 `AGENTS.md` 的默认分支约定。
- Verification：受影响包测试、客户端生成和根目录检查。
