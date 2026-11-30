# chat-surface Specification Delta

## MODIFIED Requirements

### Requirement: ChatSurface SHALL support local Markdown and text file context

ChatSurface MUST extend its local attachment flow from `.md` and `.txt` to PDF, DOCX and supported images. PDF and DOCX MUST be converted to bounded text context before Prompt submission; images MUST be sent as media attachments without embedding Base64 in the visible user bubble. Existing Markdown/text behavior and Prompt preservation semantics MUST remain compatible.

#### Scenario: Select a PDF or DOCX

- **WHEN** the user selects a readable PDF or DOCX within the supported size limit
- **THEN** ChatSurface shows the filename and parser success state, and the next Prompt contains the extracted text context

#### Scenario: Select a supported file

- **WHEN** the user selects a `.md`, `.txt`, PDF or DOCX within the supported size limit
- **THEN** the composer shows the file name and a readable loading/success state, while the file content remains local until the user sends the Prompt

#### Scenario: Select an image

- **WHEN** the user selects a supported image within the supported size limit
- **THEN** ChatSurface shows the filename and sends the image as a media attachment with the Prompt

#### Scenario: Reject an unsupported or oversized file

- **WHEN** the user selects a file whose type is unsupported or whose size exceeds the supported limit
- **THEN** ChatSurface rejects the file before sending, keeps the current Prompt text, and shows an actionable error explaining the accepted types or size limit

#### Scenario: Reject an unsupported document

- **WHEN** a PDF has no extractable text, a DOCX cannot be parsed, or a file type/size is unsupported
- **THEN** ChatSurface keeps the current Prompt, shows an actionable error, and does not submit the Prompt

#### Scenario: Send a Prompt with file context

- **WHEN** the user sends non-empty text with a successfully read document or image attached
- **THEN** ChatSurface sends the original question with the normalized text context or media attachment, clears the Prompt and attachment only after the request is accepted, and renders the user-visible submission

#### Scenario: Remove a selected file

- **WHEN** the user removes the selected file before sending
- **THEN** ChatSurface removes the attachment context without changing the remaining Prompt text, and the next Prompt contains no removed file content

#### Scenario: Recover from reading or sending failure

- **WHEN** file reading or Prompt submission fails
- **THEN** ChatSurface stops the pending state, preserves the relevant Prompt text and selected file when available, and exposes a retry or correction path without creating a duplicate submission

#### Scenario: Replay an attachment summary

- **WHEN** a history message includes document or image attachments
- **THEN** ChatSurface shows the original user question and compact filenames while keeping the model context available to the runtime
