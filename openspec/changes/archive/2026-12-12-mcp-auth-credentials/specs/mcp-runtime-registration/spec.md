# Spec Delta

## ADDED Requirements

### Requirement: Disabled MCP Servers SHALL never reconnect automatically

Runtime SHALL treat a persisted disabled state as a stronger constraint than any connection or retry state.

#### Scenario: Disable cancels an active connection and retry

- **WHEN** an operator disables an MCP Server while it is connected, connecting, failed, or retrying
- **THEN** Runtime closes or aborts the active transport, cancels pending retry work, and publishes `disabled`
- **AND** no late connection result can change the Server back to `connected`

#### Scenario: Disabled Server ignores manual retry

- **WHEN** a caller requests `connect` or `retry` for a disabled MCP Server
- **THEN** Runtime keeps the Server disabled
- **AND** Runtime does not invoke the Connector until the Server is explicitly enabled

#### Scenario: Disabled state survives Runtime restoration

- **WHEN** Runtime restarts with a persisted MCP configuration whose disabled state is true
- **THEN** Runtime restores the visible Server as `disabled`
- **AND** Runtime does not invoke the Connector for that Server

### Requirement: Runtime SHALL retry only transient connection failures

Runtime SHALL apply a bounded backoff retry policy only to errors classified as transient connection failures.

#### Scenario: Transient failure uses bounded retry

- **WHEN** an enabled MCP connection fails with a retryable network or transport error
- **THEN** Runtime publishes `retrying` with the attempt and next retry time
- **AND** Runtime stops after the configured retry budget and publishes `failed`

#### Scenario: Authentication and configuration failures do not retry

- **WHEN** an enabled MCP connection fails because authorization is required, a credential is missing or rejected, or configuration is invalid
- **THEN** Runtime publishes the corresponding safe authentication or configuration state
- **AND** Runtime does not schedule automatic connection retries

## MODIFIED Requirements

### Requirement: MCP status snapshots SHALL expose unified safe state

Runtime SHALL expose the same status vocabulary for HTTP and stdio MCP servers, including scope, transport, connection state, retry information, credential state and safe error summaries.

#### Scenario: Snapshot distinguishes transport and scope

- **WHEN** Runtime lists one Global HTTP server and one Session stdio server
- **THEN** the snapshot identifies each server's transport and scope
- **AND** the snapshot does not include command environment secrets or authorization credentials

#### Scenario: Snapshot reports connection progress

- **WHEN** an MCP connection is pending, retrying, connected, disabled, awaiting authorization, missing a credential, or failed
- **THEN** the snapshot reports the corresponding state and any safe retry, credential, or error details

### Requirement: MCP public views SHALL never expose credentials

Runtime SHALL reject credential-shaped values in public MCP configuration and SHALL omit OAuth tokens, Authorization headers, cookies, secrets, API keys and credential contents from status snapshots, events, directory listings and ordinary logs.

#### Scenario: Credential-shaped HTTP configuration is rejected

- **WHEN** a caller attempts to register an HTTP MCP configuration containing an Authorization header or credential-shaped value
- **THEN** Runtime rejects the registration with a stable validation error
- **AND** the rejected secret value is absent from the error response

#### Scenario: OAuth state remains in the credential store

- **WHEN** an OAuth-enabled MCP connection obtains an access or refresh token
- **THEN** Runtime stores it only in the credential store
- **AND** MCP list, status and tool responses do not contain the token

### Requirement: MCP registration SHALL support reversible enable and disable updates

Runtime SHALL allow an existing MCP registration to be disabled or enabled without changing its scoped identity or connection configuration, and a disabled registration SHALL remain disconnected until explicitly enabled.

#### Scenario: Disabling a Global MCP stops and persists the registration state

- **WHEN** an operator disables a Global MCP Server
- **THEN** Runtime closes its active transport, cancels pending retry work, publishes `disabled`, and persists the disabled state
- **AND** the disabled server remains visible to every Session without reconnecting

#### Scenario: Enabling a Global MCP reconnects and persists the registration state

- **WHEN** an operator enables a disabled Global MCP Server
- **THEN** Runtime persists the enabled state and starts the normal connection lifecycle
- **AND** the server becomes `pending` or `connected` without creating a duplicate registration

#### Scenario: Disabling a Session MCP does not alter Global configuration

- **WHEN** an operator disables a Session-scoped MCP Server
- **THEN** Runtime stops only that Session-scoped transport and updates only that scoped registration
- **AND** the Global configuration store is unchanged
