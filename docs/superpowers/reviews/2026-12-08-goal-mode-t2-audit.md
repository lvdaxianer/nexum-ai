# 目标模式自动放行 T2 审计

日期：2026-12-08

任务：T2 Protocol、Server、Client 传输与接口

## 范围

- Protocol 暴露 `goalMode` Session 字段和目标模式输入类型。
- Server 暴露 `PUT /api/nexum/session/{sessionID}/goal-mode`，返回稳定错误码并更新 capabilities。
- Client 暴露 `session.setGoalMode`。
- Application 默认 Permission Broker 读取 Session 目标模式。
- REST API 文档和兼容性测试。

## 行为审计

- 目标模式按 Session 持久化，默认关闭；重复设置是幂等的。
- Permission Broker 仅在既有策略结果为 `ask` 时自动返回 `allow`。
- 显式 `deny` 优先于目标模式，Plan 模式限制和 Host/Sandbox 校验仍在权限评估之前生效。
- 子 Session 继承父 Session 的目标模式（T1 已覆盖）。
- HTTP 输入在边界验证为布尔值；Session 不存在映射为 `NEXUM_SESSION_NOT_FOUND`；其他持久化失败映射为稳定 500 错误。
- Protocol 的 `goalMode` 保持可选以兼容旧 Server/客户端夹具；当前 Server 统一返回布尔值。

## 验证证据

- `packages/nexum-protocol`: `bun test`：17 pass；`bun typecheck`：通过。
- `packages/nexum-client`: `bun test`：33 pass；`bun typecheck`：通过。
- `packages/nexum-server`: `bun test`：119 pass；`bun typecheck`：通过。
- `packages/nexum-application`: `bun test`：66 pass；`bun typecheck`：通过。
- 全仓：`bun run typecheck`：15/15 包通过。
- 文档：`bun run verify:docs`：15 个模块通过。
- 格式：`git diff --check`：通过。
- 生成客户端：仓库不存在 `packages/client`，也没有 `generate` 脚本；没有可执行的生成步骤，Client 代码由 `packages/nexum-client/src/index.ts` 直接维护。

## 审计结论

未发现阻塞发布的安全、可靠性、协议一致性或文档问题。T2 可以交接给 T3。
