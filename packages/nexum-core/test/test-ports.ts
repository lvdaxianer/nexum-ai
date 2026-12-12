import type {
  MessageStore,
  ModelMessage,
  NexumCodingLoopOptions,
  NexumPermissionBrokerOptions,
  NexumSessionServiceOptions,
  SessionStore,
} from "../src/index.ts"
import { createInMemoryMessageStore } from "../../nexum-persistence/src/message-store.ts"
import { createInMemoryPermissionPolicyStore } from "../../nexum-persistence/src/permission-policy-store.ts"
import { createInMemorySessionStore } from "../../nexum-persistence/src/session-store.ts"

const core = await import("../src/index.ts")

export function createNexumSessionService(
  options: Omit<NexumSessionServiceOptions, "store"> & { readonly store?: SessionStore } = {},
) {
  return core.createNexumSessionService({ store: options.store ?? createInMemorySessionStore(), ...options })
}

export function createNexumPermissionBroker(
  options: Omit<NexumPermissionBrokerOptions, "policyStore"> & {
    readonly policyStore?: NexumPermissionBrokerOptions["policyStore"]
  } = {},
) {
  return core.createNexumPermissionBroker({
    policyStore: options.policyStore ?? createInMemoryPermissionPolicyStore(),
    ...options,
  })
}

export function createNexumCodingLoop(options: Omit<NexumCodingLoopOptions, "messageStore"> & { readonly messageStore?: MessageStore }) {
  return core.createNexumCodingLoop({ messageStore: options.messageStore ?? createInMemoryMessageStore(), ...options })
}

/**
 * 移除仅供模型上下文使用的运行时消息，便于断言业务历史。
 *
 * @param messages - 模型请求中的消息列表
 * @returns 不含运行时临时上下文消息的消息列表
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function withoutLanguageProfile(messages: readonly ModelMessage[]): ModelMessage[] {
  return messages.filter((message) => message.role !== "system" ||
    !["runtime:language-profile", "runtime:product-context"].includes(message.sourceID ?? ""))
}
