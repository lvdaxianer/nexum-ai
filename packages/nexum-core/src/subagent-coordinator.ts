/**
 * Nexum Core 本地子代理的创建、激活、取消和 parent-child 目录协调器。
 *
 * @author lvdaxianer@yeah.net
 * @date 2026-12-06
 */

import { createHash, randomUUID } from "node:crypto"
import type {
  MessageStore,
  NexumExecutionContext,
  NexumSubagentActivationReceipt,
  NexumSubagentCoordinator,
  NexumSubagentEntry,
  NexumSubagentErrorCode,
  NexumSubagentRunner,
  NexumSubagentStartInput,
  NexumSubagentStore,
} from "./index.js"
import { isNexumSubagentTerminalStatus, NexumSubagentError } from "./subagent.js"

const MAX_SUBAGENT_PROMPT_LENGTH = 64_000

/** 子代理协调器的容量和运行端口。 */
export interface NexumSubagentCoordinatorOptions {
  readonly store: NexumSubagentStore
  readonly runner: NexumSubagentRunner
  readonly messageStore: MessageStore
  readonly events: {
    readonly publish: (event: {
      readonly type: string
      readonly sessionID: string
      readonly sequence: number
      readonly runID?: string
      readonly requestId?: string
      readonly traceId?: string
      readonly workflowId?: string
      readonly data?: Record<string, unknown>
    }) => Promise<void>
    readonly lastSequence?: (sessionID: string) => number | Promise<number>
  }
  readonly maxDepth?: number
  readonly maxConcurrentChildren?: number
  readonly maxRecoveryAttempts?: number
}

/** 创建 Core 子代理协调器；激活只写入目录并异步运行，不阻塞父 Agent。 */
export function createNexumSubagentCoordinator(options: NexumSubagentCoordinatorOptions): NexumSubagentCoordinator {
  const maxDepth = normalizeLimit(options.maxDepth, 3)
  const maxConcurrentChildren = normalizeLimit(options.maxConcurrentChildren, 4)
  const maxRecoveryAttempts = normalizeLimit(options.maxRecoveryAttempts, 3)
  const parentAdmissions = new Map<string, Promise<unknown>>()
  const sequences = new Map<string, number>()

  const queueForParent = <T>(parentSessionID: string, operation: () => Promise<T>): Promise<T> => {
    const previous = parentAdmissions.get(parentSessionID) ?? Promise.resolve()
    const current = previous.then(operation, operation)
    parentAdmissions.set(parentSessionID, current.then(() => undefined, () => undefined))
    return current
  }

  const activate = (input: NexumSubagentStartInput, kind: "spawn" | "fork") => queueForParent(input.parentSessionID, async () => {
    const parent = await options.runner.sessions.get(input.parentSessionID)
    if (!parent) throw subagentError("parent_not_found", "父 Session 不存在")
    const text = requirePrompt(input.text)
    const name = requireName(input.name)
    const mode = input.mode ?? "continuable"
    const requestHash = hashRequest({ kind, text, name, mode, label: input.label })
    const existing = input.idempotencyKey
      ? await options.store.getByIdempotency(input.parentSessionID, input.idempotencyKey)
      : undefined
    if (existing) {
      if (existing.requestHash !== requestHash) throw subagentError("idempotency_conflict", "幂等键已用于不同子代理请求", existing.childSessionID)
      if (isNexumSubagentTerminalStatus(existing.status) || existing.status === "running" || existing.status === "starting") {
        return toReceipt(existing, true)
      }
    }
    const parentEntry = await options.store.get(input.parentSessionID)
    const depth = (parentEntry?.depth ?? 0) + 1
    if (depth > maxDepth) throw subagentError("depth_exceeded", "子代理嵌套深度已达到上限")
    const activeChildren = (await options.store.list(input.parentSessionID)).filter(
      (entry) => entry.status === "starting" || entry.status === "running",
    )
    if (activeChildren.length >= maxConcurrentChildren) throw subagentError("session_busy", "父 Session 的子代理并发数已达到上限")

    const child = await options.runner.sessions.create({
      sessionID: randomUUID(),
      directory: parent.directory,
      name,
      ...(parent.mode ? { mode: parent.mode } : {}),
      ...(parent.promptProfile ? { promptProfile: parent.promptProfile } : {}),
      ...(parent.sessionPrompt ? { sessionPrompt: parent.sessionPrompt } : {}),
      ...(parent.modelSnapshot ? { modelSnapshot: parent.modelSnapshot } : {}),
      ...(parent.extensionContext ? { extensionContext: parent.extensionContext } : {}),
    })
    if (kind === "fork") await options.messageStore.save(child.sessionID, await options.messageStore.load(parent.sessionID))
    const executionID = randomUUID()
    const timestamp = new Date().toISOString()
    const entry: NexumSubagentEntry = {
      parentSessionID: input.parentSessionID,
      childSessionID: child.sessionID,
      ...(input.label ? { label: input.label } : {}),
      taskPreview: text.slice(0, 240),
      name,
      mode,
      status: "starting",
      depth,
      createdAt: timestamp,
      updatedAt: timestamp,
      startedAt: timestamp,
      lastExecutionID: executionID,
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      requestHash,
    }
    await options.store.save(entry)
    await publishLifecycle("subagent.started", entry, input)
    void runChild({ entry, input, executionID, text })
    return toReceipt(entry, false)
  })

  const prompt = (input: NexumSubagentStartInput & { readonly childSessionID: string }) => queueForParent(input.parentSessionID, async () => {
    const entry = await options.store.get(input.childSessionID)
    if (!entry) throw subagentError("child_not_found", "子 Session 不存在", input.childSessionID)
    if (entry.parentSessionID !== input.parentSessionID) throw subagentError("parent_child_mismatch", "子 Session 不属于当前父 Session", input.childSessionID)
    if (entry.mode !== "continuable") throw subagentError("not_continuable", "该子代理不支持继续执行", input.childSessionID)
    if (entry.status === "starting" || entry.status === "running") throw subagentError("session_busy", "子代理当前正在运行", input.childSessionID)
    const text = requirePrompt(input.text)
    const executionID = randomUUID()
    const updated: NexumSubagentEntry = {
      ...entry,
      status: "starting",
      taskPreview: text.slice(0, 240),
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastExecutionID: executionID,
      failureCode: undefined,
      completedAt: undefined,
    }
    await options.store.update(entry.childSessionID, updated)
    await publishLifecycle("subagent.started", updated, input)
    void runChild({ entry: updated, input, executionID, text })
    return toReceipt(updated, false)
  })

  async function runChild(input: {
    readonly entry: NexumSubagentEntry
    readonly input: NexumSubagentStartInput
    readonly executionID: string
    readonly text: string
  }): Promise<void> {
    let running: NexumSubagentEntry = { ...input.entry, status: "running", updatedAt: new Date().toISOString() }
    await options.store.update(running.childSessionID, running)
    try {
      await options.runner.run({ sessionID: running.childSessionID, text: input.text, executionID: input.executionID, ...toContext(input.input) })
      running = { ...running, status: "completed", completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      await options.store.update(running.childSessionID, running)
      await publishLifecycle("subagent.completed", running, input.input)
    } catch (error) {
      const failureCode = error instanceof NexumSubagentError ? error.code : error instanceof Error ? error.name : "unknown"
      running = { ...running, status: "failed", failureCode, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      await options.store.update(running.childSessionID, running)
      await publishLifecycle("subagent.failed", running, input.input)
    }
  }

  async function recover(): Promise<readonly NexumSubagentEntry[]> {
    const candidates = (await options.runner.sessions.list())
      .map((session) => session.sessionID)
      .map((childSessionID) => options.store.get(childSessionID))
    const entries = (await Promise.all(candidates)).filter((entry): entry is NexumSubagentEntry => Boolean(entry))
    return Promise.all(entries.filter((entry) => entry.status === "starting" || entry.status === "running").map(recoverEntry))
  }

  async function recoverEntry(entry: NexumSubagentEntry): Promise<NexumSubagentEntry> {
    const attempts = entry.recoveryAttempts ?? 0
    if (attempts >= maxRecoveryAttempts) return markInactive(entry, "recovery_exhausted")
    if (!options.runner.canContinue || !(await options.runner.canContinue(entry.childSessionID)) || !options.runner.continue) {
      return markInactive(entry, "not_continuable")
    }
    const recovering: NexumSubagentEntry = {
      ...entry,
      status: "running",
      recoveryAttempts: attempts + 1,
      updatedAt: new Date().toISOString(),
    }
    await options.store.update(entry.childSessionID, recovering)
    try {
      await options.runner.continue(entry.childSessionID)
      const completed: NexumSubagentEntry = { ...recovering, status: "completed", completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      await options.store.update(entry.childSessionID, completed)
      await publishLifecycle("subagent.completed", completed, {})
      return completed
    } catch (error) {
      const failureCode = error instanceof Error ? error.name : "unknown"
      const failed: NexumSubagentEntry = { ...recovering, status: "failed", failureCode, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      await options.store.update(entry.childSessionID, failed)
      await publishLifecycle("subagent.failed", failed, {})
      return failed
    }
  }

  async function markInactive(entry: NexumSubagentEntry, failureCode: "not_continuable" | "recovery_exhausted"): Promise<NexumSubagentEntry> {
    const inactive: NexumSubagentEntry = { ...entry, status: "inactive", failureCode, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    await options.store.update(entry.childSessionID, inactive)
    await publishLifecycle("subagent.inactive", inactive, {})
    return inactive
  }

  async function publishLifecycle(type: string, entry: NexumSubagentEntry, context: NexumExecutionContext): Promise<void> {
    const sequence = await nextSequence(entry.parentSessionID)
    await options.events.publish({
      type,
      sessionID: entry.parentSessionID,
      sequence,
      runID: entry.lastRunID,
      requestId: context.requestId,
      traceId: context.traceId,
      workflowId: context.workflowId,
      data: {
        childSessionID: entry.childSessionID,
        parentSessionID: entry.parentSessionID,
        name: entry.name,
        mode: entry.mode,
        status: entry.status,
        ...(entry.taskPreview ? { taskPreview: entry.taskPreview } : {}),
        ...(entry.lastExecutionID ? { executionID: entry.lastExecutionID } : {}),
        ...(entry.failureCode ? { failureCode: entry.failureCode } : {}),
      },
    })
  }

  async function nextSequence(sessionID: string): Promise<number> {
    const current = sequences.get(sessionID) ?? await options.events.lastSequence?.(sessionID) ?? 0
    const next = current + 1
    sequences.set(sessionID, next)
    return next
  }

  return {
    spawn: (input) => activate(input, "spawn"),
    fork: (input) => activate(input, "fork"),
    prompt,
    list: (parentSessionID) => options.store.list(parentSessionID),
    get: (childSessionID) => options.store.get(childSessionID),
    async cancel(childSessionID) {
      const entry = await options.store.get(childSessionID)
      if (!entry) throw subagentError("child_not_found", "子 Session 不存在", childSessionID)
      if (isNexumSubagentTerminalStatus(entry.status)) return entry
      await options.runner.cancel(childSessionID)
      const cancelled: NexumSubagentEntry = { ...entry, status: "cancelled", completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      await options.store.update(childSessionID, cancelled)
      await publishLifecycle("subagent.cancelled", cancelled, {})
      return cancelled
    },
    recover,
  }

  function toReceipt(entry: NexumSubagentEntry, idempotent: boolean): NexumSubagentActivationReceipt {
    return {
      parentSessionID: entry.parentSessionID,
      childSessionID: entry.childSessionID,
      name: entry.name,
      mode: entry.mode,
      status: "started",
      executionID: entry.lastExecutionID ?? randomUUID(),
      idempotent,
    }
  }
}

function requirePrompt(text: string): string {
  const normalized = text.trim()
  if (!normalized || normalized.length > MAX_SUBAGENT_PROMPT_LENGTH) throw subagentError("invalid_prompt", "子代理任务不能为空或超过长度上限")
  return normalized
}

function requireName(name: string): string {
  const normalized = name.trim()
  if (!normalized) throw subagentError("invalid_prompt", "子代理名称不能为空")
  return normalized
}

function hashRequest(input: Record<string, unknown>): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(input)).digest("hex")}`
}

function toContext(input: NexumSubagentStartInput): NexumExecutionContext {
  return {
    ...(input.requestId ? { requestId: input.requestId } : {}),
    ...(input.traceId ? { traceId: input.traceId } : {}),
    ...(input.workflowId ? { workflowId: input.workflowId } : {}),
  }
}

function normalizeLimit(value: number | undefined, fallback: number): number {
  return value === undefined ? fallback : Math.max(1, Math.floor(value))
}

function subagentError(code: NexumSubagentErrorCode, message: string, childSessionID?: string): NexumSubagentError {
  return new NexumSubagentError(code, message, childSessionID)
}
