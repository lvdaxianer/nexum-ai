import type { NexumLocale, NexumSession } from "@nexum/client"

const LOCALE_NAMES: Record<NexumLocale, Record<NexumLocale, string>> = {
  "zh-CN": { "zh-CN": "中文", "en-US": "English", "ja-JP": "日本語" },
  "en-US": { "zh-CN": "Chinese", "en-US": "English", "ja-JP": "Japanese" },
  "ja-JP": { "zh-CN": "中国語", "en-US": "英語", "ja-JP": "日本語" },
}

export function sessionLocale(session: Pick<NexumSession, "promptProfile">): NexumLocale {
  return session.promptProfile?.locale ?? "zh-CN"
}

export function localeDisplayName(locale: NexumLocale, displayLocale: NexumLocale): string {
  return LOCALE_NAMES[displayLocale][locale]
}
