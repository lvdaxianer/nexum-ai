# Design

## Context

当前 Core 子代理协调器已经负责创建 child Session、保存父子目录、异步执行、收集结果、取消和权限转发。父子事件由同一个 EventHub 按 Session 分开保存，`lastSequence(sessionID)` 可以判断某个 Session 自上次检查后是否产生了新事件。现有 `collect({ wait: true })` 只等待最终结果，没有有限的无响应边界；Server 也只有 cancel，没有父代理完成后的 close 语义。相关行为契约见本变更的 `specs/subagent-runtime/spec.md`。

实现必须保持 Schema → Core/Protocol → Server 的依赖方向；Client 只消费 Schema/Protocol；child 的完整事件流继续留在 child Session，不复制到父消息流。

## Goals / Non-Goals

**Goals:**

- 在 Core 统一实现 2 秒响应窗口、10 次无响应接管和终态结果收集。
- 使用事件序号作为保活依据，让模型思考、工具、输出、权限和其他 Session 事件都能证明 child 仍然存活。
- 让 close 操作幂等、父代理隔离、可恢复，并保留 child 的持久化历史。
- 让 Protocol、Server、Client 和 Chat Surface 对同一套生命周期状态使用一致的字段和事件。
- 通过真实 `packages/nexum-test` 浏览器验证正常完成、权限等待、无响应接管和终态清理。

**Non-Goals:**

- 不删除 child Session、消息、事件或最终结果。
- 不把 child 的 reasoning、工具原文或完整 transcript 写入父 Session。
- 不引入跨进程分布式锁或 exactly-once 执行保证；当前 Runtime 仍是本地 Session 协调器。
- 不改变 parent Session 的模型循环；超时只通过稳定的子代理失败结果让下一步主代理处理。

## Decisions

### 1. 用 child Session 的事件序号判断活跃度

watchdog 每 2 秒读取 `events.lastSequence(childSessionID)`。序号发生变化就把 child 的 `lastEventAt` 更新为当前时间并将 `missedAttempts` 清零；没有变化才增加一次 missed attempt。这样不需要把 child 事件内容跨层复制给 Core，也能覆盖模型思考、工具调用、输出和权限事件。

候选方案是让 Runner 为每个事件增加回调。该方案会把 Coding Loop 的实现细节耦合到子代理协调器，并且要求所有 Runner 都实现回调；使用已有 EventHub 序号可以复用持久化事件和断线恢复语义。

默认配置为 `responseWindowMs = 2000`、`maxMissedAttempts = 10`，两者都允许测试和嵌入式 Runtime 覆盖。生产默认总无响应窗口为 20 秒，但只要 child 有事件就不会触发。

### 2. 权限等待暂停 watchdog

Coordinator 在收到 `PermissionBroker.observe` 的 child 请求时记录 pending permission ID，在 `replyPermission` 成功后清除。存在 pending permission 时，watchdog 不累计 missed attempts，并向父 Session 发布等待权限状态。这样用户未及时点击权限时不会被误判为子代理失联。

### 3. 用执行代次隔离迟到结果

目录项和公共事件携带 `executionEpoch`。正常执行从 1 开始；watchdog 触发 fallback 后先持久化失败结果，再递增 parent 侧接管代次。迟到 child 事件仍可由 child EventHub 保存，但结果收集和父代理投影只接受当前执行代次，避免迟到 child 覆盖主代理接管结果。

Coordinator 的终态写入继续使用已有的 `lastExecutionID` 和终态检查，保证正常完成、超时取消和 Runner 迟到返回之间只有一次有效结算。

### 4. close 是运行资源操作，不是数据删除

新增 parent-scoped `close` 操作。它首先校验 parent-child 关系；运行中调用 Runner 的取消/关闭端口，终态 child 只记录关闭时间和关闭事件；重复调用直接返回同一成功语义。Store 不执行删除，child 仍可通过 detail、result 和历史事件读取。

候选方案是直接删除目录和 Session。该方案会破坏审计、恢复和用户查看完整会话的能力，与“活动面板清理”和“历史保留”的要求冲突，因此不采用。

### 5. Parent API 只传安全摘要，Child API 保持完整观察

新增事件只携带 ID、状态、尝试次数、最后活动时间、失败码和结果 ID等安全摘要。页面继续通过 child Session 订阅查看实时细节；父 Session 只消费生命周期摘要。Server 增加 `POST .../subagents/:child/close`，并在 `packages/client` 重新生成调用契约。

### 6. UI 用终态投影和活动目录分离

Chat Surface 保留父消息中的 settled receipt 和可继续 child 的历史入口；活动目录只保留 starting、running、等待权限、等待响应和 fallback。一次性 child 收到 close 后移出活动目录，continuable child 的终态入口仍可留在恢复列表。目录刷新与实时事件合并时继续使用较新 `updatedAt` 优先，防止旧快照覆盖新终态。

### 7. 有效活动续期父任务的空闲边界

父 Coding Loop 的总运行边界不能把正在等待有效 child 活动的 `subagent_collect` 误判为父任务卡住。工具活动通过已有 `ToolRequest.onActivity` 续期当前运行边界；子代理收集器只在 child 的真实事件时间推进或权限等待时调用该回调。child 没有真实活动时不续期，仍由 child watchdog 负责在有限窗口后失败并把结果交还父 Agent。

## Risks / Trade-offs

- [EventHub 暂时不可读] → watchdog 将没有新序号视为无活动；生产 Runtime 使用持久化 EventHub，测试通过可注入时钟和序号端口覆盖。
- [模型在 2 秒窗口内没有输出] → Coding Loop 已有思考心跳；任意后续 Session 事件都会清零 missed attempts。只有连续 20 秒完全没有事件才接管。
- [取消与正常完成竞态] → 以 `lastExecutionID`、终态状态和 Store 更新顺序做幂等结算，后到的 Runner 结果不得二次发布终态。
- [页面收到旧目录快照] → 目录刷新通过 `updatedAt` 与实时投影合并，且 one-shot 终态从活动目录过滤。
- [新增公共事件不被旧 Client 识别] → Client 对未知事件保持忽略，生成契约后同时更新 Protocol 事件映射和 Surface 测试。

## Migration Plan

1. 先发布兼容的 Protocol/Client 字段和事件；旧 Client 继续消费已有 started/completed/failed 事件。
2. 发布 Core watchdog、close 和 Server 路由；默认值保持 2 秒 × 10 次，嵌入式调用方可暂时关闭或覆盖测试参数。
3. 发布 Chat Surface 状态投影和活动目录清理。
4. 观察真实浏览器链路与事件日志；如需回滚，关闭 watchdog 配置并保留已有 cancel/result API，不删除持久化目录。
