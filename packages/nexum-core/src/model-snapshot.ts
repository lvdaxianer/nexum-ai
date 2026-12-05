/** Nexum Chat Runtime 的 Session 模型配置快照领域端口。 */

import type { NexumModelCapability } from "./model.js"

/** 固定在 Session 上的安全模型配置身份，不包含任何模型凭据。 */
export interface NexumModelSnapshot {
  readonly modelID: string
  readonly kind: "llm" | "multimodal"
  readonly capabilities: readonly NexumModelCapability[]
  readonly configDigest: string
}

/** 模型快照解析端口；执行阶段必须按快照解析，不得静默回退到新默认模型。 */
export interface NexumModelSnapshotPort {
  readonly capture: (modelID?: string) => Promise<NexumModelSnapshot | undefined>
  readonly resolve: (snapshot: NexumModelSnapshot) => Promise<{ readonly available: boolean; readonly credential?: string }>
}
