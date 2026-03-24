const MAX_CHARS = 120_000

export async function getActiveTabPageText(): Promise<{
  text: string
  error?: string
}> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const tab = tabs[0]
  if (!tab?.id) return { text: "", error: "无活动标签页" }
  const u = tab.url ?? ""
  if (
    u.startsWith("chrome://") ||
    u.startsWith("chrome-extension://") ||
    u.startsWith("edge://") ||
    u.startsWith("about:")
  ) {
    return { text: "", error: "该页面无法抓取正文" }
  }
  try {
    const [inj] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const article = document.querySelector("article")
        const main = document.querySelector("main")
        const root = article ?? main ?? document.body
        return (root?.innerText ?? "").trim()
      }
    })
    const raw = (inj?.result as string) ?? ""
    const text = raw.length > MAX_CHARS ? raw.slice(0, MAX_CHARS) : raw
    if (!text) return { text: "", error: "页面正文为空" }
    return { text }
  } catch {
    return { text: "", error: "无法读取页面内容" }
  }
}
