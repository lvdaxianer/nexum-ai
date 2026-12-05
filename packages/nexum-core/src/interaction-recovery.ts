/** Nexum Chat Runtime 的 Permission/Question 重启恢复领域端口。 */

import type { NexumInteractionRecord } from "./interaction-store.js"

export type NexumInteractionRecoveryStatus = "pending" | "replied" | "cancelled" | "expired" | "recovery_required"

/** 交互恢复结果；waiter 是进程内资源，record 是可持久化事实。 */
export interface NexumInteractionRecoveryRecord extends Omit<NexumInteractionRecord, "status"> {
  readonly status: NexumInteractionRecoveryStatus
  readonly recoveryReason?: string
}

/** 交互恢复端口，负责在 Runtime 重启后重新暴露可处理的交互。 */
export interface NexumInteractionRecoveryPort {
  readonly list: (sessionID?: string) => Promise<readonly NexumInteractionRecoveryRecord[]>
  readonly get: (requestID: string) => Promise<NexumInteractionRecoveryRecord | undefined>
  readonly mark: (input: {
    readonly requestID: string
    readonly status: Exclude<NexumInteractionRecoveryStatus, "pending">
    readonly recoveryReason?: string
  }) => Promise<NexumInteractionRecoveryRecord>
}
