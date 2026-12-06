# Design

## Context

当前 Nexum 已有可复用的 SessionService、Coding Loop、MessageStore、ExecutionStore、EventSink、普通 Session Fork 和 ChatSurface 协议适配。缺少的是父子 Session 关系、后台 child 执行、子代理摘要投影和 child 恢复；这些能力不能通过在 Protocol 层直接调用 Core 来实现。

本设计遵守现有依赖方向：Core 不依赖 Protocol/Application，Protocol 只包含可序列化契约，Application 组合 Core 与基础设施，Server 负责 HTTP 适配，Surface 只通过 Client/Adapter 访问能力。

## Goals / Non-Goals

**Goals:**

- 在 Core 中提供可持久化、可恢复、可取消的本地 `spawn`/`fork` 子代理生命周期。
- 复用普通 Session/Coding Loop 的安全、权限、工具、历史和执行恢复边界。
- 在父 Session 上提供安全摘要，在 child Session 上保留完整事件和历史。
- 为 Protocol、Server、Client 和 ChatSurface 提供稳定的目录、控制和事件契约。
- 让父代理不等待 child 结算，并允许父、子 Session 并发运行。

**Non-Goals:**

- 本期不实现外部 Codex、ACP 或 Claude Code Provider。
- 本期不实现跨进程/跨机器分布式 ownership、fencing 或 exactly-once。
- 本期不实现完整 Agent Team 共享任务协议。
- 本期不把 child transcript 复制进父 Session canonical history。

## Decisions

### 1. Core owns subagent lifecycle; Application owns composition

在 `nexum-core` 增加 subagent domain types、`NexumSubagentStore` port 和 coordinator。coordinator 只依赖 Core 已有的 Session、Message、Execution、Event port，以及一个窄的 `NexumSubagentRunner` 执行 port。`nexum-application` 在 Runtime 创建时把现有 Coding Loop 作为 runner 注入，并把 coordinator 注入 Tool Registry。

这样可以让子代理状态机、幂等、父子关系和恢复在 Core 内集中测试，同时避免 Core 导入 Application 或 Protocol。备选方案是只在 Application 中把 child 当普通 Session；该方案无法集中保证父子关系和恢复，因此不采用。

### 2. Parent-child catalog is a separate durable port

新增独立的 `SubagentStore`，不把 parent ID、mode 和运行摘要塞进已有 SessionRecord 的扩展字段。catalog 保存直接 child 的关系与 safe summary；child 的 canonical history、events 和 execution claim 仍由各自已有 store 保存。

独立 port 可以让 memory、file、SQLite、Postgres 以相同契约实现，也避免 UI 从消息文本推断父子关系。首次实现使用与现有 persistence 组合相同的 adapter 结构。

### 3. Spawn and fork are separate activation paths

`spawn` 创建空白 child；`fork` 复制 canonical message history、工作目录、mode、prompt profile 和 model snapshot。普通用户 Fork 继续使用已有的 fork HTTP 语义；子代理 fork 额外写入 parent catalog 并立即启动 child。

两条路径都必须先完成 child Session 与 catalog 的幂等持久化，再异步启动 child execution。child 创建失败时回滚 catalog 和 Session，避免留下不可导航的半成品。

### 4. One execution claim per child; bounded local recovery

child 使用独立 execution ID 和现有 `ExecutionStore`。coordinator 维护进程内 active child map 只用于调度和中断，持久化 claim 只作为重启恢复标记，不作为分布式 ownership。Runtime 启动扫描 child claim，只有 canonical history 可继续时才调用一次 recovery；沿用现有 `maxRecoveryAttempts`。

通过 `depth` 和 Runtime 配置限制递归深度，首期默认一层 child，但 catalog 模型保留多层关系字段。父 claim 和 child claim 始终独立，child 失败不会自动结算父 claim。

### 5. Parent receives summary events; child owns detailed stream

child Session 发布完整 `session/run/tool` 事件；父 Session 只接收 `subagent.created`、`subagent.started` 和 `subagent.settled` 等安全摘要。摘要携带 child ID、mode、status、elapsed、failureCode、executionID 等，不带原始异常、凭据、路径或完整工具输出。

事件由 Core 发布，Protocol 只映射类型和数据。客户端按父/子 Session 各自的 sequence 和 eventID 去重，重连时复用现有 SSE cursor 机制。

### 6. Tools are registered in Application and invoke Core ports

`subagent` 与 `subagent_fork` 的 ModelToolDefinition 和 ToolPort binding 位于 Application。工具执行校验当前 parent Session，然后调用 coordinator；工具立即返回 activation receipt。工具不直接创建 HTTP 请求，不直接写 UI 状态，也不复制 Coding Loop 的执行循环。

这使模型调用路径保持：`Coding Loop → ToolPort → Application binding → Core coordinator`，而 HTTP 路径保持：`Server → Application Runtime → Core`。

### 7. Protocol exposes explicit child operations

新增 child catalog/detail/prompt/cancel 的 Protocol DTO 和 HTTP 适配。child prompt/cancel 必须携带 parent-child 关系校验，普通 Session prompt 仍保留现有接口。Server 只做边界校验、调用 runtime、错误映射和事件传输，不重复实现状态机。

公开 Protocol 或 Server HttpApi 变更后，在 `packages/nexum-client` 运行生成命令，并更新 `apis/nexum.md`；不得手工修改生成客户端。

### 8. UI uses projections, not live Core objects

Surface Adapter 新增 `listSubagents`、`loadSubagent`、`promptSubagent` 和 `cancelSubagent`。ChatSurface 在父聊天显示 activation/settled receipt，在子智能体面板显示 catalog summary，child 详情复用聊天组件并通过 parent-child address 打开。

运行中使用 loading 状态，正常完成使用 success 状态，失败/取消/恢复耗尽使用对应终态文本。UI 不通过 Session message 文本推断子代理关系；详细 child transcript 只在 child Session 页面加载。

## Risks / Trade-offs

- [子代理与父代理并发使用共享工作目录可能产生文件竞争] → 首期复用现有同目录语义，但所有 child 使用独立 Session、权限和 tool request；后续可增加 workspace isolation，不在本期隐式改变工作目录。
- [异步 child 可能在进程退出时中断] → child execution claim 持久化，并在下次 Runtime 启动时按已有恢复预算继续或进入安全 inactive 状态。
- [父摘要事件与 child 状态投影短暂不同步] → catalog 是持久化事实，事件按 eventID/sequence 幂等；客户端重连后重新读取 catalog/state 对齐。
- [更深层子代理会放大并发和成本] → Core 保存 depth，首期默认限制一层，并把超限作为稳定 caller-safe 错误。
- [新增 persistence port 需要多个 adapter] → 先提供 memory 与现有持久化组合所需的通用接口，逐个 adapter 测试；没有实现的 adapter 不宣称已支持。
- [当前 ChatSurface 没有独立 Session panel] → 首期将子代理区域作为可复用的 chat-side panel/section；导航仍通过明确 child Session ID，不改变现有聊天历史模型。

## Migration Plan

1. 先在 Core 与 Application 增加新 port、memory 实现和本地 Tool，保留普通 Session/Fork API 不变。
2. 增加 Protocol/Server/Client 契约和生成客户端，旧客户端继续使用已有 Session API。
3. 增加 ChatSurface 子代理面板与 child 路由；没有子代理的 Session 不显示空面板。
4. Runtime 启动时只扫描新增 subagent catalog；旧 Session 没有 catalog 时视为空，不需要数据迁移。
5. 回滚时关闭新 Tool 和 child routes，不删除已有 Session、消息和 execution 数据；catalog 保留为可审计数据。

## Open Questions

- 外部 Provider 接入时再定义 `external` mode 的状态可见性和不可导航语义；本期不影响本地 child 契约。

