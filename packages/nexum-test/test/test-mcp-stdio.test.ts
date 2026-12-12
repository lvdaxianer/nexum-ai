import { expect, test } from "bun:test"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"

test("serves the parameterized catalog through a real stdio MCP process", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [`${import.meta.dir}/../src/test-mcp/stdio.ts`],
    cwd: `${import.meta.dir}/..`,
    stderr: "pipe",
  })
  const client = new Client({ name: "nexum-test-client", version: "0.0.1" })

  await client.connect(transport)
  const tools = await client.listTools()
  const resources = await client.listResources()
  const catalog = await client.readResource({ uri: "test://catalog" })
  const prompts = await client.listPrompts()
  const prompt = await client.getPrompt({ name: "summarize_document", arguments: { documentID: "doc-mcp-lifecycle", style: "brief" } })
  const result = await client.callTool({
    name: "search_documents",
    arguments: { query: "retry", category: "architecture", limit: 1, includeContent: true },
  })
  await client.close()

  expect(tools.tools.map((tool) => tool.name)).toContain("search_documents")
  expect(resources.resources.map((resource) => resource.uri)).toContain("test://catalog")
  expect(catalog.contents[0]?.text).toContain("search_documents")
  expect(prompts.prompts.map((item) => item.name)).toContain("summarize_document")
  expect(prompt.messages[0]?.content).toMatchObject({ type: "text", text: expect.stringContaining("doc-mcp-lifecycle") })
  expect(result.isError).not.toBe(true)
  expect(result.structuredContent).toMatchObject({ items: [{ category: "architecture" }] })
})
