# Spec Delta

## MODIFIED Requirements

### Requirement: Page can browse and control subagents

The client SHALL expose a parent Session subagent catalog and SHALL render activation, running, permission-waiting, response-waiting, fallback, completed, failed, cancelled and inactive states. Local continuable children SHALL be openable and support follow-up prompts and Stop; child details SHALL remain in the child Session view. When the client reports that a child Session is waiting for permission, every layout that exposes the child as an active selectable item SHALL provide a reachable permission approval path, including the wide live drawer.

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
