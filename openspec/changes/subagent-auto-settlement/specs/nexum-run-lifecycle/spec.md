# Spec Delta

## ADDED Requirements

### Requirement: Parent notification SHALL be independent from child result storage

子代理结果的持久化 SHALL 是唯一事实来源；父通知、事件广播或客户端连接失败不得撤销已持久化的 child 终态，后续恢复 SHALL 能重新投递或补读该结果。

#### Scenario: Notification delivery fails after child completion
- **WHEN** child 终态已持久化但父 Session 通知投递失败
- **THEN** child SHALL 保持终态，父 Session SHALL 保留可恢复的 result-ready 状态，且不得重新执行 child

#### Scenario: Parent and child settle concurrently
- **WHEN** 父运行和 child execution 几乎同时结束
- **THEN** 每个 execution SHALL 各自只发布一次终态，父 Session SHALL 能区分 child settlement 和自身 run settlement

### Requirement: Lifecycle terminal state SHALL be authoritative after recovery

客户端或 Application 在收到 gap、断线或重复生命周期事件后 SHALL 以服务端持久化的终态事实为准，并 SHALL 将父运行、工具调用和子代理目录收敛到同一结果。

#### Scenario: Child result is ready before parent resumes
- **WHEN** child 已完成且父 Agent 尚未重新进入下一步
- **THEN** 父 Session SHALL 能恢复 child 结果通知，且父 Agent 最多因该通知启动一个后续执行

#### Scenario: Terminal lifecycle is replayed
- **WHEN** `run.settled` 或 child terminal 事件在重连中被再次读取
- **THEN** Application SHALL 保持同一终态和 execution identity，不得把已结束运行重新显示为 running
