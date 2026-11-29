# Proposal

## Why

当前 ChatSurface 和 Core 都通过扫描 Prompt 文本中的 `@xxx` 判断 Skill，导致说明文字中的 `@skill` 也被高亮、激活并触发权限流程。本仓库 `dev` 分支已经采用结构化 Skill mention，因此需要让嵌入式 ChatSurface 与服务端沿用同一语义。

## What Changes

- ChatSurface 只把用户从候选列表中选择的 Skill 记录为结构化 mention。
- 普通手动输入的 `@skill` 保持为纯文本，不激活 Skill、不显示 Skill 标签。
- ChatSurface、Surface Adapter、Client、Protocol、Server 和 Core 传递结构化 Skill ID、名称及文本范围。
- Core 移除默认的文本正则 Skill 解析，改为校验调用方明确传入的 Skill。
- canonical 用户消息保存已选择的 Skill 元数据，历史恢复时不再从文本反推 Skill。
- 显式 Skill 激活接口改为直接传递 Skill ID，不再通过拼接 `@skill` 文本触发解析。
- 更新测试和 README，明确“候选列表选择才算 Skill mention”的使用规则。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: Skill 自动补全和提交必须区分结构化选择与普通 `@skill` 文本。
- `headless-skill-invocation`: Skill 激活必须只处理调用方明确传入的结构化 mention。
- `headless-session-history`: 用户消息历史需要保留已选择 Skill 的元数据，但不得保存 Skill 原文。

## Impact

- 影响 `packages/nexum-chat-surface`、`packages/nexum-surface-adapter`、`packages/nexum-client`、`packages/nexum-protocol`、`packages/nexum-server` 和 `packages/nexum-core`。
- Prompt HTTP 请求和 Core Coding Loop 输入增加结构化 `skills` 字段。
- 依赖文本正则隐式激活 Skill 的旧调用方需要改为显式传入 Skill；默认协议不再从普通文本推断 Skill。
- 不改变 Skill Registry、权限动作和 Skill 指令临时注入边界。
