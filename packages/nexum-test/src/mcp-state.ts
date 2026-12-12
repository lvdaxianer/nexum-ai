import type { NexumMcpServer } from "@nexum/client"

export type McpRuntimeSnapshot = {
  readonly servers: NexumMcpServer[]
  readonly available: boolean
}

export function mergeMcpServers(current: NexumMcpServer[], next: readonly NexumMcpServer[]): NexumMcpServer[] {
  if (current.length === next.length && current.every((server, index) => mcpServerKey(server) === mcpServerKey(next[index]!) && sameMcpServer(server, next[index]!))) {
    return current
  }

  const previous = new Map(current.map((server) => [mcpServerKey(server), server]))
  return next.map((server) => {
    const existing = previous.get(mcpServerKey(server))
    return existing && sameMcpServer(existing, server) ? existing : server
  })
}

export function applyMcpRuntimeList(current: McpRuntimeSnapshot, next: readonly NexumMcpServer[]): McpRuntimeSnapshot {
  return { servers: mergeMcpServers(current.servers, next), available: true }
}

export function markMcpRuntimeUnavailable(current: McpRuntimeSnapshot): McpRuntimeSnapshot {
  return { servers: current.servers, available: false }
}

export type McpStatusSummary = {
  readonly total: number
  readonly connected: number
  readonly pending: number
  readonly retrying: number
  readonly needsAuth: number
  readonly credentialMissing: number
  readonly authFailed: number
  readonly failed: number
  readonly disabled: number
  readonly global: number
  readonly session: number
}

export function summarizeMcpServers(servers: readonly NexumMcpServer[]): McpStatusSummary {
  return {
    total: servers.length,
    connected: servers.filter((server) => server.status === "connected").length,
    pending: servers.filter((server) => server.status === "pending").length,
    retrying: servers.filter((server) => server.status === "retrying").length,
    needsAuth: servers.filter((server) => server.status === "needs_auth").length,
    credentialMissing: servers.filter((server) => server.status === "credential_missing").length,
    authFailed: servers.filter((server) => server.status === "auth_failed").length,
    failed: servers.filter((server) => server.status === "failed").length,
    disabled: servers.filter((server) => server.status === "disabled").length,
    global: servers.filter((server) => server.scope?.kind !== "session").length,
    session: servers.filter((server) => server.scope?.kind === "session").length,
  }
}

export function mcpScopeLabel(server: NexumMcpServer): string {
  return server.scope?.kind === "session" ? `Session · ${server.scope.sessionID.slice(0, 8)}` : "Global"
}

export function mcpTransportLabel(server: NexumMcpServer): string {
  return server.transport ?? "http"
}

export function mcpStatusLabel(status: NexumMcpServer["status"]) {
  return {
    disabled: "已禁用",
    pending: "初始化中",
    retrying: "重试中",
    connected: "已连接",
    failed: "连接失败",
    needs_auth: "等待授权",
    credential_missing: "缺少凭证",
    auth_failed: "认证失败",
    available: "可用",
    unavailable: "不可用",
  }[status]
}

function sameMcpServer(left: NexumMcpServer, right: NexumMcpServer) {
  return (
    left.id === right.id &&
    left.name === right.name &&
    left.status === right.status &&
    left.transport === right.transport &&
    sameMcpScope(left, right) &&
    left.url === right.url &&
    left.retryAttempt === right.retryAttempt &&
    left.nextRetryAt === right.nextRetryAt &&
    left.error?.code === right.error?.code &&
    left.error?.message === right.error?.message
  )
}

function mcpServerKey(server: NexumMcpServer): string {
  return `${mcpScopeKey(server)}:${server.id}`
}

function sameMcpScope(left: NexumMcpServer, right: NexumMcpServer): boolean {
  return mcpScopeKey(left) === mcpScopeKey(right)
}

function mcpScopeKey(server: NexumMcpServer): string {
  return server.scope?.kind === "session" ? `session:${server.scope.sessionID}` : "global"
}
