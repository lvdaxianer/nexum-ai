# Design

## Context

Nexum 的 Coding Loop 以单个 `llm.stream` 步骤推进工具和模型调用。工具超时当前从工具执行 catch 直接抛到 Loop 外层；整体运行定时器则 abort 当前运行并通过 Application 的 `beforeTerminal` 关闭子代理。子代理协调器已经持久化 result 和 settlement，但 `deliverSettlement` 在父 Session 为 running 时提前返回，模型目录仍包含 `subagent_collect`。

## Goals / Non-Goals

**Goals:**

- 将工具超时降级为下一模型步骤可消费的工具结果，保持事件可观察且晚到的工具结果不污染历史。
- 将整体超时限定为当前执行的恢复边界，不把超时扩大为子代理树的取消操作。
- 让 child 终态先写入父 Session 的持久化通知，再在父 Loop 结束或空闲的安全边界启动唯一 continuation。
- 对新模型隐藏 collect，但为旧历史、通知丢失和人工查询保留兼容执行入口。
- 让默认并发容量覆盖五个以上的并行 one-shot 子代理。

**Non-Goals:**

- 不在一个正在执行的模型流中并发注入第二个模型请求；“主动推送”通过持久化 runtime 消息和安全边界唤醒实现。
- 不移除公开的 `subagent_collect` HTTP/内部执行能力。
- 不引入新的 Session paused 状态或跨进程分布式 ownership。
- 不把超时当作成功；整体超时仍发布 `run.timeout`，只是保留可继续事实并保护 child。

## Decisions

### 1. 工具超时是工具结果，不是 Loop 异常

Coding Loop 为超时请求发布一次 `tool.result`/`tool.completed`，将 `{ status: "timeout", errorCode: "timeout" }` 追加到模型可见历史，并继续处理同一模型回复中的其他工具调用。只有取消和普通工具失败继续抛出。这样模型能决定重试、跳过或总结，而不会被运行时替它终止。

### 2. 整体超时只做本次执行的边界收敛

保留 `runTimeoutMs` 的显式配置和 `run.timeout` 公共事件。超时时父 Session 可继续，Application 不调用 `closeChildren`；子代理结果如果此时到达，只追加带 `continuationStatus: blocked` 的安全通知，等待用户继续，不会在失败状态上偷偷启动第二个父运行。无 `runTimeoutMs` 的交互式 Runtime 不新增隐式总时限。

### 3. Durable push + safe-boundary continuation

child 终态先生成稳定 notification ID 和 runtime 消息。父 Session running 时允许写入这条幂等消息，但不直接调用 `continue`；父 Session 完成后由现有 `flushSettlements` 在 safe boundary 触发唯一 continuation。父已失败或取消时只保留可恢复通知，不续跑。

### 4. Model catalog 与兼容执行分离

`subagent_collect` 从 `names` 和 `definitions` 移出，因此新模型不会被要求轮询；ToolPort 仍按旧名称分派 collect，保证历史模型消息和人工兜底查询可执行。

### 5. 默认并发上限提升到 8

默认值从 4 提升到 8，显式传入的上限仍优先。8 覆盖至少 5 个并行子代理的页面验收，并保留容量保护，避免无限派发。

## Risks / Trade-offs

- 工具超时后继续模型可能导致模型重复发起有副作用的工具；超时结果明确标记“执行结果未知”，由模型和权限层决定是否重试。
- 父运行期间写入 canonical runtime 消息，当前运行不会在同一流内读取它；消息以 sourceID 幂等，下一安全边界或人工 continue 读取。
- 整体超时仍会显示 timeout/failed 终态，但 child 不再被连带取消；这保留安全边界，同时允许用户继续，不伪装为成功。

## Verification Plan

1. Core RED/GREEN：工具超时后第二次模型调用完成；整体超时不调用 child close；五个 child 可并发激活；父运行期间 child 结算最终只触发一次 continuation。
2. Application RED/GREEN：新工具目录隐藏 collect 但兼容执行；超时包装不关闭 child。
3. 包级 focused tests、`bun run check`。
4. 启动隔离端口的真实 Runtime，通过页面新建全新 Session，使用用户提供的 Todo 多代理负载，确认至少 5 个子代理、无 collect 轮询、同一 Session 一次性完成且无“继续”恢复。
