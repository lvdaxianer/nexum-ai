# Design: Subagent 用户文档结构

## 文档层次

1. 根 README：面向第一次接触 Nexum 的用户，说明是什么、如何用自然语言唤起、能看到什么结果。
2. Application README：说明 Runtime 开启条件、独立启动与 fork 的差异，以及父子 Session 的关系。
3. ChatSurface README 和模块文档：说明消息流 receipt、右侧 Subagent 列表、只读 transcript 抽屉和权限交互。
4. 英文镜像：保持与中文 README 相同的章节结构和示例语义。

## 用户心智模型

```text
用户自然语言请求
        ↓
主 Agent 理解是否需要委派
        ↓
模型调用 subagent / subagent_fork Tool
        ↓
Application 校验并创建 child Session
        ↓
子代理独立执行，父 Session 接收生命周期摘要
        ↓
消息流 receipt + 右侧列表 + 完整只读交互过程
```

## 关键澄清

- 当前自然语言唤起由模型的 Tool Calling 完成，Application 负责工具注册、参数校验和 Runtime 编排；文档不得声称已经存在 Subagent 专用关键词分类器。
- `subagent` 创建独立子代理；`subagent_fork` 复制当前 Session 历史后创建子代理。
- 用户不需要输入 `@subagent`，也不能把它当成 Skill mention。
- 子代理详情没有输入框，用户通过父 Agent 请求继续工作，或使用界面提供的停止/权限操作。
