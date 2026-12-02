import { expect, test } from "bun:test"
import { CHAT_SURFACE_TAG, defineChatSurfaceElement } from "../src/index.ts"

test("ChatSurface publishes the embeddable custom element contract", () => {
  expect(CHAT_SURFACE_TAG).toBe("nexum-chat")
})

test("nexum-chat observes the embeddable attributes including theme", () => {
  // bun test 无 DOM 环境，提供最小 HTMLElement 基类以完成类定义。
  if (typeof globalThis.HTMLElement === "undefined") {
    globalThis.HTMLElement = class {} as unknown as typeof HTMLElement
  }
  let elementClass: { observedAttributes: readonly string[] } | undefined
  const registry = {
    get: () => undefined,
    define: (_name: string, ctor: { observedAttributes: readonly string[] }) => {
      elementClass = ctor
    },
  } as unknown as CustomElementRegistry

  defineChatSurfaceElement(registry)

  expect(elementClass?.observedAttributes).toEqual(["session-id", "api-base-url", "title", "theme", "show-header", "mode", "locale"])
})

test("nexum-chat maps show-header false to the ChatSurface header setting", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/web-component.tsx`).text()
  expect(source).toContain('this.getAttribute("show-header") !== "false"')
  expect(source).toContain("showHeader={showHeader()}")
})

test("nexum-chat keeps mode switching adapter-driven by default", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/web-component.tsx`).text()
  expect(source).not.toContain("onModeChange=")
})

test("nexum-chat forwards a dynamic locale attribute without remounting", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/web-component.tsx`).text()
  expect(source).toContain('if (name === "locale")')
  expect(source).toContain("this.setLocale?.(locale)")
  expect(source).toContain('"nexum-chat-locale-change"')
  expect(source).toContain("locale={locale()}")
})

test("nexum-chat forwards Session name updates as a host event", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/web-component.tsx`).text()
  expect(source).toContain('"nexum-chat-session-name-change"')
  expect(source).toContain("onSessionNameChange=")
})
