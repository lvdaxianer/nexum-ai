import { expect, test } from "bun:test"
import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createNexumSkillInvocationPort,
  type NexumSkillToolProvider,
} from "@nexum/core"
import { createInMemorySessionToolBindingStore } from "@nexum/persistence"
import { createNexumSkillRegistry } from "../src/skill-registry.ts"
import { createNexumSessionToolRuntime } from "../src/session-tool-runtime.ts"

const declarations = [{ providerID: "dix", names: ["dx_create_dip", "dx_validate_dip"] }] as const

test("preserves Tool declarations in Registry list and get summaries", async () => {
  const registry = await createRegistryWithSkill("workflow", declarations)

  const [summary] = await registry.list()
  const skill = await registry.get("workflow")

  expect(summary?.toolDeclarations).toEqual(declarations)
  expect(skill?.toolDeclarations).toEqual(declarations)
})

test("keeps Skills without Tool declarations compatible", async () => {
  const registry = await createRegistryWithSkill("plain-skill")

  const [summary] = await registry.list()
  const skill = await registry.get("plain-skill")

  expect(summary?.toolDeclarations).toBeUndefined()
  expect(skill?.toolDeclarations).toBeUndefined()
})

test("does not expose mutable Tool declaration arrays", async () => {
  const registry = await createRegistryWithSkill("workflow", declarations)
  const [summary] = await registry.list()

  ;(summary?.toolDeclarations?.[0]?.names as string[]).push("mutated")

  await expect(registry.get("workflow")).resolves.toMatchObject({ toolDeclarations: declarations })
})

test("resolves a workflow Provider from declarations returned by the Registry", async () => {
  const registry = await createRegistryWithSkill("workflow", [{ providerID: "dix", names: ["dx_create_dip"] }])
  const invocation = createNexumSkillInvocationPort({
    registry,
    permission: { async evaluate() { return "allow" } },
  })
  const calls: string[] = []
  const provider: NexumSkillToolProvider = {
    providerID: "dix",
    async load(input) {
      calls.push(`${input.skillID}:${input.names.join(",")}`)
      return input.names.map((name) => ({
        definition: { name, description: name, parameters: {} },
        async execute() { return { ok: true, output: name } },
      }))
    },
  }
  const runtime = createNexumSessionToolRuntime({
    registry,
    store: createInMemorySessionToolBindingStore(),
    providers: [provider],
    globalTool: { async execute() { return { ok: true, output: "global" } } },
  })

  const prompt = await invocation.resolve({
    sessionID: "session-workflow",
    text: "@workflow",
    skills: [{ id: "workflow", name: "workflow", mention: { start: 0, end: 9, text: "@workflow" } }],
  })
  const catalog = await runtime.resolveCatalog({
    sessionID: "session-workflow",
    globalDefinitions: [],
    activations: prompt.toolDeclarations,
  })

  expect(calls).toEqual(["workflow:dx_create_dip"])
  expect(catalog.definitions.map((definition) => definition.name)).toEqual(["dx_create_dip"])
})

async function createRegistryWithSkill(
  id: string,
  skillDeclarations: readonly { readonly providerID: string; readonly names: readonly string[] }[] = [],
) {
  const root = await mkdtemp(join(tmpdir(), "nexum-application-skill-registry-"))
  const skillRoot = join(root, id)
  await mkdir(skillRoot)
  const tools = skillDeclarations.length === 0
    ? ""
    : `tools:\n${skillDeclarations.map((declaration) => `  - provider: ${declaration.providerID}\n    names:\n${declaration.names.map((name) => `      - ${name}`).join("\n")}`).join("\n")}\n`
  await writeFile(join(skillRoot, "SKILL.md"), `---\nname: ${id}\ndescription: test workflow\n${tools}---\n`)
  return createNexumSkillRegistry({ roots: [root] })
}
