import type { ModelToolDefinition, ToolPort } from "@nexum/core"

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

export function hasNexumWebBinding(binding: NexumWebBinding | undefined): binding is NexumWebBinding {
  return Boolean(binding?.search || binding?.fetch)
}
