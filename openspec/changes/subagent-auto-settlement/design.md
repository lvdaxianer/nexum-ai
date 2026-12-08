# Design

## Context

See `proposal.md` and the three delta specifications for the externally observable behavior. 当前 Event Hub 将 sequence 分配与 `publish` 分开，子代理协调器还维护自己的父 Session sequence；当前父运行包装器在每次父运行结束后都会关闭 child。`subagent_collect` 目前是模型侧获取 child 结果的主要路径，Coding Loop 已支持从 canonical message history 继续执行。

## Goals / Non-Goals

**Goals:**

- 让同一 Session 的所有事件经过唯一的有序追加边界。
- 让 child 终态结果先持久化，再以幂等通知推动父 Session 的后续执行。
- 保留 `subagent_collect` 作为持久化结果读取和恢复兜底。
- 在正常父运行结束后保留后台 child；在父失败、取消或超时时收敛 child。
- 让 gap 恢复重建消息、运行终态和子代理目录，而不是只清理前端 loading。

**Non-Goals:**

- 不改变现有 HTTP 路径、认证和子代理权限模型。
- 不把 child 的完整 reasoning、工具输入或原始异常复制到父 Session。
- 不实现跨进程的分布式 Session ownership；事件和执行 claim 仍是本地运行时能力。
- 不把所有后台 child 强制合并到同一个父模型 step；父通知通过新的可继续执行边界进入。

## Decisions

### 1. 使用统一的 Session event append 边界

在 Core 的事件端口增加内部可选的 `append` 能力，由 Event Hub 在一个串行临界区内完成 sequence 分配、持久化和广播。Core Coding Loop 与 Subagent Coordinator 优先使用 `append`；旧的只提供 `publish`/`nextSequence` 的测试端口保留兼容回退。

选择这个方案，是因为仅把两个调用方改成共享 `nextSequence` 仍然无法保证“分配顺序”和“publish 完成顺序”一致。把广播放在持久化之后，可以让重连回放成为事实来源。

替代方案是只在 coordinator 内增加锁，未采用，因为主运行循环和其他工具事件仍然可以绕过该锁。

### 2. 使用 canonical user message 作为父 Agent 的 settlement 输入

child 结果持久化后，Coordinator 生成有限的 runtime settlement 文本，追加到父 Session canonical history，并使用稳定的 notification source identity 做幂等判断。通知只包含 child 标识、result 标识、终态、摘要和安全错误码。

父 Session 正在运行时不直接并发写入其 history；Coordinator 先保留已持久化 child 结果，待父运行结束后再追加。父正常结束后通过 `continue` 从该通知继续，父失败、取消或超时则不继续。

替代方案是只发布 `subagent.result.ready` 事件，未采用，因为事件只能更新 UI，不能保证模型上下文看到结果。替代方案是让模型始终调用 `collect`，未采用，因为它会把运行时可靠性依赖到模型是否记得调用工具。

### 3. 保留 collect，但让它和自动通知共享同一个持久化结果

`collect` 不执行通知消费逻辑之外的 child 操作；它只读取已保存的 `NexumSubagentResult`，运行中的 child 才等待结果 waiter。自动通知和 collect 通过 child execution/result identity 幂等，任何一个先发生都不能导致第二次 child execution。

### 4. 正常父完成与异常父终态采用不同 child 策略

父运行正常完成时，后台 child 保持 active，后续 child 终态可以重新启动父 Session 的 continuation。父运行 failed、cancelled 或 timeout 时，保留现有 close-children 语义，取消并结算 active child，防止异常父 Session 被意外重新唤醒。

这个决策解决了“父 Agent 结束后 child 已被取消，永远没有结果通知”的生命周期矛盾，同时保留用户主动停止和运行失败的安全边界。

### 5. Gap 恢复以权威快照收敛，而不是继续猜测增量

客户端第一次发现 gap 时调用现有恢复端口，使用 state/messages 重建当前 Session、父运行和子代理投影；恢复结果携带最新 sequence 和 terminal 标志。恢复无法确认终态时展示恢复中并继续有限重连，不把未知状态映射成永久 running 或 completed。

## Risks / Trade-offs

- [父 Session 正常结束后可能存在后台 child] → 子代理目录继续展示 active，只有 child 终态或用户明确停止才收敛；UI 必须区分父 run 已完成和 child 仍运行。
- [父通知追加与 continuation 启动跨越多个持久化边界] → 使用稳定 notification identity、父级 admission 串行化和 execution identity 做幂等；启动失败时保留 pending 状态，恢复时重新尝试。
- [事件 append 改变旧测试端口契约] → 将 append 设计为可选能力，旧 sink 走兼容路径；生产 Event Hub 和真实组合路径必须走统一追加。
- [用户消息历史包含 runtime 通知] → 增加明确的 runtime source 标记；Server 脱敏后由 Chat Surface 以 settled notice 展示，不把它伪装成用户输入。
- [gap 恢复会重建较多状态] → 只在检测到序号断裂时触发，正常连续事件仍保持增量处理；恢复流程必须有测试覆盖重复终态和重复工具结果。

## Migration Plan

1. 先添加事件 append、父通知和恢复的失败测试，确认当前实现能稳定重现 sequence collision、乱序和缺少父结果的行为。
2. 实现统一 Event Hub append，并让 Core 与 Coordinator 使用它；通过 Core/Application focused tests 后再继续。
3. 实现 child settlement delivery、父正常完成后的 continuation 和 collect 幂等兜底。
4. 调整 Application 的父终态包装器、工具描述和 Server/Chat Surface 的 runtime notice 展示。
5. 完成客户端 gap 恢复、状态投影和集成测试，再运行包级测试与根目录 `bun run check`。
6. 若回滚，只需停止自动父 continuation 并恢复“父终态关闭 child”的旧策略；事件 append 和 collect 持久化结果格式保持向后兼容。
