# Spec Delta

## Purpose

为 Agent 提供统一的 MCP Registry 管理能力，使用户可以用自然语言注册和维护远程或本地 MCP Server，并始终以 Runtime 的实际状态为准。

## ADDED Requirements

### Requirement: Agent SHALL expose one generic MCP Registry tool

The Agent SHALL expose one model-facing MCP Registry tool using the common Function Calling shape, with operations for register、status、retry、enable、disable and remove.

#### Scenario: User asks Agent to register a named provider

- **WHEN** the user asks Agent to register a supported MCP provider in natural language
- **THEN** Agent calls the MCP Registry tool with a normalized registration request
- **AND** Agent reports the Runtime result instead of claiming success from the wording alone

### Requirement: MCP registration SHALL support remote and local transport

The Registry tool SHALL accept a remote HTTP endpoint or a local stdio command through one registration contract, and SHALL select a Provider/Adapter without exposing that implementation distinction as a second product.

#### Scenario: Register remote and local servers

- **WHEN** the user registers one HTTP MCP Server and one stdio MCP Server
- **THEN** Runtime registers both through the same Registry
- **AND** each server appears in the unified status snapshot with its transport

### Requirement: Registration SHALL deduplicate by canonical identity

Runtime SHALL normalize the provider name and scoped registration identity before registration, keep one entry for equivalent registrations, and reject a conflicting configuration without replacing the existing entry.

#### Scenario: The same provider appears in multiple sources

- **WHEN** equivalent registrations use names such as `context7`, `Context7` or `context-7`
- **THEN** Runtime resolves them to one canonical server identity
- **AND** the status snapshot counts one MCP Server

#### Scenario: A conflicting registration is requested

- **WHEN** a canonical identity already exists with a different transport or endpoint
- **THEN** the Registry returns a stable conflict result
- **AND** the existing Runtime registration remains unchanged

### Requirement: Runtime status SHALL be the authority for Agent claims

The Agent SHALL use the Runtime Registry snapshot for MCP count, lifecycle state, scope visibility and discovered Tool count, and SHALL NOT infer registration from databases, configuration sources, clients or environments.

#### Scenario: Configuration exists but Runtime is offline

- **WHEN** a provider is present in a configuration source but has no Runtime registration
- **THEN** the Agent reports that it is not registered in the current Runtime
- **AND** it does not increase the MCP count

### Requirement: Registry actions SHALL protect credentials and shared impact

Registry tool inputs, results, descriptions and status snapshots MUST NOT expose API keys、Authorization headers、cookies、environment values or OAuth tokens. Disabling a Global registration SHALL require explicit confirmation and identify that all Sessions are affected.

#### Scenario: User disables a Global server

- **WHEN** the Agent receives a request to disable a Global MCP Server
- **THEN** it asks for explicit confirmation before changing Runtime state
- **AND** the confirmation explains the effect on all Sessions

#### Scenario: A connection fails

- **WHEN** Runtime reports `failed`、`retrying` or `needs_auth`
- **THEN** the Agent reports that actual status and offers only the applicable recovery operation
- **AND** it does not invent a connected state
