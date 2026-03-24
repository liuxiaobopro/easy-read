import { useEffect, useState } from "react"

import "./style.css"
import {
  DEFAULT_SETTINGS,
  type EasyReadSettings,
  type TranslationPrecision,
  loadSettings,
  saveSettings
} from "~settings"

const PRECISION_OPTIONS: { value: TranslationPrecision; label: string }[] = [
  { value: "brief", label: "简略（更快，概括为主）" },
  { value: "standard", label: "标准（平衡）" },
  { value: "precise", label: "精确（更贴原文与术语）" }
]

const LANG_OPTIONS: { value: string; label: string }[] = [
  { value: "zh-CN", label: "简体中文" },
  { value: "zh-TW", label: "繁體中文" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
  { value: "ko", label: "한국어" }
]

function OptionsPage() {
  const [form, setForm] = useState<EasyReadSettings>(DEFAULT_SETTINGS)
  const [hint, setHint] = useState<"saved" | "reset" | null>(null)

  useEffect(() => {
    loadSettings().then(setForm)
  }, [])

  const update = <K extends keyof EasyReadSettings>(key: K, value: EasyReadSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setHint(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveSettings(form)
    setHint("saved")
  }

  const handleReset = async () => {
    const next = { ...DEFAULT_SETTINGS }
    setForm(next)
    await saveSettings(next)
    setHint("reset")
  }

  return (
    <main className="max-w-xl p-6 text-sm text-gray-800">
      <h1 className="mb-6 text-lg font-semibold">选项</h1>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-gray-700">大模型 Base URL</span>
          <input
            type="url"
            value={form.baseUrl}
            onChange={(e) => update("baseUrl", e.target.value)}
            className="rounded border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-gray-700">模型</span>
          <input
            type="text"
            value={form.model}
            onChange={(e) => update("model", e.target.value)}
            className="rounded border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="gpt-4o-mini"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-gray-700">API Key</span>
          <input
            type="password"
            value={form.apiKey}
            onChange={(e) => update("apiKey", e.target.value)}
            className="rounded border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="sk-…"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-gray-700">总结输出语言</span>
          <select
            value={form.summaryLang}
            onChange={(e) => update("summaryLang", e.target.value)}
            className="rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
            {LANG_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-gray-700">翻译 / 总结精确度</span>
          <select
            value={form.translationPrecision}
            onChange={(e) =>
              update("translationPrecision", e.target.value as TranslationPrecision)
            }
            className="rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
            {PRECISION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1">
            保存
          </button>
          <button
            type="button"
            onClick={() => void handleReset()}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1">
            重置参数
          </button>
          {hint === "saved" ? <span className="text-green-600">已保存</span> : null}
          {hint === "reset" ? <span className="text-green-600">已重置</span> : null}
        </div>
      </form>
    </main>
  )
}

export default OptionsPage
