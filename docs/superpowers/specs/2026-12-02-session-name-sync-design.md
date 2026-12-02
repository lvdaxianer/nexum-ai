# Session 首次自动命名与前端同步设计

## 目标

首条用户 Prompt 被接受后，后端使用当前模型生成一次 Session 展示名称；名称持久化后通过现有 SSE 事件流通知前端。显式名称或手工重命名优先，后续 Prompt 不再自动改名。

## 方案

Core 记录名称来源并提供仅默认名称可更新的原子操作。Application 用同一 ModelPort 提供一次性标题生成器。Server 在 Prompt admission 成功后异步执行生成，成功写入后发布 `session.name.updated`。ChatSurface 消费该事件并通过 typed callback 让宿主按 Session ID 增量更新列表和标题。

## 关键约束

- 自动命名失败不阻塞 Prompt，也不发布伪成功事件。
- 手工更新与异步结果竞争时，手工名称不可被覆盖。
- 事件沿用现有 Session sequence、SSE、去重和断线恢复机制。
- 标题生成只使用首条用户文本，不进入 canonical history，不进入普通聊天事件展示。
