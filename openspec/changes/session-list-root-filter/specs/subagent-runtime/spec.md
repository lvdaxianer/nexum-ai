# Spec Delta

## MODIFIED Requirements

### Requirement: Subagent catalog SHALL preserve direct parent-child identity

Nexum SHALL persist the direct parent-child catalog and SHALL expose a child Session ID index to the Server list projection. The parent-child catalog remains the authoritative distinction between top-level and child Sessions; directory, name, and status SHALL NOT be used to infer hierarchy.

#### Scenario: List direct children

- **WHEN** a caller lists subagents for a known parent Session
- **THEN** the response contains only that Session's direct children, ordered with running entries first and then most recently updated entries

#### Scenario: Child identity remains stable after restart

- **WHEN** Runtime restarts after a child was created
- **THEN** the same parent-child IDs and catalog metadata are returned, and the child is not recreated

#### Scenario: Child history is not embedded in the catalog

- **WHEN** a caller lists the parent catalog
- **THEN** the response contains summary metadata only and does not duplicate the child's canonical messages, tool output, credentials, or raw exception text

#### Scenario: Child IDs identify non-top-level Sessions

- **WHEN** a child catalog entry exists for a parent Session
- **THEN** its `childSessionID` is classified as a child Session
- **AND** the child Session is omitted from the top-level Session list
- **AND** the child remains available through the parent subagent catalog
