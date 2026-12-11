import { describe, expect, test } from "bun:test"
import { HttpWebFetchProvider } from "../src/web-fetch.ts"

describe("HTTP Web Fetch Provider", () => {
  test("rejects private targets before making a request", async () => {
    let requests = 0
    const provider = new HttpWebFetchProvider({
      fetch: async () => {
        requests += 1
        return new Response("unexpected")
      },
      lookup: async () => ["127.0.0.1"],
    })

    await expect(provider.fetch({ url: "http://localhost/private" }, { sessionID: "session-1" })).rejects.toMatchObject({ code: "unsafe_target" })
    expect(requests).toBe(0)
  })

  test("revalidates safe redirect targets and extracts bounded HTML text", async () => {
    const requests: string[] = []
    const provider = new HttpWebFetchProvider({
      fetch: async (input) => {
        requests.push(String(input))
        if (requests.length === 1) return new Response(null, { status: 302, headers: { location: "https://public.example/final" } })
        return new Response("<html><head><style>hidden</style></head><body><h1>Title</h1><script>alert(1)</script><p>Visible text</p></body></html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        })
      },
      lookup: async (hostname) => hostname === "public.example" ? ["93.184.216.34"] : ["93.184.216.34"],
    })

    const result = await provider.fetch({ url: "https://public.example/start", maxChars: 10 }, { sessionID: "session-1" })

    expect(result).toMatchObject({ providerID: "http-fetch", url: "https://public.example/final", truncated: true })
    expect(result.text).toBe("Title Visi")
    expect(result.text).not.toContain("alert")
    expect(requests).toEqual(["https://public.example/start", "https://public.example/final"])
  })

  test("rejects unsafe redirect targets", async () => {
    let requests = 0
    const provider = new HttpWebFetchProvider({
      fetch: async () => {
        requests += 1
        return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data" } })
      },
      lookup: async (hostname) => hostname === "public.example" ? ["93.184.216.34"] : ["169.254.169.254"],
    })

    await expect(provider.fetch({ url: "https://public.example/start" }, { sessionID: "session-1" })).rejects.toMatchObject({ code: "unsafe_target" })
    expect(requests).toBe(1)
  })

  test("maps timeout and cancellation without leaving a request running", async () => {
    const provider = new HttpWebFetchProvider({
      timeoutMs: 5,
      fetch: (_input, init) => new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true })
      }),
      lookup: async () => ["93.184.216.34"],
    })

    await expect(provider.fetch({ url: "https://public.example/slow" }, { sessionID: "session-1" })).rejects.toMatchObject({ code: "timeout" })

    const controller = new AbortController()
    controller.abort()
    await expect(provider.fetch({ url: "https://public.example/cancelled" }, { sessionID: "session-1", signal: controller.signal })).rejects.toMatchObject({ code: "cancelled" })
  })

  test("rejects unsupported content types", async () => {
    const provider = new HttpWebFetchProvider({
      fetch: async () => new Response("image", { headers: { "content-type": "image/png" } }),
      lookup: async () => ["93.184.216.34"],
    })

    await expect(provider.fetch({ url: "https://public.example/image" }, { sessionID: "session-1" })).rejects.toMatchObject({ code: "unsupported_content_type" })
  })
})
