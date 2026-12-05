# Spec Delta

## Purpose

为 Permission 和 Question 提供跨 Runtime 重启的可观察生命周期，使 Chat 执行不会因为进程退出而留下无法解释或无法补偿的交互请求。

## ADDED Requirements

### Requirement: Interactions SHALL have durable lifecycle records

每个 Permission 或 Question MUST 持久化 Session、execution、request identity、类型、caller-safe 内容和状态；状态 SHALL 至少区分 pending、replied、cancelled、expired 和 recovery_required。

#### Scenario: Pending interaction is persisted

- **WHEN** 执行等待 Permission 或 Question 回复
- **THEN** Runtime 持久化该交互的安全摘要和 pending 状态，并能通过 Session 查询

#### Scenario: Interaction completion is durable

- **WHEN** Permission 或 Question 被回复或取消
- **THEN** Runtime 持久化最终状态，并重复查询返回同一结果

### Requirement: Runtime restart SHALL expose recoverable interactions

Runtime 重启后发现 pending 交互时 MUST 返回稳定的恢复状态；若原执行可以安全重建等待者，Runtime SHALL 恢复它，否则 SHALL 标记 `recovery_required` 或 `expired` 并提供补偿方向。

#### Scenario: Permission survives restart

- **WHEN** Runtime 在 Permission 等待期间重启
- **THEN** Session state 返回该 Permission 的恢复状态，且合法回复不会静默返回未分类的 not found

#### Scenario: Question survives restart

- **WHEN** Runtime 在 Question 等待期间重启
- **THEN** Session state 返回该 Question 的恢复状态，并明确原等待是否可继续或需要重新发起

#### Scenario: Unrecoverable interaction is explicit

- **WHEN** Runtime 无法恢复原执行等待者
- **THEN** Runtime 返回稳定的 `recovery_required` 或 `expired` 状态，不伪装成仍然 pending

### Requirement: Interaction APIs SHALL enforce Session isolation

Permission 和 Question 的查询、回复、取消 MUST 同时校验 Session ID 与 request identity；跨 Session 操作 SHALL 返回稳定冲突或不存在错误。

#### Scenario: Cross-session reply is rejected

- **WHEN** 调用方使用 Session B 的路径回复属于 Session A 的交互
- **THEN** Runtime 拒绝该操作，不改变交互状态，也不唤醒 Session A 之外的执行
