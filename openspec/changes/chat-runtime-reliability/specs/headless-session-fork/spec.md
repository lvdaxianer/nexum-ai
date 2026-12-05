# Spec Delta

## MODIFIED Requirements

### Requirement: Caller can fork an existing Session

The service SHALL provide a versioned Fork operation that creates a new Session from an existing Session and returns the new Session snapshot, including its new stable `id` and copied `sessionPrompt`. The operation MUST accept a caller-supplied idempotency identity and SHALL return the same target Session for a repeated request with the same identity and equivalent source and input.

#### Scenario: Fork preserves usable conversation context

- **WHEN** the caller forks an existing Session
- **THEN** the service returns a new Session with a different `id`, the same working directory, Agent mode, Prompt Profile, `sessionPrompt`, and an equivalent canonical message history
- **AND** the new Session is `idle` and can accept a new prompt independently

#### Scenario: Fork uses an optional name

- **WHEN** the caller supplies a non-empty `name`
- **THEN** the new Session uses that name without changing the source Session
- **AND** when `name` is omitted, the service uses the source name followed by ` (Fork)`

#### Scenario: Duplicate Fork returns the original target

- **WHEN** the caller repeats a completed Fork request with the same idempotency identity and equivalent input
- **THEN** the service returns the original target Session and does not create another Session

#### Scenario: Conflicting Fork identity is rejected

- **WHEN** the caller reuses an idempotency identity with a different source Session or input
- **THEN** the service returns a stable idempotency conflict and does not change either Session
