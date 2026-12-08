## MODIFIED Requirements

### Requirement: ChatSurface SHALL handle Permission and Question interactions

ChatSurface SHALL render pending Permission and Question requests from the Session state or ordered events and SHALL submit their decisions through the Protocol. A pending interaction SHALL remain actionable until it reaches a terminal result or the run is cancelled. When a visible child Session is waiting for a pending permission request in a wide ChatSurface layout, the live drawer SHALL also render the request action, resource, optional reason, and allow-once, allow-always, and deny controls. The pending child-permission list SHALL be reconciled from the initial child-permission query and ordered parent/child permission events. The controls SHALL remain actionable until the reply succeeds or the child is no longer pending. A failed child reply SHALL preserve the request and expose an actionable error.

#### Scenario: Show a pending permission in the wide drawer

- **WHEN** the selected child has a pending permission request
- **THEN** the drawer shows the request details and all three permission decisions

#### Scenario: Reply from the wide drawer

- **WHEN** the user selects a permission decision
- **THEN** the drawer invokes the parent-scoped child permission reply with the request ID and prevents duplicate submissions until the response settles

#### Scenario: Permission loading fails

- **WHEN** loading the selected child's pending permissions fails
- **THEN** the drawer displays a retryable error or a clear failure message near the affected permission area and does not present an unexplained blank state

#### Scenario: Approve a Permission request

- **WHEN** a Permission request appears and the user chooses an allowed decision
- **THEN** ChatSurface disables repeated decisions until the response settles, sends the decision, and updates the request with its terminal result

#### Scenario: Answer a Question

- **WHEN** a Question request appears and the user submits valid answers
- **THEN** ChatSurface validates the answer shape locally, sends the answers once, and keeps the entered answers visible while the request is pending or failed

#### Scenario: Cancel a pending interaction

- **WHEN** the user cancels the active run while Permission or Question is pending
- **THEN** ChatSurface stops accepting new decisions for that request and renders the cancelled terminal state after the Protocol confirms it

#### Scenario: Show a permission loaded while opening the drawer

- **WHEN** the selected child already has a pending permission before the drawer opens
- **THEN** the drawer shows its action, resource, optional reason, and all three decision controls after the permission query completes

#### Scenario: Show a permission received in real time

- **WHEN** a child permission request arrives through the parent or child event stream while the drawer is open
- **THEN** the drawer adds the request without requiring a reload and keeps all three decision controls reachable

#### Scenario: Submit a child permission decision

- **WHEN** the user selects allow-once, allow-always, or deny
- **THEN** ChatSurface calls the parent-scoped child reply with the exact request ID and decision, disables duplicate activation until the call settles, and removes the request only after success

#### Scenario: Recover from a failed child permission reply

- **WHEN** the child permission reply fails
- **THEN** the drawer keeps the pending request visible, restores the decision controls, and displays an actionable error without falsely marking the request resolved
