# Proposal

## Why

Nexum 当前只有普通 Session 与用户触发的 Fork，缺少可由 Agent 在一次运行中异步启动、独立执行、恢复和观察的子代理能力。现在补齐这条能力，可以复用已有 Session、Coding Loop、ExecutionStore 和 SSE 生命周期，同时保持 Core、Protocol、Application 的单向依赖边界。

## What Changes

- 在 Core 增加持久化的 parent-child subagent catalog、生命周期状态和子代理协调器。
- 增加本地 `spawn` 与 `fork` 两种 Agent Tool；子代理使用独立 Session 和 Execution claim，父 Session 不等待其完成。
- 复用已有 Coding Loop 执行 child Session，支持完成、失败、取消、恢复和幂等激活。
- 在父 Session 上发布安全的子代理摘要事件，在 child Session 上保留完整执行事件与 canonical history。
- 在 Protocol/Server/Client 暴露子代理目录、详情、继续、取消和事件契约；Protocol 只定义 DTO、错误和事件，不执行 Core。
- 在 ChatSurface 增加子代理启动回执、子智能体列表、状态展示、子会话打开、继续和 Stop 入口。
- 保留现有普通 Fork 语义；外部 Codex/ACP Provider 不纳入本期实现。

## Capabilities

### New Capabilities

- `subagent-runtime`: 管理本地子代理的创建、父子目录、后台执行、生命周期、恢复、取消和完成通知。

### Modified Capabilities

本期不修改已有能力的既有要求。子代理作为新增能力复用既有 Session、Fork、Run lifecycle、Execution recovery、Event traceability 和 ChatSurface 契约；普通 Session/Fork 行为保持兼容。

## Impact

- Core：新增 subagent domain types、store port、coordinator 和测试。
- Application：组装 coordinator，注册 `subagent`/`subagent_fork` Tool，并接入启动恢复。
- Protocol/Server/Client：新增子代理 DTO、HTTP 操作、SSE 事件和生成客户端检查。
- Chat Surface/Surface Adapter：新增子代理目录和 child Session 交互。
- Persistence：为 memory、file、SQLite、Postgres 提供 SubagentStore 实现或组合入口。
- Documentation：更新 API 文档、模块文档、中文说明和 OpenSpec。

