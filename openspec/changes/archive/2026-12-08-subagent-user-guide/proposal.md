# Proposal: 补充面向用户的 Subagent 使用指南

## Why

仓库已经实现了 Subagent Runtime、自然语言委派所需的模型工具和 ChatSurface 展示，但根 README 没有告诉最终用户如何理解和使用这项能力。现有模块文档也分别描述了 Runtime 和 UI，缺少一条从自然语言请求到子代理执行结果的完整使用路径。

## What Changes

- 在中英文根 README 增加 Subagent 用户指南。
- 明确自然语言请求由主 Agent 理解后通过 `subagent` 或 `subagent_fork` Tool 委派，不需要 `@subagent` 特殊语法。
- 说明独立子代理、基于当前上下文 fork、完成结果收集和 UI 观察方式。
- 统一 Application、ChatSurface 和中文模块文档中的 Subagent 行为描述，明确点击后查看完整只读交互过程。

## Non-Goals

- 不新增 Subagent API、Tool 或自然语言意图路由实现。
- 不改变现有 Runtime、协议、事件和 ChatSurface 行为。

## Acceptance Criteria

- 最终用户可以从根 README 找到 Subagent 说明和自然语言示例。
- 文档明确说明 Subagent Runtime 未配置时不会被唤起。
- 中英文 README 和模块文档对 `subagent`、`subagent_fork`、UI 展示语义一致。
- 文档不把 `@subagent` 描述为当前支持的特殊指令。
