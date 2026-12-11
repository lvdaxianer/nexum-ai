import type { ModelToolDefinition, NexumToolCatalog, ToolPort, ToolRequest, ToolResult } from "@nexum/core"

export const NEXUM_WEB_TOOL_NAMES = ["web_search", "web_fetch"] as const

export type NexumWebToolName = (typeof NEXUM_WEB_TOOL_NAMES)[number]

/**
 * Web 凭据必须由宿主显式指定来源。
 */
export type NexumWebCredentialSource =
  | { readonly source: "value"; readonly value: string }
  | { readonly source: "env"; readonly name: string }
  | { readonly source: "credential"; readonly id: string }

export interface NexumWebCredentialResolver {
  readonly resolve: (source: NexumWebCredentialSource) => Promise<string | undefined>
}

export interface NexumWebProviderRequestContext {
  readonly sessionID: string
  readonly signal?: AbortSignal
  readonly onActivity?: () => void
  readonly credential?: string
}

export interface NexumWebSearchInput {
  readonly query: string
  readonly maxResults?: number
  readonly domains?: readonly string[]
  readonly recencyDays?: number
}

export interface NexumWebSource {
  readonly url: string
  readonly title?: string
  readonly snippet?: string
  readonly publishedAt?: string
  readonly providerID: string
}

export interface NexumWebSearchResult {
  readonly providerID: string
  readonly query: string
  readonly sources: readonly NexumWebSource[]
  readonly truncated: boolean
}

export interface NexumWebSearchProvider {
  readonly id: string
  readonly search: (input: NexumWebSearchInput, context: NexumWebProviderRequestContext) => Promise<NexumWebSearchResult>
}

export interface NexumWebFetchInput {
  readonly url: string
  readonly maxChars?: number
}

export interface NexumWebFetchResult {
  readonly providerID: string
  readonly url: string
  readonly text: string
  readonly contentType?: string
  readonly truncated: boolean
}

export interface NexumWebFetchProvider {
  readonly id: string
  readonly fetch: (input: NexumWebFetchInput, context: NexumWebProviderRequestContext) => Promise<NexumWebFetchResult>
}

export interface NexumWebSearchBinding {
  readonly providerID: string
  readonly credential?: NexumWebCredentialSource
}

export interface NexumWebFetchBinding {
  readonly providerID: string
  readonly credential?: NexumWebCredentialSource
}

export interface NexumWebBinding {
  readonly search?: NexumWebSearchBinding
  readonly fetch?: NexumWebFetchBinding
}

export interface NexumWebPort {
  readonly search: (input: NexumWebSearchInput, context: NexumWebProviderRequestContext) => Promise<NexumWebSearchResult>
  readonly fetch: (input: NexumWebFetchInput, context: NexumWebProviderRequestContext) => Promise<NexumWebFetchResult>
}

export interface NexumWebToolCatalog {
  readonly definitions: readonly ModelToolDefinition[]
  readonly port: ToolPort
}

export type NexumWebErrorCode =
  | "invalid_input"
  | "credential_missing"
  | "provider_unavailable"
  | "upstream_error"
  | "rate_limited"
  | "timeout"
  | "cancelled"
  | "unsafe_target"
  | "response_too_large"
  | "unsupported_content_type"

export const NEXUM_WEB_TOOL_DEFINITIONS = {
  web_search: {
    name: "web_search",
    description: "搜索当前 Web 信息并返回带来源的结果。",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, description: "搜索关键词或问题。" },
        maxResults: { type: "integer", minimum: 1, maximum: 20 },
        domains: { type: "array", items: { type: "string" }, maxItems: 10 },
        recencyDays: { type: "integer", minimum: 1, maximum: 3650 },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  web_fetch: {
    name: "web_fetch",
    description: "读取一个 HTTP(S) 网页并返回受长度限制的文本。",
    parameters: {
      type: "object",
      properties: {
        url: { type: "string", minLength: 1 },
        maxChars: { type: "integer", minimum: 1, maximum: 100_000 },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
} as const satisfies Record<"web_search" | "web_fetch", ModelToolDefinition>

export class NexumWebError extends Error {
  readonly code: NexumWebErrorCode
  override readonly cause?: unknown

  constructor(
    code: NexumWebErrorCode,
    message: string,
    cause?: unknown,
  ) {
    super(message)
    this.name = "NexumWebError"
    this.code = code
    this.cause = cause
  }
}

export interface NexumWebBindingMetadata {
  readonly search?: { readonly providerID: string; readonly credentialSource?: NexumWebCredentialSource["source"] }
  readonly fetch?: { readonly providerID: string; readonly credentialSource?: NexumWebCredentialSource["source"] }
}

export interface NexumWebBindingRegistryOptions {
  readonly searchProviders: readonly NexumWebSearchProvider[]
  readonly fetchProviders: readonly NexumWebFetchProvider[]
  readonly credentialResolver?: NexumWebCredentialResolver
  readonly runtimeBinding?: NexumWebBinding
}

export interface NexumWebBindingRegistry extends NexumWebToolCatalog {
  readonly bindSession: (sessionID: string, binding: NexumWebBinding) => void
  readonly clearSession: (sessionID: string) => void
  readonly clearAll: () => void
  readonly setRuntimeBinding: (binding: NexumWebBinding | undefined) => void
  readonly bindingFor: (sessionID: string) => NexumWebBinding | undefined
  readonly definitionsFor: (sessionID: string, catalog?: NexumToolCatalog) => readonly ModelToolDefinition[]
  readonly metadataFor: (sessionID: string) => NexumWebBindingMetadata | undefined
}

export function createNexumWebBindingRegistry(options: NexumWebBindingRegistryOptions): NexumWebBindingRegistry {
  const searchProviders = new Map(options.searchProviders.map((provider) => [provider.id, provider]))
  const fetchProviders = new Map(options.fetchProviders.map((provider) => [provider.id, provider]))
  const sessions = new Map<string, NexumWebBinding>()
  let runtimeBinding = options.runtimeBinding

  const port: ToolPort = {
    execute: async (request) => executeWebTool(request),
  }

  return {
    definitions: Object.values(NEXUM_WEB_TOOL_DEFINITIONS),
    port,
    bindSession(sessionID, binding) {
      sessions.set(requireSessionID(sessionID), binding)
    },
    clearSession(sessionID) {
      sessions.delete(sessionID)
    },
    clearAll() {
      sessions.clear()
    },
    setRuntimeBinding(binding) {
      runtimeBinding = binding
    },
    bindingFor(sessionID) {
      const sessionBinding = sessions.get(sessionID)
      const binding = {
        search: sessionBinding?.search ?? runtimeBinding?.search,
        fetch: sessionBinding?.fetch ?? runtimeBinding?.fetch,
      }
      return hasNexumWebBinding(binding) ? binding : undefined
    },
    definitionsFor(sessionID, catalog) {
      const binding = this.bindingFor(sessionID)
      if (!binding || catalog?.mode === "dix-only") return []
      const enabled = new Set<NexumWebToolName>()
      if (binding.search) enabled.add("web_search")
      if (binding.fetch) enabled.add("web_fetch")
      if (catalog?.mode !== "explicit") return Object.values(NEXUM_WEB_TOOL_DEFINITIONS).filter((definition) => enabled.has(definition.name as NexumWebToolName))
      const allowed = new Set(catalog.definitions.map((definition) => definition.name))
      return Object.values(NEXUM_WEB_TOOL_DEFINITIONS).filter((definition) => enabled.has(definition.name as NexumWebToolName) && allowed.has(definition.name))
    },
    metadataFor(sessionID) {
      const binding = this.bindingFor(sessionID)
      return binding ? toNexumWebBindingMetadata(binding) : undefined
    },
  }

  async function executeWebTool(request: ToolRequest): Promise<ToolResult> {
    const binding = sessions.get(request.sessionID)
    const effective = {
      search: binding?.search ?? runtimeBinding?.search,
      fetch: binding?.fetch ?? runtimeBinding?.fetch,
    }
    if (request.toolName === "web_search") return executeSearch(request, effective.search)
    if (request.toolName === "web_fetch") return executeFetch(request, effective.fetch)
    return failure("invalid_input", "未知的 Web 工具")
  }

  async function executeSearch(request: ToolRequest, binding: NexumWebSearchBinding | undefined): Promise<ToolResult> {
    if (!binding) return failure("provider_unavailable", "Web 搜索未绑定")
    const input = parseSearchInput(request.input)
    if (!input) return failure("invalid_input", "Web 搜索参数无效")
    const provider = searchProviders.get(binding.providerID)
    if (!provider) return failure("provider_unavailable", "Web 搜索 Provider 不可用")
    return executeProvider(
      async () => provider.search(input, { sessionID: request.sessionID, signal: request.signal, onActivity: request.onActivity, credential: await resolveCredential(binding.credential) }),
      (result) => JSON.stringify(result),
    )
  }

  async function executeFetch(request: ToolRequest, binding: NexumWebFetchBinding | undefined): Promise<ToolResult> {
    if (!binding) return failure("provider_unavailable", "Web 读取未绑定")
    const input = parseFetchInput(request.input)
    if (!input) return failure("invalid_input", "Web 读取参数无效")
    const provider = fetchProviders.get(binding.providerID)
    if (!provider) return failure("provider_unavailable", "Web 读取 Provider 不可用")
    return executeProvider(
      async () => provider.fetch(input, { sessionID: request.sessionID, signal: request.signal, onActivity: request.onActivity, credential: await resolveCredential(binding.credential) }),
      (result) => JSON.stringify(result),
    )
  }

  async function executeProvider<T>(operation: () => Promise<T>, serialize: (result: T) => string): Promise<ToolResult> {
    try {
      return { ok: true, output: serialize(await operation()) }
    } catch (error) {
      if (error instanceof NexumWebError) return failure(error.code, error.message)
      return failure("upstream_error", "Web Provider 执行失败")
    }
  }

  function resolveCredential(source: NexumWebCredentialSource | undefined): Promise<string | undefined> {
    if (!source) return Promise.resolve(undefined)
    if (source.source === "value") return Promise.resolve(source.value)
    if (source.source === "env") return Promise.resolve(process.env[source.name])
    return options.credentialResolver?.resolve(source) ?? Promise.resolve(undefined)
  }
}

export function toNexumWebBindingMetadata(binding: NexumWebBinding): NexumWebBindingMetadata {
  return {
    search: binding.search
      ? { providerID: binding.search.providerID, credentialSource: binding.search.credential?.source }
      : undefined,
    fetch: binding.fetch
      ? { providerID: binding.fetch.providerID, credentialSource: binding.fetch.credential?.source }
      : undefined,
  }
}

function parseSearchInput(input: Record<string, unknown>): NexumWebSearchInput | undefined {
  if (typeof input.query !== "string" || input.query.trim().length === 0) return undefined
  return {
    query: input.query,
    maxResults: typeof input.maxResults === "number" ? input.maxResults : undefined,
    domains: Array.isArray(input.domains) && input.domains.every((item) => typeof item === "string") ? input.domains : undefined,
    recencyDays: typeof input.recencyDays === "number" ? input.recencyDays : undefined,
  }
}

function parseFetchInput(input: Record<string, unknown>): NexumWebFetchInput | undefined {
  if (typeof input.url !== "string" || input.url.trim().length === 0) return undefined
  return { url: input.url, maxChars: typeof input.maxChars === "number" ? input.maxChars : undefined }
}

function requireSessionID(sessionID: string): string {
  if (sessionID.trim().length === 0) throw new NexumWebError("invalid_input", "Session ID 不能为空")
  return sessionID
}

function failure(code: NexumWebErrorCode, message: string): ToolResult {
  const errorCode = code === "timeout" ? "timeout" : code === "cancelled" ? "cancelled" : code === "invalid_input" ? "invalid_input" : "tool_failed"
  return { ok: false, output: JSON.stringify({ errorCode, message }), errorCode, status: errorCode === "invalid_input" ? undefined : errorCode === "tool_failed" ? "failed" : errorCode }
}

export function hasNexumWebBinding(binding: NexumWebBinding | undefined): binding is NexumWebBinding {
  return Boolean(binding?.search || binding?.fetch)
}
