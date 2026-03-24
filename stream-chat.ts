import { DEFAULT_SETTINGS } from "~settings"

export type StreamChatParams = {
  baseUrl: string
  apiKey: string
  model?: string
  systemPrompt: string
  userContent: string
  onDelta: (chunk: string) => void
  signal?: AbortSignal
}

export async function streamChatCompletion(p: StreamChatParams): Promise<void> {
  const base = p.baseUrl.replace(/\/$/, "")
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${p.apiKey}`
    },
    body: JSON.stringify({
      model: (p.model?.trim() || DEFAULT_SETTINGS.model).trim(),
      stream: true,
      messages: [
        { role: "system", content: p.systemPrompt },
        { role: "user", content: p.userContent }
      ]
    }),
    signal: p.signal
  })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(t || `${res.status} ${res.statusText}`)
  }
  const reader = res.body?.getReader()
  if (!reader) throw new Error("无响应流")
  const decoder = new TextDecoder()
  let carry = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    carry += decoder.decode(value, { stream: true })
    const parts = carry.split("\n")
    carry = parts.pop() ?? ""
    for (const line of parts) {
      const trimmed = line.trim()
      if (!trimmed.startsWith("data:")) continue
      const data = trimmed.slice(5).trim()
      if (data === "[DONE]") continue
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[]
        }
        const piece = json.choices?.[0]?.delta?.content
        if (piece) p.onDelta(piece)
      } catch {}
    }
  }
  const rest = carry.trim()
  if (rest.startsWith("data:")) {
    const data = rest.slice(5).trim()
    if (data && data !== "[DONE]") {
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[]
        }
        const piece = json.choices?.[0]?.delta?.content
        if (piece) p.onDelta(piece)
      } catch {}
    }
  }
}
