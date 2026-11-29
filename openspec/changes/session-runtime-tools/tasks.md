# Tasks

## 1. Core 契约与 Skill 声明

- [x] 1.1 在 `packages/nexum-core` 定义并导出 Skill Tool declaration、通用 Provider、Tool binding、Session binding metadata 和 `NexumSessionToolBindingStore` Port；为跨 Session、不可持久化执行对象和稳定 revision 语义编写单元测试并从 `packages/nexum-core` 运行通过
- [x] 1.2 扩展 Skill Registry 的 frontmatter 解析与安全摘要，使 `tools` 支持多个 Provider 组、规范化名称、重复/非法输入拒绝，并验证 Tool 声明变化会改变 digest；从 `packages/nexum-integrations` 或对应受影响 package 运行 focused tests
- [x] 1.3 扩展 Skill invocation 的 Prompt 结果与生命周期事件，使显式 Skill 激活能够携带规范化 Tool 声明但不提前加载 Provider；验证权限拒绝、未知 Skill 和 Provider 未使用场景不会越过现有边界

## 2. Persistence adapters

- [x] 2.1 将 Session Tool binding store 加入 `NexumPersistence` 组合，并实现内存适配器；验证保存、替换、按 Session 隔离、删除和旧数据空状态恢复
- [x] 2.2 实现文件适配器的 Session Tool binding 元数据持久化，并验证重启恢复、原子替换、敏感字段不落盘；测试从 `packages/nexum-persistence-file` 运行
- [x] 2.3 实现 SQLite 适配器的独立表/记录映射，不把 SQLite 类型泄漏到 Core/Application；验证同一数据库重启恢复和不同 Session 隔离
- [x] 2.4 更新 persistence composition 契约测试与适配器文档，验证自定义 Port 能替换内置实现且不改变 Application 行为

## 3. Application Session Tool Runtime

- [ ] 3.1 实现宿主注册 Provider 的 Application 组合入口，支持按 Provider ID 懒加载 local、MCP、HTTP 等通用 binding；验证未激活 Skill 不调用 loader、Provider 返回定义越权时安全失败
- [ ] 3.2 实现按 `sessionID + skillID` 的 reconcile：比较当前 Skill digest/declaration，新增 Tool 下一次请求直接可见，移除 Tool 立即 unavailable，revision 原子替换并发布安全事件
- [ ] 3.3 将 resolver 接入现有全局 Tool Registry，按“全局 Tool 优先、Session 同名跳过”的确定规则合并并去重；验证两个 Session 目录互不影响、Provider 失败不影响其他 Tool
- [ ] 3.4 为 Session 删除、刷新/回显和历史读取补充状态恢复测试，验证 Tool 定义不写入 canonical message history 且历史 Tool call/result 仍保持可读

## 4. Coding Loop 与执行边界

- [ ] 4.1 将 Coding Loop 的静态 Tool definitions 改为每次 `model.prompt` 前解析当前 Session catalog，并保留 Plan 模式过滤、权限、超时、取消和现有全局 Tool 行为；添加模型请求级 catalog 测试
- [ ] 4.2 在 Tool 执行前再次校验 Session binding ownership 和当前可用状态，验证跨 Session、已移除 Tool、未知 Tool 均不会调用 Provider 且返回稳定失败结果
- [ ] 4.3 为 `skill.tools.*` 生命周期事件补充顺序、revision、added/removed 名称和安全 payload 测试，确保不记录 credentials、connection objects 或完整输入

## 5. 示例与文档

- [ ] 5.1 增加一个由 Skill frontmatter 声明 local function、MCP 和 HTTP Provider 的最小示例，验证三者都返回同一 `NexumToolBinding` 契约并按需加载
- [ ] 5.2 更新模块使用文档，说明 Skill 声明格式、宿主 Provider 注册、Session 恢复、Skill 变更 reconcile 以及“当前状态不进消息历史”的边界；验证示例代码与实际导出一致

## 6. 集成验证

- [ ] 6.1 在应用层运行 Session Tool 的端到端测试：首次激活 A/B/C、Skill 更新为 A/D、刷新 Session 后下一次模型请求立即看到 A/D，并保留历史调用
- [ ] 6.2 运行受影响 package 的 focused typecheck/tests，再运行仓库根目录 `bun run check`；若公共 Protocol/Server `HttpApi` 未改变，记录无需运行 `packages/client` 的 generate
- [ ] 6.3 完成代码审查、后端可靠性、验证前检查和 OpenSpec strict validation，确认无未提交的生成文件或未授权修改

## Workflow follow-up

- 按项目工作流为每个实现任务创建独立 `features/✅CHG-057-Tn--...` worktree，完成后合并回 `dev-v0.0.1` 集成分支。
- 所有任务完成并通过审查后归档 `session-runtime-tools` OpenSpec change，并核验归档结果。
