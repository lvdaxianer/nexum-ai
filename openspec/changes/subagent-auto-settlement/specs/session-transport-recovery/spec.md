# Spec Delta

## ADDED Requirements

### Requirement: One Session event stream SHALL have one ordered sequence

同一个 Session 的事件 SHALL 使用唯一且单调递增的 sequence；事件只有在持久化顺序确定后才能广播，客户端重连时 SHALL 能按 sequence 稳定重放。

#### Scenario: Concurrent publishers share one Session
- **WHEN** 主运行循环、工具生命周期和子代理生命周期同时向同一个 Session 发布事件
- **THEN** 服务端 SHALL 生成唯一连续的 sequence，且不得出现重复序号或由发布完成顺序造成的乱序

#### Scenario: Reconnect after an event was missed
- **WHEN** 客户端最后收到 sequence 10，重连后首先收到 sequence 12
- **THEN** 客户端 SHALL 识别 sequence 11 的 gap，并通过权威状态或消息快照恢复后再继续消费 sequence 12

### Requirement: Gap recovery SHALL converge the visible Session state

事件 gap 恢复 SHALL 同时重建消息、运行终态和子代理目录投影；恢复失败时 SHALL 暴露可重试的恢复状态，不得留下与服务端事实不一致的永久 running 状态。

#### Scenario: Gap hides child settlement
- **WHEN** 客户端错过 child settlement 或 run settled 事件
- **THEN** 恢复流程 SHALL 从权威状态读取 child 和父运行状态，并展示与持久化事实一致的终态结果

#### Scenario: Recovery cannot yet determine terminal state
- **WHEN** gap 恢复暂时无法确认 Session 是否终态
- **THEN** 客户端 SHALL 显示状态恢复中并保留可重连路径，不得把未知状态误报为完成或永久执行中

#### Scenario: Replayed settlement is duplicated
- **WHEN** 重连同时重放已经处理过的 settlement 事件
- **THEN** 客户端 SHALL 按 event ID 或等价 sequence 幂等去重，不得重复插入消息或重复执行工具结果
