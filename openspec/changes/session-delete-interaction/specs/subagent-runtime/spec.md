# Spec Delta

## MODIFIED Requirements

### Requirement: Page can browse and control subagents

The client SHALL expose a parent Session subagent catalog and SHALL render activation, running, permission-waiting, response-waiting, fallback, completed, failed, cancelled and inactive states. Local continuable children SHALL be openable and support follow-up prompts and Stop; child details SHALL remain in the child Session view. When a parent Session deletion encounters active descendants, the page SHALL offer an explicit stop-and-delete flow for the complete parent-child tree without embedding a separate child input box.

#### Scenario: Wide layout remains actionable

- **WHEN** a user selects a permission-waiting child in the wide subagent rail
- **THEN** the live drawer contains the pending permission details and decision controls without requiring navigation to another Session

#### Scenario: Show a running child

- **WHEN** the parent starts a local child
- **THEN** the page shows a child row with its label or name, running indicator, elapsed time, and a link to the child Session

#### Scenario: Open and continue a child

- **WHEN** the user selects a local continuable child
- **THEN** the page opens the child conversation, preserves parent-child breadcrumb context, and allows a follow-up prompt only when the child mode permits continuation

#### Scenario: Show terminal child state

- **WHEN** the child settles successfully, fails, or is cancelled
- **THEN** the catalog row freezes its duration, shows the matching terminal indicator, and the parent conversation retains a safe settled notification

#### Scenario: Confirm stopping the complete tree before deletion

- **WHEN** the user attempts to delete a parent Session with one or more active child Sessions
- **THEN** the page identifies the parent and all active descendants, asks whether to stop and delete them together, and shows the current count
- **AND** after confirmation the page issues stop requests for every active target, waits for terminal states, and only then retries parent deletion
- **AND** the page does not provide a child prompt input in this deletion flow
