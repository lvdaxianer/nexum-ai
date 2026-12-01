import { expect, test } from "bun:test"
import { localeDisplayName, sessionLocale } from "../src/locale-state.ts"

test("uses the stored Session prompt language and keeps old Sessions stable", () => {
  const oldSession = { promptProfile: { locale: "en-US" as const } }
  const newSession = { promptProfile: { locale: "ja-JP" as const } }

  expect(sessionLocale(oldSession)).toBe("en-US")
  expect(sessionLocale(newSession)).toBe("ja-JP")
  expect(localeDisplayName("en-US", "zh-CN")).toBe("English")
})

test("falls back to Chinese for legacy Session summaries", () => {
  expect(sessionLocale({})).toBe("zh-CN")
})
