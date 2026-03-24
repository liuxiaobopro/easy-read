import { useEffect, useRef, useState } from "react"
import Markdown from "markdown-to-jsx"

import "./style.css"
import { loadSettings } from "~settings"
import { streamChatCompletion } from "~stream-chat"
import { getActiveTabPageText } from "~tab-content"

function SidePanel() {
  const [url, setUrl] = useState("")
  const [summary, setSummary] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const u = tabs[0]?.url
      if (u) setUrl(u)
    })
  }, [])

  const summarize = async () => {
    setErr(null)
    setSummary("")
    const settings = await loadSettings()
    if (!settings.apiKey.trim()) {
      setErr("请先在选项中填写 API Key")
      return
    }
    const { text, error: grabErr } = await getActiveTabPageText()
    if (grabErr || !text) {
      setErr(grabErr ?? "无正文可总结")
      return
    }
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    const signal = abortRef.current.signal
    const systemPrompt = `你是阅读助手。根据用户提供的网页正文做简洁总结，使用符合 BCP-47 语言标签「${settings.summaryLang}」的语言书写全文。`
    setBusy(true)
    try {
      await streamChatCompletion({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
        systemPrompt,
        userContent: `网页地址（仅供参考）：${url}\n\n---\n\n${text}`,
        signal,
        onDelta: (chunk) => {
          setSummary((prev) => prev + chunk)
        }
      })
    } catch (e) {
      if ((e as Error).name === "AbortError") return
      setErr((e as Error).message || "请求失败")
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col gap-3 p-4 text-sm text-gray-800">
      <h1 className="text-base font-semibold text-gray-900">Easy read</h1>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-gray-600">当前页面地址</span>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full rounded border border-gray-300 px-2 py-1.5 text-xs text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          spellCheck={false}
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => void summarize()}
        className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1">
        {busy ? "总结中…" : "总结"}
      </button>
      {err ? <p className="text-xs text-red-600">{err}</p> : null}
      <div className="easy-read-md min-h-[120px] flex-1 overflow-auto rounded border border-gray-200 bg-gray-50 p-3 text-xs leading-relaxed text-gray-800">
        {busy && !summary ? (
          <span className="text-gray-500">…</span>
        ) : (
          <Markdown>{summary}</Markdown>
        )}
      </div>
    </main>
  )
}

export default SidePanel
