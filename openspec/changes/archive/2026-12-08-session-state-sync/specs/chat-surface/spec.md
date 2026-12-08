# Spec Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL recover from event sequence gaps

When an event sequence cannot be consumed continuously, the client SHALL allow ChatSurface to load the latest Session state and messages, rebuild the visible and interactive state, refresh pending interactions and the child catalog, and resume the event stream from the snapshot high-water mark. A failure of this synchronization SHALL remain distinct from the controlled Session status and SHALL expose an explicit retry path.

#### Scenario: Recover an expired event cursor

- **WHEN** the local cursor is 0 and the event stream delivers sequence=111 with a gap recovery callback
- **THEN** ChatSurface loads state and messages once, refreshes pending interactions and the child catalog, does not re-apply sequence=111 from the triggering stream, and resumes SSE after the recovered sequence

#### Scenario: Preserve events after the recovered snapshot

- **WHEN** the snapshot covers sequence=111 and the resumed stream delivers sequence=112 and sequence=113
- **THEN** both events are delivered exactly once and no event is skipped

#### Scenario: Ignore transport connection sequence zero

- **WHEN** the SSE transport sends `transport.connected` with sequence=0
- **THEN** the control event does not advance the business cursor or trigger gap recovery

#### Scenario: Recover a terminal Session

- **WHEN** state/messages recovery returns a completed, failed, or cancelled Session
- **THEN** ChatSurface removes loading/thinking state, restores input availability when applicable, updates the host Session status callback, and does not schedule another SSE reconnect

#### Scenario: Preserve business status when synchronization fails

- **WHEN** state/messages or child catalog recovery fails after an event gap
- **THEN** ChatSurface keeps the last known business status, displays a clear retryable synchronization error, and does not report `failed`, `cancelled`, or `completed` solely because the transport recovery failed

#### Scenario: Retry synchronization without replaying work

- **WHEN** the user activates the synchronization retry action
- **THEN** ChatSurface reloads the authoritative state and history, resets the recovery guard for the new lifecycle, and reconnects from the recovered high-water mark without sending a new Prompt or repeating a completed tool call

#### Scenario: Bound recovery and retain old subscribers

- **WHEN** a recovery request fails or an older subscriber omits `onGap`
- **THEN** ChatSurface shows a clear retryable error without an automatic gap loop, while the old subscriber still receives the stable `NEXUM_EVENT_GAP` error
