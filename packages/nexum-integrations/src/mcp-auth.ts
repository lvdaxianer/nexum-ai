import type { McpServerConfig } from "@nexum/core"

/** 只存在于连接建立期间的 MCP 认证材料。不得写入配置、状态或 Agent 上下文。 */
export interface McpAuthInjection {
  readonly headers?: Readonly<Record<string, string>>
}

/** 面向抽象的 MCP 认证适配器；OAuth、API Key、Bearer 等方式都在此边界内实现。 */
export interface McpAuthAdapter {
  readonly resolve: (config: McpServerConfig) => Promise<McpAuthInjection | undefined>
}
