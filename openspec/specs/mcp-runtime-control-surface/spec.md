# MCP Runtime Control Surface

## Purpose

为 Runtime 工作台提供低干扰的 MCP 连接入口和可恢复的列表管理抽屉，让用户能在不占用侧栏空间的情况下查看连接数量、定位异常并安全控制 MCP Server。

## Requirements

### Requirement: The workspace SHALL expose one unified MCP connection indicator

The workspace SHALL show the current connected MCP Server count in the bottom-right status area without splitting the entry count by Global or Session scope.

#### Scenario: Connected MCP count is visible at a glance

- **WHEN** the workspace has connected and non-connected MCP registrations
- **THEN** the bottom-right status area shows the connected count and total Server count
- **AND** the entry does not show separate Global or Session counts

#### Scenario: Empty MCP state remains actionable

- **WHEN** the Runtime has no registered MCP Server
- **THEN** the bottom-right entry shows an empty or unconfigured state
- **AND** activating it opens the MCP drawer with guidance instead of failing silently

### Requirement: The MCP indicator SHALL open a detailed management drawer

The MCP indicator SHALL open a right-side drawer that lists every visible MCP Server with status, transport, Scope detail, tool count, safe error summary, and applicable actions.

#### Scenario: Drawer lists MCP Server details

- **WHEN** the operator activates the MCP indicator
- **THEN** the right-side drawer shows one stable row per visible MCP Server
- **AND** each row exposes status, HTTP/stdio transport, Scope detail, safe credential state, and discovered tool count when available

#### Scenario: Failed and disabled servers provide recovery actions

- **WHEN** a listed MCP Server is failed, retrying, needs authorization, missing a credential, authentication-failed, or disabled
- **THEN** the row exposes only the actions valid for that state, such as Retry, Authorize, or Enable
- **AND** the initiating action remains busy and prevents repeated activation until the response completes

### Requirement: Global MCP disable SHALL communicate its shared impact

The MCP drawer MUST require explicit confirmation before disabling a Global MCP Server and SHALL explain that the action affects every Session.

#### Scenario: Global disable requires confirmation

- **WHEN** the operator chooses Disable for a Global MCP Server
- **THEN** the drawer shows a confirmation message stating that all Sessions will be affected
- **AND** Runtime is not changed until the operator confirms

#### Scenario: Session disable does not show a Global impact warning

- **WHEN** the operator chooses Disable for a Session-scoped MCP Server
- **THEN** the drawer identifies the current Session scope and allows the scoped action without claiming that all Sessions are affected

### Requirement: MCP drawer lifecycle SHALL preserve orientation and refresh state safely

The MCP drawer SHALL support explicit close, Escape, click-outside, loading, empty, error, and retry states while retaining the latest list during background refresh.

#### Scenario: Closing the drawer preserves the workspace

- **WHEN** the operator closes the drawer through the close button, Escape, or the overlay
- **THEN** the main workspace remains at its previous position and the MCP list state is retained for the next open

#### Scenario: Background status refresh does not replace the visible list

- **WHEN** pending or retrying MCP status is polled while the drawer is open
- **THEN** existing rows remain mounted while the refresh is pending
- **AND** only changed Server rows receive new data

#### Scenario: Runtime unavailability does not masquerade as a connected Server

- **WHEN** a list or control request cannot reach Runtime
- **THEN** the drawer marks Runtime unavailable and does not present a cached connected row as current truth
- **AND** the operator can retry the Runtime request without sending a duplicate MCP action
