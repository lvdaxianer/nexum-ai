import { describe, expect, test } from "bun:test"
import { createEmbeddedRuntime } from "@nexum/application"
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

  test("配置接入 Runtime 后让新 Session 获得 web_search", async () => {
    const runtime = createEmbeddedRuntime({ web: createNexumTestWebOptions("placeholder-key") })
    const session = await runtime.createSession({ directory: process.cwd() })

    expect(runtime.web?.definitionsFor(session.sessionID).map((definition) => definition.name)).toEqual(["web_search"])
    await runtime.close()
  })
})
