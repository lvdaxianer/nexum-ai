# 顶级 Session 与子 Session 区分设计

## 背景

一个项目目录可以拥有一个父 Session 和多个由 Agent 启动的 child Session。child 需要独立的历史、事件和执行状态，但不应该和用户创建的顶级 Session 混在左侧项目列表中。

## 决策

使用持久化的 `nexum_subagent` 父子关系区分层级。顶级列表只展示没有作为 `child_session_id` 出现在子代理目录中的 Session；child 继续留在数据库中，并通过父 Session 的子代理面板打开。

## 验收标准

1. 同一项目下的父 Session 和三个 child Session 在顶级列表中只显示父 Session。
2. child 的独立历史、事件和状态不被删除或合并。
3. 已知 child ID 仍可被查询，子代理面板仍能打开它。
4. 没有父子目录关系的普通 Session 继续显示为顶级 Session。

## 验证

使用 Server API 回归测试和真实 PostgreSQL Store 查询测试验证层级过滤，再运行受影响包类型检查和仓库级检查。
