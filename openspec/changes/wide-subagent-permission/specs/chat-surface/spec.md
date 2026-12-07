# Spec Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL handle Permission and Question interactions

ChatSurface SHALL render pending Permission and Question requests from the Session state or ordered events and SHALL submit their decisions through the Protocol. A pending interaction SHALL remain actionable until it reaches a terminal result or the run is cancelled. When a visible child Session is waiting for a pending permission request in a wide ChatSurface layout, the live drawer SHALL also render the request action, resource, optional reason, and allow-once, allow-always, and deny controls. The controls SHALL remain actionable until the reply succeeds or the child is no longer pending.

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
