# Spec Delta

## MODIFIED Requirements

### Requirement: Session 删除 SHALL 在有限时间内完成或失败

Headless Service SHALL 为 Session 删除提供明确的成功、运行冲突、锁等待超时和内部失败终态。删除一个拥有子 Session 的父 Session 时，服务 SHALL 将其全部后代 Session 一并纳入删除范围；页面刷新后不得重新列出本次删除范围内的 Session。

#### Scenario: 删除父 Session 后子 Session 不再出现

- **WHEN** 用户确认删除一个非运行中的父 Session，且该父 Session 拥有已结束的后代 Session
- **THEN** 服务在有限时间内返回成功
- **AND** 父 Session 与其后代 Session 均不出现在后续列表中
- **AND** 用户工作目录仍然存在

#### Scenario: 删除已完成 Session

- **WHEN** 用户确认删除一个非运行中的 Session
- **THEN** 服务在有限时间内返回成功，并清理该 Session 的持久化历史、事件、交互、执行和绑定状态
- **AND** 页面仅在收到成功响应后移除该 Session 并选择下一个可用 Session

#### Scenario: 删除运行中的 Session

- **WHEN** 用户确认删除一个仍处于运行状态或存在活动执行声明的 Session
- **THEN** 服务在不等待运行结束的情况下返回 `NEXUM_SESSION_RUN_CONFLICT`
- **AND** 页面停止删除忙碌态、保留 Session 并展示可理解的重试提示

#### Scenario: 删除遇到数据库锁等待

- **WHEN** Session 删除事务在 PostgreSQL 中等待超过允许的锁等待时间
- **THEN** 服务返回 caller-safe 的删除失败或冲突错误，并携带 traceId
- **AND** 页面停止删除忙碌态、保留确认上下文并允许用户再次尝试

#### Scenario: 删除请求失败后恢复

- **WHEN** 删除请求返回网络错误、超时或内部错误
- **THEN** 页面关闭或恢复确认层的处理中状态，保留未删除 Session 和当前选择
- **AND** 页面展示下一步可执行的失败原因，不得静默移除 Session

#### Scenario: 父子树存在运行中 Session

- **WHEN** 待删除父 Session 或其后代 Session 仍处于运行状态或存在活动执行声明
- **THEN** 服务返回 `NEXUM_SESSION_RUN_CONFLICT`
- **AND** 父 Session、后代 Session 及其关联历史保持不变
