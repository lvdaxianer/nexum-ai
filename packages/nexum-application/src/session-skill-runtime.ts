/** Session Skill binding 的生命周期、权限和 Registry reconcile 编排。 */

import type {
  PermissionPort,
  ToolRequest,
  NexumSkillInvocationInput,
  NexumSkillInvocationPort,
  NexumSessionSkillBinding,
  NexumSessionSkillBindingStore,
  NexumSkillRegistry,
  NexumSkillSummary,
} from "@nexum/core"
import { NexumSkillInvocationError } from "@nexum/core"

export interface NexumSessionSkillRuntimeOptions {
  readonly registry: NexumSkillRegistry
  readonly store: NexumSessionSkillBindingStore
  readonly permission: PermissionPort
}

export interface NexumSessionSkillState extends NexumSessionSkillBinding {
  readonly summary?: NexumSkillSummary
}

export interface NexumSessionSkillRuntime {
  readonly list: (sessionID: string) => Promise<readonly NexumSessionSkillState[]>
  readonly enable: (sessionID: string, skillID: string) => Promise<NexumSessionSkillBinding>
  readonly disable: (sessionID: string, skillID: string) => Promise<void>
  readonly reconcile: (sessionID: string) => Promise<readonly NexumSessionSkillBinding[]>
}

export function createNexumSessionSkillInvocationPort(options: {
  readonly invocation: NexumSkillInvocationPort
  readonly sessionSkills: NexumSessionSkillRuntime
}): NexumSkillInvocationPort {
  return {
    resolve: async (input: NexumSkillInvocationInput) => options.invocation.resolve({
      ...input,
      sessionSkills: await options.sessionSkills.reconcile(input.sessionID),
    }),
  }
}

const SKILL_PERMISSION_ACTION = "skill.use"

export function createNexumSessionSkillRuntime(options: NexumSessionSkillRuntimeOptions): NexumSessionSkillRuntime {
  return { list, enable, disable, reconcile }

  async function list(sessionID: string): Promise<readonly NexumSessionSkillState[]> {
    const bindings = await reconcile(sessionID)
    const summaries = await options.registry.list()
    return bindings.map((binding) => {
      const summary = summaries.find((item) => item.id === binding.skillID)
      return summary ? { ...binding, summary } : binding
    })
  }

  async function enable(sessionID: string, skillID: string): Promise<NexumSessionSkillBinding> {
    const summary = await findSummary(skillID)
    assertSkillCanEnable(summary, skillID)
    const effect = await options.permission.evaluate(createPermissionRequest(sessionID, skillID))
    if (effect !== "allow") throw new NexumSkillInvocationError("skill_permission_denied", `Skill 权限被拒绝: ${skillID}`, skillID)
    const binding = createBinding(sessionID, summary)
    const current = await options.store.list(sessionID)
    await options.store.replace(sessionID, [...current.filter((item) => item.skillID !== skillID), binding])
    return binding
  }

  async function disable(sessionID: string, skillID: string): Promise<void> {
    const current = await options.store.list(sessionID)
    await options.store.replace(sessionID, current.filter((binding) => binding.skillID !== skillID))
  }

  async function reconcile(sessionID: string): Promise<readonly NexumSessionSkillBinding[]> {
    const current = await options.store.list(sessionID)
    if (current.length === 0) return current
    const summaries = await options.registry.list()
    const next = current.map((binding) => reconcileBinding(binding, summaries))
    if (next.some((binding, index) => !sameBinding(binding, current[index]!))) await options.store.replace(sessionID, next)
    return next
  }

  async function findSummary(skillID: string): Promise<NexumSkillSummary | undefined> {
    return (await options.registry.list()).find((summary) => summary.id === skillID)
  }
}

function createBinding(sessionID: string, summary: NexumSkillSummary): NexumSessionSkillBinding {
  return {
    sessionID,
    skillID: summary.id,
    skillDigest: summary.digest,
    status: "enabled",
    updatedAt: new Date().toISOString(),
  }
}

function reconcileBinding(binding: NexumSessionSkillBinding, summaries: readonly NexumSkillSummary[]): NexumSessionSkillBinding {
  const summary = summaries.find((item) => item.id === binding.skillID)
  if (!summary || summary.status !== "ready") return binding.status === "unavailable" ? binding : { ...binding, status: "unavailable", updatedAt: new Date().toISOString() }
  if (binding.status === "enabled" && binding.skillDigest === summary.digest) return binding
  return { ...binding, skillDigest: summary.digest, status: "enabled", updatedAt: new Date().toISOString() }
}

function sameBinding(left: NexumSessionSkillBinding, right: NexumSessionSkillBinding): boolean {
  return left.sessionID === right.sessionID &&
    left.skillID === right.skillID &&
    left.skillDigest === right.skillDigest &&
    left.status === right.status &&
    left.updatedAt === right.updatedAt
}

function assertSkillCanEnable(summary: NexumSkillSummary | undefined, skillID: string): asserts summary is NexumSkillSummary {
  if (!summary) throw new NexumSkillInvocationError("skill_not_found", `Skill 不存在: ${skillID}`, skillID)
  if (summary.status !== "ready") throw new NexumSkillInvocationError("skill_not_ready", `Skill 不可启用: ${skillID}`, skillID)
}

function createPermissionRequest(sessionID: string, skillID: string): ToolRequest {
  return {
    sessionID,
    toolName: "skill",
    action: SKILL_PERMISSION_ACTION,
    resource: skillID,
    input: { skillID },
  }
}
