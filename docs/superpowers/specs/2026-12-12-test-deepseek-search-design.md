# Test Workbench DeepSeek Search 注入设计

## 目标

让 `@nexum/test` 可以通过 `NEXUM_AI_USE` 直接启用 DeepSeek Search，同时保持未配置时 Web Tool 默认关闭。`NEXUM_AI_USE` 的值是 DeepSeek Search API Key，而不是布尔开关。

## 方案

测试工作台启动时构造可选的 `NexumWebBindingRegistry`：

- 变量为空：返回 `undefined`，不创建 Provider，不暴露 `web_search`。
- 变量非空：注册 `DeepSeekSearchProvider`，并以 `{ source: "env", name: "NEXUM_AI_USE" }` 作为 Runtime 级搜索绑定。
- Registry 在真正执行搜索时读取变量，原始 Key 不进入 Session、Binding metadata 或 Tool Result。

## 验证

- 配置单元测试覆盖空值关闭、非空注册和 credential source metadata。
- `@nexum/test` 类型检查与测试通过。
- `bun run check` 作为仓库级回归检查。
