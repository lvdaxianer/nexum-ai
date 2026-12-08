# 多模态附件解析链路实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立从附件上传、模型能力判断、图片解析、解析结果注入，到主模型继续执行任务的完整多模态链路。

**Architecture:** ChatSurface 负责选择附件和展示状态，服务端根据附件类型从模型注册表中选择对应类型的模型，Core 负责调用多模态模型生成规范化文本上下文，再把结果交给配置的任务模型继续执行。模型不是固定的“主模型 + 图片解析模型”二元配置，而是可配置的普通 LLM、多模态模型等不同类型；图片决定走多模态模型，文本决定走普通 LLM。图片原始 Base64 只存在于解析调用的短生命周期中，持久化历史只保存附件摘要和解析结果。

**Tech Stack:** Bun、TypeScript、SolidJS、Nexum Protocol、Nexum Core `ModelPort`、OpenAI-compatible Chat Completions、SSE、OpenSpec。

---

## 三层实施边界和依赖顺序

本功能必须按以下顺序实现，不能先在 ChatSurface 或 Server 中临时拼接模型判断：

```text
协议层（Protocol）
  ↓ 定义公共类型、错误码、能力、模型目录和附件解析结果
核心层（Core）
  ↓ 实现模型类型匹配、能力路由、附件解释器和规范化上下文
应用层（Application）
  ↓ 读取配置、创建不同类型 ModelPort、组装 Resolver 和 Runtime
外围适配层
  ├─ Server：HTTP 入参、Prompt admission、错误映射
  ├─ Integrations：OpenAI-compatible 等具体模型调用
  ├─ Client：生成并暴露协议类型
  └─ ChatSurface：上传交互、预检提示、错误恢复
```

依赖必须保持：Schema → Core/Protocol → Server；Client 只能依赖 Schema/Protocol，不能依赖 Core/Server；Application 负责组装，不把 Provider SDK 或 HTTP 细节放入 Core。每一层完成自己的测试后才能进入下一层。

### 第一阶段：协议层先行

修改范围限定在 `packages/nexum-protocol`，必要时同步 Schema：

- 定义 `NexumModelKind = "llm" | "multimodal"`；
- 定义 `NexumModelCapability` 和模型注册项；
- 定义模型目录、模型配置、附件摘要、图片解析结果；
- 定义 `NEXUM_MULTIMODAL_UNSUPPORTED` 和解析失败错误；
- 定义 Prompt 请求中原始附件和历史消息中安全摘要的区别；
- 定义可选的 `attachment.parsed`、`attachment.failed` 事件数据；
- 在 Protocol 测试中验证类型结构和错误码，不实现模型选择逻辑。

协议层完成后运行 `bun run generate`（如果本次修改了公开 Protocol 或 Server HttpApi，则从 `packages/client` 执行），再提交协议层变更。

### 第二阶段：核心层实现能力路由

修改范围限定在 `packages/nexum-core`：

- `ModelResolver` 根据 `kind` 和 `capabilities` 选择模型；
- `AttachmentInterpreter` 只依赖 `ModelPort`，不依赖 HTTP、Provider SDK 或 ChatSurface；
- 图片先经过 `multimodal + vision` 模型，输出规范化文本；
- 普通 `llm` 模型接收用户问题和规范化结果继续执行；
- 没有匹配模型时返回 Core 稳定错误；
- 解析过程不获得 Coding Loop 工具权限；
- 保持“一步一次 `ModelPort.prompt`”，不在 Coding Loop 中增加隐式内存循环。

核心层完成后只运行 Core 单元测试和真实 `ModelPort` 契约测试，不引入 Server 请求测试来代替核心测试。

### 第三阶段：应用层组装模型类型

修改范围限定在 `packages/nexum-application`，并调用 `packages/nexum-integrations` 创建具体 ModelPort：

- 读取模型注册表配置；
- 为每个 `llm` 或 `multimodal` 配置创建独立 ModelPort；
- 构造 `ModelResolver` 和 `AttachmentInterpreter`；
- 将任务模型、图片解析模型和 Provider Catalog 注入 Runtime；
- 不在 Application 中复制 Core 的类型匹配规则；
- 不把单一模型配置硬编码成“固定图片解析模型”。

应用层完成后，Server 才接入 HTTP admission，Client 才生成对应类型，ChatSurface 最后接入用户交互。

## 端到端目标流程

```text
用户选择附件
  ↓
ChatSurface 读取 md/txt/pdf/docx 或图片，并展示 pending 状态
  ↓
服务端校验类型、大小、数量和 Base64
  ↓
根据附件类型从模型注册表选择对应模型类型
  ├─ 没有可用多模态模型：返回 NEXUM_MULTIMODAL_UNSUPPORTED，不写入 Session inbox
  └─ 找到多模态模型：调用它解析图片
          ↓
      得到规范化解析文本
          ↓
      将用户问题 + 附件解析结果交给配置的任务模型
          ↓
      写入 Session inbox，进入正常 Coding Loop
          ↓
      主模型基于解析文本继续回答、调用工具或修改代码
          ↓
      SSE 返回最终事件，历史只展示问题、附件名称和解析状态
```

第一阶段只处理独立图片的多模态解析。PDF/DOCX 文字继续使用现有浏览器解析器；PDF/DOCX 内嵌图片在后续阶段通过文档媒体提取器接入同一个模型类型路由。

## 当前代码基线

- [packages/nexum-core/src/model.ts](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-core/src/model.ts) 已有 `vision` 能力枚举和图片输入类型。
- [packages/nexum-core/src/index.ts](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-core/src/index.ts) 的 `ModelPort.prompt` 已能接收图片附件。
- [packages/nexum-integrations/src/openai-model.ts](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-integrations/src/openai-model.ts) 已将图片转换成 `data:` URL 的 `image_url`。
- [packages/nexum-core/src/model-probe.ts](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-core/src/model-probe.ts) 当前只探测文本和 Function Calling，需要增加视觉探测。
- [packages/nexum-integrations/src/provider-catalog.ts](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-integrations/src/provider-catalog.ts) 当前对 OpenAI-compatible 模型固定返回文本、流式和工具能力，需要改成可配置的能力目录。
- [packages/nexum-chat-surface/src/chat-surface.tsx](/Users/lvdaxianer/workspace/my/project/nexum-ai/packages/nexum-chat-surface/src/chat-surface.tsx) 当前可以上传图片，但仍是直接把图片交给主 Prompt，没有服务端能力预检和两阶段解析。

### Task 1: 固化模型类型、模型能力和稳定错误契约

**Files:**
- Modify: `packages/nexum-protocol/src/index.ts`
- Test: `packages/nexum-protocol/test/model-contract.test.ts`

- [ ] **Step 1: 写失败测试，锁定模型类型和无视觉模型错误**

新增协议契约测试覆盖模型类型、能力和错误码：

```ts
const model = {
  providerID: "provider-a",
  modelID: "vision-model",
  kind: "multimodal",
  capabilities: ["text", "vision"],
} satisfies NexumProviderModel

expect(model.kind).toBe("multimodal")
expect(model.capabilities).toContain("vision")
expect(NEXUM_ERROR_CODES).toContain("NEXUM_MULTIMODAL_UNSUPPORTED")
```

测试附件解析结果只允许保存附件摘要和解析文本，不允许协议历史类型携带原始 Base64。

- [ ] **Step 2: 扩展 Protocol 模型契约**

在 Protocol 中增加模型类型和引用类型；保留已有 `NexumModelCapability` 的 `vision`，不新增重复的能力枚举：

```ts
export type NexumModelKind = "llm" | "multimodal"

export type NexumModelReference = {
  readonly providerID: string
  readonly modelID: string
  readonly kind: NexumModelKind
  readonly capabilities: readonly NexumModelCapability[]
}

export type NexumModelResolution = {
  readonly reference: NexumModelReference
  readonly type: NexumModelKind
}
```

在 Protocol 中定义模型注册表、附件摘要和解析结果的公共结构。原始上传附件只存在 Prompt 请求输入类型中，历史消息只使用 `NexumAttachmentSummary`。

- [ ] **Step 3: 增加协议错误码和模型类型视图**

在 Protocol 错误契约中增加 `NEXUM_MULTIMODAL_UNSUPPORTED` 和 `NEXUM_ATTACHMENT_INTERPRETATION_FAILED`，并定义模型目录只返回安全字段，不返回凭据。

- [ ] **Step 4: 运行 Protocol focused tests 和客户端生成**

运行：

```bash
cd packages/nexum-protocol && bun test test/model-contract.test.ts
cd ../client && bun run generate
```

预期：新增测试在实现前失败，完成实现后全部通过。

- [ ] **Step 5: 提交协议层**

```bash
git add packages/nexum-protocol/src/index.ts packages/nexum-protocol/test/model-contract.test.ts packages/client
git commit -m "feat(protocol): 增加多模态模型类型契约"
```

### Task 2: 核心层实现模型类型路由、Probe 和附件解释器

**Files:**
- Modify: `packages/nexum-core/src/model.ts`
- Modify: `packages/nexum-core/src/model-config.ts`
- Modify: `packages/nexum-core/src/model-probe.ts`
- Create: `packages/nexum-core/src/model-resolver.ts`
- Create: `packages/nexum-core/src/attachment-interpreter.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Test: `packages/nexum-core/test/model-probe.test.ts`
- Test: `packages/nexum-core/test/model-resolver.test.ts`
- Test: `packages/nexum-core/test/attachment-interpreter.test.ts`

- [ ] **Step 1: 写视觉 Probe 失败测试**

将 Probe 模式扩展为：

```ts
export type NexumModelProbeMode = "text" | "function_calling" | "vision" | "both" | "all"
```

测试一个确定性的 1x1 PNG 输入能够返回 `{ vision: "pass" }`；不支持图片输入的 Test Model 返回稳定的 Probe 失败错误。

- [ ] **Step 2: 实现视觉 Probe**

在 `NexumModelProbeResult` 增加 `vision` 字段。Probe 对注册表中 `kind: "multimodal"` 的模型调用 `model.prompt`，传入固定小图片和明确文本，消费完整流并要求至少收到一个非空文本 chunk；不得把测试图片写入消息历史。

- [ ] **Step 3: 实现 Core Model Resolver**

实现 `NexumModelResolver`，只接收 Protocol/Core 的模型注册项和已创建的 `ModelPort`，按 `requiredKind` 和 `requiredCapabilities` 选择模型。没有 `multimodal + vision` 时返回 Core 稳定错误。

- [ ] **Step 4: 实现 Core Attachment Interpreter**

解释器只依赖 `ModelPort`，将图片解析成规范化文本，不调用工具，不访问 HTTP，不依赖 ChatSurface。普通 LLM 的任务执行仍由后续 Coding Loop 完成。

- [ ] **Step 5: 运行测试并提交**

```bash
cd packages/nexum-core && bun test test/model-probe.test.ts
cd ../nexum-core && bun test test/model-resolver.test.ts test/attachment-interpreter.test.ts
```

```bash
git add packages/nexum-core/src/model.ts packages/nexum-core/src/model-config.ts packages/nexum-core/src/model-probe.ts packages/nexum-core/src/model-resolver.ts packages/nexum-core/src/attachment-interpreter.ts packages/nexum-core/src/index.ts packages/nexum-core/test/model-probe.test.ts packages/nexum-core/test/model-resolver.test.ts packages/nexum-core/test/attachment-interpreter.test.ts
git commit -m "feat(core): 增加模型类型路由和附件解释器"
```

### Task 3: 应用层组装不同类型模型

**Files:**
- Modify: `packages/nexum-core/src/model-config.ts`
- Modify: `packages/nexum-integrations/src/provider-catalog.ts`
- Modify: `packages/nexum-integrations/src/openai-model.ts`
- Modify: `packages/nexum-integrations/src/index.ts`
- Modify: `packages/nexum-application/src/index.ts`
- Modify: `packages/nexum-application/src/configured-loop.ts`
- Test: `packages/nexum-integrations/test/provider-catalog.test.ts`
- Test: `packages/nexum-integrations/test/openai-model.test.ts`
- Test: `packages/nexum-application/test/model-registry.test.ts`

- [ ] **Step 1: 写应用层模型注册表失败测试**

配置两个模型并断言 Application 创建两个独立的 `ModelPort`：

```ts
const registry = await createModelRegistry({
  models: [
    { id: "coding-llm", kind: "llm", capabilities: ["text", "tool_calling"] },
    { id: "vision-model", kind: "multimodal", capabilities: ["text", "vision"] },
  ],
})

expect(registry.resolve({ requiredKind: "llm" }).reference.modelID).toBe("coding-llm")
expect(registry.resolve({ requiredKind: "multimodal", requiredCapabilities: ["vision"] }).reference.modelID).toBe("vision-model")
```

- [ ] **Step 2: 读取模型注册表配置**

在 `NexumModelConfigStore` 中支持多个模型配置项。每项包含 `providerID`、`modelID`、`kind`、`capabilities`、`baseUrl` 和凭据引用。旧的单模型配置映射为默认 `kind: "llm"` 模型。

- [ ] **Step 3: 创建不同类型的 ModelPort**

在 `createEmbeddedRuntime` 和 `createNexumConfiguredCodingLoop` 中为注册表的每个模型创建对应的 OpenAI-compatible `ModelPort`，并将这些端口交给 Core 的 `NexumModelResolver`。Application 不复制模型匹配规则。

- [ ] **Step 4: 暴露真实 Provider Catalog**

将 `createOpenAICompatibleProviderCatalog` 改为返回注册表中每个模型的 `kind` 和 `capabilities`。未知模型不得猜测支持视觉；模型目录不可返回凭据。

- [ ] **Step 5: 运行应用层测试并提交**

```bash
cd packages/nexum-integrations && bun test test/provider-catalog.test.ts test/openai-model.test.ts
cd ../nexum-application && bun test test/model-registry.test.ts
```

```bash
git add packages/nexum-core/src/model-config.ts packages/nexum-integrations/src/provider-catalog.ts packages/nexum-integrations/src/openai-model.ts packages/nexum-integrations/src/index.ts packages/nexum-application/src/index.ts packages/nexum-application/src/configured-loop.ts packages/nexum-integrations/test/provider-catalog.test.ts packages/nexum-integrations/test/openai-model.test.ts packages/nexum-application/test/model-registry.test.ts
git commit -m "feat(application): 组装多类型模型注册表"
```

### Task 4: 在 Prompt Admission 阶段接入类型路由和解析流水线

**Files:**
- Modify: `packages/nexum-server/src/index.ts`
- Modify: `packages/nexum-core/src/index.ts`
- Modify: `packages/nexum-persistence/src/message-store.ts`
- Modify: `packages/nexum-protocol/src/index.ts`
- Test: `packages/nexum-server/test/server.test.ts`
- Test: `packages/nexum-core/test/coding-loop.test.ts`
- Test: `packages/nexum-persistence/test/message-store.test.ts`

- [ ] **Step 1: 写失败测试，确认拒绝发生在入队前**

测试三条路径：

1. 没有 `vision` 模型：返回 `NEXUM_MULTIMODAL_UNSUPPORTED`，消息历史和 `session_inbox` 都不增加记录。
2. 有 `vision` 模型：先产生解析文本，再入队，主模型收到的是“用户问题 + 图片解析结果”，不会再次收到原始图片。
3. 解析模型失败：返回稳定错误，用户可以使用同一个请求 ID 重试，不产生重复用户消息。

- [ ] **Step 2: 增加规范化附件结果类型**

将原始上传类型、模型输入类型和持久化历史类型分开：

```ts
export type NexumAttachmentSummary = {
  readonly name: string
  readonly mime: string
  readonly kind: "image" | "document"
  readonly status: "parsed" | "failed"
}
```

原始 Base64 只作为本次解释器调用的输入；Canonical User Message 保存 `NexumAttachmentSummary` 和解析后的文本，不把 Base64 写入长期历史。

- [ ] **Step 3: 在服务端实现 admission 顺序**

`createPrompt` 按以下顺序执行：

```text
解析 JSON → 校验附件 → 根据附件类型选择模型 → 解释图片 → 选择任务模型 → 生成规范化文本 → 发布 session.inbox.enqueued
```

任何前置步骤失败都不得发布 `session.inbox.enqueued`。文本型 PDF/DOCX 不需要调用视觉模型；只有图片或未来提取出的文档内嵌图片需要调用解释器。

- [ ] **Step 4: 让 Coding Loop 消费规范化文本**

保持现有“一步一次 `ModelPort.prompt`”语义。附件解释是 Prompt Admission 的前置阶段；进入 Coding Loop 后只使用类型路由选出的任务模型处理已规范化的用户消息，不在内存中追加第二个隐藏循环。

- [ ] **Step 5: 运行 Server/Core/Persistence 测试并提交**

```bash
cd packages/nexum-server && bun test test/server.test.ts
cd ../nexum-core && bun test test/coding-loop.test.ts
cd ../nexum-persistence && bun test test/message-store.test.ts
```

```bash
git add packages/nexum-server/src/index.ts packages/nexum-core/src/index.ts packages/nexum-persistence/src/message-store.ts packages/nexum-protocol/src/index.ts packages/nexum-server/test/server.test.ts packages/nexum-core/test/coding-loop.test.ts packages/nexum-persistence/test/message-store.test.ts
git commit -m "feat(server): 在 Prompt admission 前解析图片附件"
```

### Task 5: 完成 ChatSurface 模型类型预检、状态和错误恢复

**Files:**
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-chat-surface/src/index.ts`
- Modify: `packages/nexum-surface-adapter/src/index.ts`
- Modify: `packages/nexum-chat-surface/src/styles.css`
- Test: `packages/nexum-chat-surface/test/chat-surface-attachments.test.ts`
- Test: `packages/nexum-surface-adapter/test/default-adapter.test.ts`

- [ ] **Step 1: 写失败测试，锁定用户可见状态**

覆盖：上传中、解析成功、模型不支持、解析失败、重试成功、移除附件、发送失败保留问题与附件、成功发送后清空附件。

- [ ] **Step 2: 增加模型能力预检**

ChatSurface 读取 `/api/nexum/providers` 和模型注册表，仅用于提前展示“当前附件需要多模态模型”等提示；服务端仍必须再次按模型类型和能力校验，不能信任客户端预检。

- [ ] **Step 3: 处理稳定错误**

当适配器收到 `NEXUM_MULTIMODAL_UNSUPPORTED` 时，显示“没有可用的多模态模型，请配置或切换模型”，保留用户文本和附件，允许用户配置模型后重试。

- [ ] **Step 4: 调整历史展示**

历史消息只展示附件名称、类型和“已解析/解析失败”状态，不渲染 Base64，不把解析模型的内部提示词展示给用户。

- [ ] **Step 5: 运行前端测试并提交**

```bash
cd packages/nexum-chat-surface && bun test
cd ../nexum-surface-adapter && bun test
```

```bash
git add packages/nexum-chat-surface/src/chat-surface.tsx packages/nexum-chat-surface/src/index.ts packages/nexum-surface-adapter/src/index.ts packages/nexum-chat-surface/src/styles.css packages/nexum-chat-surface/test/chat-surface-attachments.test.ts packages/nexum-surface-adapter/test/default-adapter.test.ts
git commit -m "feat(chat-surface): 展示多模态解析状态"
```

### Task 6: 增加 PDF/DOCX 内嵌图片扩展点

**Files:**
- Modify: `packages/nexum-chat-surface/src/attachment-context.ts`
- Create: `packages/nexum-chat-surface/src/document-media.ts`
- Modify: `packages/nexum-chat-surface/src/chat-surface.tsx`
- Modify: `packages/nexum-protocol/src/index.ts`
- Test: `packages/nexum-chat-surface/test/document-media.test.ts`

- [ ] **Step 1: 先写提取行为测试**

DOCX 测试同时包含正文和内嵌 PNG；PDF 测试包含文字层和页面图像。断言结果分别包含 `textParts` 与 `imageParts`，并验证图片大小限制和顺序稳定。

- [ ] **Step 2: 实现文档媒体提取器**

PDF 使用页面渲染或 Provider 原生文件输入；DOCX 从 zip media 部分提取内嵌图片。纯文字文档保持现有路径，只有发现图片时才路由到 `kind: "multimodal"` 的模型。

- [ ] **Step 3: 接入统一解释器**

将文档内嵌图片转换为与独立图片相同的 `ModelImageAttachment`，复用模型类型判断、解析、持久化摘要和错误恢复流程。

- [ ] **Step 4: 运行 ChatSurface 测试并提交**

```bash
cd packages/nexum-chat-surface && bun test test/attachment-context.test.ts test/document-media.test.ts
git add src/attachment-context.ts src/document-media.ts src/chat-surface.tsx test/document-media.test.ts
git commit -m "feat(chat-surface): 解析文档内嵌图片"
```

### Task 7: API 文档、全量验证和发布门禁

**Files:**
- Modify: `apis/nexum.md`
- Modify: `openspec/changes/attachment-media-context/specs/attachment-context/spec.md`
- Modify: `openspec/changes/attachment-media-context/specs/multimodal-prompt/spec.md`
- Modify: `openspec/changes/attachment-media-context/tasks.md`
- Test: all affected package tests

- [ ] **Step 1: 文档化 API 行为**

明确记录：模型能力目录、视觉 Probe、图片解析前置阶段、无视觉模型错误码、原始 Base64 不持久化、解析结果如何进入主 Prompt，以及 PDF/DOCX 内嵌图片的支持范围。

- [ ] **Step 2: 运行 focused tests**

```bash
cd packages/nexum-core && bun test
cd ../nexum-integrations && bun test
cd ../nexum-application && bun test
cd ../nexum-persistence && bun test
cd ../nexum-server && bun test
cd ../nexum-surface-adapter && bun test
cd ../nexum-chat-surface && bun test
```

- [ ] **Step 3: 运行类型检查和 OpenSpec 校验**

```bash
cd /Users/lvdaxianer/workspace/my/project/nexum-ai
bun run check
openspec validate attachment-media-context --strict
git diff --check
```

- [ ] **Step 4: 执行真实模型验收**

分别验收：

1. 文本模型上传图片：提交前提示不支持，服务端不产生用户消息。
2. 模型注册表中存在 `kind: "multimodal"` 且具备 `vision` 的模型：图片先解析，任务模型收到解析结果并继续执行。
3. 模型注册表中只有普通 `kind: "llm"` 模型：服务端拒绝图片并返回稳定错误。
4. 视觉模型超时或失败：显示可重试错误，不产生重复历史消息。
5. 上传 PDF/DOCX：文字直接进入上下文；含内嵌图片时按能力决定是否进入视觉解析。

- [ ] **Step 5: 更新 OpenSpec 任务并提交**

```bash
git add apis/nexum.md openspec/changes/attachment-media-context
git commit -m "docs: 完善多模态附件解析方案"
```

## 关键设计约束

1. 客户端能力预检只改善体验，服务端根据模型注册表做最终判断。
2. 没有匹配附件类型的模型时，在 `session.inbox.enqueued` 之前失败，不能留下半条用户消息。
3. 普通 LLM 负责文本任务，多模态模型负责图片或带图片的文档；同一模型可以同时注册为多个用途。
4. 多模态模型先把附件转成事实性文本，不获得 Coding Loop 的工具权限。
5. 任务模型收到的是规范化文本；除非未来明确选择“原图继续传给任务模型”，否则不重复发送原始图片。
6. 原始 Base64 不进入长期消息历史，历史保存附件摘要和解析状态。
7. PDF/DOCX 纯文字路径不强制依赖多模态模型；只有文档图片或扫描内容才需要多模态模型/OCR。
