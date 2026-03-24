import { useEffect, useRef, useState } from "react"
import Markdown from "markdown-to-jsx"

import "./style.css"
import {
  DEFAULT_SETTINGS,
  type EasyReadSettings,
  type TranslationPrecision,
  loadSettings,
  saveSettings
} from "~settings"
import {
  deleteSettingsTemplate,
  type SettingsTemplateRecord,
  type SummaryRecord,
  querySettingsTemplates,
  querySummaryRecords,
  saveSettingsTemplate
} from "~summary-store"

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

type OptionTab = "settings" | "history" | "templates"
const HISTORY_PAGE_SIZE = 10

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString()
}

function OptionsPage() {
  const [activeTab, setActiveTab] = useState<OptionTab>("settings")
  const [form, setForm] = useState<EasyReadSettings>(DEFAULT_SETTINGS)
  const [hint, setHint] = useState<"saved" | "reset" | null>(null)
  const [applyHint, setApplyHint] = useState(false)
  const [rows, setRows] = useState<SummaryRecord[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [detail, setDetail] = useState<SummaryRecord | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [templates, setTemplates] = useState<SettingsTemplateRecord[]>([])
  const [templateSaving, setTemplateSaving] = useState(false)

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

  useEffect(() => {
    if (activeTab !== "history") return
    setHistoryLoading(true)
    querySummaryRecords(page, HISTORY_PAGE_SIZE)
      .then((res) => {
        setRows(res.records)
        setTotal(res.total)
      })
      .finally(() => {
        setHistoryLoading(false)
      })
  }, [activeTab, page])

  const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE))

  const refreshTemplates = async () => {
    const rows = await querySettingsTemplates(20)
    setTemplates(rows)
  }

  const copyRecord = async (record: SummaryRecord) => {
    const link = record.url.trim()
    const body = record.content.trim()
    if (!body) return
    const payload = `链接：${link || "（无）"}\n\n---\n\n${body}`
    try {
      await navigator.clipboard.writeText(payload)
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
      setCopiedId(record.id)
      copiedTimerRef.current = setTimeout(() => {
        setCopiedId(null)
        copiedTimerRef.current = null
      }, 2000)
    } catch {}
  }

  useEffect(() => {
    if (activeTab !== "settings" && activeTab !== "templates") return
    void refreshTemplates()
  }, [activeTab])

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    }
  }, [])

  const saveCurrentAsTemplate = async () => {
    const name = `模板 ${new Date().toLocaleString()}`
    setTemplateSaving(true)
    try {
      await saveSettingsTemplate({
        name,
        settings: form
      })
      await refreshTemplates()
    } finally {
      setTemplateSaving(false)
    }
  }

  const applyTemplate = async (t: SettingsTemplateRecord) => {
    const next: EasyReadSettings = { ...DEFAULT_SETTINGS, ...t.settings }
    setForm(next)
    await saveSettings(next)
    setHint("saved")
    setApplyHint(true)
  }

  useEffect(() => {
    if (!applyHint) return
    const timer = setTimeout(() => setApplyHint(false), 2000)
    return () => clearTimeout(timer)
  }, [applyHint])

  const removeTemplate = async (id: string) => {
    await deleteSettingsTemplate(id)
    await refreshTemplates()
  }

  return (
    <main className="box-border flex h-screen w-full gap-6 p-6 text-sm text-gray-800">
      <aside className="w-40 shrink-0 rounded-xl border border-gray-200 bg-gray-50 p-2">
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`mb-1 w-full rounded-lg px-3 py-2 text-left font-medium ${
            activeTab === "settings"
              ? "bg-blue-100 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}>
          基础设置
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("history")
            setPage(1)
          }}
          className={`w-full rounded-lg px-3 py-2 text-left font-medium ${
            activeTab === "history"
              ? "bg-blue-100 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}>
          历史记录
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("templates")}
          className={`mt-1 w-full rounded-lg px-3 py-2 text-left font-medium ${
            activeTab === "templates"
              ? "bg-blue-100 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}>
          模板管理
        </button>
      </aside>
      <section className="min-w-0 flex-1 overflow-hidden">
        {activeTab === "settings" ? (
          <div className="h-full overflow-y-auto pr-1">
            <h1 className="mb-6 text-lg font-semibold">选项</h1>
            <form className="flex max-w-xl flex-col gap-5" onSubmit={handleSubmit}>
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
                <button
                  type="button"
                  onClick={() => void saveCurrentAsTemplate()}
                  disabled={templateSaving}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-1">
                  {templateSaving ? "保存中..." : "保存为模板"}
                </button>
                {hint === "saved" ? <span className="text-green-600">已保存</span> : null}
                {hint === "reset" ? <span className="text-green-600">已重置</span> : null}
              </div>
            </form>
          </div>
        ) : activeTab === "history" ? (
          <div className="flex h-full min-h-0 flex-col">
            <h1 className="mb-4 text-lg font-semibold">历史记录</h1>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-gray-200 bg-white">
              <table className="min-w-full table-fixed text-xs">
                <thead className="sticky top-0 bg-gray-50 text-gray-600">
                  <tr>
                    <th className="w-40 border-b px-3 py-2 text-left font-medium">时间</th>
                    <th className="border-b px-3 py-2 text-left font-medium">链接</th>
                    <th className="w-36 border-b px-3 py-2 text-left font-medium">模型</th>
                    <th className="w-24 border-b px-3 py-2 text-left font-medium">语言</th>
                    <th className="w-36 border-b px-3 py-2 text-left font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {historyLoading ? (
                    <tr>
                      <td className="px-3 py-3 text-gray-500" colSpan={5}>
                        加载中...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td className="px-3 py-3 text-gray-500" colSpan={5}>
                        暂无记录
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="align-top">
                        <td className="border-b px-3 py-2 text-gray-600">{formatTime(r.createdAt)}</td>
                        <td className="border-b px-3 py-2">
                          <a
                            className="block truncate text-blue-600 hover:underline"
                            href={r.url}
                            target="_blank"
                            rel="noreferrer">
                            {r.url || "（无）"}
                          </a>
                        </td>
                        <td className="border-b px-3 py-2 text-gray-700">{r.model}</td>
                        <td className="border-b px-3 py-2 text-gray-700">{r.lang}</td>
                        <td className="border-b px-3 py-2 text-gray-700">
                          <button
                            type="button"
                            onClick={() => void copyRecord(r)}
                            className="mr-1 rounded border border-gray-300 bg-white px-2 py-1 text-[11px] text-gray-700 hover:bg-gray-50">
                            {copiedId === r.id ? "已复制" : "复制"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetail(r)}
                            className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] text-blue-700 hover:bg-blue-100">
                            详情
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-gray-600">
              <span>
                第 {Math.min(page, totalPages)} / {totalPages} 页，共 {total} 条
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || historyLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
                  上一页
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || historyLoading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
                  下一页
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-0 flex-col">
            <div className="mb-4 flex items-center gap-3">
              <h1 className="text-lg font-semibold">模板管理</h1>
              {applyHint ? <span className="text-xs text-green-600">应用成功</span> : null}
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-gray-200 bg-white">
              <table className="min-w-full table-fixed text-xs">
                <thead className="sticky top-0 bg-gray-50 text-gray-600">
                  <tr>
                    <th className="border-b px-3 py-2 text-left font-medium">大模型 Base URL</th>
                    <th className="w-44 border-b px-3 py-2 text-left font-medium">模型</th>
                    <th className="w-40 border-b px-3 py-2 text-left font-medium">API Key</th>
                    <th className="w-28 border-b px-3 py-2 text-left font-medium">总结输出语言</th>
                    <th className="w-36 border-b px-3 py-2 text-left font-medium">翻译 / 总结精确度</th>
                    <th className="w-32 border-b px-3 py-2 text-left font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.length === 0 ? (
                    <tr>
                      <td className="px-3 py-3 text-gray-500" colSpan={6}>
                        暂无模板
                      </td>
                    </tr>
                  ) : (
                    templates.map((t) => (
                      <tr key={t.id}>
                        <td className="border-b px-3 py-2 text-gray-700">
                          <span className="block truncate">{t.settings.baseUrl}</span>
                        </td>
                        <td className="border-b px-3 py-2 text-gray-700">
                          <span className="block truncate">{t.settings.model}</span>
                        </td>
                        <td className="border-b px-3 py-2 text-gray-700">
                          <span className="block truncate">
                            {t.settings.apiKey ? "****************" : ""}
                          </span>
                        </td>
                        <td className="border-b px-3 py-2 text-gray-700">{t.settings.summaryLang}</td>
                        <td className="border-b px-3 py-2 text-gray-700">
                          {t.settings.translationPrecision}
                        </td>
                        <td className="border-b px-3 py-2 text-gray-700">
                          <button
                            type="button"
                            onClick={() => applyTemplate(t)}
                            className="mr-1 rounded border border-gray-300 bg-white px-2 py-1 text-[11px] hover:bg-gray-50">
                            应用
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeTemplate(t.id)}
                            className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-700 hover:bg-red-100">
                            删除
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      {detail ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6">
          <div className="flex h-[85vh] w-[min(960px,100%)] flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-base font-semibold text-gray-900">摘要详情</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyRecord(detail)}
                  className="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
                  {copiedId === detail.id ? "已复制" : "复制"}
                </button>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
                  关闭
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-b bg-gray-50 px-4 py-2 text-xs text-gray-600">
              <div className="truncate">时间：{formatTime(detail.createdAt)}</div>
              <div className="truncate">模型：{detail.model}</div>
              <div className="truncate">语言：{detail.lang}</div>
              <div className="truncate">
                链接：
                <a
                  className="ml-1 text-blue-600 hover:underline"
                  href={detail.url}
                  target="_blank"
                  rel="noreferrer">
                  {detail.url || "（无）"}
                </a>
              </div>
            </div>
            <div className="easy-read-md min-h-0 flex-1 overflow-auto p-4 text-sm text-gray-800">
              <Markdown>{detail.content}</Markdown>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

export default OptionsPage
