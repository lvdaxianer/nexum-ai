# Tasks

## 1. Core 语言领域与 Prompt 快照

- [x] 1.1 在 Core 定义 `NexumLocale`、语言目录、`NexumPromptProfile` 和三种语言的规范化 Prompt，并用单元测试验证默认值、三种语言文本和非法 locale 拒绝。
- [x] 1.2 扩展 Session 记录与创建输入，使创建时保存完整 Prompt Profile 快照，并为缺失字段的历史记录增加中文兼容归一化；用 Core Session 测试验证快照隔离和旧数据回退。
- [x] 1.3 修改 Coding Loop 的临时 system message 组装，让新建、继续、恢复和压缩后的模型调用注入 Session 语言 Profile；用真实 Fake Model 测试验证 source ID、注入顺序和不落盘。
- [x] 1.4 更新 Core 模块文档，说明 locale、Prompt Profile 和隐藏 reasoning 边界，并运行受影响 Core 包的 focused test 与 typecheck。

## 2. Application 与 Persistence

- [x] 2.1 定义全局 Locale Store 端口及 Application Runtime 的默认/动态更新组合，验证内存 Runtime 的隔离、重复更新幂等和失败保持旧值。
- [x] 2.2 为 Memory、File、SQLite Persistence 保存和恢复全局 locale 与 Session Prompt Profile，兼容历史 JSON/SQLite 记录；为每种组合补充恢复测试。
- [x] 2.3 接通 `createEmbeddedRuntime` 与 `createLocalRuntime` 的 locale 选项和新建 Session 快照边界，验证切换只影响新 Session、重启后状态保持。
- [x] 2.4 更新 Application、Persistence 和 Runtime 示例文档，并运行受影响包的 focused test、typecheck 和序列化兼容检查。

## 3. Protocol、Server 与 Client

- [ ] 3.1 扩展 Protocol 的 locale、Prompt Profile 元数据和 Session 公共类型，定义实验性全局 locale GET/PUT 契约及稳定错误；用 Protocol 契约测试覆盖合法/非法输入。
- [ ] 3.2 实现 Server 的 locale 读写路由、Session 字段映射和请求边界校验，并实现 Client/Surface Adapter 的读取、更新方法；用 Server/Client 集成测试验证重复请求和旧 Session 行为。
- [ ] 3.3 更新 API 文档、模块文档和协议能力说明；如公共 HTTP/Protocol 生成物存在，运行项目规定的生成命令并验证生成结果未被手工修改。

## 4. Chat Surface、Web Component 与 Test Workbench

- [ ] 4.1 抽取 Chat Surface 的 UI message catalog，覆盖状态、按钮、权限、Question、附件、工具、错误和 reasoning 文案；用真实组件测试验证三种 locale 和长文本布局。
- [ ] 4.2 增加全局语言选择、加载/成功/失败/重试状态、当前 Session 语言标识和附件 Prompt 本地化；用交互测试验证切换不清空输入、不改写当前 Session、阻止重复提交。
- [ ] 4.3 扩展 Web Component 的 locale 受控属性和语言变更事件，并在 Test Workbench 接入同一协议能力；用组件/浏览器 smoke 验证属性更新、键盘操作和窄容器布局。
- [ ] 4.4 更新 Chat Surface、Web Component 和 Test Workbench 文档，运行受影响 Surface 包的 focused test、typecheck 和可访问性交互检查。

## 5. 跨层集成与收口

- [ ] 5.1 从全局切换到新建 Session、模型 Prompt、SSE 事件和 UI 展示执行端到端验证，覆盖 File 与 SQLite Runtime、服务重启及旧 Session。
- [ ] 5.2 运行 `bun run check`、受影响包测试和 OpenSpec validate/verify，修复所有失败并记录代码审查、领域审查和 per-task audit 结果。
- [ ] 5.3 在集成分支核对变更范围、未提交用户文件、依赖方向、无敏感信息和无 Changesets，并完成最终需求逐项审计。

## Workflow follow-up

- 每个任务组在独立 task worktree 中按 RED → GREEN → broader verification → review → per-task audit → commit 执行，并合并回 `SOURCE_BRANCH`。
- 所有任务完成且验证通过后归档 OpenSpec change，并确认归档后的规格与实现一致。
