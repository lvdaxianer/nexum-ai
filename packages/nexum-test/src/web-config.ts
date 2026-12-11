import { DeepSeekSearchProvider, HttpWebFetchProvider } from "@nexum/integrations"
import type { NexumWebBindingRegistryOptions } from "@nexum/web"

const DEEPSEEK_SEARCH_ENVIRONMENT_VARIABLE = "NEXUM_AI_USE"

/**
 * 根据测试工作台的 DeepSeek API Key 生成可选 Web 配置。
 *
 * @param apiKey - 启用 DeepSeek Search 的环境变量值，仅用于判断是否启用
 * @returns Web Registry 配置；未配置有效 Key 时返回 undefined
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
export function createNexumTestWebOptions(apiKey: string | undefined): NexumWebBindingRegistryOptions | undefined {
  if (!apiKey?.trim()) return undefined
  return {
    searchProviders: [new DeepSeekSearchProvider()],
    fetchProviders: [new HttpWebFetchProvider()],
    runtimeBinding: {
      search: {
        providerID: "deepseek",
        credential: { source: "env", name: DEEPSEEK_SEARCH_ENVIRONMENT_VARIABLE },
      },
      fetch: { providerID: "http-fetch" },
    },
  }
}
