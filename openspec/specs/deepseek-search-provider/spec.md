# DeepSeek Search Provider

## Purpose

为 Nexum 的统一 `web_search` 契约提供基于官方 DeepSeek Search API 的可用 Provider，并将上游结果规范化为可引用来源。

## Requirements

### Requirement: DeepSeek Search Provider SHALL use the official Search API contract

The Provider MUST send authenticated JSON search requests to the official DeepSeek Search API and normalize its result list into the Nexum Web contract.

#### Scenario: Search request succeeds
- **WHEN** a valid credential and query are supplied
- **THEN** the Provider sends a POST request to `/v1/tools/search` with `query` and `count`, and returns normalized source URLs, titles, snippets, and publication dates when present

#### Scenario: Upstream rejects the request
- **WHEN** the DeepSeek API returns an authentication, rate-limit, or other upstream error
- **THEN** the Provider returns the corresponding stable Web error without exposing the credential or raw response body
