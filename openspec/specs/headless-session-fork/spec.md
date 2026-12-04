# headless-session-fork Specification

## Purpose

让调用方从已有 Session 创建拥有独立标识、可继续执行且保留原对话上下文的新 Session。

## Requirements

### Requirement: Caller can fork an existing Session

The service SHALL provide an experimental Fork operation that creates a new Session from an existing Session and returns the new Session snapshot, including its new stable `id` and copied `sessionPrompt`.

#### Scenario: Fork preserves usable conversation context

- **WHEN** the caller forks an existing Session
- **THEN** the service returns a new Session with a different `id`, the same working directory, Agent mode, Prompt Profile, `sessionPrompt`, and an equivalent canonical message history
- **AND** the new Session is `idle` and can accept a new prompt independently

#### Scenario: Fork uses an optional name

- **WHEN** the caller supplies a non-empty `name`
- **THEN** the new Session uses that name without changing the source Session
- **AND** when `name` is omitted, the service uses the source name followed by ` (Fork)`

### Requirement: Fork does not inherit active runtime state

The service MUST NOT copy the source Session's event history, execution claim, pending Permission, pending Question, source Session ID, or global prompt snapshot into the forked Session.

#### Scenario: Fork starts with isolated runtime state

- **WHEN** the source Session has events, execution records, or pending interactions
- **THEN** the forked Session starts with no source events, execution records, or pending interactions
- **AND** the forked Session receives its own event sequence when it later runs
- **AND** its next model request reads the current global prompt

### Requirement: Fork failures leave no partial Session

The service SHALL return a stable caller-safe error when the source is missing, the request is invalid, or the history cannot be copied.

#### Scenario: Source Session is missing

- **WHEN** the caller forks an unknown Session ID
- **THEN** the service returns `404 NEXUM_SESSION_NOT_FOUND`
- **AND** no new Session is created

#### Scenario: History copy fails

- **WHEN** the source exists but saving its history to the new Session fails
- **THEN** the service returns `500 NEXUM_SESSION_FORK_FAILED`
- **AND** the partially created Session is removed
