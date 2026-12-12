import { createServer, type IncomingMessage } from "node:http"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { createTestMcpFixture, type TestMcpFixtureOptions } from "./index.ts"
import { createTestMcpServer } from "./stdio.ts"

export interface TestMcpHttpServer {
  url: string
  close: () => Promise<void>
}

export async function startTestMcpHttp(options: TestMcpFixtureOptions = {}): Promise<TestMcpHttpServer> {
  const mcpServer = createTestMcpServer(createTestMcpFixture(options))
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => crypto.randomUUID() })
  await mcpServer.connect(transport)
  const httpServer = createServer(async (request, response) => {
    if (request.url !== "/mcp") {
      response.writeHead(404).end()
      return
    }

    if (request.method !== "POST") {
      response.writeHead(405).end()
      return
    }

    const body = await readJsonBody(request)
    await transport.handleRequest(request, response, body)
  })
  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve))
  const address = httpServer.address()
  if (address === null || typeof address === "string") throw new Error("Test MCP HTTP server did not expose a TCP address")

  let closed = false
  return {
    url: `http://127.0.0.1:${address.port}/mcp`,
    async close() {
      if (closed) return
      closed = true
      await transport.close()
      await mcpServer.close()
      await new Promise<void>((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()))
    },
  }
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Uint8Array[] = []
  for await (const chunk of request) chunks.push(typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk)
  const text = new TextDecoder().decode(Buffer.concat(chunks))
  return text.length === 0 ? undefined : JSON.parse(text)
}
