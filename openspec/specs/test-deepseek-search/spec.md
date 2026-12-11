# Test Workbench DeepSeek Search

## Purpose

为 Nexum 测试工作台提供一个可选的 DeepSeek Web Search 联调入口，使开发者可以用单个环境变量启用真实搜索，同时保持默认关闭和凭据隔离。

## Requirements

### Requirement: Test Workbench SHALL opt into DeepSeek Search explicitly

`@nexum/test` MUST enable its DeepSeek Search binding only when `NEXUM_AI_USE` contains a non-empty API key.

#### Scenario: API key is absent
- **WHEN** `NEXUM_AI_USE` is unset or empty while the Test Workbench starts
- **THEN** the Runtime does not register a DeepSeek Search Provider and does not expose `web_search`

#### Scenario: API key is present
- **WHEN** `NEXUM_AI_USE` contains a non-empty API key while the Test Workbench starts
- **THEN** the Runtime registers the DeepSeek Search Provider and exposes `web_search` to newly created Sessions

### Requirement: Test Workbench SHALL resolve the key through the named environment source

The Test Workbench MUST bind DeepSeek credentials as an explicit environment reference to `NEXUM_AI_USE`, and MUST NOT copy the raw key into durable Session data or Web metadata.

#### Scenario: Binding metadata is inspected
- **WHEN** a Runtime is configured from `NEXUM_AI_USE`
- **THEN** its Web binding metadata identifies the credential source as `env` and does not contain the key value

#### Scenario: Search request is executed
- **WHEN** a Session invokes `web_search`
- **THEN** the DeepSeek Provider receives the current value of `NEXUM_AI_USE` only for that request
