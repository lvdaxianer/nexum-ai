# Spec Delta

## MODIFIED Requirements

### Requirement: 页面可以恢复事件与运行队列

页面 SHALL 能重新连接当前 Session 的 SSE 事件流，并刷新待审批权限和待回答 Question；事件内容 SHALL 继续经过服务端安全脱敏。收到当前 Session 的完成、失败、取消或 timeout 终态事件后，页面 SHALL 按稳定 Session ID 增量更新 Session 列表中的对应状态，不得要求用户手动刷新列表才能看到本轮结果。页面还 SHALL 能读取 execution/recovery 状态，并在重启恢复、恢复耗尽或恢复等待人工操作时显示 caller-safe 状态。事件流断开或出现序号 gap 后 SHALL 使用最新 state、messages、交互请求和子代理目录快照重建页面状态，并从快照游标继续订阅；同步失败 SHALL 保留真实业务状态并提供显式重试，不得将传输失败伪造成业务终态。

#### Scenario: 运行完成后同步 Session 列表

- **WHEN** 当前 Session 收到 `run.settled` 或对应的终态事件
- **THEN** 左侧 Session 列表中的该项立即显示 `completed`、`failed`、`cancelled` 或 `timeout`，其他 Session 项保持不变

#### Scenario: 页面刷新后恢复

- **WHEN** 页面重新加载且存在当前 Session 标识
- **THEN** 页面加载该 Session 的分页消息历史、重新连接事件流并刷新权限、Question、Session 状态、execution/recovery 状态和子代理目录，不要求用户重新创建任务

#### Scenario: 事件流断开

- **WHEN** SSE 连接断开
- **THEN** 页面显示断线状态，保留已展示的事件，并按有限重连策略携带最后事件游标重新连接；重连耗尽时显示稳定的 `NEXUM_TRANSPORT_ERROR`

#### Scenario: 事件序号出现 gap

- **WHEN** 客户端收到无法连续消费的事件序号
- **THEN** 页面读取最新 state、messages、pending interactions 和子代理目录，重建可见状态，并从快照最高游标继续订阅

#### Scenario: 快照恢复失败

- **WHEN** state、messages 或子代理目录读取失败
- **THEN** 页面保留最后一个真实业务状态，显示可理解的同步错误和重试入口，不得把同步错误更新为 `failed`、`cancelled` 或 `completed`

#### Scenario: 显示重启后的恢复状态

- **WHEN** Session 存在未完成 claim 且服务已重新启动
- **THEN** 页面显示恢复中、等待人工继续或恢复次数耗尽等稳定状态
- **AND** 页面不展示内部锁、恢复文件路径或原始异常堆栈

## ADDED Requirements

### Requirement: 父 Session 终态 SHALL 收敛直接子代理

当父 Session 因完成、失败、取消或 timeout 进入终态时，服务 SHALL 在发布父终态可观察结果前取消所有仍活动的直接子代理，并保留每个子代理的稳定终态和安全原因。

#### Scenario: 父 Session timeout 收敛子代理

- **WHEN** 父 Session timeout 且直接子代理正在运行或等待 Permission
- **THEN** 所有直接子代理进入 `cancelled` 终态，父 Session 保持 `failed`，并且父事件流包含可关联的子代理 settled 摘要

#### Scenario: 父 Session failure 收敛子代理

- **WHEN** 父 Session 因非取消错误进入 `failed`
- **THEN** 服务停止仍活动的直接子代理，子代理不会继续发布运行中状态，且历史和目录查询返回一致的终态

#### Scenario: 子代理已终态时父 Session 收敛

- **WHEN** 父 Session 进入终态前某个子代理已经 `completed`、`failed` 或 `cancelled`
- **THEN** 服务保留该子代理原有终态，不重复执行其工具或 Prompt，并使父目录更新幂等
