/**
 * Nexum Plugin Hook 的版本化事件协议。
 *
 * Hook 只消费宿主已经发生的事件；Nexum 不解释 extensionContext，也不负责其中的业务统计。
 *
 * @author lvdaxianer@yeah.net
 * @date 2026-12-06
 */

/** 当前 Plugin Hook 协议版本。 */
export const NEXUM_PLUGIN_HOOK_PROTOCOL = "nexum.plugin-hook.v1" as const

/** Plugin Hook 的事件类型由宿主和 Plugin 共同约定，不绑定业务维度。 */
export type NexumPluginHookEventType = string

/** 发送给 Plugin Hook 的透明事件信封。 */
export interface NexumPluginHookEvent {
  readonly protocol: typeof NEXUM_PLUGIN_HOOK_PROTOCOL
  readonly eventID: string
  readonly eventType: NexumPluginHookEventType
  readonly occurredAt: string
  readonly sessionID: string
  readonly runID?: string
  readonly requestId?: string
  readonly traceId?: string
  readonly workflowId?: string
  readonly extensionContext: Record<string, unknown>
  readonly data?: Record<string, unknown>
}

/** 宿主向当前 Session 的 Hook 分发事件时使用的输入。 */
export type NexumPluginHookEventInput = Omit<NexumPluginHookEvent, "protocol" | "eventID" | "occurredAt" | "extensionContext"> & {
  readonly eventID?: string
  readonly occurredAt?: string
  readonly extensionContext?: Record<string, unknown>
}
