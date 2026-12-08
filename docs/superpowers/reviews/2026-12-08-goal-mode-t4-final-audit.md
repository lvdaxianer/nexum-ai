# 目标模式自动放行最终审计

日期：2026-12-08

## 交付范围

- Core：Session 持久化、兼容旧记录、串行更新、Permission Broker 的 ask 自动放行、显式 deny 保持拒绝、子代理继承。
- Protocol/Server/Client/Application：Session `goalMode` 传输、稳定 `goal-mode` 更新接口、默认 Runtime 权限接线、错误映射和 API 文档。
- ChatSurface：输入栏底部 A 方案复选框、Session 状态回显、更新忙碌态、失败回滚、可访问性和中英日文案。
- 文档：根 README、中英文根 README、ChatSurface README、Nexum API 文档和 OpenSpec 主 spec。

## 安全与可靠性结论

- 目标模式是 Session 级显式开关，不改变全局策略，也不影响新 Session 的默认值。
- 自动放行只发生在策略结果为 `ask` 时；显式 `deny`、Plan 限制和 Host/Sandbox 安全边界继续生效。
- 子 Session 只在创建时复制父 Session 的开关，后续彼此独立。
- Server 在 JSON 边界校验 `enabled`，使用稳定 400/404/405/500 错误码。
- UI 采用受控原生 checkbox；更新期间禁用，失败恢复旧值并保留可重试错误提示。

## 验证证据

- Core T1：260 个测试通过，`packages/nexum-core` typecheck 通过。
- T2：Protocol 17、Client 33、Server 119、Application 66 个测试通过；受影响包 typecheck 通过。
- T3：Surface Adapter 12、ChatSurface 91 个测试通过；受影响包 typecheck 通过。
- 根目录：`bun run check` 通过（lint + 15/15 包 typecheck）。
- 文档：`bun run verify:docs` 通过（15 个模块）。
- OpenSpec：`bunx openspec validate goal-mode-auto-approval --strict` 通过。
- 变更前后均执行 `git diff --check`，无空白错误。
- 仓库没有 `packages/client` 或 `generate` 脚本，因此公共 API 变化没有额外生成步骤可执行；维护的 Client 是 `packages/nexum-client`。

## 归档记录

- Delta spec 已同步为 `openspec/specs/goal-mode/spec.md`。
- T1、T2、T3、T4 全部完成，变更可归档。
