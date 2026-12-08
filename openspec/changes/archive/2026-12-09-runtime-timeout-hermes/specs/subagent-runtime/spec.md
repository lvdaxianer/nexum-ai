# Spec Delta

## ADDED Requirements

### Requirement: Subagent settlement SHALL notify the parent Session automatically

当子代理进入 completed、failed、cancelled、timeout 或 inactive 终态时，Runtime SHALL 先将安全终态摘要和结果引用持久化为父 Session 的幂等 runtime 通知。父 Session 正在运行时通知 SHALL 保留为 pending continuation，并在父运行安全边界后最多启动一次 continuation；父 Session 因 timeout 或其他 failure/cancelled 终止时，通知 SHALL 可恢复但不得启动并发父运行。

#### Scenario: Running parent receives a completed child result

- **WHEN** 子代理完成且父 Agent 正在执行一个 step
- **THEN** Runtime SHALL 先持久化 settlement 通知
- **AND** 父 Agent 当前 step 不得被并发的第二个父运行打断
- **AND** 父运行到达安全边界后 SHALL 最多启动一次 continuation

#### Scenario: Parent timeout preserves child settlement

- **WHEN** 父运行因整体 timeout 进入可继续终态而 child 仍在运行或随后完成
- **THEN** Runtime SHALL 不取消该 child
- **AND** child settlement SHALL 可在父 Session 的消息历史或 collect 兜底中恢复
- **AND** Runtime SHALL 不因该通知自动启动第二个失败父运行

### Requirement: Subagent result collection SHALL be an idempotent fallback

`subagent_collect` SHALL 继续从持久化 child result 读取事实，可等待尚未终态的 child，但 SHALL NOT 出现在新模型的默认工具目录中。旧历史调用、内部恢复流程和显式兜底查询仍 SHALL 能通过 ToolPort 执行该工具。

#### Scenario: New model does not poll for child results

- **WHEN** Runtime 为新模型解析默认工具目录
- **THEN** 目录 SHALL 包含 `subagent` 与 `subagent_fork`
- **AND** 目录 SHALL 不包含 `subagent_collect`
- **AND** 工具说明 SHALL 要求只剩等待时结束当前回合并等待 Runtime 通知

#### Scenario: Legacy collect remains compatible

- **WHEN** 历史消息或显式兜底请求调用 `subagent_collect`
- **THEN** Runtime SHALL 返回同一持久化 resultID 或稳定的 result_pending
- **AND** SHALL 不创建新的 child 或 execution

## MODIFIED Requirements

### Requirement: Subagent execution SHALL reuse Session lifecycle semantics

Each child SHALL run through the existing Session、Coding Loop、ToolPort、PermissionPort、MessageStore 和 Execution claim boundaries。父 Session 正常完成时 SHALL 保留 active child；父 Session 因 timeout 时也 SHALL 保留 active child 并等待可恢复结算；只有用户取消或不可恢复的父失败才关闭 active child。

#### Scenario: Child runs concurrently with parent

- **WHEN** a parent starts a child and continues its own run
- **THEN** the parent and child may execute concurrently, and a child terminal state does not automatically change the parent Session status

#### Scenario: Child failure is isolated

- **WHEN** the child model、tool or execution run fails
- **THEN** the child enters a failed terminal state with a stable failure code and the parent remains usable for its own run or later automatic continuation

#### Scenario: Child cancellation is explicit

- **WHEN** a caller cancels a running child
- **THEN** the child publishes cancelled terminal events, releases its local execution occupancy, and the parent receives a safe settled summary

#### Scenario: Parent timeout does not cancel active children

- **WHEN** parent enters timeout state while a direct child is running
- **THEN** child SHALL remain running or later settle independently
- **AND** parent SHALL remain available for explicit continue

#### Scenario: Parent failure or cancellation cancels active children

- **WHEN** the parent enters failed or cancelled state while a direct child is running or waiting for Permission
- **THEN** the runtime cancels the child, publishes a safe settled summary with the parent-terminal reason, and does not start a new parent continuation

#### Scenario: Parent cleanup is idempotent

- **WHEN** parent terminal cleanup is invoked more than once or includes an already terminal child
- **THEN** each child is cancelled or retained exactly once, no Prompt or tool is repeated, and the final child catalog remains stable

## ADDED Requirements

### Requirement: Default child concurrency SHALL support parallel delegation

在未显式配置并发上限时，Runtime SHALL 至少允许 5 个直接子代理同时处于 starting 或 running；显式配置仍 SHALL 作为更严格的容量边界。

#### Scenario: Five one-shot children start together

- **WHEN** parent 在一个回合内启动 5 个 one-shot child
- **THEN** 5 个 activation SHALL 成功返回且 child 目录保持可观察
- **AND** 不得因为默认容量为 4 而拒绝第五个 child
