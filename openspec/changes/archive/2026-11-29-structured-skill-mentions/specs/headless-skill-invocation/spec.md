# Spec Delta

## MODIFIED Requirements

### Requirement: Resolve explicit skill mentions

The Session prompt pipeline SHALL resolve only Skill records explicitly supplied by the caller, preserve each supplied mention range, and attach the selected Skill content to the owning user message. Plain `@<skill-id>` text without an explicit Skill record SHALL remain ordinary user content.

#### Scenario: Selected skill is attached
- **GIVEN** `metric-view-lifecycle` is registered and the prompt contains a structured Skill record for `@metric-view-lifecycle`
- **WHEN** the prompt is admitted to a Session
- **THEN** the user message contains one Skill attachment with the matching ID and mention range
- **AND** the model context contains the Skill instructions and the prompt text

#### Scenario: Mentioned skill is attached
- **GIVEN** `metric-view-lifecycle` is registered and the prompt contains a selected structured `@metric-view-lifecycle` mention
- **WHEN** the prompt is admitted to a Session
- **THEN** the user message contains one Skill attachment with the matching ID and mention range
- **AND** the model context contains the Skill instructions and the prompt text

#### Scenario: Plain text does not activate a skill
- **GIVEN** the prompt text contains `@metric-view-lifecycle` but the structured Skill list is empty
- **WHEN** the prompt is admitted to a Session
- **THEN** no Skill attachment or Skill activation event is produced
- **AND** the model receives the text as ordinary user content

#### Scenario: Unknown selected skill is safe
- **GIVEN** the structured Skill list contains `missing-skill`
- **WHEN** the prompt is admitted to a Session
- **THEN** the request returns a stable not-found diagnostic
- **AND** the coding loop does not execute tools for that request

#### Scenario: Unknown mention is safe
- **GIVEN** the structured Skill list contains `missing-skill`
- **WHEN** the prompt is admitted to a Session
- **THEN** the request returns a stable not-found diagnostic
- **AND** the coding loop does not execute tools for that request
