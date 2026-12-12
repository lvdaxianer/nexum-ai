import { describe, expect, test } from "bun:test"
import type { NexumMcpServer } from "@nexum/client"
import { applyMcpRuntimeList, markMcpRuntimeUnavailable, mergeMcpServers, mcpScopeLabel, mcpStatusLabel, mcpTransportLabel, summarizeMcpServers } from "../src/mcp-state"

const workbenchSource = await Bun.file(new URL("../src/main.tsx", import.meta.url)).text()

const connected: NexumMcpServer = {
  id: "remote",
  name: "Remote MCP",
  status: "connected",
  url: "https://mcp.example.test/server",
}

describe("MCP state", () => {
  test("preserves unchanged rows and list references", () => {
    const current = [connected]

    expect(mergeMcpServers(current, [connected])).toBe(current)
    expect(mergeMcpServers(current, [{ ...connected }])).toBe(current)
  })

  test("keeps the last successful snapshot during a failed refresh", () => {
    const current = { servers: [connected], available: true }
    const unavailable = markMcpRuntimeUnavailable(current)

    expect(unavailable).toEqual({ servers: current.servers, available: false })
    expect(unavailable.servers).toBe(current.servers)

    const recovered = applyMcpRuntimeList(unavailable, [connected])
    expect(recovered).toEqual({ servers: current.servers, available: true })
    expect(recovered.servers).toBe(current.servers)
  })

  test("replaces changed rows while retaining the other rows", () => {
    const other: NexumMcpServer = { id: "local", name: "Local MCP", status: "pending" }
    const current = [connected, other]
    const next = mergeMcpServers(current, [
      { ...connected, status: "retrying", retryAttempt: 1, nextRetryAt: 1 },
      other,
    ])

    expect(next).not.toBe(current)
    expect(next[0]).not.toBe(connected)
    expect(next[1]).toBe(other)
  })

  test("labels retry and authorization states for the control surface", () => {
    expect(mcpStatusLabel("retrying")).toBe("重试中")
    expect(mcpStatusLabel("needs_auth")).toBe("等待授权")
    expect(mcpStatusLabel("credential_missing")).toBe("缺少凭证")
    expect(mcpStatusLabel("auth_failed")).toBe("认证失败")
  })

  test("keeps same IDs separate across Global and Session scopes", () => {
    const global = { ...connected, scope: { kind: "global" as const } }
    const session = { ...connected, scope: { kind: "session" as const, sessionID: "session-a" }, transport: "stdio" as const }
    const merged = mergeMcpServers([], [global, session])

    expect(merged).toHaveLength(2)
    expect(mcpScopeLabel(session)).toBe("Session · session-")
    expect(mcpTransportLabel(session)).toBe("stdio")
  })

  test("derives status and scope counts from the Runtime snapshot", () => {
    const summary = summarizeMcpServers([
      { id: "global", name: "Global", scope: { kind: "global" }, status: "connected" },
      { id: "session-a", name: "Session A", scope: { kind: "session", sessionID: "a" }, status: "pending" },
      { id: "session-b", name: "Session B", scope: { kind: "session", sessionID: "b" }, status: "retrying" },
      { id: "failed", name: "Failed", status: "failed" },
      { id: "auth", name: "Auth", status: "needs_auth" },
      { id: "disabled", name: "Disabled", status: "disabled" },
    ])

    expect(summary).toEqual({ total: 6, connected: 1, pending: 1, retrying: 1, needsAuth: 1, credentialMissing: 0, authFailed: 0, failed: 1, disabled: 1, global: 4, session: 2 })
  })

  test("keeps the MCP control surface in the ChatSurface bottom-right footer", () => {
    expect(workbenchSource).not.toContain('id="mcp"')
    expect(workbenchSource).toContain('footerExtras={')
    expect(workbenchSource).toContain('mcp-footer-trigger is-${mcpHealth()}')
    expect(workbenchSource).toContain("client.experimental.nexum.mcp.update")
    expect(workbenchSource).toContain("影响全部 Session")
    expect(workbenchSource).toContain("上次成功读取的快照")
    expect(workbenchSource).toContain("Runtime 不可用")
  })
})
