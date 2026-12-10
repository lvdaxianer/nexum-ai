# chat-surface Specification Delta

## ADDED Requirements

### Requirement: ChatSurface SHALL group the transcript into agent turns with a labeled header and live stats

Items sharing a run SHALL render inside one turn container. The turn header SHALL show a compact summary of the prompting user message and live stats for the turn (tool count, failed count, waiting permission count); the stats pill SHALL highlight failures and waiting permissions.

#### Scenario: Turn header stats

- **WHEN** a turn contains tool calls and permission requests
- **THEN** the turn header shows live counts including failed and waiting-permission tallies

### Requirement: ChatSurface SHALL render tool executions as single-row status cards

Each tool call or execution record SHALL render as a single-row grid card with a status glyph (✓ success / ✗ failure / ◐ running), tool name, monospace single-line truncated summary, meta, and an expand chevron revealing full output on click. Failed cards SHALL use a tinted danger background, and running cards SHALL show a spinning glyph.

#### Scenario: Render a completed tool call

- **WHEN** a tool result item with ok status is rendered
- **THEN** it shows ✓ with the tool name, a single-line truncated output summary, and expands to reveal full output on click

#### Scenario: Render a failed tool call

- **WHEN** a tool result item with failed status is rendered
- **THEN** the card uses danger tinting, shows ✗, and remains expandable

### Requirement: ChatSurface SHALL align composite glyph-and-text rows without grid stretch

All rows combining a status glyph with text SHALL use center alignment so glyphs and text stay vertically centered. Timelines inside fixed-height scroll containers SHALL set `align-content: start` so leftover space is not distributed into rows.

#### Scenario: Fixed-height drawer timeline

- **WHEN** a transcript renders inside a fixed-height scroll container with spare vertical space
- **THEN** rows keep their content height and the spare space stays below the last row instead of stretching individual rows

### Requirement: ChatSurface SHALL render reasoning with an animated thinking line

While a run is reasoning, ChatSurface SHALL render a thinking line with a rotating ✻, an elapsed-seconds counter, breathing trailing dots, and streaming reasoning teasers fading in. When reasoning completes, the animation classes SHALL be removed, the final elapsed time SHALL be displayed, and the raw reasoning SHALL remain collapsed behind an expander.

#### Scenario: Thinking completes

- **WHEN** the reasoning-close event arrives
- **THEN** the ✻ stops rotating, the elapsed time freezes at the final value, and no animation classes remain on the element

### Requirement: ChatSurface SHALL render subagents as inline cards with live status

Each subagent SHALL render as one inline card in the parent transcript (one card per subagent); child events SHALL update the card only and never interleave into the parent timeline. The card header SHALL show status, name, task preview, and live stats, and while running SHALL show the latest activity line.

#### Scenario: Two subagents run concurrently

- **WHEN** two child sessions emit interleaved events
- **THEN** each renders as its own card and events never reorder the parent timeline

#### Scenario: Expand a subagent card

- **WHEN** the user expands a card
- **THEN** a nested transcript renders at one indent level reusing the main item rendering, with deeper descendants flattened

#### Scenario: Subagent reaches a terminal state

- **WHEN** a subagent completes or fails
- **THEN** the card shows a receipt summary or failure reason, and no manual stop action is offered

#### Scenario: Open the full child session

- **WHEN** the user activates "open full session"
- **THEN** a right-side drawer shows the child session timeline without navigating, destroying its DOM and SSE subscription on close, replaying only the last 5 transcript items on open, and appending subsequent events incrementally

### Requirement: ChatSurface SHALL keep a live activity indicator at the transcript tail

While a run is active, ChatSurface SHALL render one live line at the transcript tail reflecting the current activity. The line SHALL disappear when the run settles and SHALL NOT duplicate an active item already visible at the tail.

#### Scenario: Reasoning shows the Thinking form

- **WHEN** the latest activity is model reasoning
- **THEN** the tail line shows a rotating ✻ with the Thinking label and an elapsed-seconds counter

#### Scenario: Activity moves from reasoning to a tool call

- **WHEN** the latest activity event changes from reasoning to a tool request
- **THEN** the tail line switches from the ✻ Thinking form to a spinning tool glyph with the tool summary without leaving a stale line behind

### Requirement: ChatSurface SHALL surface subagent permissions inside the collapsed card

Pending subagent permissions SHALL render at the bottom of the inline card with allow/deny actions, visible and actionable without expanding the card. The permission area SHALL reuse the allow-once, allow-always, and deny decisions of the existing subagent permission flow.

#### Scenario: Approve a subagent permission without expanding

- **WHEN** a running subagent card has a pending permission
- **THEN** the permission bar is visible on the collapsed card and allow/deny actions are clickable

## MODIFIED Requirements

### Requirement: ChatSurface SHALL expose a stable embeddable UI contract

ChatSurface SHALL provide a complete default visual UI through both the Solid component API and a Web Component wrapper. The wrapper SHALL use light DOM and CSS variables or equivalent host styling hooks so the host can control size, placement and theme without replacing chat behavior. ChatSurface SHALL expose an optional typed status callback for the host; when a run reaches completed, failed or cancelled, the callback SHALL report the controlled Session ID and terminal status while retaining the result in the conversation view. The default message stream SHALL render model-attempt, model-retry and tool execution records as single-row status cards with a status glyph, tool name, monospace truncated summary and detail expansion, while preserving their status, title, content, click entry and terminal-state text; subagent receipts SHALL render inside a bordered card shell. When a child permission request includes a long action or resource value, the visible preview SHALL remain on one line with an ellipsis and expose the full value through a native title hint so the decision controls remain visible. On desktop-sized containers, the default visual UI SHALL use a compact 13px chat-copy scale, 12px execution-row scale and a slightly tighter body line-height; title, metadata and composer controls SHALL retain their existing hierarchy, and mobile body copy SHALL remain at least 14px. The reasoning content SHALL use the same available horizontal content track as the message body in both the main transcript and Subagent transcript, without an additional reasoning-specific horizontal max-width.

#### Scenario: Render a transparent subagent receipt

- **WHEN** the message stream contains a subagent receipt
- **THEN** the receipt spans the available message content width inside a bordered card shell, and keeps its status and summary readable

#### Scenario: Keep the subagent receipt stable on hover

- **WHEN** the pointer moves over a subagent receipt
- **THEN** its visual styling remains unchanged and its click entry remains available

#### Scenario: Keep long permission previews from hiding decisions

- **WHEN** a selected child permission contains a long command or resource value
- **THEN** the visible preview is limited to one line with an ellipsis, the full value remains available through a title hint, and the allow/deny controls remain visible

#### Scenario: Render a full-width execution row

- **WHEN** the message stream contains a tool execution result or model process record
- **THEN** the record spans the available message content width as a status card with a readable glyph, status, content and detail entry

#### Scenario: Keep execution row styling stable on hover

- **WHEN** the pointer moves over a tool execution result or model process record
- **THEN** its card styling remains stable and the row does not switch to an accent-colored hover fill

#### Scenario: Embed in a modal

- **WHEN** the host places `<nexum-chat>` inside a modal and provides a Session ID
- **THEN** the component renders the same history, composer, Permission, Question, Skill and run interactions within the modal bounds

#### Scenario: Host observes terminal state

- **WHEN** a run completes, fails or is cancelled
- **THEN** the component emits the terminal status callback and retains the result in the conversation view

#### Scenario: Render a model process row

- **WHEN** the message stream contains a model attempt or retry record
- **THEN** the record spans the available message content width as a status card and keeps its status information readable

#### Scenario: Keep process row styling stable on hover

- **WHEN** the pointer moves over a model attempt or retry record
- **THEN** its card styling remains stable and the row does not switch to an accent-colored hover fill

#### Scenario: Render a compact desktop transcript

- **WHEN** ChatSurface is rendered in a desktop-sized container
- **THEN** assistant/user body copy uses the compact 13px scale, execution rows use the compact 12px scale, and body line spacing is reduced without changing message content

#### Scenario: Preserve mobile readability

- **WHEN** ChatSurface is rendered in a container no wider than 480px
- **THEN** body copy does not shrink below 14px and composer controls retain their existing readable and touch-usable sizes

#### Scenario: Render reasoning on the message content track

- **WHEN** the message stream contains expanded reasoning content in the main transcript or a Subagent transcript
- **THEN** the reasoning content spans the available message body width without an additional horizontal max-width
- **AND** the existing folding, live-tail scrolling, typography, reference rule and vertical overflow protection remain unchanged

