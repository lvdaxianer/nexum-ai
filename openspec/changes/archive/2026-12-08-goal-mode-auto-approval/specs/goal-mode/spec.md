# goal-mode Specification

## Purpose

为当前 Session 提供可见、可持久化的目标模式，使主 Agent 和创建出的子 Agent 在用户明确开启后自动通过需要确认的工具权限请求。

## ADDED Requirements

### Requirement: Session SHALL persist goal mode with a safe default

Session SHALL expose a boolean `goalMode` field. New Session creation SHALL default it to `false`; legacy records missing this field SHALL be normalized to `false`. Goal mode SHALL be scoped to one Session and SHALL NOT become a global default.

#### Scenario: New Session starts with goal mode disabled

- **WHEN** a Session is created without an explicit goal mode
- **THEN** the returned and persisted Session contains `goalMode: false`

#### Scenario: Legacy Session remains safe

- **WHEN** a stored Session has no `goalMode` field
- **THEN** reads expose `goalMode: false` without changing unrelated Session fields

### Requirement: Session SHALL support reliable goal mode updates

The Session service and public Session protocol SHALL support reading and updating goal mode by Session ID. An update SHALL be serialized with other Session writes and SHALL return the complete updated Session snapshot.

#### Scenario: Toggle goal mode successfully

- **WHEN** a caller updates a known Session from disabled to enabled
- **THEN** the service persists `goalMode: true` and returns the updated Session

#### Scenario: Goal mode update fails safely

- **WHEN** an update targets an unknown Session or persistence fails
- **THEN** the service returns a stable caller-safe error and does not report a changed local state

### Requirement: Goal mode SHALL auto-allow ask decisions without overriding deny

When a tool request belongs to a Session with goal mode enabled, the Permission Broker SHALL return `allow` for a policy decision of `ask` without creating a pending permission request. An explicit `deny` policy, Plan mode tool restriction, and Host security boundary SHALL continue to reject the request.

#### Scenario: Goal mode bypasses confirmation

- **WHEN** an enabled Session evaluates a request whose policy result is `ask`
- **THEN** evaluation returns `allow` and no pending permission request is observable

#### Scenario: Explicit deny remains effective

- **WHEN** an enabled Session evaluates a request whose policy result is `deny`
- **THEN** evaluation returns `deny` and the request is not executed

### Requirement: Subagents SHALL inherit goal mode at creation

When a child Session is created from a parent Session, the child SHALL copy the parent's goal mode value. Later changes to the parent SHALL NOT mutate an already-created child Session.

#### Scenario: Child inherits enabled goal mode

- **WHEN** an enabled parent starts a child Session
- **THEN** the child Session is persisted with `goalMode: true`

#### Scenario: Existing child remains independent

- **WHEN** the parent changes goal mode after child creation
- **THEN** the existing child retains its previously persisted goal mode

### Requirement: ChatSurface SHALL expose goal mode as a Session-scoped control

ChatSurface SHALL render a labeled goal mode checkbox when the adapter supports the capability. The control SHALL show the persisted state, disable repeated activation while updating, update only after success, and preserve the previous state with a retryable error after failure.

#### Scenario: Toggle goal mode from the composer

- **WHEN** the user activates the goal mode checkbox
- **THEN** ChatSurface sends the current Session ID and updates the checked state only after a successful response

#### Scenario: Goal mode update fails in the UI

- **WHEN** the update request fails
- **THEN** the checkbox returns to its previous state, leaves the Session usable, and displays a caller-safe retry message
