# subagent-runtime Specification

## Purpose
为 Nexum 提供可由 Agent 异步启动、独立运行、持久化观察和安全恢复的本地子代理能力，同时保持父 Session 与子 Session 的执行、历史和生命周期隔离。

## Requirements

### Requirement: Agent can start a local subagent

Core SHALL provide local `spawn` and `fork` subagent operations. Each accepted operation SHALL create a child Session with a new stable Session ID and return an activation receipt without waiting for the child run to settle.

#### Scenario: Spawn starts an empty child
- **WHEN** a running Agent requests `spawn` with a non-empty label and prompt
- **THEN** Nexum creates an idle child Session under the caller Session, records the parent-child catalog entry, starts the child asynchronously, and returns the child Session ID and started status

#### Scenario: Fork starts an isolated child with copied history
- **WHEN** a running Agent requests `fork` with a non-empty prompt
- **THEN** Nexum creates a child with a new Session ID and an equivalent canonical message history, starts it asynchronously, and does not copy the parent event history, execution claim, pending Permission, or pending Question

#### Scenario: Invalid activation is rejected before child creation
- **WHEN** the request has an empty prompt, unknown parent Session, invalid mode, or a depth beyond the configured limit
- **THEN** Nexum returns a stable caller-safe error and creates neither a child Session nor a catalog entry

### Requirement: Subagent catalog SHALL preserve direct parent-child identity

Nexum SHALL persist a direct child catalog for every parent Session. Catalog entries SHALL include child Session ID, parent Session ID, label or name, mode, status, creation/update timestamps, and the latest safe execution summary.

#### Scenario: List direct children
- **WHEN** a caller lists subagents for a known parent Session
- **THEN** the response contains only that Session's direct children, ordered with running entries first and then most recently updated entries

#### Scenario: Child identity remains stable after restart
- **WHEN** Runtime restarts after a child was created
- **THEN** the same parent-child IDs and catalog metadata are returned, and the child is not recreated

#### Scenario: Child history is not embedded in the catalog
- **WHEN** a caller lists the parent catalog
- **THEN** the response contains summary metadata only and does not duplicate the child's canonical messages, tool output, credentials, or raw exception text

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

### Requirement: Subagent activation SHALL be idempotent

Subagent activation SHALL accept an idempotency key scoped to the parent Session. Repeating the same key and equivalent request SHALL return the original activation result without creating another child or starting another run.

#### Scenario: Duplicate activation returns the original child
- **WHEN** the same parent submits the same activation key twice
- **THEN** both responses identify the same child Session and only one catalog entry and child execution exist

#### Scenario: Conflicting reuse is rejected
- **WHEN** the same parent reuses an activation key with a different prompt, mode, or target
- **THEN** Nexum returns a stable idempotency conflict and preserves the first activation

### Requirement: Subagent recovery SHALL be bounded and resumable

Runtime startup SHALL inspect unfinished child execution claims and recover only children whose canonical history is continuable. Recovery SHALL use the existing bounded execution-attempt policy and SHALL never append a duplicate user prompt.

#### Scenario: Restart resumes a continuable child
- **WHEN** a child has a persisted running claim and its history ends with a user or tool message
- **THEN** the next Runtime starts one recovery attempt for the existing child Session and updates its catalog status without creating a new child

#### Scenario: Non-continuable child remains recoverable but idle
- **WHEN** a persisted child claim has no continuable history
- **THEN** Runtime marks the child inactive with a safe recovery diagnostic and does not invoke the model automatically

#### Scenario: Recovery exhaustion is visible
- **WHEN** a child reaches the configured recovery attempt limit
- **THEN** Runtime stops automatic recovery, exposes a stable exhausted status, and keeps the child available for explicit caller action

### Requirement: Parent and child events SHALL be safely correlated

Nexum SHALL publish child lifecycle events on the child Session stream and safe child summary events on the parent Session stream. Correlation SHALL preserve parent Session ID, child Session ID, run ID, execution ID, request ID, trace ID and sequence where available.

#### Scenario: Parent observes child start and settlement
- **WHEN** a child is accepted and later completes, fails, or is cancelled
- **THEN** the parent event stream contains one activation summary and one settled summary, both identifying the child without embedding sensitive child content

#### Scenario: Child event replay is ordered
- **WHEN** a client reconnects to the child event stream with a cursor
- **THEN** child lifecycle and tool events replay in stable sequence order without duplicating completed work

### Requirement: Page can browse and control subagents

The client SHALL expose a parent Session subagent catalog and SHALL render activation, running, permission-waiting, response-waiting, fallback, completed, failed, cancelled and inactive states. Local continuable children SHALL be openable and support follow-up prompts and Stop; child details SHALL remain in the child Session view. When the client reports that a child Session is waiting for permission, every layout that exposes the child as an active selectable item SHALL provide a reachable permission approval path, including the wide live drawer.

#### Scenario: Wide layout remains actionable

- **WHEN** a user selects a permission-waiting child in the wide subagent rail
- **THEN** the live drawer contains the pending permission details and decision controls without requiring navigation to another Session

#### Scenario: Show a running child
- **WHEN** the parent starts a local child
- **THEN** the page shows a child row with its label or name, running indicator, elapsed time, and a link to the child Session

#### Scenario: Open and continue a child
- **WHEN** the user selects a local continuable child
- **THEN** the page opens the child conversation, preserves parent-child breadcrumb context, and allows a follow-up prompt only when the child mode permits continuation

#### Scenario: Show terminal child state
- **WHEN** the child settles successfully, fails, or is cancelled
- **THEN** the catalog row freezes its duration, shows the matching terminal indicator, and the parent conversation retains a safe settled notification
