import { expect, test } from "bun:test"
import { CHAT_SURFACE_LOCALES, chatSurfaceCatalog, chatSurfaceText, normalizeChatSurfaceLocale } from "../src/i18n.ts"

test("ships Chinese, English, and Japanese UI catalogs with Chinese fallback", () => {
  expect(CHAT_SURFACE_LOCALES).toEqual(["zh-CN", "en-US", "ja-JP"])
  expect(normalizeChatSurfaceLocale(undefined)).toBe("zh-CN")
  expect(normalizeChatSurfaceLocale("fr-FR")).toBe("zh-CN")
  expect(chatSurfaceText("en-US", "send")).toBe("Send")
  expect(chatSurfaceText("ja-JP", "send")).toBe("送信")
  expect(chatSurfaceText("zh-CN", "send")).toBe("发送")
})

test("supports safe named interpolation for counts and identifiers", () => {
  expect(chatSurfaceText("en-US", "contextSources", { count: 3 })).toBe("Context sources 3")
  expect(chatSurfaceText("ja-JP", "attachedFile", { name: "README.md" })).toBe("添付ファイル README.md")
  expect(chatSurfaceCatalog("en-US").permissionTitle).toBe("Permission required")
})
