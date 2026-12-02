# Chat surface 流式更新与滚动调度实施计划

> **执行说明：** 按 `development-workflow` 的 bounded implementation task 执行；实现、验证与审查完成后提交单个原子 commit。

## 目标

降低 `@nexum/chat-surface` 在高频流式输出期间的重复状态更新、DOM 更新和布局读取，同时保持现有的事件顺序、对象引用复用、Session 生命周期和自动跟随滚动语义。

## 实施步骤

1. 在 `packages/nexum-chat-surface/src/chat-surface.tsx` 增加可注入调度器与可取消帧批处理器。
   - 浏览器优先使用 `requestAnimationFrame`。
   - 不可用时回退到可取消语义的微任务调度。
   - `clear()` 必须清除待处理项目和已排队回调。
2. 将 Session 事件投影改为每帧批量提交。
   - 保留到达顺序。
   - 在 flush 时重新校验 Session 生命周期，丢弃旧 Session 的排队事件。
   - 保持现有 `projectChatEvent` 的去重、排序和对象引用复用逻辑。
3. 将聊天区域和思考区域的自动滚动请求合并到同一帧。
   - 只在仍处于跟随底部状态时执行。
   - Session 切换、组件销毁或关闭思考区时取消排队请求。
4. 在 `packages/nexum-chat-surface/test/chat-projection.test.ts` 添加调度器行为测试，覆盖同帧顺序和 Session teardown 失效。
5. 验证包测试、typecheck、仓库级 `bun run check`、发布构建/consumer 检查，并审查 diff 只包含本任务文件。

## 受影响文件

- `packages/nexum-chat-surface/src/chat-surface.tsx`
- `packages/nexum-chat-surface/test/chat-projection.test.ts`
- `docs/superpowers/specs/2026-12-02-chat-surface-render-scheduling-design.md`
- `openspec/changes/chat-surface-render-scheduling/`

## 验收标准

- 同一帧内的多个流式事件只触发一次批量状态提交，且事件顺序不变。
- Session 切换或组件销毁后，旧生命周期的排队更新不会落入新 UI。
- 聊天和思考自动滚动在同一帧内合并，关闭跟随或销毁时不再执行。
- 原有包测试通过，新增测试通过，typecheck 和仓库级检查通过。
- 不修改公开 Protocol/Server HttpApi，不需要生成 SDK 文件。
