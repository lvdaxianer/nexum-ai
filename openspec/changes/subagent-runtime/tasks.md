# Tasks

## 1. Core 子代理领域与持久化契约

- [x] 1.1 在 `packages/nexum-core/src/subagent.ts` 定义 parent-child catalog、mode、status、activation receipt、summary event 和 `NexumSubagentStore`/`NexumSubagentRunner` 端口，并从 `packages/nexum-core/src/index.ts` 导出；用 Core typecheck 和类型边界测试验证 Core 不依赖 Application、Protocol 或 UI。
- [x] 1.2 在 `packages/nexum-persistence/src` 增加通用 SubagentStore persistence contract，并在 memory、file、SQLite、Postgres adapter 中实现 list/get/save/update/delete；为每个 adapter 添加 round-trip 测试，验证进程重启后 parent-child 目录和状态可恢复。
- [x] 1.3 在 `packages/nexum-core/src/subagent-coordinator.ts` 实现 create/spawn/fork、直接子目录、深度限制、状态迁移和幂等 activation；先写 `packages/nexum-core/test/subagent-coordinator.test.ts` 的失败测试，再实现并验证重复请求不创建第二个 child。
- [x] 1.4 实现 child execution claim、cancel、settled summary 和 recovery scan；在 `packages/nexum-core/test/subagent-coordinator.test.ts` 覆盖可继续历史、不可继续历史、恢复次数耗尽、父子 claim 隔离和 child 失败不污染 parent。
- [x] 1.5 为 Core 子代理状态机补齐稳定错误码、safe summary 和 trace correlation 字段；运行 `cd packages/nexum-core && bun test && bun run typecheck && bunx oxlint src test` 验证。

## 2. Application Runtime 与 Agent Tool

- [x] 2.1 在 `packages/nexum-application/src/subagent-runtime.ts` 组装 Core coordinator 与现有 Session/Message/Execution/Event ports，并实现启动恢复；添加 Application 测试验证 Runtime 只创建一个 coordinator，恢复不重复创建 child。
- [x] 2.2 在 `packages/nexum-application/src/local-tools.ts` 注册 `subagent` 和 `subagent_fork` 的定义与执行绑定；测试工具参数、权限边界、activation receipt、父 Session 校验和异步返回。
- [x] 2.3 更新 `packages/nexum-application/src/index.ts`、Runtime options 和默认 capabilities，导出子代理只读 runtime 端口；验证已有普通 Session/Fork、Tool catalog 和 loop replacement 测试不回归。
- [x] 2.4 在 `packages/nexum-application/README.md` 和 `docs/modules/nexum-application.md` 记录子代理的组合方式、Core/Protocol/Application 依赖边界和恢复语义；验证文档链接与示例命令有效。

## 3. Protocol、Server 与 Client 契约

- [x] 3.1 在 `packages/nexum-protocol/src/index.ts` 增加子代理 DTO、mode/status、错误码、catalog/detail response、prompt/cancel input 和 parent/child summary event 类型；增加 schema/type tests 验证 JSON-safe 和 caller-safe 字段。
- [x] 3.2 在 `packages/nexum-server/src/index.ts` 增加 list/detail/prompt/cancel 子代理路由，把请求映射到 Application runtime，统一映射 unknown parent、child mismatch、busy、not continuable、cancelled 和 recovery exhausted 错误；增加 route tests 验证不暴露路径、凭据和原始异常。
- [x] 3.3 在 `packages/nexum-server/src/events.ts` 与事件发布链中桥接 parent summary event 和 child lifecycle event，验证 sequence、eventID、runID、executionID、traceID 稳定且重连不重复。
- [x] 3.4 在当前仓库的手写 `packages/nexum-client` 入口增加子代理 API，增加 client tests 验证 list/detail/prompt/cancel/events 请求路径、DTO 解析和错误映射；当前没有 `packages/client` 或 `generate` 脚本，未修改生成文件。
- [x] 3.5 更新 `apis/nexum.md`、`apis/README.md` 和 Protocol 模块文档，记录 experimental endpoint、事件顺序和安全字段；运行 API 文档检查与 Protocol/Server typecheck。

## 4. ChatSurface 子代理体验

- [x] 4.1 扩展 `packages/nexum-surface-adapter/src/index.ts` 的 `ChatProtocolAdapter`，增加子代理目录、child 状态、继续和 Stop 操作；先写 adapter contract tests，再验证所有 HTTP 请求使用配置 fetcher。
- [x] 4.2 在 `packages/nexum-chat-surface/src` 增加 activation receipt、settled notice 和子代理状态投影，验证父聊天不复制 child transcript、事件按 eventID/sequence 去重且刷新后可恢复。
- [x] 4.3 新增子智能体列表/详情导航组件或同等职责模块，显示 running/completed/failed/cancelled/inactive、耗时、名称和任务描述；增加 Solid component tests 验证无子代理时隐藏、有子代理时可点击打开 child。
- [x] 4.4 为可续接 child 增加 follow-up Prompt 和 Stop，补充 busy/失败/断线/恢复耗尽状态与中英文文案；运行 `packages/nexum-chat-surface` tests、typecheck 和浏览器交互检查。

## 5. 集成验证与交付

- [x] 5.1 添加跨层 integration fixture，验证“父 Agent 调用 subagent Tool → Core 创建 child → Application 异步运行 → parent SSE 收到 settled → UI 读取 catalog 并打开 child”的完整链路。
- [x] 5.2 运行受影响包的全量测试、typecheck、oxlint 和 API generated-client 检查；修复所有回归并记录命令与结果。
- [x] 5.3 运行根目录 `bun run check`、`openspec validate subagent-runtime --strict`、`git diff --check`、secret/artifact audit 和最终代码审查；确认普通 Session/Fork、Execution recovery、ChatSurface 既有测试全部通过。

## Workflow follow-up

- 按项目 workflow 完成每个任务的 RED/GREEN、domain review、per-task audit 和 conventional commit。
- 所有任务完成后运行 OpenSpec verify，归档 `subagent-runtime` change，并验证 develop 集成分支包含最终提交。

