# Spec Delta

## ADDED Requirements

### Requirement: ChatSurface protocol requests SHALL use the configured fetcher

ChatSurface SHALL route every HTTP request, including permission policy reads, deletes, and creates, through the fetcher configured by the consumer. When no fetcher is configured, it SHALL preserve the existing global fetch fallback.

#### Scenario: Authenticated fetcher is used for permission policy loading
- **WHEN** a consumer creates the adapter with a custom fetcher and loads the permission mode
- **THEN** the permission policy GET request is sent through that fetcher and retains headers it supplies

#### Scenario: Authenticated fetcher is used for permission policy updates
- **WHEN** a consumer applies any supported permission mode
- **THEN** every policy GET, DELETE, and POST request is sent through the configured fetcher

#### Scenario: Default fetch remains compatible
- **WHEN** a consumer does not provide a custom fetcher
- **THEN** permission policy requests continue to use the global fetch implementation and preserve the existing JSON/error behavior
