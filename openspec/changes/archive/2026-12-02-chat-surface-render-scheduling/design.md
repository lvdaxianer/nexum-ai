# Design

## Context

见 `proposal.md`。现有 `connectEvents` 对每个去重事件直接写入 `chatItems`，聊天区和 `ReasoningView` 又分别在响应式更新后读取滚动尺寸。实现必须兼容浏览器环境和 Bun 单元测试环境，并维持 Session 生命周期隔离。

## Goals / Non-Goals

**Goals:**

- 每个活动生命周期最多安排一个待执行聊天投影帧。
- 每个滚动目标最多安排一个待执行自动滚动帧。
- 事件按接收顺序折叠，旧生命周期的排队回调无效。
- 保留未变化 `ChatItem` 引用，继续让 Solid 复用未变化列表项。

**Non-Goals:**

- 不改变消息投影规则、排序规则、公开 props 或 Web Component 属性。
- 不重写 Markdown 渲染器，不引入虚拟化或外部调度依赖。

## Decisions

1. **使用浏览器帧调度而非固定 debounce。** `requestAnimationFrame` 与浏览器绘制节奏对齐，避免 30–50ms 固定延迟带来的额外输入延迟；在无 DOM 的测试环境使用微任务回退。
2. **在事件去重之后、投影之前排队。** sequence/eventID 仍即时确认，投影队列只包含有效事件；刷新时使用 `reduce` 按原顺序调用现有 `projectChatEvent`，不复制投影逻辑。
3. **调度器带取消函数。** Session 切换、组件 cleanup 和旧生命周期检查都能清空队列并取消帧，避免异步回调写入已失效的组件状态。
4. **滚动调度独立于消息投影。** 聊天区和思考内容各自只合并滚动请求，不把滚动策略混入消息投影函数，便于测试和后续调整。

## Risks / Trade-offs

- [Risk] 流式文字最晚延迟一个绘制帧才显示 → 使用 `requestAnimationFrame`，通常低于 16.7ms，并在测试环境保留微任务回退。
- [Risk] Session 切换时旧事件队列仍有回调 → 事件队列记录生命周期 token，flush 前再次校验，并在 cleanup 时取消帧；滚动队列在同样的生命周期边界清空，并在执行前检查跟随状态和 DOM 引用。
- [Risk] 测试环境没有 `requestAnimationFrame` → 调度器检测能力并使用 `queueMicrotask`，保证单元测试可确定执行。

## Migration Plan

无需迁移。发布新版本后，宿主无需修改调用方式；若出现异常，可回滚到上一版本，协议和公共类型保持兼容。
