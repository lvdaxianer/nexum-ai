# Design

## Context

See `proposal.md` for the user-facing motivation. The current Runtime already exposes MCP snapshots with stable `scope + id` identity, polling, retry, authorization and a reusable right-side `Drawer`. Core `McpRegistry` currently treats `disabled` as registration-time configuration, while the public API exposes only connect, disconnect and remove controls.

## Goals / Non-Goals

**Goals:**

- Add a Scope-aware, reversible disable/enable operation whose Global state is persisted and Session state is temporary.
- Move MCP visibility and management to a bottom-right status entry and right-side list drawer.
- Reuse current snapshot merging and polling so refreshes do not remount unchanged rows.
- Make Global disable visibly consequential and prevent repeated async actions.

**Non-Goals:**

- No new transport, credential, tool catalog, or permission model.
- No automatic import of MCP configuration from external CLI clients.
- No Global/Session split in the bottom-right entry itself.

## Decisions

1. **Core operation:** add `setDisabled(serverID, scope, disabled)` to the MCP Registry and Application Runtime. The Registry mutates only the identified scoped entry, closes its transport when disabling, and uses the existing connect lifecycle when enabling.
2. **Persistence boundary:** Application Runtime saves the normalized Global config after a successful update. Session updates never use the Global ConfigStore. The HTTP handler delegates to `NexumMcpRuntime` when present so the boundary cannot be bypassed.
3. **HTTP contract:** add `PATCH /api/experimental/nexum/mcp/:id` with `{ disabled: boolean }`; Session scope remains a query parameter, matching existing connect/disconnect/tools routes. Client exposes `mcp.update` for CLI and Web parity.
4. **UI surface:** remove the sidebar MCP card. Render one button in the existing footer status row; its label is derived from `connected` and `total`. Reuse `Drawer` for the list and `ConfirmDialog` for Global disable.
5. **Refresh and actions:** keep `mcpServers` as the single source of truth. Tool counts are loaded per connected Server and keyed by Scope+ID. Row mutations merge only their returned row. Per-row busy keys prevent duplicate actions.
6. **Drawer close behavior:** the existing Drawer remains the shared primitive; add overlay click handling while preserving its close button and Escape behavior. No custom focus trap is introduced because the existing component already owns the dialog semantics used by the Workbench.

## Risks / Trade-offs

- [Risk] A Global disable changes visibility of usable tools across Sessions. → [Mitigation] Require confirmation and keep disabled state visible in the drawer.
- [Risk] Tool discovery adds one request per connected Server. → [Mitigation] Cache counts by stable Scope+ID and request only when a connected row has no cached count.
- [Risk] The repository uses a hand-written Client rather than generated `packages/client`. → [Mitigation] Update Protocol/Client contract tests directly and preserve the existing repository note.

## Migration Plan

Existing configs remain enabled when `disabled` is absent. Deploy Core/Application/API/Client together with the Web surface. If rollback is needed, revert the Web action and keep old connect/disconnect behavior; no data migration is required.
