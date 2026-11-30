# attachment-context Specification

## Purpose

为 ChatSurface 提供统一的文本文档和图片附件上下文，提取 PDF/DOCX 可读正文，并以稳定边界把结果交给聊天提交层。

## ADDED Requirements

### Requirement: Attachment parsing SHALL normalize supported file types

附件解析器 MUST 支持 Markdown、纯文本、带文字层的 PDF、DOCX 和常见位图；PDF 图片、OCR、`.doc` 和未知二进制格式 MUST 被明确拒绝或标记为不支持。

#### Scenario: Extract PDF text

- **WHEN** 用户选择包含文字层的 PDF
- **THEN** 解析器按页面顺序返回非空正文，并保留原文件名

#### Scenario: Extract DOCX text

- **WHEN** 用户选择 DOCX
- **THEN** 解析器返回段落正文的纯文本结果，并保留原文件名

#### Scenario: Keep image as media

- **WHEN** 用户选择受支持的图片
- **THEN** 解析器返回 MIME、文件名和 Base64 数据，不把图片伪装成文本

#### Scenario: Reject unsupported input

- **WHEN** 文件类型未知、超过大小限制、PDF 没有可提取文字或文档解析失败
- **THEN** 解析器返回稳定的用户可读错误，且不产生可发送的附件上下文

### Requirement: Attachment parsing SHALL be bounded and retryable

解析器 MUST 在读取前检查大小和类型，解析期间不得阻塞 UI；调用方可以取消或重新选择附件，失败不应丢失当前 Prompt 文本。

#### Scenario: Oversized file

- **WHEN** 文件超过对应类型的大小限制
- **THEN** 解析器在读取正文或 Base64 前拒绝文件

#### Scenario: Retry after failure

- **WHEN** 一次解析失败后用户重新选择同一文件
- **THEN** 文件输入值可以被重置，新的选择重新执行解析，不复用失败结果
