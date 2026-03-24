export type TranslationPrecision = "brief" | "standard" | "precise"

export type EasyReadSettings = {
  baseUrl: string
  model: string
  apiKey: string
  summaryLang: string
  translationPrecision: TranslationPrecision
}

export const DEFAULT_SETTINGS: EasyReadSettings = {
  baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  model: "qwen3.5-35b-a3b",
  apiKey: "",
  summaryLang: "zh-CN",
  translationPrecision: "standard"
}

export function precisionInstruction(p: TranslationPrecision): string {
  switch (p) {
    case "brief":
      return "以简明为主，允许概括与省略细节，不追求与原文逐句对应。"
    case "precise":
      return "高保真：术语、数字、否定与因果关系须与原文一致，少用意译漂移，关键专名尽量保留或可对照原文。"
    default:
      return "平衡流畅与忠实：重要事实、术语、数字必须准确，句式可按目标语言自然调整。"
  }
}

const KEY = "easyReadSettings"

const PRECISION_SET: ReadonlySet<string> = new Set([
  "brief",
  "standard",
  "precise"
])

export async function loadSettings(): Promise<EasyReadSettings> {
  const data = await chrome.storage.sync.get(KEY)
  const raw = data[KEY] as Partial<EasyReadSettings> | undefined
  const merged = { ...DEFAULT_SETTINGS, ...raw }
  if (!PRECISION_SET.has(merged.translationPrecision)) {
    merged.translationPrecision = DEFAULT_SETTINGS.translationPrecision
  }
  return merged
}

export async function saveSettings(s: EasyReadSettings): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: s })
}
