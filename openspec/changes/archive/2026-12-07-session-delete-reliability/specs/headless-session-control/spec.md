# Spec Delta

## ADDED Requirements

### Requirement: Session 删除 SHALL 在有限时间内完成或失败

Headless Service SHALL 为 Session 删除提供明确的成功、运行冲突、锁等待超时和内部失败终态；页面不得因删除请求未完成而永久保持忙碌状态。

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
