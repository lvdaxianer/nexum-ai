import { describe, expect, test } from "bun:test"
import {
  DeepSeekSearchProvider,
  ExaSearchProvider,
  SearXNGSearchProvider,
  TavilySearchProvider,
} from "../src/web-search.ts"

type FetchCall = { readonly input: string | URL | Request; readonly init?: RequestInit }

function fakeFetch(body: unknown, status = 200, calls: FetchCall[] = []) {
  return Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ input, init })
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
    },
    { calls },
  )
}

const context = { sessionID: "session-1", credential: "secret" }

describe("Web search Providers", () => {
  test("normalizes DeepSeek search results and sends explicit credential", async () => {
    const fetcher = fakeFetch({ results: [{ url: "https://example.com/a", title: "A", snippet: "summary", date: "2026-12-12T00:00:00Z" }] })
    const provider = new DeepSeekSearchProvider({ fetch: fetcher })

    const result = await provider.search({ query: "nexum", maxResults: 3 }, context)

    expect(result).toEqual({
      providerID: "deepseek",
      query: "nexum",
      truncated: false,
      sources: [{ providerID: "deepseek", url: "https://example.com/a", title: "A", snippet: "summary", publishedAt: "2026-12-12T00:00:00Z" }],
    })
    expect(String(fetcher.calls[0]?.input)).toBe("https://api.deepseek.com/v1/tools/search")
    expect(JSON.parse(String(fetcher.calls[0]?.init?.body))).toEqual({ query: "nexum", count: 3, need_content: false })
    expect(new Headers(fetcher.calls[0]?.init?.headers).get("authorization")).toBe("Bearer secret")
  })

  test("normalizes Tavily, Exa and SearXNG payloads through the same contract", async () => {
    const tavilyFetcher = fakeFetch({ results: [{ url: "https://example.com/t", title: "T", content: "t" }] })
    const tavily = new TavilySearchProvider({ fetch: tavilyFetcher })
    const exaFetcher = fakeFetch({ results: [{ url: "https://example.com/e", title: "E", text: "e", publishedDate: "2026-01-01" }] })
    const exa = new ExaSearchProvider({ fetch: exaFetcher })
    const searxng = new SearXNGSearchProvider({ baseUrl: "https://search.example", fetch: fakeFetch({ results: [{ url: "https://example.com/s", title: "S", content: "s" }] }) })

    expect((await tavily.search({ query: "t" }, context)).sources[0]).toMatchObject({ providerID: "tavily", snippet: "t" })
    expect((await exa.search({ query: "e" }, context)).sources[0]).toMatchObject({ providerID: "exa", snippet: "e", publishedAt: "2026-01-01" })
    expect((await searxng.search({ query: "s" }, { sessionID: "session-1" })).sources[0]).toMatchObject({ providerID: "searxng", snippet: "s" })
    expect(JSON.parse(String(tavilyFetcher.calls[0]?.init?.body))).toMatchObject({ api_key: "secret" })
    expect(new Headers(exaFetcher.calls[0]?.init?.headers).get("x-api-key")).toBe("secret")
  })

  test("returns empty results without inventing sources", async () => {
    const provider = new TavilySearchProvider({ fetch: fakeFetch({ results: [] }) })

    await expect(provider.search({ query: "empty" }, context)).resolves.toMatchObject({ sources: [], truncated: false })
  })

  test("maps auth, rate-limit and malformed responses to stable errors", async () => {
    await expect(new ExaSearchProvider({ fetch: fakeFetch({}, 401) }).search({ query: "auth" }, context)).rejects.toMatchObject({ code: "credential_missing" })
    await expect(new ExaSearchProvider({ fetch: fakeFetch({}, 429) }).search({ query: "rate" }, context)).rejects.toMatchObject({ code: "rate_limited" })
    await expect(new ExaSearchProvider({ fetch: fakeFetch({ nope: true }) }).search({ query: "bad" }, context)).rejects.toMatchObject({ code: "upstream_error" })
  })
})
