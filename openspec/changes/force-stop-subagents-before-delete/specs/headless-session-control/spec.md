# Spec Delta

## MODIFIED Requirements

### Requirement: Session 删除 SHALL 在有限时间内完成或失败
Headless Service SHALL 为 Session 删除提供明确的成功、运行冲突、锁等待超时和内部失败终态；页面不得因删除请求未完成而永久保持忙碌状态。页面检测到父 Session 树中存在活动子 Session 时 SHALL 提供明确的停止并删除确认，但 MUST NOT 绕过服务端的活动执行保护。

#### Scenario: 删除已完成 Session
- **WHEN** 用户确认删除一个非运行中的 Session
- **THEN** 服务在有限时间内返回成功，并清理该 Session 的持久化历史、事件、交互、执行和绑定状态
- **AND** 页面仅在收到成功响应后移除该 Session 并选择下一个可用 Session

#### Scenario: 删除运行中的 Session
- **WHEN** 用户确认删除一个仍处于运行状态或存在活动执行声明的 Session
- **THEN** 服务在不等待运行结束的情况下返回 `NEXUM_SESSION_RUN_CONFLICT`
- **AND** 页面停止删除忙碌态、保留 Session，并展示可理解的重试提示或停止活动子 Session 的下一步操作

#### Scenario: 确认停止子 Session 后删除
- **WHEN** 用户确认“停止并删除全部”且父 Session 树中存在活动子 Session
- **THEN** 页面请求停止每个活动子 Session，并等待它们进入终态
- **AND** 页面只有在所有目标子 Session 进入终态后才重试父 Session 删除
- **AND** 页面不得在停止过程或删除请求成功前从列表中移除 Session

#### Scenario: 子 Session 停止失败
- **WHEN** 任一子 Session 的停止请求失败、超时或网络连接中断
- **THEN** 页面停止忙碌态，保留父 Session、子 Session 和删除确认上下文
- **AND** 页面展示 caller-safe 的失败原因，并允许用户重新发起停止并删除

#### Scenario: 删除遇到数据库锁等待
- **WHEN** Session 删除事务在 PostgreSQL 中等待超过允许的锁等待时间
- **THEN** 服务返回 caller-safe 的删除失败或冲突错误，并携带 traceId
- **AND** 页面停止删除忙碌态、保留确认上下文并允许用户再次尝试

#### Scenario: 删除请求失败后恢复
- **WHEN** 删除请求返回网络错误、超时或内部错误
- **THEN** 页面关闭或恢复确认层的处理中状态，保留未删除 Session 和当前选择
- **AND** 页面展示下一步可执行的失败原因，不得静默移除 Session
