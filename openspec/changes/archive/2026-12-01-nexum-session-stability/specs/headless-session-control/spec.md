# Spec Delta

## MODIFIED Requirements

### Requirement: 页面可以提交和停止 Coding Task

页面 SHALL 通过统一控制区提交 Prompt、取消当前运行，并在请求进行期间阻止重复提交；服务 SHALL 返回明确的 accepted、completed、failed、cancelled 或 timeout 状态。取消操作 SHALL 幂等：Session 已结束、已取消或连接已断开时，重复取消 MUST 返回稳定结果，不得抛出未分类异常。

#### Scenario: 提交 Prompt
- **WHEN** 当前 Session 为 `idle` 且用户提交非空 Prompt
- **THEN** 页面显示运行中状态并通过事件流展示后续运行事件

#### Scenario: 取消运行
- **WHEN** 当前 Session 正在运行且用户点击取消
- **THEN** 页面显示取消进行中，收到 `run.cancelled` 和对应 Session 终态后恢复可操作状态

#### Scenario: 重复点击提交
- **WHEN** Prompt 请求尚未返回且用户再次点击提交
- **THEN** 页面不发出第二个等价请求，并保持输入内容和进行中反馈

#### Scenario: 重复取消已结束 Session
- **WHEN** Session 已完成、已取消或事件连接已断开，客户端再次发送 cancel
- **THEN** 服务返回幂等结果或稳定的 Session/transport 错误，不抛出未分类异常，也不启动新的运行

### Requirement: 页面可以恢复事件与运行队列

页面 SHALL 能重新连接当前 Session 的 SSE 事件流，并刷新待审批权限和待回答 Question；事件内容 SHALL 继续经过服务端安全脱敏。收到当前 Session 的完成、失败、取消或 timeout 终态事件后，页面 SHALL 按稳定 Session ID 增量更新 Session 列表中的对应状态，不得要求用户手动刷新列表才能看到本轮结果。页面还 SHALL 能读取 execution/recovery 状态，并在重启恢复、恢复耗尽或恢复等待人工操作时显示 caller-safe 状态。事件流断开后 SHALL 使用有限重连和最后事件游标恢复，不得无限等待或重复消费已完成工具调用。

#### Scenario: 运行完成后同步 Session 列表

- **WHEN** 当前 Session 收到 `run.settled` 或对应的终态事件
- **THEN** 左侧 Session 列表中的该项立即显示 `completed`、`failed`、`cancelled` 或 `timeout`，其他 Session 项保持不变

#### Scenario: 页面刷新后恢复

- **WHEN** 页面重新加载且存在当前 Session 标识
- **THEN** 页面加载该 Session 的分页消息历史、重新连接事件流并刷新权限、Question、Session 状态和 execution/recovery 状态，不要求用户重新创建任务

#### Scenario: 事件流断开

- **WHEN** SSE 连接断开
- **THEN** 页面显示断线状态，保留已展示的事件，并按有限重连策略携带最后事件游标重新连接；重连耗尽时显示稳定的 `NEXUM_TRANSPORT_ERROR`

#### Scenario: 显示重启后的恢复状态

- **WHEN** Session 存在未完成 claim 且服务已重新启动
- **THEN** 页面显示恢复中、等待人工继续或恢复次数耗尽等稳定状态
- **AND** 页面不展示内部锁、恢复文件路径或原始异常堆栈
