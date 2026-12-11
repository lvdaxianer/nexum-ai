import { describe, expect, test } from "bun:test"
import {
  createNexumWebBindingRegistry,
  NEXUM_WEB_TOOL_DEFINITIONS,
  toNexumWebBindingMetadata,
  type NexumWebFetchProvider,
  type NexumWebSearchProvider,
} from "../src/index.ts"

function createProviders() {
  const searches: string[] = []
  const fetches: string[] = []
  const searchProviders: readonly NexumWebSearchProvider[] = [
    {
      id: "runtime-search",
      async search(input) {
        searches.push(`runtime:${input.query}`)
        return { providerID: "runtime-search", query: input.query, sources: [], truncated: false }
      },
    },
    {
      id: "session-search",
      async search(input) {
        searches.push(`session:${input.query}`)
        return { providerID: "session-search", query: input.query, sources: [], truncated: false }
      },
    },
  ]
  const fetchProviders: readonly NexumWebFetchProvider[] = [
    {
      id: "runtime-fetch",
      async fetch(input) {
        fetches.push(`runtime:${input.url}`)
        return { providerID: "runtime-fetch", url: input.url, text: "runtime", truncated: false }
      },
    },
  ]
  return { searchProviders, fetchProviders, searches, fetches }
}

describe("Nexum Web binding registry", () => {
  test("keeps Web tools disabled without Runtime or Session binding", async () => {
    const providers = createProviders()
    const registry = createNexumWebBindingRegistry(providers)

    expect(registry.definitionsFor("session-a")).toEqual([])
    expect(await registry.port.execute({
      sessionID: "session-a",
      toolName: "web_search",
      action: "web.search",
      resource: "search query",
      input: { query: "query" },
    })).toMatchObject({ ok: false, errorCode: "tool_failed", status: "failed" })
    expect(providers.searches).toEqual([])
  })

  test("isolates Session bindings and lets Session override Runtime", async () => {
    const providers = createProviders()
    const registry = createNexumWebBindingRegistry({
      ...providers,
      runtimeBinding: {
        search: { providerID: "runtime-search", credential: { source: "value", value: "runtime-secret" } },
        fetch: { providerID: "runtime-fetch" },
      },
    })
    registry.bindSession("session-a", { search: { providerID: "session-search" } })

    expect(registry.definitionsFor("session-a").map((item) => item.name)).toEqual(["web_search", "web_fetch"])
    expect(registry.definitionsFor("session-b").map((item) => item.name)).toEqual(["web_search", "web_fetch"])

    await registry.port.execute({ sessionID: "session-a", toolName: "web_search", action: "web.search", resource: "a", input: { query: "a" } })
    await registry.port.execute({ sessionID: "session-b", toolName: "web_search", action: "web.search", resource: "b", input: { query: "b" } })

    expect(providers.searches).toEqual(["session:a", "runtime:b"])
  })

  test("filters Web tools through an explicit catalog", () => {
    const registry = createNexumWebBindingRegistry({
      ...createProviders(),
      runtimeBinding: { search: { providerID: "runtime-search" }, fetch: { providerID: "runtime-fetch" } },
    })

    expect(registry.definitionsFor("session-a", {
      version: "workflow-1",
      mode: "explicit",
      definitions: [NEXUM_WEB_TOOL_DEFINITIONS.web_search],
    }).map((item) => item.name)).toEqual(["web_search"])
  })

  test("returns metadata without raw credential values", () => {
    const metadata = toNexumWebBindingMetadata({
      search: { providerID: "runtime-search", credential: { source: "value", value: "secret" } },
      fetch: { providerID: "runtime-fetch" },
    })

    expect(metadata).toEqual({
      search: { providerID: "runtime-search", credentialSource: "value" },
      fetch: { providerID: "runtime-fetch" },
    })
    expect(JSON.stringify(metadata)).not.toContain("secret")
  })
})
