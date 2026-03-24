import Markdown from "markdown-to-jsx"
import { useEffect, useRef, useState } from "react"

import "./style.css"

import { loadSettings, precisionInstruction } from "~settings"
import { streamChatCompletion } from "~stream-chat"
import { saveSummaryRecord } from "~summary-store"
import { getActiveTabPageText } from "~tab-content"

function LoadingMark() {
  return (
    <div className="easy-read-loader-shell" aria-hidden role="presentation">
      <div className="easy-read-loader">
        <span className="easy-read-loader-line" />
        <span className="easy-read-loader-line" />
        <span className="easy-read-loader-line" />
      </div>
    </div>
  )
}

function SidePanel() {
  const [url, setUrl] = useState("")
  const [summary, setSummary] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const sync = () => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const u = tabs[0]?.url
        if (u) setUrl(u)
      })
    }
    sync()

    const onActivated = (info: chrome.tabs.TabActiveInfo) => {
      chrome.windows.getCurrent((w) => {
        if (w.id == null || w.id !== info.windowId) return
        chrome.tabs.get(info.tabId, (tab) => {
          if (chrome.runtime.lastError) return
          if (tab.url) setUrl(tab.url)
        })
      })
    }

    const onUpdated = (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo
    ) => {
      if (changeInfo.url === undefined) return
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id === tabId) setUrl(changeInfo.url!)
      })
    }

    chrome.tabs.onActivated.addListener(onActivated)
    chrome.tabs.onUpdated.addListener(onUpdated)

    return () => {
      chrome.tabs.onActivated.removeListener(onActivated)
      chrome.tabs.onUpdated.removeListener(onUpdated)
    }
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
    const systemPrompt = `你是阅读助手。根据用户提供的网页正文做总结，全文使用符合 BCP-47 语言标签「${settings.summaryLang}」的语言书写。
表达要求：${precisionInstruction(settings.translationPrecision)}`
    let full = ""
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
          full += chunk
          setSummary(full)
        }
      })
      const content = full.trim()
      if (content) {
        await saveSummaryRecord({
          url: url.trim(),
          model: settings.model.trim(),
          lang: settings.summaryLang,
          content
        })
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return
      setErr((e as Error).message || "请求失败")
    } finally {
      setBusy(false)
    }
  }

  const copyLinkAndSummary = async () => {
    const link = url.trim()
    const body = summary.trim()
    if (!body) return
    const payload = `链接：${link || "（无）"}\n\n---\n\n${body}`
    try {
      await navigator.clipboard.writeText(payload)
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
      setCopied(true)
      copiedTimerRef.current = setTimeout(() => {
        setCopied(false)
        copiedTimerRef.current = null
      }, 2000)
    } catch {
      setErr("复制失败")
    }
  }

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    }
  }, [])

  return (
    <main className="box-border flex h-screen max-h-screen flex-col gap-3 overflow-hidden p-4 text-sm text-gray-800">
      <input
        type="text"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="w-full rounded border border-gray-300 px-2 py-1.5 text-xs text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        spellCheck={false}
      />
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void summarize()}
          className="min-w-0 flex-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1">
          {busy ? "总结中…" : "总结"}
        </button>
        <button
          type="button"
          disabled={!summary.trim()}
          onClick={() => void copyLinkAndSummary()}
          className="shrink-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1">
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      {err ? <p className="text-xs text-red-600">{err}</p> : null}
      <div
        className={
          busy && !summary
            ? "easy-read-md box-border flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded border border-gray-200 bg-gray-50 p-3 text-xs leading-relaxed text-gray-800"
            : "easy-read-md box-border min-h-0 flex-1 overflow-y-auto overflow-x-hidden rounded border border-gray-200 bg-gray-50 p-3 text-xs leading-relaxed text-gray-800"
        }>
        {busy && !summary ? <LoadingMark /> : <Markdown>{summary}</Markdown>}
      </div>
    </main>
  )
}

export default SidePanel
