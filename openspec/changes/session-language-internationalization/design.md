# Design

## Context

See `proposal.md` for the motivation and user-visible scope. 当前 Core 在每次模型调用前注入全局 role prompt，Session 记录由 Core 创建并由 Memory、File、SQLite 组合保存；Protocol/Server/Client 与 Chat Surface 分别承担跨进程传输和 UI 交互。设计必须在这些边界内保持依赖方向，不让 Surface 生成模型 system Prompt，也不能让语言切换重写已存在 Session。

## Goals / Non-Goals

**Goals:**

- 在 Core 中定义可验证的 locale 和 Prompt Profile 契约。
- 在 Application 中组合可动态更新的全局 locale 与 Prompt Catalog。
- 在 Session 创建时保存完整语言 Prompt 快照，并在所有模型调用路径复用。
- 通过 Protocol 暴露全局语言控制和 Session 语言元数据。
- 让 Chat Surface 使用独立 UI message catalog，支持受控动态切换。
- 让 File、SQLite、Memory 遵守同一兼容和恢复语义。

**Non-Goals:**

- 不做模型输出的翻译或后处理。
- 不控制或展示供应商不可见的隐藏思维链。
- 不允许普通用户消息改写当前 Session 的固定语言。
- 不引入第三方 i18n 依赖。

## Decisions

### Decision: Capture a Prompt Profile at Session creation

Session 保存 `version`、`locale`、`outputLanguage`、`reasoningLanguage` 和 `systemPrompt`。新建时从全局 Locale Store 读取一次并生成完整快照；后续模型调用只读快照。

Alternative: 只保存 locale 并在每次调用时查 Catalog。Rejected because Catalog 更新会改变旧 Session 的行为，无法保证语言切换和版本变更隔离。

### Decision: Keep global locale and Session locale separate

全局 locale 是未来新 Session 的默认值；Session locale 是不可变的运行策略。Protocol 返回两者的安全元数据，Surface 同时展示 UI 当前语言和当前 Session 语言。

Alternative: 用全局 locale 覆盖当前 Session。Rejected because it changes in-flight or historical Session behavior and makes reconnect/recovery nondeterministic.

### Decision: Put language Prompt assembly in Core/Application

Core 定义 Prompt Profile 形状和注入边界，Application 提供默认 Catalog 和 Store 组合。语言 Prompt 通过独立的 `runtime:language-profile` system message 注入，位于通用 role prompt 之后，且不写入 canonical history。

Alternative: Chat Surface 在发送前拼接语言 Prompt。Rejected because CLI、HTTP、Recovery 和其他 Surface 会得到不同规则，也会把模型策略暴露成可篡改的 UI 文本。

### Decision: Use an internal locale catalog without an external dependency

UI message catalog 和模型 Prompt catalog 使用相同的 locale 类型，但保持两套资源，分别由 Surface 和 Core/Application 消费。

Alternative: 引入完整第三方 i18n 框架。Rejected because当前只有三种语言，且需要同时兼容 Solid、Web Component、CLI/Headless 入口；额外依赖会扩大发布面。

### Decision: Introduce an experimental Protocol control surface

全局 locale 读取/更新使用现有 Nexum experimental API 组织方式，响应返回 locale、display metadata 和 version，不返回完整内部 Prompt。Server 在边界校验 locale 并返回稳定 caller-safe error。

Alternative: 让客户端只设置 Web Component 属性。Rejected because远程 Server Runtime、CLI 和多 Surface 需要共享同一全局语言状态。

### Decision: Normalize legacy data at the owning boundary

Core/Application 在读取 Session 时把缺失 Profile 的旧记录规范化为中文兼容 Profile；Persistence 只负责可靠保存和读取，不复制语言业务规则。写回旧记录只在正常 Session 更新时发生，不要求一次性迁移历史文件或数据库。

Alternative: 发布前执行强制数据库迁移。Rejected because File 和自定义 Persistence 无法统一迁移，且缺失字段可以安全按默认值读取。

## Risks / Trade-offs

- [Risk] Existing custom role prompts may contain another language. → Keep the language Profile as a separate, later runtime system message and document system/security precedence; do not mutate user-owned role prompt text.
- [Risk] A provider may return hidden reasoning that cannot be controlled. → Constrain only visible reasoning deltas and summaries; never claim hidden chain-of-thought control.
- [Risk] Long Japanese or English labels can alter layout. → Add real component coverage for narrow containers, busy/error states, and keyboard operation.
- [Risk] Locale update and Session creation can overlap. → Resolve one complete Profile at the Application/Store boundary and persist it atomically with Session creation.
- [Risk] Persisted locale files may be malformed. → Validate at the persistence read boundary, fall back to `zh-CN`, and preserve unrelated data where possible.

## Migration Plan

1. Deploy Core/Profile and persistence readers with Chinese fallback before enabling the new control surface.
2. Add optional Session fields and locale storage without changing existing record formats required by callers.
3. Deploy Protocol/Client and Surface controls; old clients continue to create Chinese-compatible Sessions.
4. Verify File/SQLite restart recovery and mixed old/new Session lists.
5. Rollback by disabling the new locale control route and UI selector; existing Sessions remain readable because the fallback is backward compatible.

## Open Questions

None. The supported locales, snapshot boundary, Prompt semantics, and three-layer ownership are resolved by the approved design.
