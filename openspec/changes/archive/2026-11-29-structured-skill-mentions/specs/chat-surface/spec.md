# Spec Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL support Skill discovery and use

ChatSurface SHALL load safe Skill summaries for composer autocomplete and SHALL mark a Skill as selected only after the user chooses it from the autocomplete results. ChatSurface SHALL preserve selected `@<skill-id>` mentions and their metadata in submitted requests. Registration, refresh, validation and removal SHALL remain outside ChatSurface.

#### Scenario: Complete a Skill mention
- **WHEN** the user types `@` in the composer
- **THEN** ChatSurface shows available Skill IDs and descriptions without exposing Skill source paths or instruction text

#### Scenario: Select and submit a Skill mention
- **WHEN** the user selects a Skill from autocomplete and submits the resulting text
- **THEN** ChatSurface sends the original mention together with one structured Skill record containing its ID, display name and text range
- **AND** the runtime can activate that selected Skill and display ordered Permission and activation feedback

#### Scenario: Activate a mentioned Skill
- **WHEN** the user submits text containing a selected `@<skill-id>` mention
- **THEN** ChatSurface sends the original mention with its structured Skill record, renders any `skill.use` Permission request, and displays ordered Skill activated or failed feedback from the event stream

#### Scenario: Plain `@skill` text
- **WHEN** the user types or pastes `@example-skill` without selecting it from autocomplete
- **THEN** ChatSurface sends the text as ordinary Prompt content with no structured Skill record
- **AND** the runtime does not activate or display that Skill

#### Scenario: Edited selected mention
- **WHEN** the user deletes or changes the text of a previously selected Skill mention before submission
- **THEN** ChatSurface removes that stale structured Skill record and does not activate the removed Skill

#### Scenario: Unknown selected Skill
- **WHEN** a submitted structured Skill record is unavailable in the registry
- **THEN** ChatSurface shows the stable failure diagnostic, does not claim activation, and keeps the composer usable for correction or retry

#### Scenario: Unknown Skill mention
- **WHEN** the submitted structured Skill record names an unavailable Skill ID
- **THEN** ChatSurface shows the stable failure diagnostic, does not claim activation, and keeps the composer usable for correction or retry
