# Spec Delta

## Purpose

为实时聊天提供可恢复且有界的 Nexum 事件流消费能力，使过期事件游标、序号跳跃和断线不会让用户停留在错误的 loading 状态，也不会重复或遗漏快照之后的事件。

## ADDED Requirements

### Requirement: 事件 gap 必须支持快照恢复
当事件序号无法从本地游标连续消费时，客户端 SHALL 允许调用方加载最新 Session state 和 messages，并使用恢复结果继续订阅。

#### Scenario: 连续序号正常消费
- **WHEN** 事件序号按本地游标连续递增到达
- **THEN** 客户端按到达顺序交付事件，且不触发恢复回调

#### Scenario: 过期游标触发恢复
- **WHEN** 本地游标为 0 而收到 sequence=111，且订阅方提供 gap 恢复回调
- **THEN** 客户端调用一次恢复回调，并使用其返回的恢复游标继续订阅

### Requirement: 恢复游标必须表示快照高水位
恢复回调返回的游标 SHALL 表示 state/messages 快照已经覆盖的最高事件序号；客户端 MUST 重新从该游标之后建立 SSE，不能重复应用已包含在快照中的触发事件，也不能回退本地游标。

#### Scenario: 快照包含触发 gap 的事件
- **WHEN** 收到 sequence=111 触发恢复且快照返回 lastSequence=111
- **THEN** sequence=111 不再次交付，重新建立的 SSE 只交付 sequence 大于 111 的事件

#### Scenario: 恢复后继续消费新事件
- **WHEN** 快照返回 lastSequence=111，后续 SSE 提供 sequence=112 和 sequence=113
- **THEN** 两个事件各交付一次，不重复、不丢失

### Requirement: 传输控制事件不得推进业务游标
客户端 MUST 将 `transport.connected` 的 sequence=0 视为传输控制事件，不触发 gap，不更新业务游标或最后业务事件 ID。

#### Scenario: sequence=0 连接事件
- **WHEN** 本地游标为 0 或正数且收到 `transport.connected` sequence=0
- **THEN** 客户端忽略该控制事件并继续消费下一个业务事件

### Requirement: ChatSurface 恢复必须重建完整可交互状态
ChatSurface SHALL 在同一 Session 生命周期内最多执行一次 state/messages 恢复，并同步消息、Session 状态、权限、问题、执行状态和事件游标。

#### Scenario: 恢复到已完成 Session
- **WHEN** gap 恢复加载到 status=completed 的 state
- **THEN** ChatSurface 显示已完成、移除 thinking/loading 状态、恢复输入可用，并停止 SSE 重连

#### Scenario: 单个生命周期只恢复一次
- **WHEN** 同一个 ChatSurface 生命周期发生 gap
- **THEN** 最多执行一次 state/messages 恢复，不并发启动第二个恢复任务或第二条 SSE

### Requirement: 断线和恢复失败必须有界且可重试
ChatSurface MUST 防止并发 SSE 连接和无限重连；恢复失败时 SHALL 停止 loading，显示明确错误，并提供用户可执行的重试入口。

#### Scenario: SSE 断线后重连
- **WHEN** SSE 在非终态断开
- **THEN** ChatSurface 按有界策略安排一次重连，且同一时刻最多存在一个活跃 SSE 连接

#### Scenario: gap 恢复失败
- **WHEN** state 或 messages 加载失败
- **THEN** ChatSurface 显示可重试错误、停止 thinking/loading，不再持续刷新重连

### Requirement: 旧订阅调用方保持兼容
`onGap` SHALL 是可选订阅能力；没有提供该回调的旧调用方继续获得原有 gap 错误语义，不要求修改调用代码。

#### Scenario: 未提供 onGap
- **WHEN** 旧调用方收到无法连续消费的事件序号
- **THEN** 订阅以 `NEXUM_EVENT_GAP` 失败，且不会隐式执行 state/messages 请求
