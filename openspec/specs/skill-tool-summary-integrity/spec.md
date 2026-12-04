# skill-tool-summary-integrity Specification

## Purpose
TBD - created by archiving change skill-tool-declarations-fix. Update Purpose after archive.

## Requirements

### Requirement: Skill summary SHALL preserve Tool declarations

The Skill Registry SHALL preserve `toolDeclarations` when converting a discovered Skill candidate into a public summary or package. Each declaration SHALL retain its `providerID` and an equivalent ordered copy of `names`; callers SHALL receive a defensive copy rather than the Registry's mutable arrays.

#### Scenario: List preserves declarations

- **WHEN** a ready Skill candidate contains one or more Tool Provider declarations
- **THEN** `registry.list()` returns the same Provider IDs and Tool names

#### Scenario: Get preserves declarations

- **WHEN** a ready Skill candidate contains Tool Provider declarations
- **THEN** `registry.get()` returns the same Provider IDs and Tool names

#### Scenario: Missing declarations remain compatible

- **WHEN** a Skill candidate has no `toolDeclarations`
- **THEN** `registry.list()` and `registry.get()` return a valid summary without throwing

#### Scenario: Summary arrays are isolated

- **WHEN** a caller mutates the returned declaration names array
- **THEN** a later Registry read still returns the original declaration
