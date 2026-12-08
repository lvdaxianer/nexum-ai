# 目标模式自动通过权限确认设计

## 背景

Coding Task 执行期间，主 Agent 或子 Agent 可能因为工具权限请求暂停。用户需要一个明确的 Session 级“目标模式”，开启后让本次任务连续执行，同时保持普通 Session 的逐次审批行为。

## 设计结论

- 目标模式是 Session 字段，默认关闭，不作为全局默认设置。
- 开启后只自动通过权限策略结果为 `ask` 的请求；明确 `deny`、Plan 模式限制和 Host 安全边界仍然有效。
- 子 Agent 创建时复制父 Session 的目标模式，既有子 Agent 后续独立运行。
- ChatSurface 在 Composer 底部提供复选框，并在异步切换期间禁用重复操作。
- README 记录用户可见行为、Session 范围、subagent 继承和安全边界。

## 验收标准

1. 新建 Session 返回 `goalMode: false`，旧数据缺失字段时也按 false 处理。
2. 目标模式下主 Agent 与继承的 subagent 不创建待确认权限请求。
3. 关闭目标模式后恢复现有策略行为，明确 deny 仍拒绝。
4. 刷新或重启后当前 Session 状态保持，新建 Session 不受影响。
5. UI 切换失败时保留旧状态并提供重试提示。
6. README 说明目标模式的完整行为。

## 实现范围

实现按 OpenSpec `goal-mode-auto-approval` 分为 Core、公共传输、UI/文档和集成验证四个任务，依赖顺序执行。
