# Design

## Context

目标模式是 Session 级运行状态，不是全局权限策略。权限 Broker 只在策略结果为 `ask` 且目标模式开启时自动返回 `allow`；已有 `deny` 结果在更早的策略判定阶段保留。这样可以跳过交互等待，又不会把目标模式变成永久的全局授权规则。

## Architecture

- `SessionRecord` 增加 `goalMode?: boolean` 兼容字段；新建 Session 明确写入 `false`，读取旧数据时按 `false` 归一化。
- `NexumSessionService` 增加 `setGoalMode(sessionID, enabled)`，复用 Session 串行写入和时间戳规则；运行中的 Session 允许切换目标模式，切换不改变 Agent mode 或生命周期状态。
- Permission Broker 通过 Session 级查询能力判断目标模式。目标模式只影响当前请求的 Session ID，不修改持久化 Permission Policy。
- Subagent Coordinator 创建 child Session 时从 parent 快照读取并传入目标模式；已有 child Session 不因父 Session 后续切换而变化。
- Server/Protocol/Client 暴露 Session 目标模式字段和切换操作；ChatSurface 使用受控的异步操作显示复选框。

## Data Flow

1. 用户在 ChatSurface 切换目标模式。
2. Client 调用 Session 级目标模式更新接口。
3. Server 调用 Session Service 串行保存并返回完整 Session 快照。
4. ChatSurface 仅在成功响应后更新勾选状态；失败时保留旧状态并显示可重试错误。
5. 工具请求进入 Permission Broker 后，先执行既有策略判定；结果为 `ask` 时查询请求 Session 的目标模式，开启则直接返回 `allow`。
6. 子 Agent 创建时复制父 Session 的目标模式快照，后续权限请求按 child Session 自身状态处理。

## Error Handling

- 未知 Session、非法请求体和持久化失败使用现有稳定 Session 错误映射。
- 目标模式切换不绕过运行状态或 Session 串行写入约束。
- 目标模式自动允许不创建 pending permission，因此页面不会出现虚假的确认记录。
- 明确 `deny` 策略、Plan 模式工具限制和 Host 安全边界仍优先于目标模式。

## Testing

- Core Session：默认值、旧记录归一化、切换持久化、状态字段不丢失。
- Permission：目标模式自动放行 `ask`、明确 `deny` 仍拒绝、关闭后恢复 pending 行为。
- Subagent：创建时继承，父 Session 后续切换不修改既有 child。
- Protocol/Server/Client：字段传输、切换成功/失败和错误映射。
- ChatSurface：复选框状态、忙碌禁用、成功更新、失败恢复和可访问名称。
- README：检查目标模式说明包含默认值、Session 范围、继承和安全边界。
