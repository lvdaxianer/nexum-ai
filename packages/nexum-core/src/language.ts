/** Nexum 支持的语言 locale 与 Session 级 Prompt Profile。 */

export const NEXUM_DEFAULT_LOCALE = "zh-CN" as const

export const NEXUM_SUPPORTED_LOCALES = ["zh-CN", "en-US", "ja-JP"] as const

const NEXUM_PROMPT_PROFILE_VERSION = "1" as const

export type NexumLocale = (typeof NEXUM_SUPPORTED_LOCALES)[number]

export type NexumPromptProfile = {
  readonly version: "1"
  readonly locale: NexumLocale
  readonly displayName: string
  readonly outputLanguage: string
  readonly reasoningLanguage: string
  readonly systemPrompt: string
}

export type NexumLocaleErrorCode = "invalid_locale"

/** 全局当前 locale 的最小持久化端口。 */
export interface NexumLocaleStore {
  readonly get: () => Promise<NexumLocale>
  readonly set: (locale: NexumLocale) => Promise<NexumLocale>
}

/**
 * 表示请求了 Nexum 未支持的 locale。
 *
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export class NexumLocaleError extends Error {
  /**
   * 创建 locale 校验错误。
   *
   * @param code - 稳定的错误码
   * @param message - 面向开发者的错误信息
   * @author lvdaxianer@yeah.net
   * @date 2026-12-01
   */
  constructor(readonly code: NexumLocaleErrorCode, message: string) {
    super(message)
    this.name = "NexumLocaleError"
  }
}

/**
 * 校验并返回 Nexum 支持的 locale。
 *
 * @param value - 外部输入的 locale 标识
 * @returns 已校验的 Nexum locale
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function requireNexumLocale(value: string): NexumLocale {
  const locale = NEXUM_SUPPORTED_LOCALES.find((candidate) => candidate === value)
  if (locale) return locale
  throw new NexumLocaleError("invalid_locale", `不支持的 locale: ${value}`)
}

/**
 * 根据 locale 创建语言 Prompt Profile 快照。
 *
 * @param locale - 目标 locale，省略时使用中文
 * @returns 可附加到 Session 的语言 Prompt Profile
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function createNexumPromptProfile(locale: NexumLocale = NEXUM_DEFAULT_LOCALE): NexumPromptProfile {
  const normalized = requireNexumLocale(locale)
  return {
    version: NEXUM_PROMPT_PROFILE_VERSION,
    locale: normalized,
    displayName: languageName(normalized),
    outputLanguage: languageName(normalized),
    reasoningLanguage: languageName(normalized),
    systemPrompt: languageSystemPrompt(normalized),
  }
}

/**
 * 创建进程内 locale Store，供 Core 默认 Runtime 和内存 Runtime 使用。
 *
 * @param initialLocale - Store 的初始 locale
 * @returns 可读取和更新当前 locale 的 Store
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
export function createNexumLocaleStore(initialLocale: NexumLocale = NEXUM_DEFAULT_LOCALE): NexumLocaleStore {
  let currentLocale = requireNexumLocale(initialLocale)
  return {
    async get() {
      return currentLocale
    },
    async set(locale) {
      currentLocale = requireNexumLocale(locale)
      return currentLocale
    },
  }
}

/**
 * 返回 locale 对应的展示语言名称。
 *
 * @param locale - 已校验的 Nexum locale
 * @returns 语言的本地化名称
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
function languageName(locale: NexumLocale): string {
  // 英文 Session 使用英文名称，便于 UI 与 Prompt 复用同一语义。
  if (locale === "en-US") return "English"
  // 日文 Session 使用日文名称，避免语言标签再次混用英文。
  if (locale === "ja-JP") return "日本語"
  return "简体中文"
}

/**
 * 返回 locale 对应的系统语言策略 Prompt。
 *
 * @param locale - 已校验的 Nexum locale
 * @returns 注入模型上下文的语言策略
 * @author lvdaxianer@yeah.net
 * @date 2026-12-01
 */
function languageSystemPrompt(locale: NexumLocale): string {
  // 英文 Prompt 约束最终回答和所有用户可见自然语言。
  if (locale === "en-US") {
    return [
      "[Language Policy]",
      "The fixed interaction language for this Session is English.",
      "- Write the final answer in English.",
      "- Write all user-visible reasoning summaries, progress updates, tool explanations, questions, permission notices, and error explanations in English.",
      "- Do not mix Chinese or Japanese into explanatory natural-language text.",
      "- Keep code, commands, file paths, API names, tool names, identifiers, and quoted user content unchanged.",
      "- Continue using English if the user asks to switch languages in this Session; language changes take effect only in a new Session.",
      "- Do not reveal hidden chain-of-thought. When reasoning must be explained, provide only a concise, verifiable summary.",
      "- Always follow system instructions, permission policies, tool constraints, and the user's task requirements.",
    ].join("\n")
  }
  // 日文 Prompt 约束最终回答和所有用户可见自然语言。
  if (locale === "ja-JP") {
    return [
      "【言語規則】",
      "この Session の固定対話言語は日本語です。",
      "- 最終回答は日本語で記述してください。",
      "- ユーザーに表示される推論の要約、進捗説明、ツールの説明、質問、権限に関する通知、エラー説明はすべて日本語で記述してください。",
      "- 説明用の自然言語に中国語や英語を混在させないでください。",
      "- コード、コマンド、ファイルパス、API 名、ツール名、識別子、ユーザーが提供した引用文は原文のまま保持し、翻訳しないでください。",
      "- この Session 内で言語変更を求められても日本語を継続してください。言語変更は新しい Session でのみ有効です。",
      "- 非公開の内部思考過程は出力しないでください。推論の説明が必要な場合は、簡潔で検証可能な要約だけを示してください。",
      "- システム指示、権限ポリシー、ツール制約、ユーザーの要求を常に遵守してください。",
    ].join("\n")
  }
  // 未命中其他支持项时使用默认中文策略；入口校验保证该分支可达。
  return [
    "【语言规范】",
    "本 Session 的固定交互语言是简体中文。",
    "- 最终回答必须使用简体中文。",
    "- 所有面向用户展示的思考摘要、进度说明、工具调用说明、问题、权限说明和错误解释必须使用简体中文。",
    "- 不要在解释性自然语言中混用英文或日文。",
    "- 代码、命令、文件路径、API 名称、工具名称、标识符以及用户提供的原文保持原样，不要翻译。",
    "- 即使用户在本 Session 中要求改用其他语言，也必须继续使用简体中文；语言切换只通过创建新的 Session 生效。",
    "- 不要输出隐藏的内部思维链；如需要说明推理过程，只提供简洁、可验证的推理摘要。",
    "- 必须同时遵守系统指令、权限策略、工具约束和用户任务要求。",
  ].join("\n")
}
