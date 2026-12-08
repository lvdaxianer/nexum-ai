# Spec Delta

## MODIFIED Requirements

### Requirement: Subagent execution SHALL reuse Session lifecycle semantics

Each child SHALL run through the existing Session, Coding Loop, ToolPort, PermissionPort, MessageStore and Execution claim boundaries. A child SHALL have its own event sequence, run identity, execution claim and terminal status. A parent SHALL be able to observe child liveness without embedding child history into the parent stream.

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

#### Scenario: Permission waiting is not treated as liveness failure
- **WHEN** a child has a pending permission request and no model or tool event is emitted
- **THEN** the watchdog keeps the child in a permission-waiting state and does not count the permission interval as a missed response window

### Requirement: Parent and child events SHALL be safely correlated

Nexum SHALL publish child lifecycle events on the child Session stream and safe child summary events on the parent Session stream. Correlation SHALL preserve parent Session ID, child Session ID, run ID, execution ID, request ID, execution epoch and sequence where available.

#### Scenario: Parent observes child start and settlement
- **WHEN** a child is accepted and later completes, fails, or is cancelled
- **THEN** the parent event stream contains one activation summary and one settled summary, both identifying the child without embedding sensitive child content

#### Scenario: Child event replay is ordered
- **WHEN** a client reconnects to the child event stream with a cursor
- **THEN** child lifecycle and tool events replay in stable sequence order without duplicating completed work

#### Scenario: Parent observes liveness activity
- **WHEN** a child emits a heartbeat, progress, model, tool, reasoning or output event
- **THEN** the parent watchdog resets its missed-response counter and the parent-facing activity state remains alive

### Requirement: Page can browse and control subagents

The client SHALL expose a parent Session subagent catalog and SHALL render activation, running, permission-waiting, response-waiting, fallback, completed, failed, cancelled and inactive states. Local continuable children SHALL be openable and support follow-up prompts and Stop; child details SHALL remain in the child Session view.

#### Scenario: Show a running child
- **WHEN** the parent starts a local child
- **THEN** the page shows a child row with its label or name, running indicator, elapsed time, and a link to the child Session

#### Scenario: Wide layout remains actionable
- **WHEN** a user selects a permission-waiting child in the wide subagent rail
- **THEN** the live drawer contains the pending permission details and decision controls without requiring navigation to another Session

#### Scenario: Open and continue a child
- **WHEN** the user selects a local continuable child
- **THEN** the page opens the child conversation, preserves parent-child breadcrumb context, and allows a follow-up prompt only when the child mode permits continuation

#### Scenario: Show terminal child state
- **WHEN** the child settles successfully, fails, or is cancelled
- **THEN** the catalog row freezes its duration, shows the matching terminal indicator, and the parent conversation retains a safe settled notification

#### Scenario: Show parent takeover after missing responses
- **WHEN** the watchdog reaches ten consecutive two-second response windows without a child event
- **THEN** the page shows child failure and parent takeover, and the one-shot child is removed from the active execution list after cleanup

#### Scenario: Preserve child history after active cleanup
- **WHEN** a one-shot child is closed after a terminal result
- **THEN** the active list no longer shows it as running while the child Session, result and event history remain openable

## ADDED Requirements

### Requirement: Subagent liveness SHALL use bounded response windows

The parent runtime SHALL evaluate child liveness in two-second response windows. Any valid child event resets the missed-window counter; ten consecutive missed windows SHALL fail the child with a stable no-response code and notify the parent to take over.

#### Scenario: Active child resets the watchdog
- **WHEN** a child emits any valid event before the tenth missed window
- **THEN** the runtime records the latest activity time, resets the missed-window counter to zero, and continues waiting for the child result

#### Scenario: Child reaches the no-response limit
- **WHEN** ten consecutive two-second windows pass without a valid child event and the child is not waiting for permission
- **THEN** the runtime cancels the child execution, persists status `failed` with failure code `no_response_after_10_attempts`, publishes the failure summary, and makes the parent fallback path available

#### Scenario: Late child activity after takeover
- **WHEN** a child emits an event after the parent has entered fallback for the same request
- **THEN** the runtime records the late event for history but does not replace the parent fallback result or reopen the active child execution

### Requirement: Terminal child cleanup SHALL be idempotent

The runtime SHALL provide a parent-scoped close operation that releases a child execution after its result and terminal event are durable, without deleting the child Session, result or event history.

#### Scenario: Close a completed child
- **WHEN** the parent has received `result.ready` and a terminal child event
- **THEN** the runtime accepts a close request, releases active resources, publishes `subagent.closed`, and removes a one-shot child from the active execution catalog

#### Scenario: Repeat a close request
- **WHEN** the parent sends the same close request more than once or closes an already terminal child
- **THEN** each request returns the same successful closed outcome and does not create a duplicate event, execution or child

#### Scenario: Close cannot cross parent boundaries
- **WHEN** a caller requests close for a child that does not belong to the specified parent Session
- **THEN** the runtime returns the stable parent-child mismatch error and changes no child state

### Requirement: Effective child activity SHALL extend the waiting parent boundary

When a parent Coding Loop waits for a child result, a real child event or an active permission wait SHALL renew the parent's idle boundary. A silent child SHALL NOT receive an artificial lease; the child watchdog remains responsible for bounded failure and parent takeover.

#### Scenario: Active child prevents parent timeout
- **WHEN** `subagent_collect` waits and the child advances its event sequence or remains in an active permission wait
- **THEN** the collection reports effective activity and the parent does not time out solely because the child is still executing

#### Scenario: Silent child does not receive an artificial lease
- **WHEN** `subagent_collect` waits and neither the child event sequence nor its permission state advances
- **THEN** no parent activity renewal is emitted and the child watchdog can settle `no_response_after_10_attempts`
