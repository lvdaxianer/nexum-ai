# multimodal-prompt Specification

## Purpose

让图片附件沿着 Prompt、Session 历史和 ModelPort 进入支持多模态输入的模型，同时不破坏既有纯文本调用。

## ADDED Requirements

### Requirement: Prompt SHALL accept optional image attachments

公开 Prompt 输入 MUST 保持 `text` 必填，并允许零个或多个经过边界校验的图片附件；未提供附件的旧调用 MUST 保持原有 JSON 和模型消息形状。

#### Scenario: Submit text only

- **WHEN** 客户端只提交文本
- **THEN** Server、Core 和 ModelPort 继续使用原有纯文本消息

#### Scenario: Submit an image

- **WHEN** 客户端提交一张合法图片
- **THEN** 用户消息保存图片元数据，OpenAI-compatible ModelPort 将其编码为图片内容块

#### Scenario: Reject unsafe media

- **WHEN** 附件 MIME、Base64、数量或大小不符合边界
- **THEN** Server 返回稳定的 400 错误，不启动 Coding Loop，也不保存无效消息

### Requirement: Image attachments SHALL survive session recovery

图片附件 MUST 随用户消息进入 canonical history；历史加载和 continue MUST 保留图片内容，服务端公开历史 MUST 只返回允许展示的附件字段。

#### Scenario: Continue an image prompt

- **WHEN** Session 在图片 Prompt 后继续运行
- **THEN** Core 使用同一图片附件恢复模型上下文，不要求客户端再次上传

#### Scenario: Load image history

- **WHEN** 客户端读取包含图片的历史消息
- **THEN** 返回文件名和 MIME 等摘要，且不泄露服务端路径或凭据
