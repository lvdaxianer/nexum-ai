# Spec Delta

## Purpose

为 Nexum 提供可用的 DeepSeek Search Provider，使统一 `web_search` 契约能够调用官方 Search API 并返回可引用的规范化来源。

## ADDED Requirements

### Requirement: DeepSeek Search Provider SHALL use the official Search API contract

The Provider MUST send authenticated JSON search requests to the official DeepSeek Search API and normalize its result list into the Nexum Web contract.

#### Scenario: Search request succeeds
- **WHEN** a valid credential and query are supplied
- **THEN** the Provider sends a POST request to `/v1/tools/search` with `query` and `count`, and returns normalized source URLs, titles, snippets, and publication dates when present

#### Scenario: Upstream rejects the request
- **WHEN** the DeepSeek API returns an authentication, rate-limit, or other upstream error
- **THEN** the Provider returns the corresponding stable Web error without exposing the credential or raw response body
