# Spec Delta

## ADDED Requirements

### Requirement: Recovery SHALL preserve the original task start time

恢复中的执行声明 SHALL 保留原用户任务的开始时间，并将恢复尝试视为同一端到端任务的一部分；恢复过程不得让客户端看到计时归零或产生新的用户任务。

#### Scenario: Resume an interrupted task

- **WHEN** Runtime 从运行中的持久化执行声明恢复任务
- **THEN** 恢复后的任务状态包含原任务开始时间
- **AND** 终态耗时覆盖初次执行和恢复等待的完整时间范围

#### Scenario: Exhaust recovery attempts

- **WHEN** 任务达到恢复尝试上限并进入 recovery-exhausted
- **THEN** 系统保留原任务的开始时间和安全终态信息
- **AND** 不创建新的自动任务计时
