# Tasks

## 1. 流式与滚动调度

- [x] 1.1 在 `packages/nexum-chat-surface` 完成可取消帧批处理、流式事件与自动滚动调度，补充同帧顺序和 Session 生命周期失效测试，并通过包测试、typecheck、仓库级检查、发布构建/consumer 验证与代码审查。

## Workflow follow-up

- 通过 per-task audit 后标记任务完成并提交原子 commit。
- 将任务分支合并回 `dev-v0.0.1`；若集成 checkout 仍有用户未跟踪文件，保留文件并报告 merge gate 阻塞。
- 完成最终审计并归档 OpenSpec change。
