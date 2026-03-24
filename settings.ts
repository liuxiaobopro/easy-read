export type EasyReadSettings = {
  baseUrl: string
  apiKey: string
  summaryLang: string
}

export const DEFAULT_SETTINGS: EasyReadSettings = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  summaryLang: "zh-CN"
}

const KEY = "easyReadSettings"

export async function loadSettings(): Promise<EasyReadSettings> {
  const data = await chrome.storage.sync.get(KEY)
  const raw = data[KEY] as Partial<EasyReadSettings> | undefined
  return { ...DEFAULT_SETTINGS, ...raw }
}

export async function saveSettings(s: EasyReadSettings): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: s })
}
