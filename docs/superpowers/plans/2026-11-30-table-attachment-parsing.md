# CSV 与 XLSX 附件解析 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 ChatSurface 在浏览器端解析 CSV/XLSX，并将结构化表格文本交给默认普通 LLM。

**Architecture:** 扩展现有附件白名单和 `parseAttachmentFile` 分发逻辑，新增独立表格解析模块。CSV 使用本地 RFC 4180 解析器，XLSX 动态加载 `xlsx` 并将每个非空工作表转换成 TSV 文本；结果继续走现有文本 Prompt 上下文，不修改公共 Protocol。

**Tech Stack:** TypeScript、SolidJS、Bun test、Vite、`xlsx`、现有 ChatSurface 附件上下文。

---

### Task 1: 建立表格解析边界

**Files:**
- Create: `packages/nexum-chat-surface/src/table-attachment.ts`
- Modify: `packages/nexum-chat-surface/src/attachment-context.ts`
- Modify: `packages/nexum-chat-surface/package.json`
- Modify: `bun.lock`
- Test: `packages/nexum-chat-surface/test/attachment-context.test.ts`

- [ ] **Step 1: Write the failing parser tests**

  Add tests for quoted CSV values containing commas and newlines, XLSX with two sheets, empty tables, malformed XLSX, and the 10 MiB table limit. The XLSX fixture should be generated in the test with `xlsx.utils.book_new`, `xlsx.utils.aoa_to_sheet`, and `xlsx.write` so the test exercises the real parser and does not depend on a checked-in binary fixture.

- [ ] **Step 2: Run the focused parser tests and verify RED**

  Run:

  ```bash
  bun test packages/nexum-chat-surface/test/attachment-context.test.ts
  ```

  Expected: FAIL because `.csv` and `.xlsx` are rejected and the table parser exports do not exist yet.

- [ ] **Step 3: Add the XLSX dependency and table limits**

  Add `xlsx` to `packages/nexum-chat-surface/package.json`, update `bun.lock`, and add `tableBytes: 10 * 1024 * 1024` plus `tableTextChars: 2 * 1024 * 1024` to `ATTACHMENT_LIMITS`.

- [ ] **Step 4: Implement CSV and XLSX normalization**

  Create `table-attachment.ts` with these boundaries:

  ```ts
  export async function parseCsvTable(file: File): Promise<string>
  export async function parseXlsxTable(file: File): Promise<string>
  ```

  `parseCsvTable` must parse RFC 4180 quoting, normalize rows to TSV, and reject empty output. `parseXlsxTable` must dynamically import `xlsx`, read the array buffer, iterate `SheetNames`, use displayed values with empty cells represented as empty strings, include non-empty sheets only, and reject workbooks with no readable cells. Both functions must enforce `tableTextChars` and throw stable Chinese errors naming the file.

- [ ] **Step 5: Wire table extensions into attachment parsing**

  In `attachment-context.ts`, add `.csv` and `.xlsx` to `ATTACHMENT_ACCEPT`, classify them as table attachments for size validation, map their MIME types, and dispatch them to the new parser while returning `{ kind: "text", name, mime, text }`. Preserve existing PDF, DOCX, image, Markdown, and TXT branches unchanged.

- [ ] **Step 6: Run the focused parser tests and verify GREEN**

  Run:

  ```bash
  bun test packages/nexum-chat-surface/test/attachment-context.test.ts
  ```

  Expected: all parser and validation tests PASS.

- [ ] **Step 7: Commit the parser task**

  ```bash
  git add packages/nexum-chat-surface/package.json bun.lock packages/nexum-chat-surface/src/attachment-context.ts packages/nexum-chat-surface/src/table-attachment.ts packages/nexum-chat-surface/test/attachment-context.test.ts
  git commit -m "✨ feat(chat): 增加 CSV 与 XLSX 表格解析" -m "在浏览器端将 CSV 和 XLSX 转换为带工作表边界的结构化文本，复用现有附件 Prompt 上下文并限制文件与输出大小。" -m "Refs: OpenSpec table-attachment-parsing task 1"
  ```

### Task 2: 接入 ChatSurface 交互和文档

**Files:**
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/test/chat-file-context.test.ts`
- Modify: `packages/nexum-chat-surface/README.md`
- Modify: `README.md`
- Modify: `README.zh-CN.md`

- [ ] **Step 1: Add failing interaction tests**

  Extend `chat-file-context.test.ts` to assert CSV/XLSX pass validation, a CSV text context is accepted by `buildChatMessageInput`, and an unsupported binary extension remains rejected.

- [ ] **Step 2: Run the focused interaction tests and verify RED**

  Run:

  ```bash
  bun test packages/nexum-chat-surface/test/chat-file-context.test.ts
  ```

  Expected: FAIL on CSV/XLSX validation because the composer still exposes only the old document/image contract.

- [ ] **Step 3: Update the composer contract and user-facing copy**

  Change the file input and upload button accessible labels from “文档或图片附件” to “文档、表格或图片附件”. Keep the existing pending, retry, remove, success, and failure lifecycle unchanged. Export a table size constant only if the existing public test contract needs it; do not add a new Protocol field.

- [ ] **Step 4: Run the focused interaction tests and verify GREEN**

  Run:

  ```bash
  bun test packages/nexum-chat-surface/test/chat-file-context.test.ts
  ```

  Expected: all interaction tests PASS and the generated Prompt contains the normalized table text inside the existing file-context delimiters.

- [ ] **Step 5: Update documentation**

  Document that Markdown/TXT/PDF/DOCX/CSV/XLSX are locally parsed into text, images use the configured multimodal path, CSV/XLSX are limited to 10 MiB input and 2 MiB normalized text, and the first phase does not parse embedded spreadsheet images or charts.

- [ ] **Step 6: Commit the interaction and documentation task**

  ```bash
  git add packages/nexum-chat-surface/src/chat-surface.tsx packages/nexum-chat-surface/test/chat-file-context.test.ts packages/nexum-chat-surface/README.md README.md README.zh-CN.md
  git commit -m "✨ feat(chat): 接入表格附件上下文" -m "让 ChatSurface 的上传入口接受 CSV 与 XLSX，并在文档中说明表格文本解析、大小限制和多模态边界。" -m "Refs: OpenSpec table-attachment-parsing task 2"
  ```

### Task 3: 完成验证和变更收口

**Files:**
- Test: `packages/nexum-chat-surface/test/*.test.ts`
- Verify: `packages/nexum-chat-surface/package.json`, `openspec/changes/table-attachment-parsing/*`

- [ ] **Step 1: Run package tests and typecheck**

  ```bash
  bun test
  bun run typecheck
  ```

  Expected: package tests and TypeScript checking pass.

- [ ] **Step 2: Run the package build and repository check**

  ```bash
  bun run build
  cd ../..
  bun run check
  ```

  Expected: Vite build and the repository canonical lint/typecheck pass.

- [ ] **Step 3: Run the OpenSpec and diff checks**

  ```bash
  openspec validate table-attachment-parsing --strict
  git diff --check
  ```

  Expected: strict OpenSpec validation and whitespace checks pass.

- [ ] **Step 4: Perform the final behavior audit**

  Verify the implementation against the design: CSV quoting, XLSX multi-Sheet output, empty/corrupt/oversized errors, preserved input on failure, no Protocol change, ordinary LLM routing, and unchanged image multimodal routing.

- [ ] **Step 5: Mark the OpenSpec tasks complete and archive after integration**

  Mark only completed task checkboxes in `openspec/changes/table-attachment-parsing/tasks.md`, run the final verification report, merge the task worktree into `dev-v0.0.1`, and archive the completed OpenSpec change according to the repository workflow.
