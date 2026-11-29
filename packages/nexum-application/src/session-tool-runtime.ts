/** Skill 驱动的 Session Tool binding、懒加载和 catalog 解析。 */

import type {
  EventSink,
  ModelToolDefinition,
  NexumSkillActivationTools,
  NexumSkillRegistry,
  NexumSkillToolProvider,
  NexumSessionToolBinding,
  NexumSessionToolBindingStore,
  NexumToolBinding,
  ToolPort,
  ToolRequest,
  ToolResult,
} from "@nexum/core"

export interface NexumSessionToolRuntimeOptions {
  readonly registry: NexumSkillRegistry
  readonly store: NexumSessionToolBindingStore
  readonly providers?: readonly NexumSkillToolProvider[]
  readonly globalTool: ToolPort
  readonly events?: EventSink
}

export interface NexumSessionToolCatalog {
  readonly definitions: readonly ModelToolDefinition[]
  readonly bindings: readonly NexumToolBinding[]
}

export interface NexumSessionToolRuntime {
  readonly resolveCatalog: (input: {
    readonly sessionID: string
    readonly globalDefinitions: readonly ModelToolDefinition[]
    readonly activations?: readonly NexumSkillActivationTools[]
  }) => Promise<NexumSessionToolCatalog>
  readonly port: ToolPort
}

export function createNexumSessionToolRuntime(options: NexumSessionToolRuntimeOptions): NexumSessionToolRuntime {
  const sessionBindings = new Map<string, NexumToolBinding>()
  const globalNames = new Set<string>()
  const sequences = new Map<string, number>()

  return {
    resolveCatalog,
    port: { execute },
  }

  async function resolveCatalog(input: {
    readonly sessionID: string
    readonly globalDefinitions: readonly ModelToolDefinition[]
    readonly activations?: readonly NexumSkillActivationTools[]
  }): Promise<NexumSessionToolCatalog> {
    globalNames.clear()
    input.globalDefinitions.forEach((definition) => globalNames.add(definition.name))
    const stored = await options.store.list(input.sessionID)
    const summaries = await options.registry.list()
    const activationBySkill = new Map((input.activations ?? []).map((activation) => [activation.skillID, activation]))
    const skillIDs = [...new Set([...stored.map((binding) => binding.skillID), ...activationBySkill.keys()])]
    const previousRevision = Math.max(0, ...stored.map((binding) => binding.revision))
    const nextBindings: NexumSessionToolBinding[] = []
    const loaded = new Map<string, NexumToolBinding>()
    let revision = previousRevision

    for (const skillID of skillIDs) {
      const explicit = activationBySkill.get(skillID)
      const summary = summaries.find((item) => item.id === skillID)
      if (!explicit && !summary) {
        const unavailable = stored.filter((binding) => binding.skillID === skillID).map((binding) => ({ ...binding, status: "unavailable" as const }))
        nextBindings.push(...unavailable)
        await publish(input.sessionID, "skill.tools.unavailable", { skillID, reason: "skill_not_found" })
        continue
      }
      const declarations = explicit?.declarations ?? summary?.toolDeclarations ?? []
      const digest = explicit?.skillDigest ?? summary?.digest ?? stored.find((binding) => binding.skillID === skillID)?.skillDigest ?? ""
      const storedForSkill = stored.filter((binding) => binding.skillID === skillID)
      const providers = mergeDeclarations(declarations)
      if (providers.length === 0) {
        if (storedForSkill.length > 0) {
          revision += 1
          await publish(input.sessionID, "skill.tools.reconciled", {
            skillID,
            revision,
            added: [],
            removed: storedForSkill.flatMap((binding) => binding.names),
          })
        }
        continue
      }
      for (const declaration of providers) {
        const previous = storedForSkill.find((binding) => binding.providerID === declaration.providerID)
        const changed = !previous || previous.skillDigest !== digest || !sameNames(previous.names, declaration.names)
        if (changed) revision += 1
        const provider = options.providers?.find((item) => item.providerID === declaration.providerID)
        if (!provider) {
          nextBindings.push(createMetadata(input.sessionID, skillID, declaration, digest, changed ? revision : previous.revision, "unavailable"))
          await publish(input.sessionID, "skill.tools.failed", { skillID, providerID: declaration.providerID, errorCode: "provider_not_registered" })
          continue
        }
        const result = await provider.load({ sessionID: input.sessionID, skillID, names: declaration.names }).then(
          (bindings) => ({ ok: true as const, bindings }),
          () => ({ ok: false as const }),
        )
        if (!result.ok) {
          nextBindings.push(createMetadata(input.sessionID, skillID, declaration, digest, changed ? revision : previous?.revision ?? revision, "unavailable"))
          await publish(input.sessionID, "skill.tools.failed", { skillID, providerID: declaration.providerID, errorCode: "provider_load_failed" })
          continue
        }
        const valid = validateProviderBindings(result.bindings, declaration.names)
        if (!valid) {
          nextBindings.push(createMetadata(input.sessionID, skillID, declaration, digest, changed ? revision : previous?.revision ?? revision, "unavailable"))
          await publish(input.sessionID, "skill.tools.failed", { skillID, providerID: declaration.providerID, errorCode: "provider_binding_invalid" })
          continue
        }
        result.bindings.forEach((binding) => loaded.set(binding.definition.name, binding))
        nextBindings.push(createMetadata(input.sessionID, skillID, declaration, digest, changed ? revision : previous?.revision ?? revision, "active"))
        if (changed) {
          await publish(input.sessionID, "skill.tools.reconciled", {
            skillID,
            providerID: declaration.providerID,
            revision: changed ? revision : previous.revision,
            added: declaration.names.filter((name) => !previous?.names.includes(name)),
            removed: previous?.names.filter((name) => !declaration.names.includes(name)) ?? [],
          })
        }
      }
    }
    await options.store.replace(input.sessionID, nextBindings)
    for (const key of [...sessionBindings.keys()]) {
      if (key.startsWith(`${input.sessionID}:`)) sessionBindings.delete(key)
    }
    loaded.forEach((binding, name) => sessionBindings.set(`${input.sessionID}:${name}`, binding))
    const sessionDefinitions = [...loaded.values()].map((binding) => binding.definition).filter((definition) => !globalNames.has(definition.name))
    return { definitions: [...input.globalDefinitions, ...sessionDefinitions], bindings: [...loaded.values()] }
  }

  async function execute(request: ToolRequest): Promise<ToolResult> {
    if (globalNames.has(request.toolName)) return options.globalTool.execute(request)
    const binding = sessionBindings.get(`${request.sessionID}:${request.toolName}`)
    if (!binding) return { ok: false, output: "Session Tool 不可用", errorCode: "tool_failed", status: "failed" }
    await publish(request.sessionID, "skill.tools.requested", { toolName: request.toolName })
    const result = await binding.execute(request).then(
      (value) => value,
      () => ({ ok: false, output: "Session Tool 执行失败", errorCode: "tool_failed" as const, status: "failed" as const }),
    )
    await publish(request.sessionID, result.ok ? "skill.tools.completed" : "skill.tools.failed", {
      toolName: request.toolName,
      ok: result.ok,
      ...(result.errorCode ? { errorCode: result.errorCode } : {}),
    })
    return result
  }

  async function publish(sessionID: string, type: string, data: Record<string, unknown>): Promise<void> {
    if (!options.events) return
    const sequence = options.events.nextSequence
      ? await options.events.nextSequence(sessionID)
      : (sequences.set(sessionID, (sequences.get(sessionID) ?? 0) + 1), sequences.get(sessionID)!)
    await options.events.publish({ eventID: crypto.randomUUID(), sessionID, type, sequence, occurredAt: new Date().toISOString(), data })
  }
}

function mergeDeclarations(declarations: readonly { readonly providerID: string; readonly names: readonly string[] }[]): readonly { readonly providerID: string; readonly names: readonly string[] }[] {
  const merged = new Map<string, string[]>()
  declarations.forEach((declaration) => merged.set(declaration.providerID, [...new Set([...(merged.get(declaration.providerID) ?? []), ...declaration.names])]))
  return [...merged.entries()].map(([providerID, names]) => ({ providerID, names }))
}

function createMetadata(
  sessionID: string,
  skillID: string,
  declaration: { readonly providerID: string; readonly names: readonly string[] },
  skillDigest: string,
  revision: number,
  status: NexumSessionToolBinding["status"],
): NexumSessionToolBinding {
  return { sessionID, skillID, providerID: declaration.providerID, names: [...declaration.names], skillDigest, revision, status, updatedAt: new Date().toISOString() }
}

function sameNames(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((name, index) => name === right[index])
}

function validateProviderBindings(bindings: readonly NexumToolBinding[], names: readonly string[]): boolean {
  const expected = new Set(names)
  return bindings.length === names.length && bindings.every((binding) => expected.has(binding.definition.name)) && new Set(bindings.map((binding) => binding.definition.name)).size === bindings.length
}
