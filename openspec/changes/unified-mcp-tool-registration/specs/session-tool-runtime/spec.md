# Spec Delta

## ADDED Requirements

### Requirement: Session Tool Catalog SHALL filter MCP tools by registration scope

The Runtime SHALL include connected Global MCP Tools for every Session and SHALL include
connected Session MCP Tools only for their owning Session when resolving a model Tool
catalog.

#### Scenario: Global and Session MCP Tools are merged for the owner

- **WHEN** Runtime has one connected Global MCP Tool and one connected Session MCP Tool owned by Session A
- **THEN** Session A's model catalog contains both Tool definitions
- **AND** Session B's model catalog contains only the Global Tool definition

#### Scenario: Disconnected MCP Tools are absent

- **WHEN** an MCP server is pending, retrying, failed, awaiting authorization or disabled
- **THEN** its Tools are absent from the model catalog until the server is connected again

### Requirement: MCP Tools and local Functions SHALL share a Function Calling shape

The Application Tool Registry SHALL expose MCP Tools, local Functions, built-in Tools and
Plugin Tools through the same model-facing Tool definition and execution port, while
retaining a source identity that can be used for status, permissions and diagnostics.

#### Scenario: A connected remote MCP Tool becomes a model Tool

- **WHEN** a remote HTTP MCP server reports a Tool through `tools/list`
- **THEN** the Runtime exposes its name, description and input schema as a Function Calling definition
- **AND** execution routes the call through the MCP server's `tools/call` operation

#### Scenario: A connected local MCP Tool becomes a model Tool

- **WHEN** a local stdio MCP server reports a Tool through `tools/list`
- **THEN** the Runtime exposes it with the same Function Calling definition shape
- **AND** execution routes the call through the local MCP transport

#### Scenario: A local Function remains distinguishable from MCP

- **WHEN** an Application registers a local JavaScript Function
- **THEN** the model can call it through the common Tool execution port
- **AND** its source identity is local Function rather than MCP

### Requirement: Scoped MCP Tool execution SHALL enforce Session ownership

The Runtime SHALL reject a Tool request when its MCP binding belongs to another Session or
is no longer visible in the requesting Session's resolved catalog.

#### Scenario: Session B cannot call Session A's MCP Tool

- **WHEN** Session B submits the name of an MCP Tool registered for Session A
- **THEN** the Runtime returns a stable unavailable or permission failure
- **AND** it does not call the underlying MCP server

#### Scenario: Closing a Session invalidates its MCP bindings

- **WHEN** Session A closes after owning a Session-scoped MCP Tool
- **THEN** later calls using that binding fail without invoking the released transport

### Requirement: Tool status summaries SHALL separate MCP servers from model Tools

Runtime-facing status views SHALL report MCP server count and connection state separately
from the number of model-visible Function Calling Tools, because one MCP server can expose
zero, one or many Tools.

#### Scenario: One MCP server exposes multiple Tools

- **WHEN** two MCP servers are registered and only one is connected with three Tools
- **THEN** the status view reports two MCP servers and three connected MCP Tools separately

#### Scenario: A local Function does not increase MCP server count

- **WHEN** an Application registers a local Function without registering an MCP server
- **THEN** the model Tool catalog includes the Function
- **AND** the MCP server count remains unchanged
