# Design

## Context

测试工作台已经通过 `NEXUM_AI_USE` 构造 Runtime 级 Web Registry，但当前 Registry 只包含 `DeepSeekSearchProvider`，`fetchProviders` 为空且 Runtime binding 没有 `fetch`。`HttpWebFetchProvider` 已经提供 HTTP(S)、DNS/SSRF、重定向、超时和输出边界保护。

## Goals / Non-Goals

**Goals:**

- 同一个测试工作台启用条件同时打开 `web_search` 和 `web_fetch`。
- 让 `web_fetch` 复用现有安全 Provider，不使用 DeepSeek API Key 访问网页。
- 用无网络配置测试验证两个工具都进入新 Session 的 catalog。

**Non-Goals:**

- 不让生产 Runtime 自动读取 `NEXUM_AI_USE`。
- 不改变 Web Provider 的安全策略或公共契约。
- 不把 API Key 传给 HTTP Fetch Provider。

## Decisions

### 绑定两个独立 Provider

在同一个 Registry options 中加入 `new HttpWebFetchProvider()`，并以其固定 ID `http-fetch` 配置 `runtimeBinding.fetch`。Search 继续使用 `deepseek` 和环境变量凭据；Fetch binding 不配置 credential。

### 同一启用条件

沿用 `NEXUM_AI_USE` 作为工作台的联网能力总开关。这样未配置凭据时不会暴露任一 Web Tool；配置后搜索和读取能力成套出现，避免模型只得到半套能力。

## Risks / Trade-offs

- [Risk] Web Fetch 可能被误认为需要 DeepSeek Key → README 明确说明 Fetch 使用本地安全 HTTP Provider，不携带 Search API Key。
- [Risk] 外部网页不可达 → 继续由现有 Fetch Provider 的稳定错误、超时和 SSRF 防护处理，测试不依赖真实网络。

## Migration Plan

重启 Test Workbench 后新建 Session 即可看到两个工具；取消 `NEXUM_AI_USE` 并重启即可恢复默认关闭。
