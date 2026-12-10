# session-execution-recovery Specification

## Purpose
为 Nexum 提供可恢复且可审计的 Session execution claim，使进程重启后能够安全识别未完成运行、限制恢复尝试并保持同一 Session 的幂等执行语义。

## Requirements

### Requirement: Persist an execution claim

Nexum SHALL persist one active execution claim per Session with a stable execution ID, execution mode, lifecycle status, attempt count, and caller-safe timestamps.

#### Scenario: Prompt admission creates one claim

- **GIVEN** an idle Session accepts a Prompt
- **WHEN** admission completes
- **THEN** Nexum persists one running claim before model execution starts
- **AND** repeated admission for the same Session is rejected without creating a second active claim

#### Scenario: Claim completion is terminal

- **GIVEN** a running claim is executing
- **WHEN** the run completes, fails, or is cancelled by the user
- **THEN** Nexum records the matching terminal status and updated timestamp
- **AND** the Session no longer appears locally busy after the terminal event is durable

### Requirement: Recover interrupted execution safely

Nexum SHALL recover only interrupted claims whose canonical Session history can continue, and SHALL use a bounded durable attempt count for every recovery admission.

#### Scenario: Restart recovers a continuable claim

- **GIVEN** a running claim remains after process termination and the Session history ends with a user or tool message
- **WHEN** the next Runtime starts with the same persistence data
- **THEN** Nexum creates one recovery attempt and resumes the existing Session context
- **AND** it does not append a duplicate user message

#### Scenario: Restart leaves non-continuable work idle

- **GIVEN** a running claim remains after process termination but canonical history has no continuable user or tool message
- **WHEN** the next Runtime starts
- **THEN** Nexum marks the claim recoverable-but-idle with a caller-safe diagnostic
- **AND** it does not invoke the model automatically

#### Scenario: Recovery attempt budget is bounded

- **GIVEN** a claim has reached the configured recovery attempt limit
- **WHEN** Runtime startup scans claims
- **THEN** Nexum stops automatic recovery and exposes a stable exhausted status
- **AND** the Session remains available for explicit user action

### Requirement: Separate local claims from cluster ownership

The execution claim SHALL describe a process-local recovery marker only and MUST NOT promise distributed locking, fencing, or exactly-once execution.

#### Scenario: Two processes do not claim ownership through the record

- **GIVEN** two Runtime processes read the same persisted claim
- **WHEN** either process evaluates recovery eligibility
- **THEN** the record does not authorize cross-process ownership or fencing
- **AND** the public status identifies the claim as local recovery state

### Requirement: Expose safe recovery status

Nexum SHALL expose execution/recovery status with stable IDs, state, attempt count, and safe timestamps while excluding internal locks, filesystem paths, credentials, and raw exception details.

#### Scenario: Client reads recovery status

- **GIVEN** a caller requests recovery status for a known Session
- **WHEN** the Session has an active or interrupted claim
- **THEN** the response includes the execution ID, state, attempts, and recovery eligibility
- **AND** it does not include the claim file path or sensitive runtime data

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
