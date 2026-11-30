# Spec Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL support local Markdown and text file context

ChatSurface MUST let the user select one local `.md`, `.txt`, `.csv` or `.xlsx` file, read it in the browser, normalize it to text, and attach that content to the next non-empty Prompt without changing the existing Prompt API. Existing PDF and DOCX text extraction behavior remains supported, and image attachments remain separate multimodal inputs.

#### Scenario: Select a supported file

- **WHEN** the user selects a `.md`, `.txt`, `.csv` or `.xlsx` file within the supported size limit
- **THEN** the composer shows the file name and a readable loading/success state, while the normalized file content remains local until the user sends the Prompt

#### Scenario: Reject an unsupported or oversized file

- **WHEN** the user selects a file whose extension is unsupported, or whose size exceeds its type-specific limit
- **THEN** ChatSurface rejects the file before sending, keeps the current Prompt text, and shows an actionable error explaining the accepted types or size limit

#### Scenario: Send a Prompt with file context

- **WHEN** the user sends non-empty text with a successfully read text or table file attached
- **THEN** ChatSurface sends the original question followed by a clearly delimited file name and full normalized file content, clears the Prompt and attachment only after the request is accepted, and renders the user-visible submission

#### Scenario: Remove a selected file

- **WHEN** the user removes the selected file before sending
- **THEN** ChatSurface removes the file context without changing the remaining Prompt text, and the next Prompt contains no removed file content

#### Scenario: Recover from reading or sending failure

- **WHEN** file reading or Prompt submission fails
- **THEN** ChatSurface stops the pending state, preserves the relevant Prompt text and selected file when available, and exposes a retry or correction path without creating a duplicate submission

#### Scenario: Select a supported table file

- **WHEN** the user selects a `.csv` or `.xlsx` file within the 10 MiB table input limit
- **THEN** the composer parses it locally, shows the file name and a readable loading/success state, and keeps the normalized table text local until the user sends the Prompt

#### Scenario: Normalize a CSV file

- **WHEN** a CSV contains quoted commas, escaped quotes, or embedded newlines
- **THEN** ChatSurface preserves the cell boundaries and sends a readable tabular text representation inside the existing file-context delimiters

#### Scenario: Normalize an XLSX workbook

- **WHEN** an XLSX workbook contains multiple non-empty worksheets
- **THEN** ChatSurface sends every non-empty worksheet with its worksheet name and displayed cell values, separated by stable worksheet boundaries

#### Scenario: Reject an invalid table file

- **WHEN** a CSV/XLSX file is empty, malformed, exceeds the input limit, or produces more than the normalized text limit
- **THEN** ChatSurface rejects it before sending, preserves the current Prompt and selected file when possible, and shows an actionable Chinese error

#### Scenario: Send a Prompt with table context

- **WHEN** the user sends non-empty text with a successfully parsed CSV/XLSX attachment
- **THEN** ChatSurface sends the original question followed by the file name and normalized table content through the existing Prompt API, clears the Prompt and attachment only after the request is accepted, and routes the resulting text to the default ordinary LLM

#### Scenario: Keep image routing separate

- **WHEN** the user selects an image attachment while a multimodal model is configured
- **THEN** ChatSurface keeps the image as the existing media attachment and does not convert it into CSV/XLSX-style text context
