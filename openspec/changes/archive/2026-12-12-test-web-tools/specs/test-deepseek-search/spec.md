# Spec Delta

## MODIFIED Requirements

### Requirement: Test Workbench SHALL opt into DeepSeek Search explicitly

`@nexum/test` MUST enable both its `web_search` and `web_fetch` bindings only when `NEXUM_AI_USE` contains a non-empty API key.

#### Scenario: API key is absent
- **WHEN** `NEXUM_AI_USE` is unset or empty while the Test Workbench starts
- **THEN** the Runtime does not register the DeepSeek Search or HTTP Web Fetch Provider and does not expose `web_search` or `web_fetch`

#### Scenario: API key is present
- **WHEN** `NEXUM_AI_USE` contains a non-empty API key while the Test Workbench starts
- **THEN** the Runtime registers both Providers and exposes `web_search` and `web_fetch` to newly created Sessions
