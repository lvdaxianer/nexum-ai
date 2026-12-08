# Tasks

## 1. Runtime timeout recovery and Hermes-style settlement

- [x] 1.1 在 Core 增加工具超时恢复 RED 测试：超时结果可见、晚到结果不覆盖、下一模型步骤仍能完成；增加整体 timeout 不关闭 child 的测试。
- [x] 1.2 实现 Coding Loop 的工具 timeout 结果化，保持 cancellation/普通失败终止语义，并保证 timeout 事件只发布一次。
- [x] 1.3 修改 Application 的 timeout 编排：整体 timeout 保留可继续边界，不关闭 active child；更新父终态与 continuation 相关测试。
- [x] 1.4 在 Coordinator 增加运行中父 Session 的 durable settlement push、超时父 Session 的 blocked settlement 和 safe-boundary 唯一 continuation；增加五 child 默认并发测试并把默认容量提升到 8。
- [x] 1.5 从新模型工具目录移除 `subagent_collect`，保留 ToolPort 兼容执行；更新工具契约测试与 Hermes 式“结束当前回合等待通知”描述。
- [x] 1.6 运行 Core/Application focused tests 和 `bun run check`，完成 OpenSpec、代码审查、逐项审计与提交。
- [x] 1.7 启动隔离端口的真实 Runtime，通过页面新建空 workspace/session，运行用户提供的至少 5 子代理 Todo 负载；确认同一 Session 一次完成、无 timeout/collect 轮询/继续提示，并清理验收产生的重复 workspace。
