# Spec Delta

## ADDED Requirements

### Requirement: ChatSurface SHALL show the current task duration near the composer

ChatSurface SHALL 在输入框上方的任务状态区域显示当前 Prompt 的端到端耗时，并区分运行、等待、完成、失败和取消状态；该信息不得替代或混入 Token 用量展示。

#### Scenario: Show a live duration

- **WHEN** 当前 Prompt 已被服务端受理且任务仍在运行
- **THEN** ChatSurface 在任务状态区域显示持续递增的耗时
- **AND** 显示状态不会阻塞输入框之外的可用操作

#### Scenario: Show waiting without pausing

- **WHEN** 当前任务等待权限、用户问题、工具或子代理结果
- **THEN** ChatSurface 显示可识别的等待状态和当前累计耗时
- **AND** 累计耗时继续增长

### Requirement: ChatSurface SHALL freeze and preserve terminal task duration

ChatSurface SHALL 在任务完成、失败或取消后停止计时并保留最终耗时，直到下一次 Prompt 被服务端受理；刷新和事件重放不得让已结算耗时重新增长。

#### Scenario: Freeze a completed task

- **WHEN** ChatSurface 收到当前任务的完成终态
- **THEN** 任务状态区域显示最终耗时并停止定时更新

#### Scenario: Start a new task after completion

- **WHEN** 用户发送新的 Prompt 且服务端受理
- **THEN** ChatSurface 清理上一任务的运行态并显示新任务的耗时
- **AND** 上一任务的终态消息仍保留在聊天历史中

### Requirement: ChatSurface SHALL recover task duration across lifecycle interruptions

ChatSurface SHALL 在刷新、事件流断开和重新连接后从服务端状态或重放事件恢复当前任务计时，并忽略过期 Session 或重复终态事件。

#### Scenario: Reconnect during an active task

- **WHEN** 事件流在任务运行期间断开后恢复
- **THEN** ChatSurface 使用服务端任务开始时间恢复计时
- **AND** 不创建第二个并行计时器

#### Scenario: Receive a terminal event after reconnect

- **WHEN** 重连后收到当前任务的终态事件
- **THEN** ChatSurface 显示服务端最终耗时并停止本地计时
- **AND** 不重复渲染终态状态项
