import { expect, test } from "bun:test"
import type {
  NexumSkillInvocationPort,
  NexumSkillRegistry,
  NexumSkillToolProvider,
  ModelPort,
} from "@nexum/core"
import { createEmbeddedRuntime } from "../src/index.ts"

test("embedded Runtime applies changed Skill Tools on the next model request", async () => {
  let names = ["A", "B", "C"]
  let digest = "digest-a-b-c"
  const prompts: string[][] = []
  const registry: NexumSkillRegistry = {
    async list() {
      return [{
        id: "workflow",
        name: "workflow",
        description: "test workflow",
        digest,
        fileCount: 1,
        files: ["SKILL.md"],
        status: "ready" as const,
        diagnostics: [],
        toolDeclarations: [{ providerID: "provider", names }],
      }]
    },
    async get() { return undefined },
    async register() { throw new Error("unused") },
    async refresh() {},
    async unregister() {},
    async remove() {},
  }
  const invocation: NexumSkillInvocationPort = {
    async resolve() {
      return {
        skills: [],
        systemMessages: [],
        toolDeclarations: [{ skillID: "workflow", skillDigest: digest, declarations: [{ providerID: "provider", names }] }],
      }
    },
  }
  const provider: NexumSkillToolProvider = {
    providerID: "provider",
    async load(input) {
      return input.names.map((name) => ({
        definition: { name, description: `Tool ${name}`, parameters: {} },
        async execute() { return { ok: true, output: name } },
      }))
    },
  }
  const model: ModelPort = {
    async *prompt(input) {
      prompts.push(input.tools?.map((tool) => tool.name) ?? [])
      yield { type: "completed" }
    },
  }
  const runtime = createEmbeddedRuntime({ model, skillRegistry: registry, skillInvocation: invocation, skillToolProviders: [provider] })
  const session = await runtime.sessionService.create({ directory: process.cwd(), name: "tool-runtime" })

  await runtime.codingLoop.run({ sessionID: session.sessionID, text: "第一轮" })
  names = ["A", "D"]
  digest = "digest-a-d"
  await runtime.codingLoop.run({ sessionID: session.sessionID, text: "第二轮" })

  expect(prompts[0]).toEqual(expect.arrayContaining(["A", "B", "C"]))
  expect(prompts[1]).toEqual(expect.arrayContaining(["A", "D"]))
  expect(prompts[1]).not.toContain("B")
  expect(prompts[1]).not.toContain("C")
  expect(JSON.stringify(await runtime.messageStore.load(session.sessionID))).not.toContain("Tool A")
  await runtime.close()
})
