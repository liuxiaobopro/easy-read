import { type EasyReadSettings } from "~settings"

export type SummaryRecord = {
  id: string
  createdAt: number
  url: string
  model: string
  lang: string
  content: string
}

export type SettingsTemplateRecord = {
  id: string
  createdAt: number
  name: string
  settings: EasyReadSettings
}

const DB_NAME = "easy-read-db"
const DB_VERSION = 2
const STORE_NAME = "summaries"
const TEMPLATE_STORE_NAME = "settings-templates"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" })
        store.createIndex("createdAt", "createdAt", { unique: false })
      }
      if (!db.objectStoreNames.contains(TEMPLATE_STORE_NAME)) {
        const store = db.createObjectStore(TEMPLATE_STORE_NAME, { keyPath: "id" })
        store.createIndex("createdAt", "createdAt", { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error("open indexeddb failed"))
  })
}

export async function saveSummaryRecord(
  payload: Omit<SummaryRecord, "id" | "createdAt">
): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("save summary failed"))
    tx.objectStore(STORE_NAME).put({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      ...payload
    } satisfies SummaryRecord)
  })
  db.close()
}

export async function querySummaryRecords(
  page: number,
  pageSize: number
): Promise<{ total: number; records: SummaryRecord[] }> {
  const safePage = Math.max(1, Math.floor(page))
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)))
  const offset = (safePage - 1) * safePageSize
  const db = await openDb()

  const total = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const req = tx.objectStore(STORE_NAME).count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error("count summaries failed"))
  })

  const records = await new Promise<SummaryRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const index = tx.objectStore(STORE_NAME).index("createdAt")
    const req = index.openCursor(null, "prev")
    const out: SummaryRecord[] = []
    let skipped = false

    req.onsuccess = () => {
      const cursor = req.result
      if (!cursor) {
        resolve(out)
        return
      }
      if (!skipped && offset > 0) {
        skipped = true
        cursor.advance(offset)
        return
      }
      out.push(cursor.value as SummaryRecord)
      if (out.length >= safePageSize) {
        resolve(out)
        return
      }
      cursor.continue()
    }

    req.onerror = () => reject(req.error ?? new Error("query summaries failed"))
  })

  db.close()
  return { total, records }
}

export async function saveSettingsTemplate(
  payload: Omit<SettingsTemplateRecord, "id" | "createdAt">
): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TEMPLATE_STORE_NAME, "readwrite")
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("save template failed"))
    tx.objectStore(TEMPLATE_STORE_NAME).put({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      ...payload
    } satisfies SettingsTemplateRecord)
  })
  db.close()
}

export async function querySettingsTemplates(
  limit = 20
): Promise<SettingsTemplateRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
  const db = await openDb()
  const rows = await new Promise<SettingsTemplateRecord[]>((resolve, reject) => {
    const tx = db.transaction(TEMPLATE_STORE_NAME, "readonly")
    const index = tx.objectStore(TEMPLATE_STORE_NAME).index("createdAt")
    const req = index.openCursor(null, "prev")
    const out: SettingsTemplateRecord[] = []

    req.onsuccess = () => {
      const cursor = req.result
      if (!cursor || out.length >= safeLimit) {
        resolve(out)
        return
      }
      out.push(cursor.value as SettingsTemplateRecord)
      cursor.continue()
    }

    req.onerror = () => reject(req.error ?? new Error("query templates failed"))
  })
  db.close()
  return rows
}

export async function deleteSettingsTemplate(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TEMPLATE_STORE_NAME, "readwrite")
    tx.objectStore(TEMPLATE_STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("delete template failed"))
  })
  db.close()
}
