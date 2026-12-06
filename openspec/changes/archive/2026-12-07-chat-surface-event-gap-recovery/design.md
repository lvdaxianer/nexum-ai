# Design

## Context

参见 `proposal.md` 的 Why 与 `specs/chat-event-gap-recovery/spec.md`。当前 client 的 SSE 消费器已经支持可选 `onGap`，但 adapter 没有透传，ChatSurface 也没有提供恢复实现。SSE 服务端会先发送 `transport.connected` sequence=0，再发送业务事件；Runtime 只保留有限事件历史，因此旧游标可能直接遇到较大的业务 sequence。

## Goals / Non-Goals

**Goals:**

- 让 client、surface-adapter 和 ChatSurface 对恢复游标使用同一高水位语义。
- 恢复过程中只保留一个任务和一条 SSE 连接，并让恢复后的状态成为 UI 的权威快照。
- 让终态快照和恢复失败分别进入稳定的完成态和可重试错误态。
- 用真实的 AsyncIterable、Fetch 响应和 adapter 实现验证事件去重、游标推进及连接生命周期。

**Non-Goals:**

- 不修改 Nexum Server 的事件保留策略、SSE 路由或宿主项目业务代码。
- 不引入全局事件缓存、跨 Tab 协调或跨 Session 的恢复队列。
- 不把普通传输断线升级为无限重试；仍使用现有有界重连策略。

## Decisions

### 1. 恢复回调返回快照高水位，并由 client 重新打开 SSE

`onGap` 的返回值继续兼容 `number`，并扩展为可表达终态的恢复结果：普通 number 表示快照覆盖的最高 sequence；带 `terminal` 的结果表示快照已经是终态。client 在恢复成功后不交付触发 gap 的事件，而是以高水位重新发起 SSE。这样 sequence=111 已在 snapshot 中时不会重复应用；若高水位低于触发事件，则重连会从该高水位补取未消费事件。

替代方案是让当前 SSE 继续消费并在内存中跳过事件。该方案无法保证 server 侧从恢复游标重新定位，也无法在终态快照后自然结束，因此不采用。

### 2. adapter 只做契约透传

`ChatEventSubscription.onGap` 使用 client 的回调类型，默认 adapter 将它原样传给 client。adapter 不执行 state/messages 请求，避免把 UI 状态重建策略泄漏到协议适配层；自定义 adapter 仍可选择实现自己的恢复逻辑。

### 3. ChatSurface 以生命周期级恢复协调器保护连接

ChatSurface 在 `connectEvents` 内创建当前连接的 AbortController，并由连接协调器等待旧连接真正结束后才允许新连接开始；协调器同时保存一个主重连 timer。gap 回调先并行加载 state 与 history，完成后用 canonical history 加 pending interaction snapshot 重建消息列表，更新游标和交互状态；同一 lifecycle 的第二次 gap 直接失败，不再次请求快照。恢复代次会使 Session 切换或用户重试前启动的旧恢复任务失效，避免其晚到结果覆盖新状态。恢复到终态时标记连接终态，client 返回后不安排重连。

普通 SSE 断线只安排一个 timer，timer 触发前再次收到断线不会重复排队；切换 Session 或卸载时取消 controller、timer 和未完成恢复任务的后续 UI 写入。

### 4. 恢复失败使用稳定的可重试错误路径

gap 恢复失败不走普通断线重连分支。ChatSurface 设置 failed 状态、清除 canCancel 和 thinking/loading 标记，把错误放入现有 history error 区域并复用 retry 操作重新初始化 Session。这样用户可以主动重试，但不会由定时器反复刷新。

### 5. 测试按边界分层

- client 测试序号连续、gap 回调、恢复高水位、sequence=0、旧调用方和重连请求参数。
- surface-adapter 测试 `onGap` 参数透传且无回调调用仍可正常订阅。
- ChatSurface 测试快照替换、终态停止 thinking、恢复失败可重试以及主连接互斥；测试使用可注入的 fetch/adapter 和现有的投影函数，避免复制生产逻辑。

## Risks / Trade-offs

- [SSE 触发 gap 的事件可能已经被快照覆盖] → client 在恢复后丢弃当前 SSE 帧并从高水位重新请求，交付边界严格使用 `sequence > recoveredSequence`。
- [恢复请求期间 Session 状态再次变化] → state 的 `lastSequence` 作为唯一恢复高水位；若事件流再次出现 gap，同一 lifecycle 不再隐式重复恢复，而显示可重试错误。
- [旧自定义 adapter 不接受新字段] → `onGap` 为可选字段，ChatSurface/client 在缺少回调时保持原有 `NEXUM_EVENT_GAP` 行为。
- [普通终态流结束后仍被旧 timer 重连] → connectEvents 显式记录 terminal 结果，只有非终态断线才安排重连。

## Migration Plan

1. 先增加 client、adapter 和 ChatSurface 的 RED 测试。
2. 实现 client 游标/终态协议，再实现 adapter 透传和 ChatSurface 恢复协调。
3. 运行受影响包测试与 typecheck，再运行根目录 `bun run check`。
4. 发布时无需服务端迁移；回滚只需回退客户端包，旧调用方继续使用原有订阅契约。
