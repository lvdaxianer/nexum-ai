# Spec Delta

## MODIFIED Requirements

### Requirement: Subagent execution SHALL reuse Session lifecycle semantics

Each child SHALL run through the existing Session, Coding Loop, ToolPort, PermissionPort, MessageStore and Execution claim boundaries. A child SHALL have its own event sequence, run identity, execution claim and terminal status. When the parent enters a terminal state, active direct children SHALL be cancelled and settled before the parent terminal result is exposed.

#### Scenario: Child runs concurrently with parent

- **WHEN** a parent starts a child and continues its own run
- **THEN** the parent and child may execute concurrently, and a child terminal state does not automatically change the parent Session status

#### Scenario: Child failure is isolated

- **WHEN** the child model, tool or execution run fails
- **THEN** the child enters a failed terminal state with a stable failure code and the parent remains usable for its own run or later prompt

#### Scenario: Child cancellation is explicit

- **WHEN** a caller cancels a running child
- **THEN** the child publishes cancelled terminal events, releases its local execution occupancy, and the parent receives a safe settled summary

#### Scenario: Parent terminal state cancels active children

- **WHEN** the parent enters completed, failed, cancelled, or timeout state while a direct child is running or waiting for Permission
- **THEN** the runtime cancels the child, publishes a safe settled summary with the parent-terminal reason, and does not leave the child in an active state

#### Scenario: Parent cleanup is idempotent

- **WHEN** parent terminal cleanup is invoked more than once or includes an already terminal child
- **THEN** each child is cancelled or retained exactly once, no Prompt or tool is repeated, and the final child catalog remains stable
