# Spec Delta

## ADDED Requirements

### Requirement: Session creation SHALL capture the current global language

The Session creation operation SHALL resolve the global current locale at creation time and SHALL persist the resulting language Prompt Profile before reporting the Session as created.

#### Scenario: Create after switching to Japanese
- **WHEN** the global locale is `ja-JP` and the page creates a Session
- **THEN** the created Session is returned with Japanese language metadata and later model calls use that snapshot

#### Scenario: Create while the global locale changes
- **WHEN** a locale update and Session creation overlap
- **THEN** the Session captures one complete locale/Profile pair and never persists a partial or mixed-language snapshot

### Requirement: Session reads SHALL expose stable language metadata

Session list, state, and creation responses SHALL expose the Session locale and Prompt Profile version without exposing unnecessary internal Prompt text.

#### Scenario: List Sessions with different languages
- **WHEN** the page requests Sessions created under Chinese and English locales
- **THEN** each Session retains and returns its own locale and version metadata

#### Scenario: Read a legacy Session
- **WHEN** the page reads a historical Session without language fields
- **THEN** the response exposes the Chinese compatibility locale and does not fail the Session query
