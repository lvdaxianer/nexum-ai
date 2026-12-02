# Tasks

- [x] 1.1 扩展 Protocol 事件契约，增加 `session.name.updated` 类型和 `{ name, updatedAt }` 数据，并补充协议测试与生成检查。
- [x] 1.2 扩展 Core Session 名称来源，增加仅默认名称可用的原子 `updateGeneratedName`，补充显式名称、手工改名和重复生成测试。
- [x] 1.3 在 Application 增加一次性 Session 标题生成器，复用当前 ModelPort，清洗并限制模型输出，补充失败和边界测试。
- [x] 1.4 在 Server 首条 Prompt admission 成功后异步生成标题，成功持久化后发布有序 SSE 事件，补充在线、失败和手工改名竞争测试。
- [x] 1.5 在 ChatSurface 和宿主工作台消费名称事件，按稳定 Session ID 增量更新名称并保留当前输入，补充回调和 UI 合约测试。
- [x] 1.6 执行受影响包测试、类型检查、Protocol 生成、根级检查和 OpenSpec 严格校验，完成审计与交付。

> 验证备注：仓库实际使用 `packages/nexum-client`，不存在 AGENTS 约定的 `packages/client`，且该包没有 `generate` 脚本；未编辑生成文件，已通过 Protocol/Client 类型检查、全量构建和根级检查替代核验。
