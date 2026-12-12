/**
 * MCP 的 Core 端口与生命周期状态机。
 *
 * Core 只描述生命周期和连接行为；具体 MCP 协议、HTTP transport、OAuth
 * 和凭据实现由上层 Integration 提供。
 */

import type { ToolResult } from "./index.js"

const MCP_RETRY_DELAYS_MS = [250, 1000, 3000] as const
const MCP_MAX_RETRY_ATTEMPTS = MCP_RETRY_DELAYS_MS.length

export type McpServerStatus = "disabled" | "pending" | "retrying" | "connected" | "failed" | "needs_auth" | "credential_missing" | "auth_failed"
export type McpLegacyServerStatus = "available" | "unavailable"
export type McpServerScope =
  | { readonly kind: "global" }
  | { readonly kind: "session"; readonly sessionID: string }

export interface McpServerListInput {
  readonly sessionID?: string
}

export type McpConnectionErrorCode =
  | "invalid_config"
  | "server_exists"
  | "server_not_found"
  | "server_not_visible"
  | "server_not_connected"
  | "runtime_closed"
  | "connection_failed"
  | "needs_auth"
  | "credential_missing"
  | "auth_failed"

export interface McpErrorSummary {
  readonly code: McpConnectionErrorCode
  readonly message: string
}

export class McpError extends Error {
  constructor(readonly code: McpConnectionErrorCode, message: string) {
    super(safeMcpErrorMessage(message))
    this.name = "McpError"
  }
}

interface McpServerConfigBase {
  readonly id: string
  readonly name: string
  readonly scope?: McpServerScope
  readonly disabled?: boolean
  readonly credentialRef?: string
  readonly timeoutMs?: number
}

export interface McpHttpServerConfig extends McpServerConfigBase {
  readonly transport?: "http"
  readonly url: string
  readonly headers?: Readonly<Record<string, string>>
  readonly protocol?: "legacy" | "auto" | "2026-07-28"
}

export interface McpStdioServerConfig extends McpServerConfigBase {
  readonly transport: "stdio"
  readonly command: string
  readonly args: readonly string[]
  readonly cwd?: string
  readonly env?: Readonly<Record<string, string>>
}

export type McpServerConfig = McpHttpServerConfig | McpStdioServerConfig

export interface McpServerConfigStore {
  readonly list: () => Promise<readonly McpServerConfig[]>
  readonly get: (serverID: string) => Promise<McpServerConfig | undefined>
  readonly save: (config: McpServerConfig) => Promise<void>
  readonly remove: (serverID: string) => Promise<void>
}

export interface McpOAuthCredential {
  readonly serverID: string
  readonly serverScope?: McpServerScope
  readonly accessToken?: string
  readonly refreshToken?: string
  readonly expiresAt?: number
  readonly tokenType?: string
  readonly scope?: string
  readonly resource?: string
  readonly clientId?: string
  readonly clientSecret?: string
  readonly issuer?: string
}

export interface McpCredentialStore {
  readonly get: (serverID: string, serverScope?: McpServerScope) => Promise<McpOAuthCredential | undefined>
  readonly save: (credential: McpOAuthCredential) => Promise<void>
  readonly remove: (serverID: string, serverScope?: McpServerScope) => Promise<void>
  readonly status?: (serverID: string, serverScope?: McpServerScope) => Promise<McpCredentialStatus>
}

export type McpCredentialKind = "oauth" | "api_key" | "bearer"
export type McpCredentialStatusCode = "missing" | "configured" | "expired" | "needs_authorization"

export interface McpCredentialStatus {
  readonly status: McpCredentialStatusCode
  readonly kind?: McpCredentialKind
  readonly expiresAt?: number
  readonly needsAuthorization?: boolean
}

export type McpOAuthAttemptStatus = "starting" | "awaiting_user" | "authorized" | "failed" | "cancelled" | "expired"

export interface McpOAuthAttempt {
  readonly id: string
  readonly serverID: string
  readonly serverScope?: McpServerScope
  readonly status: McpOAuthAttemptStatus
  readonly authorizationUrl?: string
  readonly redirectUrl?: string
  readonly expiresAt: number
  readonly error?: McpErrorSummary
}

export interface McpOAuthControlPort {
  readonly start: (input: { readonly serverID: string; readonly serverUrl: string; readonly serverScope?: McpServerScope }) => Promise<McpOAuthAttempt>
  readonly status: (attemptID: string) => Promise<McpOAuthAttempt | undefined>
  readonly complete: (attemptID: string, redirectUrl: string) => Promise<McpOAuthAttempt>
  readonly cancel: (attemptID: string) => Promise<McpOAuthAttempt | undefined>
  readonly close?: () => Promise<void>
}

export interface McpServer {
  readonly id: string
  readonly name: string
  readonly transport?: "http" | "stdio"
  /** 旧适配器可省略；Registry 生成的实际快照总是包含 Scope。 */
  readonly scope?: McpServerScope
  readonly status: McpServerStatus | McpLegacyServerStatus
  readonly url?: string
  readonly retryAttempt?: number
  readonly nextRetryAt?: number
  readonly error?: McpErrorSummary
}

export interface McpToolCall {
  readonly serverID: string
  readonly scope?: McpServerScope
  readonly toolName: string
  readonly input: Record<string, unknown>
  readonly sessionID?: string
  readonly signal?: AbortSignal
}

export interface McpTool {
  readonly name: string
  readonly description?: string
  readonly inputSchema?: Record<string, unknown>
}

export interface McpResource {
  readonly uri: string
  readonly name: string
  readonly description?: string
  readonly mimeType?: string
}

export interface McpPrompt {
  readonly name: string
  readonly description?: string
  readonly arguments?: readonly string[]
}

export interface McpConnection {
  readonly listTools: () => Promise<readonly McpTool[]>
  readonly listResources: () => Promise<readonly McpResource[]>
  readonly listPrompts: () => Promise<readonly McpPrompt[]>
  readonly callTool: (input: McpToolCall) => Promise<ToolResult>
  readonly close: () => Promise<void>
  readonly onToolsChanged?: (listener: () => void) => () => void
  readonly onClose?: (listener: () => void) => () => void
}

export interface McpConnector {
  readonly connect: (config: McpServerConfig, signal: AbortSignal) => Promise<McpConnection>
}

export interface McpPort {
  readonly listServers: (input?: McpServerListInput) => Promise<readonly McpServer[]>
  readonly listTools: (serverID: string, scope?: McpServerScope) => Promise<readonly McpTool[]>
  readonly listResources: (serverID: string, scope?: McpServerScope) => Promise<readonly McpResource[]>
  readonly listPrompts: (serverID: string, scope?: McpServerScope) => Promise<readonly McpPrompt[]>
  readonly callTool: (input: McpToolCall) => Promise<ToolResult>
  readonly subscribeToolsChanged?: (listener: (serverID: string, scope?: McpServerScope) => void) => () => void
  readonly close?: () => Promise<void>
}

export interface McpRegistry extends McpPort {
  readonly register: (config: McpServerConfig) => Promise<McpServer>
  readonly get: (serverID: string, scope?: McpServerScope) => Promise<McpServer | undefined>
  readonly connect: (serverID: string, scope?: McpServerScope) => Promise<McpServer>
  readonly disconnect: (serverID: string, scope?: McpServerScope) => Promise<McpServer | undefined>
  readonly setDisabled: (serverID: string, scope: McpServerScope | undefined, disabled: boolean) => Promise<McpServer>
  readonly remove: (serverID: string, scope?: McpServerScope) => Promise<void>
  readonly subscribe: (listener: (server: McpServer) => void) => () => void
  readonly subscribeToolsChanged: (listener: (serverID: string, scope?: McpServerScope) => void) => () => void
  readonly close: () => Promise<void>
}

export interface McpRegistryOptions {
  readonly connector: McpConnector
  readonly autoConnect?: boolean
}

interface McpEntry {
  config: McpServerConfig
  server: McpServer
  connection?: McpConnection
  generation: number
  operation?: {
    readonly generation: number
    readonly controller: AbortController
    readonly promise: Promise<McpServer>
  }
  cleanup?: () => void
  retryTimer?: ReturnType<typeof setTimeout>
  reconnectAttempts: number
}

export function createMcpRegistry(options: McpRegistryOptions): McpRegistry {
  let closed = false
  const entries = new Map<string, McpEntry>()
  const listeners = new Set<(server: McpServer) => void>()
  const catalogListeners = new Set<(serverID: string, scope?: McpServerScope) => void>()

  const registry = {
    async register(config: McpServerConfig): Promise<McpServer> {
      assertOpen()
      const normalized = normalizeMcpServerConfig(config)
      const key = entryKey(normalized.id, normalized.scope!)
      const existing = entries.get(key)
      if (existing) {
        if (!areEquivalentMcpServerConfigs(existing.config, normalized)) {
          throw new McpError("server_exists", `MCP Server 配置冲突: ${normalized.id}`)
        }
        return existing.server
      }
      const entry: McpEntry = {
        config: normalized,
        server: snapshot(normalized, normalized.disabled ? "disabled" : "pending"),
        generation: 0,
        reconnectAttempts: 0,
      }
      entries.set(entryKey(normalized.id, normalized.scope!), entry)
      publish(entry.server)
      if (normalized.disabled || options.autoConnect === false) return entry.server
      void registry.connect(normalized.id, normalized.scope)
      return entry.server
    },

    async get(serverID: string, scope?: McpServerScope): Promise<McpServer | undefined> {
      return entries.get(entryKey(serverID, normalizeMcpServerScope(scope)))?.server
    },

    async listServers(input?: McpServerListInput): Promise<readonly McpServer[]> {
      return [...entries.values()]
        .filter((entry) => isVisibleToSession(entry.config.scope!, input?.sessionID))
        .map((entry) => entry.server)
    },

    async connect(serverID: string, scope?: McpServerScope): Promise<McpServer> {
      return connectServer(serverID, normalizeMcpServerScope(scope), false)
    },

    async disconnect(serverID: string, scope?: McpServerScope): Promise<McpServer | undefined> {
      const entry = entries.get(entryKey(serverID, normalizeMcpServerScope(scope)))
      if (!entry) return undefined
      await stopEntry(entry)
      return entry.server
    },

    async setDisabled(serverID: string, scope: McpServerScope | undefined, disabled: boolean): Promise<McpServer> {
      const normalizedScope = normalizeMcpServerScope(scope)
      const entry = requireEntry(serverID, normalizedScope)
      entry.config = { ...entry.config, disabled }
      if (disabled) {
        await stopEntry(entry)
        return entry.server
      }
      return connectServer(serverID, normalizedScope, false)
    },

    async remove(serverID: string, scope?: McpServerScope): Promise<void> {
      const normalizedScope = normalizeMcpServerScope(scope)
      const entry = entries.get(entryKey(serverID, normalizedScope))
      if (!entry) return
      await stopEntry(entry)
      entries.delete(entryKey(serverID, normalizedScope))
      publishToolsChanged(serverID, normalizedScope)
    },

    async listTools(serverID: string, scope?: McpServerScope): Promise<readonly McpTool[]> {
      return requireConnection(serverID, normalizeMcpServerScope(scope)).listTools()
    },

    async listResources(serverID: string, scope?: McpServerScope): Promise<readonly McpResource[]> {
      return requireConnection(serverID, normalizeMcpServerScope(scope)).listResources()
    },

    async listPrompts(serverID: string, scope?: McpServerScope): Promise<readonly McpPrompt[]> {
      return requireConnection(serverID, normalizeMcpServerScope(scope)).listPrompts()
    },

    async callTool(input: McpToolCall): Promise<ToolResult> {
      const scope = normalizeMcpServerScope(input.scope)
      const entry = requireVisibleEntry(input.serverID, scope, input.sessionID)
      try {
        return await requireConnection(input.serverID, scope).callTool(input)
      } catch (error) {
        if (!isRecoverableConnectionError(error)) throw error
        await stopEntry(entry)
        await registry.connect(input.serverID, scope)
        return requireConnection(input.serverID, scope).callTool(input)
      }
    },

    subscribe(listener: (server: McpServer) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    subscribeToolsChanged(listener: (serverID: string, scope?: McpServerScope) => void): () => void {
      catalogListeners.add(listener)
      return () => catalogListeners.delete(listener)
    },

    async close(): Promise<void> {
      if (closed) return
      closed = true
      await Promise.all([...entries.values()].map((entry) => stopEntry(entry)))
    },
  } satisfies McpRegistry

  function assertOpen(): void {
    if (closed) throw new McpError("runtime_closed", "MCP Registry 已关闭")
  }

  function requireEntry(serverID: string, scope: McpServerScope): McpEntry {
    const entry = entries.get(entryKey(serverID, scope))
    if (!entry) throw new McpError("server_not_found", `MCP Server 不存在: ${serverID}`)
    return entry
  }

  function requireVisibleEntry(serverID: string, scope: McpServerScope, sessionID?: string): McpEntry {
    const entry = requireEntry(serverID, scope)
    if (!isVisibleToCaller(scope, sessionID)) throw new McpError("server_not_visible", `MCP Server 不对当前 Session 可见: ${serverID}`)
    return entry
  }

  function requireConnection(serverID: string, scope: McpServerScope): McpConnection {
    const entry = requireEntry(serverID, scope)
    if (!entry.connection) throw new McpError("server_not_connected", `MCP Server 尚未连接: ${serverID}`)
    return entry.connection
  }

  async function connectServer(serverID: string, scope: McpServerScope, fromRetry: boolean): Promise<McpServer> {
    assertOpen()
    const entry = requireEntry(serverID, scope)
    if (entry.config.disabled) {
      entry.server = snapshot(entry.config, "disabled")
      publish(entry.server)
      return entry.server
    }
    if (entry.server.status === "connected" && entry.connection) return entry.server
    if (entry.operation) return entry.operation.promise
    if (!fromRetry) {
      if (entry.retryTimer) clearTimeout(entry.retryTimer)
      entry.retryTimer = undefined
      entry.reconnectAttempts = 0
    }

    const generation = entry.generation + 1
    const controller = new AbortController()
    entry.generation = generation
    entry.server = snapshot(entry.config, "pending")
    publish(entry.server)
    const promise = options.connector
      .connect(entry.config, controller.signal)
      .then(async (connection) => {
        if (closed || entry.config.disabled || entry.generation !== generation || controller.signal.aborted) {
          await closeQuietly(connection)
          if (entry.config.disabled && entry.generation === generation) {
            entry.server = snapshot(entry.config, "disabled")
            publish(entry.server)
          }
          return entry.server
        }
        entry.connection = connection
        entry.reconnectAttempts = 0
        entry.cleanup = watchConnection(entry, connection, generation)
        entry.server = snapshot(entry.config, "connected")
        publish(entry.server)
        publishToolsChanged(entry.config.id, entry.config.scope!)
        return entry.server
      })
      .catch((error: unknown) => {
        if (closed || entry.generation !== generation || controller.signal.aborted) return entry.server
        if (entry.config.disabled) {
          entry.server = snapshot(entry.config, "disabled")
          publish(entry.server)
          return entry.server
        }
        entry.connection = undefined
        const status = connectionFailureStatus(error)
        entry.server = {
          ...snapshot(entry.config, status),
          error: summarizeMcpError(error),
        }
        publish(entry.server)
        if (isRetryableConnectionError(error)) scheduleReconnect(entry, generation)
        return entry.server
      })
      .finally(() => {
        if (entry.operation?.generation === generation) entry.operation = undefined
      })
    entry.operation = { generation, controller, promise }
    return promise
  }

  function publish(server: McpServer): void {
    listeners.forEach((listener) => listener(server))
  }

  function publishToolsChanged(serverID: string, scope: McpServerScope): void {
    catalogListeners.forEach((listener) => listener(serverID, scope))
  }

  function watchConnection(entry: McpEntry, connection: McpConnection, generation: number): () => void {
    const cleanups = [
      connection.onToolsChanged?.(() => {
        if (entry.generation === generation && entry.connection === connection) publishToolsChanged(entry.config.id, entry.config.scope!)
      }),
      connection.onClose?.(() => {
        if (entry.generation !== generation || entry.connection !== connection || closed) return
        entry.cleanup?.()
        entry.cleanup = undefined
        entry.connection = undefined
        if (entry.config.disabled) {
          entry.server = snapshot(entry.config, "disabled")
          publish(entry.server)
          return
        }
        entry.server = {
          ...snapshot(entry.config, "failed"),
          error: { code: "connection_failed", message: "MCP 连接已关闭，等待恢复" },
        }
        publish(entry.server)
        scheduleReconnect(entry, generation)
      }),
    ].filter((cleanup): cleanup is () => void => cleanup !== undefined)
    return () => cleanups.forEach((cleanup) => cleanup())
  }

  function scheduleReconnect(entry: McpEntry, generation: number): void {
    if (closed || entry.config.disabled || entry.retryTimer || entry.reconnectAttempts >= MCP_MAX_RETRY_ATTEMPTS) return
    const retryAttempt = entry.reconnectAttempts + 1
    const delay = MCP_RETRY_DELAYS_MS[retryAttempt - 1]!
    entry.reconnectAttempts = retryAttempt
    entry.server = {
      ...entry.server,
      status: "retrying",
      retryAttempt,
      nextRetryAt: Date.now() + delay,
    }
    publish(entry.server)
    entry.retryTimer = setTimeout(() => {
      entry.retryTimer = undefined
      if (closed || entry.generation !== generation || entry.connection || entry.operation) return
      void connectServer(entry.config.id, entry.config.scope!, true)
    }, delay)
  }

  async function stopEntry(entry: McpEntry): Promise<void> {
    entry.generation += 1
    if (entry.retryTimer) clearTimeout(entry.retryTimer)
    entry.retryTimer = undefined
    entry.cleanup?.()
    entry.cleanup = undefined
    entry.operation?.controller.abort()
    entry.operation = undefined
    entry.reconnectAttempts = 0
    const connection = entry.connection
    entry.connection = undefined
    entry.server = snapshot(entry.config, "disabled")
    publish(entry.server)
    if (connection) await closeQuietly(connection)
  }

  return registry
}

export function validateMcpServerConfig(config: McpServerConfig): void {
  normalizeMcpServerConfig(config)
}

export function normalizeMcpServerConfig(config: McpServerConfig): McpServerConfig {
  if (!config.id.trim() || !config.name.trim()) throw new McpError("invalid_config", "MCP Server id/name 不能为空")
  if (config.credentialRef !== undefined && !config.credentialRef.trim()) throw new McpError("invalid_config", "MCP credentialRef 不能为空")
  const scope = normalizeMcpServerScope(config.scope)
  if (config.transport === "stdio") return { ...normalizeStdioServerConfig(config), scope }
  return { ...normalizeHttpServerConfig(config), scope }
}

/**
 * 规范化 MCP Server 的稳定身份。
 *
 * @param value - 用户输入的 Server ID 或名称
 * @returns 去除展示差异后的身份值
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
export function canonicalizeMcpServerIdentity(value: string): string {
  const identity = value.trim().toLocaleLowerCase().replace(/[\s._/-]+/g, "")
  if (!identity) throw new McpError("invalid_config", "MCP Server identity 不能为空")
  return identity
}

/**
 * 规范化远程 HTTP MCP Server 配置。
 *
 * @param config - 待规范化的远程 MCP 配置
 * @returns 可持久化和交给 Connector 使用的配置
 * @author lvdaxianer@yeah.net
 * @date 2026-11-27
 */
function normalizeHttpServerConfig(config: McpHttpServerConfig): McpHttpServerConfig {
  const url = parseMcpUrl(config.url)
  const headers = config.headers ? { ...config.headers } : undefined
  if (Object.keys(headers ?? {}).some((name) => /authorization|cookie|token|secret|password|api[-_]?key/i.test(name))) {
    throw new McpError("invalid_config", "MCP 配置不得持久化凭据 header")
  }
  if (config.timeoutMs !== undefined && (!Number.isInteger(config.timeoutMs) || config.timeoutMs <= 0)) {
    throw new McpError("invalid_config", "MCP Server timeout 必须是正整数")
  }
  return {
    ...config,
    id: config.id.trim(),
    name: config.name.trim(),
    ...(config.transport ? { transport: "http" as const } : {}),
    url: url.toString(),
    ...(headers ? { headers } : {}),
  }
}

/**
 * 规范化本地 stdio MCP Server 配置。
 *
 * @param config - 待规范化的本地 MCP 配置
 * @returns 可持久化和交给 Connector 使用的配置
 * @author lvdaxianer@yeah.net
 * @date 2026-11-27
 */
function normalizeStdioServerConfig(config: McpStdioServerConfig): McpStdioServerConfig {
  // stdio 配置只能启动本地命令，不能混入远程 URL 或空参数。
  if ("url" in config || !config.command.trim() || config.args.some((argument) => !argument.trim())) {
    throw new McpError("invalid_config", "MCP Server transport 配置无效")
  }
  const env = config.env ? { ...config.env } : undefined
  if (Object.keys(env ?? {}).some((name) => /authorization|cookie|token|secret|password|api[-_]?key/i.test(name))) {
    throw new McpError("invalid_config", "MCP stdio 配置不得持久化凭据环境变量")
  }
  return {
    ...config,
    id: config.id.trim(),
    name: config.name.trim(),
    command: config.command.trim(),
    args: config.args.map((argument) => argument.trim()),
    ...(config.cwd?.trim() ? { cwd: config.cwd.trim() } : {}),
    ...(env ? { env } : {}),
  }
}

function areEquivalentMcpServerConfigs(left: McpServerConfig, right: McpServerConfig): boolean {
  return mcpServerConfigFingerprint(left) === mcpServerConfigFingerprint(right)
}

function mcpServerConfigFingerprint(config: McpServerConfig): string {
  return JSON.stringify({
    id: canonicalizeMcpServerIdentity(config.id),
    name: canonicalizeMcpServerIdentity(config.name),
    scope: config.scope,
    disabled: config.disabled ?? false,
    timeoutMs: config.timeoutMs,
    transport: config.transport ?? "http",
    ...(config.transport === "stdio"
      ? {
          command: config.command,
          args: config.args,
          cwd: config.cwd,
          env: sortMcpStringRecord(config.env),
        }
      : {
          url: config.url,
          headers: sortMcpStringRecord(config.headers),
          protocol: config.protocol,
        }),
  })
}

function sortMcpStringRecord(record?: Readonly<Record<string, string>>): Readonly<Record<string, string>> | undefined {
  if (!record) return undefined
  return Object.fromEntries(Object.entries(record).sort(([left], [right]) => left.localeCompare(right)))
}

/**
 * 规范化 MCP Server 的注册范围。
 *
 * @param scope - 可选的 Global 或 Session 范围
 * @returns 带有效 Session ID 或默认 Global 的范围
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
export function normalizeMcpServerScope(scope?: McpServerScope): McpServerScope {
  if (!scope || scope.kind === "global") return { kind: "global" }
  if (scope.kind !== "session" || typeof scope.sessionID !== "string" || !scope.sessionID.trim()) {
    throw new McpError("invalid_config", "MCP Session Scope 需要有效的 sessionID")
  }
  return { kind: "session", sessionID: scope.sessionID.trim() }
}

/**
 * 生成包含 Scope 的 MCP Server 稳定身份。
 *
 * @param serverID - MCP Server ID
 * @param scope - MCP Server 注册范围
 * @returns 用于 Registry 索引的稳定 key
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function entryKey(serverID: string, scope: McpServerScope): string {
  return `${scopeKey(scope)}:${canonicalizeMcpServerIdentity(serverID)}`
}

/**
 * 生成 MCP Scope 的稳定前缀。
 *
 * @param scope - MCP Server 注册范围
 * @returns Global 或 Session Scope 前缀
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function scopeKey(scope: McpServerScope): string {
  return scope.kind === "global" ? "global" : `session:${scope.sessionID}`
}

/**
 * 判断 Server 是否出现在带过滤条件的列表查询中。
 *
 * @param scope - MCP Server 注册范围
 * @param sessionID - 可选的目标 Session ID
 * @returns Server 是否对列表查询可见
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function isVisibleToSession(scope: McpServerScope, sessionID?: string): boolean {
  return sessionID === undefined || scope.kind === "global" || scope.sessionID === sessionID
}

/**
 * 判断调用者是否有权执行指定 Scope 的 MCP Tool。
 *
 * @param scope - MCP Server 注册范围
 * @param sessionID - 调用请求的 Session ID
 * @returns 调用者是否拥有该 MCP Server 的可见性
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function isVisibleToCaller(scope: McpServerScope, sessionID?: string): boolean {
  return scope.kind === "global" || scope.sessionID === sessionID
}

function parseMcpUrl(value: string): URL {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error()
    if (url.username || url.password) throw new Error()
    if (url.search || url.hash || isUnsafeMcpHostname(url.hostname)) throw new Error()
    return url
  } catch {
    throw new McpError("invalid_config", "MCP Server URL 必须是合法的 HTTP(S) 地址")
  }
}

/**
 * 判断 MCP 主机名是否落入禁止访问的本地或保留地址范围。
 *
 * @param hostname - URL 主机名或 DNS 解析地址
 * @returns 是否属于禁止访问范围
 * @author lvdaxianer@yeah.net
 * @date 2026-11-25
 */
export function isUnsafeMcpHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")
  if (normalized === "localhost" || normalized.endsWith(".localhost") || normalized === "metadata" || normalized === "metadata.google.internal") return true

  const ipv4 = parseIpv4(normalized)
  if (ipv4) {
    const [first, second] = ipv4
    return first === 0 || first === 10 || first === 127 || (first === 169 && second === 254) || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168) || (first === 100 && second >= 64 && second <= 127) || first >= 224
  }

  if (!normalized.includes(":")) return false
  const mappedIpv4 = normalized.match(/(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1]
  if (mappedIpv4 && isUnsafeMcpHostname(mappedIpv4)) return true
  const firstBlock = normalized.split(":")[0] ?? ""
  return normalized === "::" || normalized === "::1" || normalized.startsWith("::ffff:") || firstBlock.startsWith("fc") || firstBlock.startsWith("fd") || firstBlock.startsWith("fe8") || firstBlock.startsWith("fe9") || firstBlock.startsWith("fea") || firstBlock.startsWith("feb") || firstBlock.startsWith("ff")
}

function parseIpv4(value: string): readonly [number, number, number, number] | undefined {
  const parts = value.split(".")
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return undefined
  const octets = parts.map(Number)
  return octets.every((octet) => octet >= 0 && octet <= 255) ? [octets[0]!, octets[1]!, octets[2]!, octets[3]!] : undefined
}

function snapshot(config: McpServerConfig, status: McpServerStatus): McpServer {
  return {
    id: config.id,
    name: config.name,
    transport: config.transport === "stdio" ? "stdio" : "http",
    scope: config.scope ?? { kind: "global" },
    status,
    ...(config.transport === "stdio" ? {} : { url: config.url }),
  }
}

function summarizeMcpError(error: unknown): McpErrorSummary {
  const code = error instanceof McpError ? error.code : "connection_failed"
  const message = error instanceof Error ? error.message : "MCP 连接失败"
  return { code, message: safeMcpErrorMessage(message) }
}

function safeMcpErrorMessage(message: string): string {
  return message
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]")
    .replace(/(authorization\s*[:=]\s*)[^\s,;]+/gi, "$1[redacted]")
    .replace(/(token|secret|client_secret|code)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .slice(0, 256)
}

function closeQuietly(connection: McpConnection): Promise<void> {
  return connection.close().catch(() => {})
}

function isRecoverableConnectionError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : ""
  return /401|unauthorized|session\s+(expired|invalid|closed)/i.test(message)
}

function isRetryableConnectionError(error: unknown): boolean {
  if (error instanceof McpError) return error.code === "connection_failed"
  const message = error instanceof Error ? error.message : ""
  if (/401|403|unauthorized|forbidden|credential|api[-_ ]?key|access token|refresh token|oauth|invalid config|invalid url/i.test(message)) return false
  return true
}

function connectionFailureStatus(error: unknown): Extract<McpServerStatus, "failed" | "needs_auth" | "credential_missing" | "auth_failed"> {
  if (error instanceof McpError) {
    if (error.code === "needs_auth") return "needs_auth"
    if (error.code === "credential_missing") return "credential_missing"
    if (error.code === "auth_failed") return "auth_failed"
  }
  const message = error instanceof Error ? error.message : ""
  if (/credential|api[-_ ]?key|access token|refresh token/i.test(message) && /missing|required|not found|absent/i.test(message)) return "credential_missing"
  if (/401|403|unauthorized|forbidden|oauth/i.test(message)) return "auth_failed"
  return "failed"
}
