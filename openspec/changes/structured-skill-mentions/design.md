# Design

## Context

当前 `ChatSurface` 使用 `textarea` 保存 Prompt，并用 `@` 结尾匹配打开候选列表；但发送和历史展示又通过独立正则扫描完整文本，因此用户手动输入的说明性 `@skill` 会被误认为真实激活。Core 的 `NexumSkillInvocationPort` 也只接收文本，无法知道一个 mention 是否由候选选择产生。

本仓库 `dev` 分支的 Composer 使用结构化 Prompt parts：Skill 选择会产生 `type: "skill"`、稳定 ID、名称和文本范围；普通文本保持 `type: "text"`。本次设计把这个边界压缩成适合 ChatSurface 的结构化 Skill 引用，并贯穿 Client、Protocol、Server、Core 和历史消息。

## Goals / Non-Goals

**Goals:**

- 让真实 Skill 选择与普通 `@skill` 文本在协议层可区分。
- 让 Core 只激活显式传入且已注册的 Skill。
- 让失败、权限、事件和取消行为继续沿用现有生命周期。
- 让历史消息恢复真实 Skill 元数据，但不保存或暴露 `SKILL.md` 原文。
- 保持现有 ChatSurface 的 textarea、响应式布局、主题和文件上下文行为。

**Non-Goals:**

- 本次不把 ChatSurface 重写成完整 contenteditable 编辑器。
- 本次不改变 Skill Registry 的注册、刷新、校验和删除 API。
- 本次不改变 Skill 权限动作、工具边界或模型上下文临时注入策略。
- 不为旧的“只传文本并隐式扫描 `@skill`”行为继续提供默认兼容。

## Decisions

### 1. 使用结构化 Skill 引用作为唯一激活输入

在 Protocol 中增加共享的 Skill 引用结构，包含 `id`、`name` 和 `mention { start, end, text }`。Session Prompt、Chat Adapter、Core Invocation 和用户 canonical 消息都使用该结构的同一字段语义。

Core 以结构化列表为准，缺失列表等同于空列表；删除 `SKILL_MENTION` 和 `parseSkillMentions`。这样文本内容可以保留 `@skill`，但不会单独产生副作用。

备选方案是继续在 Core 中增加更复杂的正则、引号和上下文判断。这无法可靠区分说明文字与真实选择，且会把 UI 语义错误扩散到运行时，因此不采用。

### 2. ChatSurface 保留 textarea，单独维护选中 mention 元数据

候选选择时记录 Skill 的文本范围；每次输入变更时只重定位仍匹配原文本的已选记录，发生删除或改写则移除记录。打开候选列表的 `@` 匹配仍只用于搜索候选项，不再用于生成激活列表。

备选方案是立即迁移到 `dev` 分支的 contenteditable Prompt parts。它能提供行内不可编辑 pill，但会扩大本次组件改造范围并影响现有键盘、文件上传和窄容器交互，因此先采用低风险的元数据方案。

### 3. 历史用用户消息元数据恢复，不从正文反推

Core 将提交时的结构化 Skill 引用附着在 canonical user message 上；Protocol 历史返回同样的可安全元数据。Skill 指令只作为模型请求期间的临时 system message 注入，不能进入历史正文。

这样刷新、分页和重连都能恢复真实标签，同时普通正文中的 `@skill` 永远没有可恢复的 Skill 记录。

### 4. 服务端在边界校验范围和 Skill 身份

Server 在 HTTP 入站处校验 `skills` 数组的形状、非负范围、范围与 Prompt 文本的一致性，并把结构化数据传入 Core。Core 再以 Registry 的结果为权威确认 Skill 存在和名称，避免客户端伪造 Skill 详情。

显式 `/skills/:id/activate` 接口直接构造目标 Skill 引用，不再通过拼接 `@id` 让文本解析器间接触发。

### 5. 旧调用方迁移为显式传递

`skills` 字段在传输类型上保持可选，以便旧客户端仍能完成普通 Prompt；但未提供该字段时不激活任何 Skill。README 明确旧调用方必须迁移为显式 Skill 引用，避免保留会再次产生误激活的隐式 fallback。

## Risks / Trade-offs

- [textarea 只展示纯文本] → 真实 Skill 仍通过候选选择和“已附加”标签反馈；本次不引入 contenteditable 的更大交互风险。
- [用户在已选 mention 附近编辑导致范围变化] → 通过输入前后文本和 mention 范围重定位；无法确认原 token 仍完整存在时直接移除结构化记录。
- [旧客户端依赖隐式 `@skill`] → 该行为会停止；在 README 和稳定错误中说明迁移方式，显式激活 API 不受影响。
- [历史消息类型扩大] → 新字段全部可选，旧 canonical 消息按无 Skill 元数据读取，不需要数据迁移。
- [协议字段被伪造] → Server 做边界校验，Core 仍以 Registry 查询结果为最终身份和内容来源。

## Migration Plan

1. 先增加结构化字段、Core 显式解析和测试，再接入 ChatSurface。
2. 更新默认 Client、Surface Adapter 和 README；外部 Adapter 按新增 `skills` 字段迁移。
3. 发布后，旧文本 Prompt 仍可正常执行，但其中的 `@skill` 不再隐式激活；需要真正调用 Skill 的客户端必须传结构化引用。
4. 如需回滚，回滚整个协议和 Core 变更；新增的可选历史字段不会破坏旧消息读取。

## Open Questions

无。是否提供 contenteditable 行内 pill 不影响本次规范或接口设计，留作后续独立改动。
