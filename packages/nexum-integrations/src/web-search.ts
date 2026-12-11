import type { NexumFetch } from "@nexum/core"
import {
  NexumWebError,
  type NexumWebProviderRequestContext,
  type NexumWebSearchInput,
  type NexumWebSearchProvider,
  type NexumWebSearchResult,
  type NexumWebSource,
} from "@nexum/web"

export interface NexumWebSearchProviderOptions {
  readonly fetch?: NexumFetch
  readonly endpoint?: string
  readonly credential?: string
}

export interface SearXNGSearchProviderOptions extends NexumWebSearchProviderOptions {
  readonly baseUrl: string
}

const DEFAULT_LIMIT = 10

export class DeepSeekSearchProvider implements NexumWebSearchProvider {
  readonly id = "deepseek"
  readonly #fetch: NexumFetch
  readonly #endpoint: string
  readonly #credential?: string

  constructor(options: NexumWebSearchProviderOptions = {}) {
    this.#fetch = options.fetch ?? fetch
    this.#endpoint = options.endpoint ?? "https://api.deepseek.com/v1/tools/search"
    this.#credential = options.credential
  }

  search(input: NexumWebSearchInput, context: NexumWebProviderRequestContext) {
    return executeJsonSearch(this.id, this.#fetch, this.#endpoint, this.#credential, input, context, {
      query: input.query,
      count: input.maxResults ?? DEFAULT_LIMIT,
      need_content: false,
    })
  }
}

export class TavilySearchProvider implements NexumWebSearchProvider {
  readonly id = "tavily"
  readonly #fetch: NexumFetch
  readonly #endpoint: string
  readonly #credential?: string

  constructor(options: NexumWebSearchProviderOptions = {}) {
    this.#fetch = options.fetch ?? fetch
    this.#endpoint = options.endpoint ?? "https://api.tavily.com/search"
    this.#credential = options.credential
  }

  search(input: NexumWebSearchInput, context: NexumWebProviderRequestContext) {
    return executeJsonSearch(this.id, this.#fetch, this.#endpoint, this.#credential, input, context, {
      api_key: context.credential ?? this.#credential,
      query: input.query,
      max_results: input.maxResults ?? DEFAULT_LIMIT,
      include_answer: false,
      include_raw_content: false,
      include_domains: input.domains,
    }, "body")
  }
}

export class ExaSearchProvider implements NexumWebSearchProvider {
  readonly id = "exa"
  readonly #fetch: NexumFetch
  readonly #endpoint: string
  readonly #credential?: string

  constructor(options: NexumWebSearchProviderOptions = {}) {
    this.#fetch = options.fetch ?? fetch
    this.#endpoint = options.endpoint ?? "https://api.exa.ai/search"
    this.#credential = options.credential
  }

  search(input: NexumWebSearchInput, context: NexumWebProviderRequestContext) {
    return executeJsonSearch(this.id, this.#fetch, this.#endpoint, this.#credential, input, context, {
      query: input.query,
      type: "auto",
      numResults: input.maxResults ?? DEFAULT_LIMIT,
      includeDomains: input.domains,
      contents: { text: true },
    }, "x-api-key")
  }
}

export class SearXNGSearchProvider implements NexumWebSearchProvider {
  readonly id = "searxng"
  readonly #fetch: NexumFetch
  readonly #baseUrl: string

  constructor(options: SearXNGSearchProviderOptions) {
    this.#fetch = options.fetch ?? fetch
    this.#baseUrl = options.baseUrl.replace(/\/$/, "")
  }

  async search(input: NexumWebSearchInput, context: NexumWebProviderRequestContext): Promise<NexumWebSearchResult> {
    const url = new URL(`${this.#baseUrl}/search`)
    url.searchParams.set("q", input.query)
    url.searchParams.set("format", "json")
    if (input.maxResults) url.searchParams.set("count", String(input.maxResults))
    const headers = context.credential ? { "x-api-key": context.credential } : undefined
    const payload = await requestJson(this.#fetch, url, { headers, signal: context.signal })
    return normalizeResult(this.id, input, payload)
  }
}

async function executeJsonSearch(
  providerID: string,
  fetcher: NexumFetch,
  endpoint: string,
  configuredCredential: string | undefined,
  input: NexumWebSearchInput,
  context: NexumWebProviderRequestContext,
  body: Record<string, unknown>,
  credentialMode: "bearer" | "body" | "x-api-key" = "bearer",
): Promise<NexumWebSearchResult> {
  const credential = context.credential ?? configuredCredential
  if (!credential) throw new NexumWebError("credential_missing", `${providerID} 搜索缺少凭据`)
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" }
  if (credentialMode === "bearer") headers.authorization = `Bearer ${credential}`
  if (credentialMode === "x-api-key") headers["x-api-key"] = credential
  const payload = await requestJson(fetcher, endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(credentialMode === "body" ? { ...body, api_key: credential } : body),
    signal: context.signal,
  })
  return normalizeResult(providerID, input, payload)
}

async function requestJson(fetcher: NexumFetch, input: string | URL, init: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetcher(input, init)
  } catch (error) {
    if (init.signal?.aborted) throw new NexumWebError("cancelled", "Web 搜索已取消", error)
    throw new NexumWebError("upstream_error", "Web 搜索上游不可用", error)
  }
  if (response.status === 401 || response.status === 403) throw new NexumWebError("credential_missing", "Web 搜索凭据无效")
  if (response.status === 429) throw new NexumWebError("rate_limited", "Web 搜索请求过于频繁")
  if (!response.ok) throw new NexumWebError("upstream_error", "Web 搜索上游返回失败")
  try {
    return await response.json()
  } catch (error) {
    throw new NexumWebError("upstream_error", "Web 搜索响应格式无效", error)
  }
}

function normalizeResult(providerID: string, input: NexumWebSearchInput, payload: unknown): NexumWebSearchResult {
  if (!isRecord(payload) || !Array.isArray(payload.results)) throw new NexumWebError("upstream_error", "Web 搜索响应缺少结果列表")
  const limit = input.maxResults ?? DEFAULT_LIMIT
  const sources = payload.results.flatMap((item) => normalizeSource(providerID, item)).slice(0, limit)
  return {
    providerID,
    query: input.query,
    sources,
    truncated: payload.results.length > limit,
  }
}

function normalizeSource(providerID: string, item: unknown): readonly NexumWebSource[] {
  if (!isRecord(item) || typeof item.url !== "string") return []
  try {
    const url = new URL(item.url)
    if (url.protocol !== "http:" && url.protocol !== "https:") return []
    return [{
      providerID,
      url: url.toString(),
      title: typeof item.title === "string" ? item.title : undefined,
      snippet: typeof item.snippet === "string" ? item.snippet : typeof item.content === "string" ? item.content : typeof item.text === "string" ? item.text : undefined,
      publishedAt: typeof item.date === "string" ? item.date : typeof item.published_at === "string" ? item.published_at : typeof item.publishedDate === "string" ? item.publishedDate : undefined,
    }]
  } catch {
    return []
  }
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input)
}
