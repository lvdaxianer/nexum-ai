# Spec Delta

## ADDED Requirements

### Requirement: ChatSurface SHALL accept pasted clipboard images as attachments

ChatSurface SHALL add a supported image found in the composer clipboard to the next Prompt as one image attachment. Text-only paste SHALL remain ordinary composer text input, and pasted image data SHALL not be inserted into the text value.

#### Scenario: Paste a supported image

- **WHEN** the composer is focused and the clipboard contains a supported PNG, JPEG, GIF, or WebP image
- **THEN** ChatSurface shows the image in the existing attachment status area and sends it through the existing image attachment path on the next non-empty Prompt

#### Scenario: Paste text without an image

- **WHEN** the composer is focused and the clipboard contains text but no supported image
- **THEN** ChatSurface inserts the text at the browser-provided caret position and does not create an attachment

#### Scenario: Paste an image alongside text

- **WHEN** the clipboard contains both text and a supported image
- **THEN** ChatSurface keeps the pasted text in the composer and adds the image as the attachment without duplicating or replacing the text

### Requirement: Pasted image handling SHALL preserve existing attachment reliability

Pasted images SHALL use the existing supported-type and size constraints, expose the same pending, success, failure, remove, retry, and send-preservation behavior as file-selected images, and SHALL not create a duplicate Prompt while the image is being prepared.

#### Scenario: Reject an unsupported or oversized pasted image

- **WHEN** a pasted image is not supported or exceeds the image size limit
- **THEN** ChatSurface keeps the composer text, shows an actionable attachment error, and leaves the composer available for correction or retry

#### Scenario: Retry a failed pasted image

- **WHEN** preparation of a pasted image fails after the image is accepted
- **THEN** ChatSurface keeps the image available for retry, restores the actionable composer state, and does not send a Prompt automatically

#### Scenario: Send after a pasted image is ready

- **WHEN** the user submits non-empty text with a successfully prepared pasted image
- **THEN** ChatSurface sends one Prompt containing the text and image attachment, then clears the text and attachment only after the request is accepted
