import {
  canonicalizeMcpServerIdentity,
  McpError,
  type McpServerConfig,
  type McpServerScope,
} from "@nexum/core"

export interface NexumMcpProviderRequest {
  readonly provider?: string
  readonly name?: string
  readonly url?: string
  readonly command?: string
  readonly args?: readonly string[]
  readonly scope?: McpServerScope
}

export interface NexumMcpProviderAdapter {
  readonly aliases: readonly string[]
  readonly resolve: (input: NexumMcpProviderRequest) => McpServerConfig
}

export interface NexumMcpProviderResolver {
  readonly resolve: (input: NexumMcpProviderRequest) => McpServerConfig
}

export function createNexumMcpProviderResolver(options: {
  readonly adapters?: readonly NexumMcpProviderAdapter[]
} = {}): NexumMcpProviderResolver {
  const adapters = [createContext7Adapter(), ...(options.adapters ?? [])]
  const adaptersByAlias = new Map(
    adapters.flatMap((adapter) => adapter.aliases.map((alias) => [canonicalizeMcpServerIdentity(alias), adapter] as const)),
  )

  return {
    resolve(input) {
      rejectCredentialArguments(input.args)
      if (input.provider) {
        const adapter = adaptersByAlias.get(canonicalizeMcpServerIdentity(input.provider))
        if (!adapter) throw new McpError("invalid_config", `不支持的 MCP Provider: ${input.provider}`)
        return adapter.resolve(input)
      }
      if (input.url) return resolveHttpInput(input)
      if (input.command) return resolveStdioInput(input)
      throw new McpError("invalid_config", "MCP 注册需要 Provider、HTTP URL 或本地命令")
    },
  }
}

function createContext7Adapter(): NexumMcpProviderAdapter {
  return {
    aliases: ["context7", "context-7"],
    resolve(input) {
      return {
        id: "context7",
        name: "Context7",
        url: "https://mcp.context7.com/mcp",
        ...(input.scope ? { scope: input.scope } : {}),
      }
    },
  }
}

function resolveHttpInput(input: NexumMcpProviderRequest): McpServerConfig {
  const url = parseHttpUrl(input.url!)
  const name = input.name?.trim() || url.hostname.split(".")[0] || "MCP Server"
  return {
    id: canonicalizeMcpServerIdentity(name),
    name,
    url: url.toString(),
    ...(input.scope ? { scope: input.scope } : {}),
  }
}

function resolveStdioInput(input: NexumMcpProviderRequest): McpServerConfig {
  const command = input.command!.trim()
  if (!command) throw new McpError("invalid_config", "MCP 本地命令不能为空")
  const name = input.name?.trim() || command.split("/").at(-1) || "MCP Server"
  return {
    id: canonicalizeMcpServerIdentity(name),
    name,
    transport: "stdio",
    command,
    args: input.args ?? [],
    ...(input.scope ? { scope: input.scope } : {}),
  }
}

function parseHttpUrl(value: string): URL {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error()
    if (url.username || url.password || url.search || url.hash) throw new Error()
    return url
  } catch {
    throw new McpError("invalid_config", "MCP Provider URL 必须是合法的 HTTP(S) 地址")
  }
}

function rejectCredentialArguments(args: readonly string[] | undefined): void {
  if (args?.some((argument) => /authorization|cookie|token|secret|password|api[-_]?key/i.test(argument))) {
    throw new McpError("invalid_config", "MCP 凭据必须通过 Credential Store 或授权流程提供")
  }
}
