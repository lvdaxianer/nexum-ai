# Test Workbench DeepSeek Search 注入设计

## 目标

让 `@nexum/test` 可以通过 `NEXUM_AI_USE` 同时启用 DeepSeek Search 和安全 Web Fetch，同时保持未配置时 Web Tool 默认关闭。`NEXUM_AI_USE` 的值是 DeepSeek Search API Key，而不是布尔开关。

## 方案

测试工作台启动时构造可选的 `NexumWebBindingRegistry`：

- 变量为空：返回 `undefined`，不创建 Provider，不暴露 `web_search` 或 `web_fetch`。
- 变量非空：注册 `DeepSeekSearchProvider` 和 `HttpWebFetchProvider`，分别绑定 `web_search` 与 `web_fetch`；Search 使用 `{ source: "env", name: "NEXUM_AI_USE" }`。
- Registry 在真正执行搜索时读取变量，原始 Key 不进入 Session、Binding metadata 或 Tool Result。

## 验证

- 配置单元测试覆盖空值关闭、两个 Provider 注册、两个 Tool 注入和 credential source metadata。
- `@nexum/test` 类型检查与测试通过。
- `bun run check` 作为仓库级回归检查。
