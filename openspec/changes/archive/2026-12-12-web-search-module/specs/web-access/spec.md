# Spec Delta

## Purpose

为 Nexum 提供可替换、可按实例或 Session 显式绑定的只读 Web 能力，使模型可以在受控边界内搜索当前信息并读取网页，同时保持默认最小权限和供应商无关的运行时抽象。

## ADDED Requirements

### Requirement: Web tools SHALL be opt-in

Runtime MUST NOT expose `web_search` or `web_fetch` unless a Web binding is explicitly supplied at Runtime or Session scope.

#### Scenario: Runtime has no Web binding
- **WHEN** a Runtime is created without a Web binding
- **THEN** its default model Tool catalog does not contain `web_search` or `web_fetch`

#### Scenario: Session has an explicit Web binding
- **WHEN** a Session is created with a valid Web binding
- **THEN** the next model Tool catalog for that Session contains the enabled Web tools

### Requirement: Session Web bindings SHALL be isolated

The Runtime SHALL resolve Web credentials and Provider selection by Session identity, and a binding for one Session MUST NOT enable or execute Web tools for another Session.

#### Scenario: Two Sessions use different Providers
- **WHEN** Session A binds DeepSeek and Session B binds SearXNG
- **THEN** each Session's Web request uses only its own Provider binding

#### Scenario: Cross-session execution is attempted
- **WHEN** a request for Session B attempts to use a Web binding available only to Session A
- **THEN** execution fails with a stable unavailable result and no network request is made

### Requirement: Credential sources SHALL be explicit

Web bindings MUST support direct values, named environment references, and server-side credential references; environment variables MUST NOT be scanned or injected implicitly.

#### Scenario: Explicit environment reference
- **WHEN** a binding specifies `{ source: "env", name: "TAVILY_API_KEY" }`
- **THEN** the Provider resolves only that named environment variable

#### Scenario: Unbound environment variable
- **WHEN** `DEEPSEEK_API_KEY` exists but no Web binding references it
- **THEN** no Web tool is exposed and no Web Provider is initialized

### Requirement: Web credentials SHALL remain outside durable Session data

The Runtime MUST NOT persist or emit raw Web credentials in SessionRecord, extension context, messages, model prompts, Tool Results, permission events, ordinary API responses, or diagnostics.

#### Scenario: Session is persisted with a Web binding
- **WHEN** a Session with a direct or environment-backed binding is saved
- **THEN** persisted Session data contains no credential value and no executable Provider object

#### Scenario: Web request fails
- **WHEN** a Provider returns an authentication or upstream error
- **THEN** the caller receives a sanitized stable error without the credential or Authorization header

### Requirement: Providers SHALL implement a vendor-neutral Web contract

The model-facing Web contract MUST remain stable when the configured search Provider changes among DeepSeek, Tavily, Exa, SearXNG, or another compatible implementation.

#### Scenario: Provider is replaced
- **WHEN** a Runtime replaces Tavily with Exa without changing the model Tool catalog
- **THEN** the model continues to call `web_search` with the same input shape and receives the same normalized source shape

#### Scenario: No usable Provider is bound
- **WHEN** a binding names a missing, invalid, or unavailable Provider
- **THEN** Web execution returns a structured Provider-unavailable error and does not silently select another Provider

### Requirement: Search results SHALL preserve source provenance

`web_search` MUST return normalized source URLs and any available title, snippet, publication time, Provider identity, and truncation state so the model can cite the sources it used.

#### Scenario: Search returns sources
- **WHEN** a search Provider returns ranked sources
- **THEN** the Tool Result contains the normalized source URLs and Provider metadata

#### Scenario: Search returns no sources
- **WHEN** a Provider returns an empty result set
- **THEN** the Tool Result is a successful empty result or a stable empty-result status and does not invent sources

### Requirement: Web fetch SHALL enforce network safety and output bounds

`web_fetch` MUST accept only safe HTTP(S) targets, validate redirects, enforce timeout and response-size limits, and return bounded text with an explicit truncation indicator.

#### Scenario: Unsafe target is requested
- **WHEN** a fetch target resolves to localhost, a private address, a link-local address, or a cloud metadata address
- **THEN** the fetch is rejected before contacting the target

#### Scenario: Page exceeds the output limit
- **WHEN** a fetched page exceeds the configured byte or character limit
- **THEN** the result is truncated, marked as truncated, and remains bounded

### Requirement: Web operations SHALL honor cancellation and stable failures

Search and fetch MUST propagate the active AbortSignal and map timeout, cancellation, invalid input, Provider, and upstream failures to stable Tool Results without leaking raw network details.

#### Scenario: Session cancels a Web request
- **WHEN** the active Session signal is aborted during search or fetch
- **THEN** the request is cancelled and the model receives a cancelled Tool Result

#### Scenario: Provider times out
- **WHEN** a Provider exceeds its configured timeout
- **THEN** the model receives a timeout Tool Result and the Runtime does not leave an unbounded network operation running
