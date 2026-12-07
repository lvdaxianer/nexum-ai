import { describe, expect, test } from "bun:test"

const chatSurfaceSource = await Bun.file(new URL("../src/chat-surface.tsx", import.meta.url)).text()
const chatSurfaceStyles = await Bun.file(new URL("../src/styles.css", import.meta.url)).text()

describe("ChatSurface execution-row presentation", () => {
  test("renders subagent receipts as transparent full-width timeline items", () => {
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-subagent-receipt\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-subagent-receipt\s*\{[^}]*background:\s*transparent;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-subagent-receipt:hover\s*\{[^}]*background:\s*transparent;/s)
  })

  test("keeps long permission resources on one line with an ellipsis", () => {
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-subagent-permission-request\s*\{[^}]*min-width:\s*0;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-subagent-permission-request span\s*\{[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/s)
  })

  test("renders every execution row as a transparent full-width timeline item", () => {
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution\s*\{[^}]*background:\s*transparent;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution:hover\s*\{[^}]*background:\s*transparent;/s)
  })

  test("keeps model process rows explicitly transparent", () => {
    expect(chatSurfaceSource).toContain('"is-model-process": props.item.eventType === "model.attempt" || props.item.eventType === "model.retry"')
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution\.is-model-process\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution\.is-model-process\s*\{[^}]*background:\s*transparent;/s)
    expect(chatSurfaceStyles).toMatch(/\.nexum-chat-execution\.is-model-process:hover\s*\{[^}]*background:\s*transparent;/s)
  })
})
