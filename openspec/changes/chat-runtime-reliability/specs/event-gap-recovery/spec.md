# Spec Delta

## Purpose

让 Chat 客户端能够区分正常 SSE 断线、重复事件和历史游标过期，并在事件缺失时通过稳定的 Session 状态和消息历史恢复，而不是静默显示不完整运行结果。

## ADDED Requirements

### Requirement: Event cursors SHALL be validated against retention

SSE 和历史回放 MUST 能判断调用方提供的 eventID 或 sequence 是否早于当前保留窗口；游标不可恢复时 SHALL 返回稳定的 cursor-expired 结果及恢复边界。

#### Scenario: Cursor is within retention

- **WHEN** 客户端携带仍在保留窗口内的 `Last-Event-ID` 或 `afterSequence`
- **THEN** Runtime 只返回游标之后的事件，不重复交付已消费事件

#### Scenario: Cursor is too old

- **WHEN** 客户端携带已被清理的事件游标
- **THEN** Runtime 返回 `NEXUM_EVENT_CURSOR_EXPIRED` 或等价稳定结果，并提供当前最早 sequence 和最新 sequence

### Requirement: Clients SHALL detect event sequence gaps

事件客户端 MUST 检查同一 Session 的 sequence 连续性；发现 gap 时 SHALL 暂停增量应用并请求 Session state 与消息历史重建。

#### Scenario: Sequence gap is detected

- **WHEN** 客户端先收到 sequence 10，随后收到 sequence 12
- **THEN** 客户端标记事件流需要恢复，不得把 sequence 12 当作完整连续状态直接提交给用户

#### Scenario: State rebuild completes

- **WHEN** 客户端使用 state 和消息历史完成 gap 恢复
- **THEN** 客户端更新最后确认游标，继续消费后续事件，且不重复执行工具或 Prompt

### Requirement: Multi-process event delivery SHALL be explicit

持久化 Event Hub MUST 明确跨进程实时事件的交付保证；若当前部署不支持跨进程 live fan-out，Runtime SHALL 在 capabilities 或 readiness 中暴露该限制。

#### Scenario: Event is published by another process

- **WHEN** SSE 连接位于 Process A，而同一 Session 的事件由 Process B 发布
- **THEN** Runtime 要么将事件实时转发到 Process A，要么返回明确的部署能力限制，不得静默丢失 live event
