# Proposal

## Why

Nexum 当前的 Chat Surface 和默认角色提示词主要使用中文，Runtime、Protocol、Core 之间也没有语言快照边界，无法在实例化时指定语言，或在运行过程中安全切换语言。需要建立统一的语言规范，让界面语言和模型可见的输出、reasoning 摘要、工具说明使用同一语言，同时保证语言切换不会改写已有 Session 的行为。

## What Changes

- 增加可扩展的 locale 抽象，首批支持 `zh-CN`、`en-US` 和 `ja-JP`，默认使用 `zh-CN`。
- Runtime 支持读取和动态更新全局当前语言，并在新建 Session 时生成语言 Prompt Profile 快照。
- Core 在每次模型调用、继续执行、恢复执行和上下文压缩后重新注入 Session 的语言 Prompt 快照。
- Session 持久化语言 locale、输出语言、reasoning 语言、Prompt 版本和最终 Prompt 快照；旧数据缺少字段时回退中文。
- Protocol、Server、Client 暴露全局语言读写能力，并在 Session 响应中返回语言元数据。
- Chat Surface、Web Component 和 Test Workbench 支持中文、英文、日文 UI 文案与动态切换。
- 文件上下文说明、状态、权限、Question、工具和错误文案纳入 UI/Prompt 本地化资源。
- 不承诺控制供应商不可见的隐藏思维链，只约束用户可见的 reasoning 摘要和运行说明。

## Capabilities

### New Capabilities

- `session-language-profile`: 定义全局语言、Session 创建时语言 Prompt 快照、Core 注入和兼容回退规则。

### Modified Capabilities

- `chat-surface`: 增加 UI locale 资源、语言选择器、动态切换和 Session 语言标识。
- `headless-session-control`: Session 创建时捕获全局语言并返回固定语言元数据。
- `headless-runtime-control`: 增加全局语言读取/更新能力及语言相关运行约束。
- `persistence-adapters`: File、Memory、SQLite 持久化并恢复 Session 语言快照。

## Impact

- 影响 `nexum-core` 的 Session、Coding Loop 和语言 Prompt 领域模型。
- 影响 `nexum-application` 的 Runtime 组合、全局语言 Store 和 Session 创建路径。
- 影响 `nexum-protocol`、`nexum-server`、`nexum-client` 及 Surface Adapter 的公共契约。
- 影响 `nexum-chat-surface`、`nexum-test` 的 UI 文案、组件属性和交互状态。
- 影响 File、Memory、SQLite Persistence 的 Session 序列化与兼容读取。
- 需要新增 Core、Application、Protocol、Persistence、Server、Client 和 Surface 测试，但不引入第三方国际化依赖。
