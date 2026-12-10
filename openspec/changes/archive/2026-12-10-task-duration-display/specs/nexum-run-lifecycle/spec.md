# Spec Delta

## ADDED Requirements

### Requirement: Run lifecycle events SHALL carry task timing metadata

一次用户任务的生命周期事件 SHALL 保持同一任务标识，并在开始事件与完成、失败、取消或超时终态事件中提供可安全校准端到端耗时的时间摘要；内部模型步骤不得产生新的用户任务计时边界。

#### Scenario: Start and terminal events share task timing

- **WHEN** 一次任务发布开始事件并最终发布终态事件
- **THEN** 两类事件关联同一任务标识
- **AND** 终态事件的耗时等于服务端任务开始时间到终态时间的非负差值

#### Scenario: Timeout retains timing summary

- **WHEN** 任务因整体超时进入 timeout 终态
- **THEN** timeout 事件仍携带可安全读取的最终耗时
- **AND** timeout 不被错误地转换为普通完成状态

### Requirement: Lifecycle timing settlement SHALL be idempotent

运行时 SHALL 对同一任务只结算一次最终耗时；重复的完成、失败、取消或重连重放事件不得重新开始计时、覆盖已结算时间或产生第二个终态。

#### Scenario: Duplicate terminal delivery

- **WHEN** 同一任务的终态事件被重复交付
- **THEN** 客户端和持久化状态保持第一次有效终态的耗时
- **AND** 不产生第二个可见完成状态或第二个计时器
