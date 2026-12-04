import { expect, test } from "bun:test"
import { chatSurfaceCatalog, chatSurfaceText } from "../src/i18n.ts"

test("ChatSurface exposes an editable Session prompt entry with the saved value", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()

  expect(source).toContain('data-session-prompt-editor')
  expect(source).toContain('aria-controls="nexum-chat-session-prompt-panel"')
  expect(source).toContain("sessionPrompt() || copy(\"sessionPromptEmpty\")")
  expect(source).toContain("setSessionPromptDraft(nextSessionPrompt)")
})

test("ChatSurface protects dirty drafts and keeps failed saves retryable", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()

  expect(source).toContain("const sessionPromptDirty = createMemo")
  expect(source).toContain('copy("sessionPromptUnsaved")')
  expect(source).toContain('sessionPrompt: nextSessionPrompt || null')
  expect(source).toContain('setSessionPromptError(messageFrom(error, copy("sessionPromptSaveFailed")))')
  expect(source).toContain('disabled={sessionPromptBusy()')
})

test("Session prompt editor copy is complete in every supported locale", () => {
  for (const locale of ["zh-CN", "en-US", "ja-JP"] as const) {
    expect(chatSurfaceCatalog(locale).sessionPrompt).toBeTruthy()
    expect(chatSurfaceCatalog(locale).sessionPromptSave).toBeTruthy()
    expect(chatSurfaceCatalog(locale).sessionPromptClear).toBeTruthy()
    expect(chatSurfaceCatalog(locale).sessionPromptCancel).toBeTruthy()
    expect(chatSurfaceText(locale, "sessionPromptCharacters", { value: 12 })).toContain("12")
  }
})
