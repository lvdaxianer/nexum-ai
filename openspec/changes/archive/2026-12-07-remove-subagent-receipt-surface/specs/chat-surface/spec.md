# ChatSurface Specification Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL expose a stable embeddable UI contract

ChatSurface SHALL provide a complete default visual UI through both the Solid component API and a Web Component wrapper. The default message stream SHALL render subagent receipts as transparent full-width timeline items without hover background changes, while preserving their click entry, status, title, summary and terminal-state text. When a child permission request includes a long action or resource value, the visible preview SHALL remain on one line with an ellipsis and expose the full value through a native title hint so the decision controls remain visible.

#### Scenario: Render a transparent subagent receipt

- **WHEN** the message stream contains a subagent receipt
- **THEN** the receipt spans the available message content width, has no decorative background fill, and keeps its status and summary readable

#### Scenario: Keep the subagent receipt stable on hover

- **WHEN** the pointer moves over a subagent receipt
- **THEN** its background remains transparent and its click entry remains available

#### Scenario: Keep long permission previews from hiding decisions

- **WHEN** a selected child permission contains a long command or resource value
- **THEN** the visible preview is limited to one line with an ellipsis, the full value remains available through a title hint, and the allow/deny controls remain visible

#### Scenario: Render a full-width execution row

- **WHEN** the message stream contains a tool execution result or model process record
- **THEN** the record spans the available message content width, has no decorative background fill, and keeps its status, content and detail entry readable

#### Scenario: Keep execution row styling stable on hover

- **WHEN** the pointer moves over a tool execution result or model process record
- **THEN** its background remains transparent and the row does not switch to a panel or accent-colored hover fill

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

#### Scenario: Render a compact desktop transcript

- **WHEN** ChatSurface is rendered in a desktop-sized container
- **THEN** assistant/user body copy uses the compact 13px scale, execution rows use the compact 12px scale, and body line spacing is reduced without changing message content

#### Scenario: Preserve mobile readability

- **WHEN** ChatSurface is rendered in a container no wider than 480px
- **THEN** body copy does not shrink below 14px and composer controls retain their existing readable and touch-usable sizes
