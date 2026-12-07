# ChatSurface Specification Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL present a main-agent-style live child workbench

ChatSurface SHALL render a selected child Session as a bounded live workbench using the main Agent message hierarchy. The workbench SHALL use a structured drawer layout with an identity header, a prioritized permission block, a readable live activity timeline, and a persistent footer for stop and full-session actions. It SHALL distinguish model, thinking, tool, permission and assistant-output activity, preserve child status, keep the existing SSE cursor/reconnect behavior, and retain an action to open the complete child Session.

#### Scenario: Render child activity with main Agent hierarchy

- **WHEN** the selected child emits model, thinking, tool, permission or assistant output events
- **THEN** the live workbench renders each supported event as a labeled timeline entry with a semantic status treatment, timestamp and optional compact body, without changing the parent ChatSurface transcript

#### Scenario: Keep the workbench live without replacing the transport

- **WHEN** the child SSE stream delivers ordered events or reconnects from its last sequence
- **THEN** the workbench appends or merges the bounded activity projection in order and keeps the current child status and permission state visible

#### Scenario: Preserve the complete child Session path

- **WHEN** the user selects “Open full session” from the workbench
- **THEN** ChatSurface invokes the existing host callback for the child detail and does not pretend that the bounded activity projection is the complete transcript

#### Scenario: Pause automatic following while reading older activity

- **WHEN** the user scrolls the live activity body away from its bottom and new child events arrive
- **THEN** the workbench preserves the user’s scroll position and shows an actionable new-activity affordance

#### Scenario: Resume following after new activity is requested

- **WHEN** the user activates the new-activity affordance or returns the activity body to its bottom
- **THEN** the workbench scrolls to the latest bounded entry, clears the unread activity count, and continues following subsequent events

#### Scenario: Render compact and narrow layouts

- **WHEN** the ChatSurface container changes between desktop and narrow widths
- **THEN** the child workbench keeps the header, timeline, permission actions and full-session action usable without horizontal overflow, while the narrow layout continues to use the existing inline panel behavior

#### Scenario: Present the drawer as a structured task workbench

- **WHEN** a child live drawer is open
- **THEN** the drawer presents identity/status, permission, timeline and footer action regions with clear visual hierarchy and without hiding the primary actions behind activity content

#### Scenario: Keep drawer actions persistent

- **WHEN** the child is running or has a complete-session action available
- **THEN** stop and open-full-session actions remain reachable in the drawer footer while the activity body scrolls independently
