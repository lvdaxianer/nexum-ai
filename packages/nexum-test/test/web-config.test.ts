import { describe, expect, test } from "bun:test"
import { createNexumWebBindingRegistry } from "@nexum/web"
import { createNexumTestWebOptions } from "../src/web-config.ts"

describe("Test Workbench Web 配置", () => {
  test("没有 NEXUM_AI_USE 时保持 Web Search 关闭", () => {
    expect(createNexumTestWebOptions(undefined)).toBeUndefined()
    expect(createNexumTestWebOptions("")).toBeUndefined()
  })

  test("有 NEXUM_AI_USE 时注册 DeepSeek Search，并只保存环境变量引用", () => {
    const options = createNexumTestWebOptions("placeholder-key")

    expect(options?.searchProviders.map((provider) => provider.id)).toEqual(["deepseek"])
    expect(options?.runtimeBinding?.search).toEqual({
      providerID: "deepseek",
      credential: { source: "env", name: "NEXUM_AI_USE" },
    })
    expect(JSON.stringify(options)).not.toContain("placeholder-key")

    const registry = createNexumWebBindingRegistry(options!)
    expect(registry.metadataFor("test-session")).toEqual({
      search: { providerID: "deepseek", credentialSource: "env" },
    })
  })
})
