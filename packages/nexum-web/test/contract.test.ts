import { describe, expect, test } from "bun:test"
import {
  NEXUM_WEB_TOOL_NAMES,
  NexumWebError,
  hasNexumWebBinding,
  type NexumWebBinding,
  type NexumWebCredentialSource,
  type NexumWebFetchProvider,
  type NexumWebSearchProvider,
} from "../src/index.ts"

describe("Nexum Web contract", () => {
  test("does not enable Web without an explicit binding", () => {
    expect(hasNexumWebBinding(undefined)).toBe(false)
    expect(hasNexumWebBinding({})).toBe(false)
    expect(NEXUM_WEB_TOOL_NAMES).toEqual(["web_search", "web_fetch"])
  })

  test("accepts only explicit credential source shapes", () => {
    const value: NexumWebCredentialSource = { source: "value", value: "secret" }
    const env: NexumWebCredentialSource = { source: "env", name: "TAVILY_API_KEY" }
    const credential: NexumWebCredentialSource = { source: "credential", id: "vault:tavily" }

    expect(value).toEqual({ source: "value", value: "secret" })
    expect(env).toEqual({ source: "env", name: "TAVILY_API_KEY" })
    expect(credential).toEqual({ source: "credential", id: "vault:tavily" })
  })

  test("keeps Provider contract independent from vendor names", () => {
    const search: NexumWebSearchProvider = {
      id: "custom-search",
      async search(input) {
        return {
          providerID: "custom-search",
          query: input.query,
          sources: [],
          truncated: false,
        }
      },
    }
    const fetch: NexumWebFetchProvider = {
      id: "custom-fetch",
      async fetch(input) {
        return {
          providerID: "custom-fetch",
          url: input.url,
          text: "content",
          truncated: false,
          contentType: "text/plain",
        }
      },
    }

    expect(search.id).toBe("custom-search")
    expect(fetch.id).toBe("custom-fetch")
  })

  test("exposes stable sanitized Web errors", () => {
    const error = new NexumWebError("provider_unavailable", "Provider 不可用")

    expect(error.name).toBe("NexumWebError")
    expect(error.code).toBe("provider_unavailable")
    expect(error.message).toBe("Provider 不可用")
  })

  test("does not require a Web binding to be serializable as session metadata", () => {
    const binding: NexumWebBinding = {
      search: {
        providerID: "tavily",
        credential: { source: "env", name: "TAVILY_API_KEY" },
      },
    }

    expect(JSON.stringify({ sessionID: "session-1" })).not.toContain("TAVILY_API_KEY")
    expect(binding.search?.credential).toEqual({ source: "env", name: "TAVILY_API_KEY" })
  })
})
