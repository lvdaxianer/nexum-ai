# session-transport-recovery Specification

## Purpose
为 Session 事件流提供有限、可观测且可恢复的连接生命周期，使客户端在短暂断线后可以从最后游标继续读取，而不会重复消费已经完成的工具调用，也不会无限等待。

## Requirements

### Requirement: SSE reconnect SHALL be bounded and cursor-based

SSE 客户端 SHALL 在连接异常后使用 Session ID 和最后收到的事件游标进行有限次数重连，并使用带抖动的指数退避和最大重连时间；重连预算耗尽后 MUST 返回稳定的 transport 错误。

#### Scenario: First disconnect reconnects successfully
- **WHEN** 事件流首次连接断开且 Session 仍在运行
- **THEN** 客户端在退避后携带最后事件游标重连，并继续接收后续事件

#### Scenario: Reconnect budget is exhausted
- **WHEN** 事件流连续断开且达到最大重连次数或最大重连时间
- **THEN** 客户端停止等待并返回 `NEXUM_TRANSPORT_ERROR`

### Requirement: SSE replay SHALL not duplicate completed tool calls

服务端 SHALL 根据 Session ID 和事件游标稳定重放事件，客户端 SHALL 丢弃已消费的事件 ID 或等价序列号；重连不得再次执行或再次确认已经完成的工具调用。

#### Scenario: Reconnect after a completed tool
- **WHEN** 客户端已收到某个 `tool.completed`，随后连接断开并从上一个游标重连
- **THEN** 客户端最终只保留一个该工具完成事件，并继续处理后续事件

### Requirement: Transport lifecycle SHALL be observable

事件流 SHALL 产生结构化的连接建立、heartbeat、重连、断开和终态事件；每个事件 SHALL 携带可用的 requestId、traceId、sessionId 和 workflowId 关联字段，且异常断开不得静默关闭。

#### Scenario: Connection lifecycle is reported
- **WHEN** 客户端建立连接、收到 heartbeat、发生断开或达到终态
- **THEN** 事件流包含对应结构化状态和安全摘要，且不包含请求体、响应体或凭据
