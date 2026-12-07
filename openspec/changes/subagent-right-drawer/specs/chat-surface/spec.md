# Chat Surface

## ADDED Requirements

### Requirement: Child transcript uses a right-side drawer

When a user selects a Subagent, ChatSurface SHALL render the child transcript in a right-side drawer contained by the ChatSurface and keep the drawer content fully visible.

#### Scenario: Wide ChatSurface

- **WHEN** a Subagent is selected in a wide container
- **THEN** the drawer is aligned to the right edge, fills the available height, and does not clip its header or transcript rows

#### Scenario: Narrow ChatSurface

- **WHEN** a Subagent is selected in a narrow container
- **THEN** the drawer fits the available width without horizontal overflow and still exposes a close action

### Requirement: Drawer close behavior

The child transcript drawer SHALL close from its close button, Escape, or a click on the overlay outside the drawer, and SHALL restore focus to the Subagent trigger.

#### Scenario: Close the drawer

- **WHEN** the user clicks the close button, presses Escape, or clicks the overlay outside the drawer
- **THEN** the drawer closes and focus returns to the previously selected Subagent row

### Requirement: Drawer content remains the real child process

The drawer SHALL continue showing the child Session history and ordered SSE events without a composer, summary-only tail, or synthetic milestone list.

#### Scenario: Follow the child SSE process

- **WHEN** the selected child receives a new reasoning, tool, result, or assistant event
- **THEN** the drawer appends the event to the child transcript without replacing it with a summary or opening an input composer
