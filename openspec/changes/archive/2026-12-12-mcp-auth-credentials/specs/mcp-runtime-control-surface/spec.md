# Spec Delta

## MODIFIED Requirements

### Requirement: The MCP indicator SHALL open a detailed management drawer

The MCP indicator SHALL open a right-side drawer that lists every visible MCP Server with status, transport, Scope detail, tool count, safe error summary, credential state, and applicable actions.

#### Scenario: Drawer lists MCP Server details

- **WHEN** the operator activates the MCP indicator
- **THEN** the right-side drawer shows one stable row per visible MCP Server
- **AND** each row exposes status, HTTP/stdio transport, Scope detail, credential state, and discovered tool count when available

#### Scenario: Failed and disabled servers provide recovery actions

- **WHEN** a listed MCP Server is failed, retrying, needs authorization, missing a credential, or disabled
- **THEN** the row exposes only the actions valid for that state, such as Retry, Authorize, Configure Credential, or Enable
- **AND** the initiating action remains busy and prevents repeated activation until the response completes

### Requirement: MCP drawer lifecycle SHALL preserve orientation and refresh state safely

The MCP drawer SHALL support explicit close, Escape, click-outside, loading, empty, error, unavailable, and retry states while retaining the latest list during a successful background refresh.

#### Scenario: Closing the drawer preserves the workspace

- **WHEN** the operator closes the drawer through the close button, Escape, or the overlay
- **THEN** the main workspace remains at its previous position and the MCP list state is retained for the next open

#### Scenario: Background status refresh does not replace the visible list

- **WHEN** pending or retrying MCP status is polled while the drawer is open
- **THEN** existing rows remain mounted while the refresh is pending
- **AND** only changed Server rows receive new data

#### Scenario: Runtime unavailability does not masquerade as a connected Server

- **WHEN** a list or control request cannot reach Runtime
- **THEN** the drawer shows a Runtime unavailable state and does not present a cached connected row as current truth
- **AND** the operator can retry the Runtime request without sending a duplicate MCP action
