import { expect, test } from "bun:test"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
import { startTestMcpHttp } from "../src/test-mcp/http.ts"

test("serves the parameterized catalog through a real loopback HTTP MCP server", async () => {
  const server = await startTestMcpHttp()
  const transport = new StreamableHTTPClientTransport(new URL(server.url))
  const client = new Client({ name: "nexum-test-http-client", version: "0.0.1" })

  try {
    await client.connect(transport)
    const tools = await client.listTools()
    const resources = await client.listResources()
    const catalog = await client.readResource({ uri: "test://catalog" })
    const record = await client.readResource({ uri: "test://records/doc-mcp-lifecycle" })
    const prompts = await client.listPrompts()
    const prompt = await client.getPrompt({ name: "investigate_issue", arguments: { issueID: "INC-42", severity: "high" } })
    const result = await client.callTool({
      name: "calculate_metrics",
      arguments: { projectID: "nexum", from: "2026-01-01", to: "2026-01-07", groupBy: "day" },
    })

    expect(tools.tools.map((tool) => tool.name)).toContain("calculate_metrics")
    expect(resources.resources.map((resource) => resource.uri)).toContain("test://reports/weekly")
    expect(catalog.contents[0]?.text).toContain("create_test_record")
    expect(record.contents[0]?.text).toContain("doc-mcp-lifecycle")
    expect(prompts.prompts.map((item) => item.name)).toContain("investigate_issue")
    expect(prompt.messages[0]?.content).toMatchObject({ type: "text", text: expect.stringContaining("INC-42") })
    expect(result.isError).not.toBe(true)
    expect(result.structuredContent).toMatchObject({ projectID: "nexum", groupBy: "day" })
  } finally {
    await client.close()
    await server.close()
  }
})
