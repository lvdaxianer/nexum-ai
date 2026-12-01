# Session Language Internationalization Design

## Context

Nexum 的 Runtime 可以被 Web、CLI、Desktop 和业务应用复用，但当前 Chat Surface 的界面文案主要是中文，Core 的默认角色 Prompt 也把中文写死为全局行为。语言切换还没有明确的跨层边界，直接在 UI 侧拼接 Prompt 会导致不同入口行为不一致，也会让正在运行或已经创建的 Session 被全局切换意外改写。

本设计覆盖应用层、协议层、Core 层，并将 Persistence、Chat Surface 和 Test Workbench 作为配套边界。首批 locale 为 `zh-CN`、`en-US`、`ja-JP`，默认 `zh-CN`。

## Goals

- 支持 Runtime 实例化时传入默认 locale。
- 支持运行中动态修改全局当前 locale。
- 让 UI 文案跟随全局当前 locale 即时刷新。
- 新建 Session 时捕获完整的语言 Prompt Profile 快照。
- 保证语言切换不影响已存在 Session 的模型 Prompt、输出语言和可见 reasoning 语言。
- 让新建、继续、恢复、压缩后的模型调用复用同一 Session 快照。
- 为后续增加更多 BCP 47 locale 保留抽象，不把三种语言分散写死在业务逻辑中。

## Non-goals

- 不做模型输出的后处理翻译。
- 不声称能够控制供应商不可见的隐藏思维链，也不要求客户端展示隐藏思维链。
- 不允许用户在同一 Session 内通过普通消息改变 Session 固定语言；切换通过全局语言管理能力并对新 Session 生效。
- 不引入第三方 i18n 运行时依赖。

## Architecture

### Core

Core 定义 `NexumLocale`、语言 Prompt Profile 和语言规范 Catalog。Profile 至少包含：

- `version`：Prompt 规范版本；
- `locale`：规范化的 BCP 47 locale；
- `outputLanguage`：最终回答语言；
- `reasoningLanguage`：用户可见 reasoning 摘要、进度和工具说明语言；
- `systemPrompt`：由 Core 根据 locale 解析出的最终语言约束文本。

`SessionRecord` 保存 `promptProfile`。Session 创建时复制 Profile，后续只读该快照。旧记录没有 Profile 时通过兼容归一化得到 `zh-CN` 的当前版本 Profile。

Coding Loop 将语言 Profile 作为独立的临时 system message 注入，source ID 为 `runtime:language-profile`。它不写入 canonical message history，因此不会污染用户可见历史，也会在继续、恢复和压缩后重新注入同一快照。语言 Profile 位于通用 role prompt 之后，明确约束用户可见输出；更高优先级的系统、安全和权限约束仍然优先。

### Application

Application 组合一个可替换的全局 Locale Store。Store 在 Runtime 创建时使用 `locale` 选项或中文默认值初始化，提供读取和更新操作。新建 Session 的应用入口在同一读取边界获取当前 locale，并通过 Core 的 Prompt Profile Catalog 解析完整快照后创建 Session。

Locale Store 的持久化由 Persistence 组合提供；Core 不判断文件、SQLite 或内存实现。全局 locale 更新不修改任何已有 Session。

### Protocol and Server

Protocol 传递结构化 locale 和 Session 语言元数据，不允许客户端自行组装模型 system Prompt。新增全局 locale 读写接口遵守现有实验性 Nexum API 约定，并使用稳定的输入校验和 caller-safe 错误。

Session 创建、列表和查询返回 locale、语言显示信息和 Prompt Profile 版本，但不返回不必要的完整内部 system Prompt。已有 Session 的返回值来自持久化快照。

### Persistence

Memory、File 和 SQLite 都保存 Session 的 Prompt Profile。序列化读取必须兼容缺少新字段的历史记录，并在边界处一次性归一化为中文 Profile。更新 Session 状态、模式或名称时必须保留 Prompt Profile，删除 Session 时按现有组合语义清理关联数据。

### Surface

Chat Surface 使用独立的 `NexumLocaleMessages` catalog，覆盖标题、运行状态、按钮、权限、Question、附件、工具、错误和 reasoning 展示文案。UI locale 与当前模型 Session locale 分开：全局选择器切换后 UI 立即更新，但当前 Session 的语言标识和模型 Prompt 语言保持快照值。

Web Component 增加 locale 输入和语言变更事件；宿主可以使用受控方式管理全局 UI locale。Test Workbench 使用同一套 Surface Adapter 能力，不复制语言规则。

## Language Prompt Specification

每个 locale 都使用相同的语义结构，但拥有独立的目标语言文本：

1. 最终回答使用目标语言；
2. 用户可见 reasoning 摘要、进度、工具说明、Question、权限通知和错误说明使用目标语言；
3. 解释性自然语言不混用其他自然语言；
4. 代码、命令、路径、API、工具名、标识符和用户引用保持原样；
5. Session 内的普通用户请求不能改变固定语言；
6. 不输出隐藏内部思维链，只提供必要、简洁、可验证的推理摘要；
7. 遵守系统、安全、权限和工具约束。

Profile 的 `systemPrompt` 在创建 Session 时生成并保存，确保将来 Prompt Catalog 版本更新不改变旧 Session。

## Data Flow

```text
Runtime(locale = zh-CN)
        ↓
Global Locale Store: zh-CN
        ↓ PUT locale = en-US
Global Locale Store: en-US
        ↓ POST session
Session.promptProfile = en-US snapshot
        ↓ prompt / continue / recovery
runtime:language-profile(en-US) system message
```

更新全局 locale 与创建 Session 的并发边界由 Locale Store/应用层控制：每个 Session 只使用一次完整 Profile 快照，不保存未完成的 locale 或半成品 Prompt。

## Error Handling

- 不支持的 locale 在 Core 和 Protocol 边界都返回稳定的参数错误；Server 不创建或修改 Session。
- Locale Store 持久化失败时保留内存中的旧值，并向调用方返回可恢复的失败；不声称更新成功。
- 旧 Session 缺少语言字段时使用中文兼容值，不修改原始历史记录。
- UI 切换失败时保留当前语言、恢复选择器状态，并提供重试；不得清空当前输入或 Session 内容。
- 模型不返回 reasoning 时不生成伪造 reasoning，只显示已有安全状态心跳。

## Testing Strategy

- Core：测试三种语言 Profile、默认值、非法 locale、快照注入、继续/恢复/压缩稳定性和旧记录回退。
- Application/Persistence：测试 Memory、File、SQLite 的保存恢复、全局切换、新建 Session 快照和旧 Session 隔离。
- Protocol/Server/Client：测试 GET/PUT locale、参数校验、稳定错误、Session 返回字段和重复请求。
- Surface：使用真实 ChatSurface 测试 UI 三语言、动态切换、异步失败恢复、键盘操作、窄容器和长文本；测试 Web Component 属性/事件。
- Full verification：受影响包的聚焦测试、`bun run check`、OpenSpec 验证和最终跨层审查。

## Decisions

- 采用“全局当前语言 + Session 创建时 Prompt Profile 快照”，而不是每次模型调用重新按 locale 解析。
- 模型语言约束由 Core/Application 生成，Surface 只负责 UI catalog 和调用协议。
- Prompt Profile 版本化但首版只提供 `version: \"1\"`，以后可在迁移边界扩展。
- 不做输出翻译，避免改变代码、工具结果和模型原始响应的语义。
