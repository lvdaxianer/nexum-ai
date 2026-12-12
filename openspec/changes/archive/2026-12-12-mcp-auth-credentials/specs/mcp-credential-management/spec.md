# Spec Delta

## Purpose

为所有 MCP 传输提供统一的凭证引用、授权、失效和安全展示能力，使远程 OAuth、API Key 及后续认证方式都由 Runtime 管理，而不是由某个具体 MCP 或 Agent 上下文承载密钥。

## ADDED Requirements

### Requirement: Runtime SHALL separate MCP configuration from credentials

Runtime SHALL persist MCP endpoint and transport configuration separately from credential material, using a stable credential reference when a Server requires authentication.

#### Scenario: Register an authenticated MCP without exposing its secret

- **WHEN** a caller registers an MCP Server that requires a credential
- **THEN** Runtime accepts only non-sensitive configuration and a credential reference or provider authentication metadata
- **AND** the raw secret is not included in the registration result

#### Scenario: Reject credential-shaped public configuration

- **WHEN** a caller submits an Authorization header, cookie, token, password, API key, or secret in public MCP configuration
- **THEN** Runtime rejects the registration with a stable validation error
- **AND** the rejected value is absent from the error response

### Requirement: Runtime SHALL expose credential status without credential contents

Runtime SHALL expose whether a credential is configured, expired, missing, or awaiting authorization without returning access tokens, refresh tokens, API keys, client secrets, or raw credential values.

#### Scenario: Credential status is safe for Agent and Client views

- **WHEN** an Agent or Client requests the credential status for an MCP Server
- **THEN** the response contains only safe state such as configured, kind, expiration, or needs authorization
- **AND** it contains no credential value

### Requirement: Runtime SHALL support authentication adapters

Runtime SHALL select an authentication adapter by credential kind or provider metadata, and the adapter SHALL inject credentials only while establishing the MCP connection.

#### Scenario: OAuth authorization completes through Runtime

- **WHEN** an HTTP MCP Server requires OAuth and the user completes authorization
- **THEN** Runtime stores the resulting OAuth credential in the Credential Store
- **AND** Runtime reconnects the Server without exposing the token to Agent, Client, status snapshots, or logs

#### Scenario: Missing or invalid credentials do not enter connection retry

- **WHEN** an MCP connection fails because credentials are missing, expired, or rejected
- **THEN** Runtime reports a credential or authorization state
- **AND** Runtime does not classify the failure as a transient connection failure for automatic retry

### Requirement: Credential storage SHALL be isolated by Server and Scope

Runtime SHALL store and retrieve credentials using the MCP Server identity and Global or Session scope, and Session credentials SHALL NOT become Global credentials.

#### Scenario: Scoped credentials remain isolated

- **WHEN** the same MCP identity has different Global and Session credential references
- **THEN** each scope resolves only its own credential
- **AND** removing the Session registration does not remove the Global credential
