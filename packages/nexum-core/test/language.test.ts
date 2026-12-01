import { expect, test } from "bun:test"
import {
  NEXUM_DEFAULT_LOCALE,
  NEXUM_SUPPORTED_LOCALES,
  NexumLocaleError,
  createNexumPromptProfile,
  requireNexumLocale,
} from "../src/language.ts"

test("builds stable language Prompt Profiles for the supported locales", () => {
  expect(NEXUM_DEFAULT_LOCALE).toBe("zh-CN")
  expect([...NEXUM_SUPPORTED_LOCALES]).toEqual(["zh-CN", "en-US", "ja-JP"])

  const profiles = NEXUM_SUPPORTED_LOCALES.map(createNexumPromptProfile)

  expect(profiles).toHaveLength(3)
  expect(profiles.map((profile) => profile.locale)).toEqual([...NEXUM_SUPPORTED_LOCALES])
  expect(profiles.every((profile) => profile.version === "1")).toBe(true)
  expect(profiles.every((profile) => profile.outputLanguage === profile.reasoningLanguage)).toBe(true)
  expect(profiles.every((profile) => profile.systemPrompt.includes("runtime:language-profile") === false)).toBe(true)
  expect(profiles.map((profile) => profile.systemPrompt)).toEqual([
    expect.stringContaining("简体中文"),
    expect.stringContaining("English"),
    expect.stringContaining("日本語"),
  ])
})

test("normalizes only supported locales and rejects unknown values", () => {
  expect(requireNexumLocale("zh-CN")).toBe("zh-CN")
  expect(requireNexumLocale("en-US")).toBe("en-US")
  expect(requireNexumLocale("ja-JP")).toBe("ja-JP")
  expect(() => requireNexumLocale("fr-FR")).toThrow(NexumLocaleError)
  expect(() => requireNexumLocale("fr-FR")).toThrow("不支持的 locale")
})
