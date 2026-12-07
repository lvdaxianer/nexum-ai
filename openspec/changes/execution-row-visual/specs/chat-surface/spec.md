# Spec Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL expose a stable embeddable UI contract

ChatSurface SHALL provide a complete default visual UI through both the Solid component API and a Web Component wrapper. The wrapper SHALL use light DOM and CSS variables or equivalent host styling hooks so the host can control size, placement and theme without replacing chat behavior. ChatSurface SHALL expose an optional typed status callback for the host; when a run reaches completed, failed or cancelled, the callback SHALL report the controlled Session ID and terminal status while retaining the result in the conversation view. The default message stream SHALL render transient model-attempt and model-retry records as transparent full-width process rows without hover background changes, while preserving their status, title, content and terminal-state text.

#### Scenario: Embed in a modal

- **WHEN** the host places `<nexum-chat>` inside a modal and provides a Session ID
- **THEN** the component renders the same history, composer, Permission, Question, Skill and run interactions within the modal bounds

#### Scenario: Host observes terminal state

- **WHEN** a run completes, fails or is cancelled
- **THEN** the component emits the terminal status callback and retains the result in the conversation view

#### Scenario: Render a model process row

- **WHEN** the message stream contains a model attempt or retry record
- **THEN** the record spans the available message content width, has no decorative background fill, and keeps its status information readable

#### Scenario: Keep process row styling stable on hover

- **WHEN** the pointer moves over a model attempt or retry record
- **THEN** its background remains transparent and the row does not switch to an accent-colored hover fill
