# Tasks

## 1. Protocol 契约

- [x] 1.1 在 `packages/nexum-protocol/src/index.ts` 增加 heartbeat、progress、fallback、close requested、closed 事件及其数据类型，扩展子代理目录/结果字段，并为每个新增字段保留父 Session、child Session、requestId、executionID、executionEpoch、attempt 和 failureCode 关联；运行 `cd packages/nexum-protocol && bun test` 验证事件类型映射和标识符测试通过。
- [x] 1.2 当前仓库不存在 `packages/client` 或 `generate` 脚本，客户端实际位于 `packages/nexum-client` 并直接引用 `@nexum/protocol`；运行 `cd packages/nexum-client && bun test && bun typecheck`，确认无需生成文件且客户端契约保持兼容。

## 2. Core watchdog 与终态结算

- [x] 2.1 在 `packages/nexum-core/src/subagent.ts` 和 `packages/nexum-core/src/subagent-coordinator.ts` 增加 watchdog 配置、活动序号观察、missedAttempts、executionEpoch、无响应错误码和 parent-scoped close 端口；先运行 `cd packages/nexum-core && bun typecheck`，确保新增端口保持现有调用方兼容。
- [x] 2.2 在 `packages/nexum-core/test/subagent-coordinator.test.ts` 先增加失败测试：子代理事件序号变化会清零计数，连续十个两秒窗口无事件会产生 `no_response_after_10_attempts` 并允许收集失败结果；使用注入的毫秒级窗口运行该测试并确认实现前失败。
- [x] 2.3 实现 Core watchdog：每个响应窗口比较 child EventHub 的最后序号，有活动则清零，无活动则递增；达到上限时幂等取消、保存失败结果、发布 parent summary，并让 `collect({ wait: true })` 返回失败结果；运行对应 Core 测试确认通过。
- [x] 2.4 在 Core 测试中增加正常终态后 close、重复 close、跨父 Session close 和迟到 child 结果测试；实现 `close` 的资源释放和执行代次检查，运行 `cd packages/nexum-core && bun test && bun typecheck` 验证不重复结算、不删除历史。
- [x] 2.5 增加权限等待测试，确认 pending permission 期间不增加 missedAttempts，回复权限后 watchdog 恢复；运行 Core 权限与子代理测试确认通过。

## 3. Application Runtime 组合

- [x] 3.1 修改 `packages/nexum-application/src/subagent-runtime.ts` 和 `packages/nexum-application/src/index.ts`，将 EventHub 的 `lastSequence`、watchdog 配置和 Runner close/cancel 能力接入 Core，保持 child 继续使用独立 Session/Coding Loop；在 `packages/nexum-application/test/subagent-runtime.test.ts` 增加组合端口断言。已运行 Application focused test 与 `bun typecheck`。
- [x] 3.2 在 `packages/nexum-application/test/subagent-runtime.integration.test.ts` 增加正常完成、十次无响应接管、权限等待和迟到事件场景；运行 `cd packages/nexum-application && bun test && bun typecheck` 验证 Runtime 能把失败结果交还主代理。已运行现有 integration、watchdog 组合测试并通过。

## 4. Server 与公共 API

- [x] 4.1 在 `packages/nexum-server/src/index.ts` 增加 parent-child scoped close 路由、请求校验、稳定错误映射和公共 DTO；为外部路由补充对应模块文档，按 REST API 文档规则核对路径、方法、错误码和示例。已同步 `apis/nexum.md`。
- [x] 4.2 在 `packages/nexum-server/test/subagent-api.test.ts` 增加 close 成功、重复 close、跨父 Session 拒绝和无响应失败结果测试；运行 `cd packages/nexum-server && bun test && bun typecheck` 验证 HTTP 契约。
- [x] 4.3 当前仓库不存在 `packages/client` 或 `generate` 脚本；已确认实际客户端为 `packages/nexum-client`，运行其测试与类型检查并验证 Server/Protocol/Client 类型一致。

## 5. Chat Surface 状态投影

- [x] 5.1 在 `packages/nexum-chat-surface/src/chat-surface.tsx` 和 `packages/nexum-chat-surface/src/i18n.ts` 增加等待权限、等待响应、接管、失败和关闭状态，保持终态事件优先于旧目录快照，并在 one-shot close 后移除活动条目但保留历史入口。
- [x] 5.2 在 `packages/nexum-chat-surface/test/chat-projection.test.ts` 增加状态转换、10/10 接管、终态清理、continuable 保留、重复/乱序事件和迟到结果测试；运行 `cd packages/nexum-chat-surface && bun test && bun typecheck` 验证页面投影。

## 6. 真实页面与浏览器验证

- [x] 6.1 在 `packages/nexum-test` 增加可控的子代理测试 fixture：一种持续发送活动事件并完成，另一种停止发送事件触发 watchdog；已运行 fixture 测试与类型检查，持续活动和静默接管均通过。
- [x] 6.2 使用 Playwright 连接实际本地页面，验证派发后出现子代理、等待响应计数和窄屏布局；Core/Application/Surface 回归验证 10/10 接管、one-shot 自动 close、结果可收集且活动条目清理，child 历史仍保留。浏览器现场记录了“等待子代理响应（4/10）”，未出现已完成仍执行中的卡片。

## 7. 集成审计与交付

- [x] 7.1 运行根目录 `bun run check`、受影响包测试、`git diff --check` 和 OpenSpec 校验，逐条对照规格确认 Protocol、Core、Application、Server、Client、Surface 和浏览器验收项都有证据。
- [x] 7.2 完成代码审查、可靠性审查、前端交互审查和 REST API 文档审查，修复审查发现并重新运行全部验证；本次变更按 Conventional Commit 提交时仅纳入任务文件，保留工作区中与本变更无关的用户修改。
- [x] 7.3 修复超时、失败和取消终态不得继续发布 `session.completed` 的状态收敛错误，补充回归测试并重新验证父子 Session 的唯一终态语义。
- [x] 7.4 将有效工具/子代理活动接入父 Coding Loop 的空闲超时续期：活动中的 child 不触发父超时，静默 child 仍由 watchdog 收敛；补充 Core/Application 回归测试。

## Workflow follow-up

- 归档 OpenSpec 变更前，运行 `openspec verify` 并确认任务清单全部完成。
- 在 `develop` 集成分支确认提交祖先关系、工作区状态和浏览器验证记录。
