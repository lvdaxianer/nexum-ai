# MCP Credential Management

## Purpose

Define the safe boundary for MCP credentials across Runtime, persistence, connectors,
Agent tools and the Workbench.

## Requirements

### Requirement: Runtime SHALL separate MCP configuration from credentials

Runtime SHALL persist endpoint and transport configuration separately from credential material,
using a stable credential reference when a Server requires authentication.

#### Scenario: Public registration does not carry raw credentials

- **WHEN** a caller registers an authenticated MCP Server
- **THEN** Runtime accepts only non-sensitive configuration and credential reference metadata
- **AND** the registration result does not include the raw secret

#### Scenario: Credential-shaped public configuration is rejected

- **WHEN** a caller submits an Authorization header, cookie, token, password, API key, secret, or sensitive stdio environment variable
- **THEN** Runtime rejects the registration with a stable validation error
- **AND** the rejected value is absent from the response

### Requirement: Runtime SHALL expose credential status without credential contents

Runtime SHALL expose missing, configured, expired, or awaiting-authorization state without returning
access tokens, refresh tokens, API keys, client secrets, or raw credential values.

#### Scenario: Agent and Client receive safe credential status

- **WHEN** an Agent or Client requests status for an MCP Server
- **THEN** the response contains only safe status, kind, expiration, or authorization metadata
- **AND** it contains no credential value

### Requirement: Runtime SHALL support authentication adapters

Runtime SHALL resolve authentication through an adapter and inject credentials only while establishing
the MCP connection. OAuth authorization remains a Runtime operation; raw API keys are not entered through Agent dialogue.

#### Scenario: Authentication failure does not enter automatic retry

- **WHEN** an MCP connection fails because a credential is missing, expired, or rejected
- **THEN** Runtime reports a credential or authorization state
- **AND** Runtime does not classify the failure as transient connection retry work

### Requirement: Credential storage SHALL be isolated by Server and Scope

Runtime SHALL store and retrieve credentials using MCP Server identity plus Global or Session scope.

#### Scenario: Scoped credentials remain isolated

- **WHEN** the same MCP identity has different Global and Session credential records
- **THEN** each scope resolves only its own credential
- **AND** removing a Session registration does not remove the Global credential
