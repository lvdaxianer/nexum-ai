# Spec Delta

## ADDED Requirements

### Requirement: ChatSurface SHALL render supported UI locales from a message catalog

ChatSurface SHALL render its built-in labels, status text, controls, permissions, Questions, attachment messages, tool messages, errors, and reasoning labels from a locale catalog supporting Chinese, English, and Japanese.

#### Scenario: Render the English catalog
- **WHEN** the host sets the ChatSurface UI locale to `en-US`
- **THEN** visible built-in UI text is rendered in English while code, paths, tool names, and model content remain unchanged

#### Scenario: Render a long Japanese label
- **WHEN** the host selects `ja-JP` in a narrow container
- **THEN** the translated control remains usable, readable, and does not remove the composer or primary action

### Requirement: ChatSurface SHALL dynamically update the global UI locale

ChatSurface SHALL expose a language selection interaction or controlled locale contract that updates the global locale through the Protocol Adapter and SHALL provide loading, success, failure, and retry feedback without clearing the current Session or unsent input.

#### Scenario: Change the global locale successfully
- **WHEN** the user selects English and the locale update succeeds
- **THEN** the UI refreshes to English and the next newly created Session uses English

#### Scenario: Locale update fails
- **WHEN** the locale update request fails
- **THEN** the UI keeps the previous locale, preserves the current Session and input, and exposes a retry path

### Requirement: ChatSurface SHALL distinguish UI locale from Session language

ChatSurface SHALL show or otherwise expose the current Session language metadata when it differs from the global new-Session locale, and SHALL not submit a language-change request that mutates the existing Session Prompt Profile.

#### Scenario: Global locale differs from the current Session
- **WHEN** the current Session is Chinese and the global locale is changed to Japanese
- **THEN** the UI identifies the current Session as Chinese and does not change its model language policy

### Requirement: The Web Component SHALL support controlled locale updates

The Web Component wrapper SHALL accept a locale attribute or equivalent controlled input and SHALL emit a typed locale-change event without requiring the host to replace the chat component.

#### Scenario: Host controls the locale attribute
- **WHEN** the host changes the locale attribute from Chinese to English
- **THEN** the mounted component updates its built-in UI catalog without recreating the Session
