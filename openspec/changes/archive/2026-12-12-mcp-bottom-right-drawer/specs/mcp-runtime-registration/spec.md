# Spec Delta

## ADDED Requirements

### Requirement: MCP registration SHALL support reversible enable and disable updates

Runtime SHALL allow an existing MCP registration to be disabled or enabled without changing its scoped identity or connection configuration.

#### Scenario: Disabling a Global MCP stops and persists the registration state

- **WHEN** an operator disables a Global MCP Server
- **THEN** Runtime closes its active transport, publishes `disabled`, and persists the disabled state
- **AND** the disabled server remains visible to every Session

#### Scenario: Enabling a Global MCP reconnects and persists the registration state

- **WHEN** an operator enables a disabled Global MCP Server
- **THEN** Runtime persists the enabled state and starts the normal connection lifecycle
- **AND** the server becomes `pending` or `connected` without creating a duplicate registration

#### Scenario: Disabling a Session MCP does not alter Global configuration

- **WHEN** an operator disables a Session-scoped MCP Server
- **THEN** Runtime stops only that Session-scoped transport and updates only that scoped registration
- **AND** the Global configuration store is unchanged
