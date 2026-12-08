# 目标模式 T1 审计

## 范围

- OpenSpec：`goal-mode-auto-approval`，T1 Core Session、Permission Broker、Subagent Coordinator。
- 直接执行原因：三个模块共享 Core 领域接口，拆分实现会增加接口漂移和权限优先级风险。
- 不包含：Protocol、Server、Client、ChatSurface 和 README；这些属于后续任务。

## 验证证据

- RED：首次 focused test 在依赖初始化后失败 5 项，失败分别对应缺少 `goalMode` 默认字段、Session setter、权限自动放行和 child 继承。
- GREEN：`packages/nexum-core` focused test 为 50 pass、0 fail。
- Core 全量测试：260 pass、0 fail。
- Core typecheck：`bun typecheck` 通过。
- `git diff --check`：通过。
- OpenSpec：`openspec validate goal-mode-auto-approval --strict` 通过。

## 一致性审查

- Session 新建和旧记录归一化均默认关闭目标模式。
- Session setter 使用既有按 Session 串行队列，写入包含单调更新时间戳。
- Permission Broker 只在策略结果为 `ask` 时查询目标模式；`deny`、Plan 限制和 Host 边界不被绕过。
- 子 Agent 只在创建时复制父 Session 快照，后续父子状态独立。
- 测试覆盖默认值、持久化切换、旧记录兼容、自动放行、明确拒绝和继承。

## Code Review 结果

- 必须修复：无。
- 应该修复：无。
- 可优化：无阻断项；后续 Protocol/UI 任务需要继续保持失败恢复和 Session 级范围。

## 领域审计

- Backend reliability：Session 写入复用现有串行并发保护；目标模式不写入永久全局权限策略；明确拒绝保持 fail-closed；错误沿用稳定 `session_not_found`。
- Logging boundaries：本任务未新增或修改生产日志，不适用。
- Frontend interaction：本任务未修改 UI，不适用。
