import { expect, test } from "bun:test"
import { McpError } from "@nexum/core"
import { createNexumMcpProviderResolver } from "../src/mcp-provider.ts"

test("resolves Context7 through the generic provider adapter without credentials", () => {
  const resolver = createNexumMcpProviderResolver()

  expect(resolver.resolve({ provider: "Context-7" })).toEqual({
    id: "context7",
    name: "Context7",
    url: "https://mcp.context7.com/mcp",
  })
})

test("resolves custom remote and local MCP registrations through one contract", () => {
  const resolver = createNexumMcpProviderResolver()

  expect(resolver.resolve({ name: "Docs", url: "https://docs.example.test/mcp" })).toMatchObject({
    id: "docs",
    name: "Docs",
    url: "https://docs.example.test/mcp",
  })
  expect(resolver.resolve({ name: "Local Docs", command: "bun", args: ["run", "server.ts"] })).toMatchObject({
    id: "localdocs",
    name: "Local Docs",
    transport: "stdio",
    command: "bun",
    args: ["run", "server.ts"],
  })
})

test("rejects unknown providers and credential-shaped local arguments", () => {
  const resolver = createNexumMcpProviderResolver()

  expect(() => resolver.resolve({ provider: "unknown-provider" })).toThrow(McpError)
  expect(() => resolver.resolve({
    provider: "context7",
    command: "npx",
    args: ["--api-key", "secret"],
  })).toThrow("凭据")
})
