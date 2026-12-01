# Spec Delta

## ADDED Requirements

### Requirement: Runtime SHALL expose the current global locale

The Runtime control surface SHALL provide a read operation that returns the current supported locale and its safe display metadata without returning credentials or internal Prompt implementation details.

#### Scenario: Read the default locale
- **WHEN** the Runtime starts without a persisted locale
- **THEN** the control surface returns `zh-CN`

#### Scenario: Restore a persisted locale
- **WHEN** the Runtime restarts with a previously saved English locale
- **THEN** the control surface returns `en-US` before any new Session is created

### Requirement: Runtime SHALL update the global locale for future Sessions

The Runtime control surface SHALL accept only supported locales, persist a successful update, and apply it to newly created Sessions without mutating existing Session language Profiles.

#### Scenario: Update the locale to English
- **WHEN** an authorized caller submits `en-US`
- **THEN** the Runtime returns the updated locale and subsequent new Sessions capture English

#### Scenario: Reject an invalid locale
- **WHEN** a caller submits an unsupported locale
- **THEN** the Runtime returns a stable validation error and the previous global locale remains active

### Requirement: Locale control SHALL be safe under repeated requests

Repeated updates to the same locale SHALL be idempotent, and a failed persistence operation SHALL not be reported as a successful locale change.

#### Scenario: Repeat the same update
- **WHEN** a caller submits the current locale more than once
- **THEN** each accepted response reports the same locale and no duplicate Session or Prompt data is created

#### Scenario: Persistence fails during an update
- **WHEN** the locale cannot be persisted
- **THEN** the control surface returns a caller-safe failure and keeps the previous effective locale
