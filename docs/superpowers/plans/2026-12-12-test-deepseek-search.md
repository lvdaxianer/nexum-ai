# Test Workbench DeepSeek Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 让 `@nexum/test` 通过 `NEXUM_AI_USE` 作为 DeepSeek Search API Key，可选地启用 Runtime 级 `web_search` 和 `web_fetch`。

**Architecture:** 在 `packages/nexum-test/src/web-config.ts` 中集中完成环境变量到 Web Registry options 的转换，注册 DeepSeek Search 和安全 HTTP Fetch。`src/dev.ts` 将该配置传给现有 SQLite/Postgres Runtime；Web Registry 使用 `source: "env"` 延迟读取密钥，未配置时返回 `undefined`。

**Tech Stack:** Bun、TypeScript、`@nexum/application`、`@nexum/web`、`@nexum/integrations`、Bun test。

---

### Task 1: Test Workbench Web 配置

**Files:**
- Create: `packages/nexum-test/src/web-config.ts`
- Create: `packages/nexum-test/test/web-config.test.ts`
- Modify: `packages/nexum-test/src/dev.ts`

- [ ] **Step 1: Write the failing tests**

  覆盖空环境变量返回 `undefined`，以及非空值生成 `deepseek`/`http-fetch` Provider、Runtime search/fetch binding 和 `env` credential source；断言返回结构只保存变量名，不包含 API Key。

- [ ] **Step 2: Run the focused test and verify it fails**

  Run: `bun test test/web-config.test.ts` from `packages/nexum-test`.
  Expected: FAIL because `web-config.ts` and its exported configuration function do not exist.

- [ ] **Step 3: Implement the minimal configuration boundary**

  Export a function that accepts the optional `NEXUM_AI_USE` value, returns `undefined` for empty input, and otherwise returns a registry configuration with `DeepSeekSearchProvider`, `HttpWebFetchProvider`, search binding credentials from `env`, and `runtimeBinding.fetch.providerID = "http-fetch"`.

- [ ] **Step 4: Run the focused test and verify it passes**

  Run: `bun test test/web-config.test.ts` from `packages/nexum-test`.
  Expected: all configuration tests pass.

- [ ] **Step 5: Wire the configuration into the dev Runtime**

  Modify `src/dev.ts` to pass the helper result as `web` to both persistence Runtime constructors without reading or copying the API Key into a binding value.

- [ ] **Step 6: Run package typecheck**

  Run: `bun run typecheck:tsc` from `packages/nexum-test`.
  Expected: exit code 0.

- [ ] **Step 7: Commit the implementation**

  ```bash
  git add packages/nexum-test/src packages/nexum-test/test docs/superpowers/plans
  git commit -m "✨ feat(test): 注入可选 DeepSeek 搜索"
  ```

### Task 2: 文档、基线与集成验证

**Files:**
- Modify: `packages/nexum-test/README.md`
- Modify: `.env.example`
- Modify: `openspec/changes/test-deepseek-search/tasks.md`

- [ ] **Step 1: Document the environment variable**

  Add `NEXUM_AI_USE=CHANGE_ME` to the tracked example template and document the start command, default-off behavior, Search API Key usage, and local safe Fetch Provider.

- [ ] **Step 2: Run package tests and checks**

  Run `bun test` and `bun run typecheck:tsc` from `packages/nexum-test`; run `bun run check` from the repository root. Expected: focused tests and typecheck pass; report any pre-existing browser/runtime environment failures separately.

- [ ] **Step 3: Validate the change and audit secrets**

  Run `openspec validate test-deepseek-search --strict`, `git diff --check`, and inspect the diff for raw API key values or accidental `.env` files.

- [ ] **Step 4: Mark tasks and commit documentation**

  Mark completed OpenSpec tasks, commit with a Chinese Conventional Commit message including a body and `Refs: OpenSpec test-deepseek-search`, then merge into `develop`.
