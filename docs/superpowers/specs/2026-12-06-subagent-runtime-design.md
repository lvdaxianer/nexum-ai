# 子代理 Runtime 设计

## Goal

把 deepseek-harness 的本地 `spawn`/`fork` 子代理语义移植到 Nexum-AI，同时保持 Core、Protocol、Application 的单向依赖：Core 负责领域状态和执行编排，Protocol 只负责公共契约，Application 负责 Runtime 组合和入口适配，页面只消费 Client/Surface Adapter。

## Scope

本期实现本地 continuable child 和本地 one-shot child：

- `spawn` 创建空白 child Session 并异步运行。
- `fork` 复制父 Session 已完成 canonical history 后异步运行。
- child 拥有独立 Session ID、消息历史、事件序列和 Execution claim。
- parent catalog 持久化直接子代理关系和可安全展示的摘要。
- 父 Session 立即得到 activation receipt，完成时得到 settled 摘要事件。
- 页面可查看子代理状态、打开 child Session、继续可续接 child、发送 Stop。

外部 Codex/ACP Provider、跨机器调度、分布式锁和复杂 Agent Team 协作留到后续变更。

## Layer Boundaries

```text
ChatSurface → SurfaceAdapter → Client/Protocol → Server → Application → Core
                                                       ↓
                                             Persistence/Integrations
```

### Core

Core 定义 `NexumSubagentEntry`、`NexumSubagentStore`、`NexumSubagentCoordinator` 和最小的 `NexumSubagentRunner` Port。Core 负责创建 child Session、复制历史、状态迁移、并发/深度约束、幂等、取消、恢复和事件摘要。Core 不导入 Protocol、Server、Client 或 UI，也不构造 HTTP 响应。

### Protocol

Protocol 只定义 JSON 可序列化的子代理 DTO、操作名称、错误码、事件类型和字段约束。Server 负责校验输入、调用 Application Runtime、映射 caller-safe 错误和透传 SSE；Protocol 不决定重试、不调用 Coding Loop、不创建 Session。

### Application

Application 把已有 SessionService、MessageStore、ExecutionStore、EventSink 和 Coding Loop 组合给 Core coordinator，并把 coordinator 暴露给 Tool Registry 和 Server。子代理 Tool 的定义和执行绑定在 Application，执行时通过 Core port 启动 child，不把 Protocol 对象传入 Core。

### UI

ChatSurface 通过 Surface Adapter 查询子代理目录和 child 状态。父聊天显示 activation receipt 和 settled 摘要；子智能体面板显示运行中、完成、失败、取消和耗时；child 详情复用普通 ChatSurface，但路由地址保留 parent-child 关系。

## Domain Model

每个直接 child 保存一条 catalog entry：

```text
parentSessionID
childSessionID
label/name
mode: continuable | one_shot
status: starting | running | completed | failed | cancelled | inactive
depth
createdAt/startedAt/updatedAt/completedAt
lastRunID/lastExecutionID
failureCode?
```

parent catalog 只保存不可变关系和状态摘要，不复制 child 的完整消息、工具输出或原始异常。child 的详细历史通过已有 Session history API 读取。

## Lifecycle

```text
activation requested
  → idempotency claim
  → child Session/catalog created
  → activation receipt returned
  → child execution claim persisted
  → child Coding Loop runs
  → parent summary events emitted
  → child settled
```

失败、取消和进程重启都必须落到可观察终态。Runtime 重启时仅恢复有可继续 canonical history 的 child claim，并使用已有的有界 recovery attempt；恢复不得重复追加用户消息或创建第二个 child。

父 Session 的运行终态不因 child 失败而自动失败。父 Session 只能通过自己的 run lifecycle 结算；child 失败通过 `subagent.settled` 摘要通知父 Session。

## Tool Semantics

### `subagent`

- 创建空白 child。
- 使用新 prompt 启动 child。
- 默认 `continuable`。
- 立即返回 activation receipt。

### `subagent_fork`

- 复制父 Session 的 canonical history、工作目录、Agent mode 和 model snapshot。
- 不复制父事件、execution claim、pending Permission 或 Question。
- 使用新 prompt 启动 child。
- 默认 `continuable`。

子代理不得绕过普通 ToolPort、PermissionPort、MessageStore 或 ExecutionStore。child 运行使用与普通 Session 相同的安全边界。

## Protocol Surface

第一期提供：

- `GET /session/:id/subagents`
- `GET /session/:id/subagents/:childID`
- `POST /session/:id/subagents/:childID/prompt`
- `POST /session/:id/subagents/:childID/cancel`

父事件携带安全的 child 摘要；child 自己的 SSE 流携带完整运行事件。公共响应不暴露路径、凭据、原始异常、工具输入全文或完整 Prompt，除非这些内容已经属于当前 child 的普通聊天历史展示范围。

## UI Behavior

```text
父聊天：Started subagent / 子代理已启动
子智能体面板：
  ◉ researcher  运行中  12s
  ✓ reviewer     已完成  31s
  × tester       失败    8s
```

本地 child 可点击打开并继续输入；运行中的 child 显示 Stop。外部 Provider 不在本期，不在当前 UI 中伪装成本地 child。

## Reliability Rules

- 每个 parent-child activation 使用 idempotency key。
- 每个 child Session 最多一个活动 Execution claim。
- 父 Session 和 child Session 的 claim 独立。
- 通过 `depth` 和 Runtime 配置限制递归深度；首期默认允许一层 child，数据模型保留更深层扩展位。
- catalog 状态和 child Session 状态以 Core 持久化事实为准，UI 只读投影。
- parent 摘要事件可重复投影，客户端按 eventID/sequence 去重。
- child 完成、失败、取消和恢复耗尽都必须有稳定 failureCode 或 terminalState。

## Verification

- Core 测试验证创建、fork 隔离、状态迁移、幂等、并发、取消、恢复和深度限制。
- Application 测试验证 Tool catalog、Runtime 组合、启动恢复和父事件桥接。
- Protocol/Server 测试验证 DTO、错误码、路由、SSE 顺序和重连。
- ChatSurface 测试验证 activation receipt、子代理列表、状态变化、child 导航、继续和 Stop。
- 运行受影响包测试和 typecheck，最后运行根目录 `bun run check`、生成客户端检查、OpenSpec strict 校验和 secret/artifact 审计。

