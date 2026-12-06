# Permission Fetch Binding

## Purpose

Ensure browser-hosted permission policy requests preserve the receiver required by the global `fetch` implementation while keeping injected fetchers compatible.

## Requirements

### Requirement: Default browser fetch SHALL preserve its Window receiver

When the permission policy client uses the host default fetch, it SHALL issue GET, POST, and DELETE requests with a browser-valid `Window` receiver.

#### Scenario: Browser opens permission settings

- **WHEN** the user opens the permission settings panel and the host does not provide `fetch`
- **THEN** the permission policy GET request succeeds without throwing `Window.fetch` `Illegal invocation`

#### Scenario: Browser updates permission mode

- **WHEN** the user selects a new permission mode and the host does not provide `fetch`
- **THEN** the permission policy delete and create requests succeed and preserve the resulting permission mode

### Requirement: Custom fetch behavior SHALL remain compatible

The adapter SHALL continue to use the fetcher supplied through `options.fetch` and pass request options to it for permission policy requests.

#### Scenario: Host supplies an authenticated fetcher

- **WHEN** the host supplies a custom fetcher
- **THEN** permission policy requests continue to use that fetcher, with existing authentication and request header merging unchanged
