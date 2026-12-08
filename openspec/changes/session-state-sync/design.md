# Design

## Context

当前 Coding Loop 只在正常完成路径调用子代理收敛；timeout、取消和普通失败路径直接发布父终态并结束执行。子代理协调器已有 `closeChildren` 能力，但没有被所有父终态路径统一调用。

ChatSurface 已能在事件序号 gap 时读取 state/messages 快照，但恢复失败分支把同步错误写入业务 `failed` 状态。现有历史错误区域已经提供人工 retry 入口，因此可以复用该入口重建快照，而不需要增加新的 HTTP API。

## Goals / Non-Goals

**Goals:**

- 让父 Session 的所有终态路径都先收敛直接子代理。
- 让子代理终态、父 Session 状态、事件和目录查询保持可观察的一致性。
- 让 ChatSurface 把业务终态与传输同步错误分离，并能通过快照重建后继续订阅。
- 保证恢复和清理幂等，不重复发送 Prompt 或执行已经完成的工具。

**Non-Goals:**

- 不新增 Session 状态枚举，不引入“部分完成”状态。
- 不改变公开 HTTP 路由、Protocol 事件结构或生成客户端。
- 不把子代理失败自动升级为父 Session 失败；本变更只处理父终态导致的子代理清理。
- 不增加无限自动重试或跨进程集群所有权。

## Decisions

### 1. 在 Core 终态边界统一清理子代理

在 Coding Loop 的取消、timeout 和普通失败分支中，在发布父终态事件及持久化父状态前调用已有的 `beforeTerminal` hook。正常完成路径继续使用同一 hook。这样父终态的可观察顺序固定为：停止子代理 → 发布子代理 settled 摘要 → 发布父终态 → 持久化执行结算。

备选方案是只在 Application wrapper 的 `finally` 中清理。该方案无法保证父终态事件发布前子代理已收敛，页面可能先看到父失败再看到子代理仍运行，因此不采用。

### 2. 复用协调器的幂等关闭语义

继续由 `closeChildren` 负责取消活动 child、保留已终态 child 并关闭目录项。对已终态 child 不重复取消、不重放 Prompt；重复调用只读取现有状态并返回。父 timeout/failed 使用安全的父终态原因，不暴露原始异常或内部路径。

协调器会暂存正在收敛 child 的父终态原因；若 child runner 在取消请求之后才返回或抛错，late result 仍按该原因结算，不能把已取消 child 改写成 completed 或普通 failed。

备选方案是从父 Session 事件中推导 child 状态。该方案无法可靠停止真实执行，也无法处理运行中的 Permission，因此不采用。

### 3. 用 state/messages 快照作为客户端权威同步源

ChatSurface gap 恢复继续调用 state 和 messages，并额外刷新 pending interactions 与子代理目录。恢复成功后设置快照游标、清理已见事件集合、重建可见消息，并从高水位重新订阅。

恢复失败只更新可重试的同步错误，不调用 `onSessionStatusChange`，也不改写当前业务 status。用户点击已有 retry 按钮后重新初始化当前 Session，重新读取快照并重置本轮 recovery guard。

备选方案是继续依赖 SSE 重放直到收到终态。事件历史可能已过期，且会把传输失败和业务失败混淆，因此不采用。

### 4. 保持有限恢复，不自动形成 gap 循环

单个连接生命周期仍最多执行一次 gap recovery；失败后停止该连接并显示 retry。显式 retry 会开启新的生命周期，既能恢复临时网络错误，又不会在错误状态下无限建立 SSE 连接。

## Risks / Trade-offs

- [子代理取消可能晚于父 timeout] → 终态事件发布前等待协调器完成有限的 cancel/settle 流程，协调器内部吞掉单个 child 的取消异常并继续收敛其他 child。
- [已有页面仍保留旧的运行中视觉条目] → 快照重建时清除 thinking/loading transient 项，并以 state 的 terminal status 重建交互控件。
- [快照读取瞬间继续产生事件] → 以 messages/state 返回的最高 sequence 作为游标，重新订阅后按 sequence 和 eventID 去重。
- [同步失败期间用户误以为任务失败] → 文案明确标注“状态同步失败”，保留最后真实业务状态，并提供显式 retry。

## Migration Plan

1. 先部署 Core 的父终态子代理收敛逻辑和回归测试。
2. 再部署 ChatSurface 的同步错误分离、快照刷新和回归测试。
3. 已经处于父失败、子运行的旧数据不自动篡改；用户重新加载或触发 retry 时读取当前目录状态，后续新的父终态按新规则收敛。
4. 回滚时可分别回滚客户端和 Core；不需要数据库迁移或协议版本变更。
