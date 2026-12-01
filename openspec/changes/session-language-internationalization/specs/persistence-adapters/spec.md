# Spec Delta

## ADDED Requirements

### Requirement: Persistence adapters SHALL preserve Session language Profiles

Memory, File, and SQLite persistence compositions SHALL save and restore each Session's locale, Prompt Profile version, language fields, and final language Prompt without changing unrelated Session data.

#### Scenario: Restore a File Session
- **WHEN** a File Runtime restarts after saving an English Session
- **THEN** the Session retains its English Profile and continues with the same language

#### Scenario: Restore a SQLite Session
- **WHEN** a SQLite Runtime restarts after saving Japanese and Chinese Sessions
- **THEN** both Sessions retain their independent language Profiles

### Requirement: Persistence adapters SHALL preserve the global locale

File and SQLite Runtime compositions SHALL persist the global current locale, while Memory composition SHALL keep it isolated to the Runtime process; all compositions SHALL expose the same locale Port semantics.

#### Scenario: Restart a File Runtime
- **WHEN** the global locale is changed to English and the File Runtime restarts
- **THEN** new Sessions default to English and existing Session snapshots remain unchanged

#### Scenario: Use isolated Memory Runtimes
- **WHEN** two Memory Runtimes use different locales
- **THEN** each Runtime keeps its own current locale and neither reads or writes the other's locale

### Requirement: Persistence adapters SHALL normalize legacy Session records

Adapters SHALL accept valid historical Session records without language fields and SHALL expose them through the Core compatibility rule as Chinese Sessions without rewriting unrelated stored fields.

#### Scenario: Read a legacy record
- **WHEN** a File or SQLite adapter loads a Session created before language support
- **THEN** the adapter returns a usable Chinese compatibility Session and preserves its history and lifecycle fields
