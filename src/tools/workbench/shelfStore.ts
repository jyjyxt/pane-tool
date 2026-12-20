/**
 * Local-only IndexedDB Asset Shelf for PaneTool.
 * Persists files (images, PDFs, audio/video, etc.) and text snippets across
 * tool switches and reloads — zero cloud upload.
 */

export interface ShelfTextItem {
  id: string
  kind: 'text'
  label: string
  text: string
  charCount: number
  sourceToolId?: string
  createdAt: number
}

export interface ShelfFileItem {
  id: string
  kind: 'file'
  label: string
  fileName: string
  mimeType: string
  size: number
  blob: Blob
  previewUrl?: string
  sourceToolId?: string
  createdAt: number
}

export type ShelfItem = ShelfTextItem | ShelfFileItem

const DB_NAME = 'panetool_asset_shelf_v1'
const STORE_NAME = 'items'
const MAX_ITEMS = 30
const MAX_TOTAL_BYTES = 80 * 1024 * 1024 // 80 MB soft cap

interface RawShelfRecord {
  id: string
  kind: 'text' | 'file'
  label: string
  text?: string
  charCount?: number
  fileName?: string
  mimeType?: string
  size?: number
  blob?: Blob
  sourceToolId?: string
  createdAt: number
}

function openShelfDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function toShelfItem(rec: RawShelfRecord): ShelfItem {
  if (rec.kind === 'file' && rec.blob) {
    const isImage =
      (rec.mimeType ?? '').startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(rec.fileName ?? '')
    return {
      id: rec.id,
      kind: 'file',
      label: rec.label,
      fileName: rec.fileName ?? rec.label,
      mimeType: rec.mimeType || rec.blob.type || 'application/octet-stream',
      size: rec.size ?? rec.blob.size,
      blob: rec.blob,
      previewUrl: isImage ? URL.createObjectURL(rec.blob) : undefined,
      sourceToolId: rec.sourceToolId,
      createdAt: rec.createdAt,
    }
  }
  const text = rec.text ?? ''
  return {
    id: rec.id,
    kind: 'text',
    label: rec.label,
    text,
    charCount: rec.charCount ?? text.length,
    sourceToolId: rec.sourceToolId,
    createdAt: rec.createdAt,
  }
}

export async function loadShelfItems(): Promise<ShelfItem[]> {
  const db = await openShelfDb()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => {
        const rows = (req.result as RawShelfRecord[] | undefined) ?? []
        rows.sort((a, b) => b.createdAt - a.createdAt)
        resolve(rows.map(toShelfItem))
      }
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

async function pruneOldRecords(db: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()
      req.onsuccess = () => {
        const rows = ((req.result as RawShelfRecord[] | undefined) ?? []).sort(
          (a, b) => b.createdAt - a.createdAt,
        )
        let runningBytes = 0
        const toDelete: string[] = []
        rows.forEach((row, idx) => {
          const byteSize = row.kind === 'file' ? (row.size ?? 0) : (row.text?.length ?? 0) * 2
          if (idx >= MAX_ITEMS || runningBytes + byteSize > MAX_TOTAL_BYTES) {
            toDelete.push(row.id)
          } else {
            runningBytes += byteSize
          }
        })
        for (const id of toDelete) {
          store.delete(id)
        }
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      }
      req.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function putShelfText(params: {
  text: string
  label?: string
  sourceToolId?: string
}): Promise<ShelfTextItem | null> {
  const clean = params.text
  if (!clean.trim()) return null

  const firstLine = clean.trim().split(/\r?\n/)[0]?.slice(0, 42) || 'Text snippet'
  const rec: RawShelfRecord = {
    id: `shf_t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    kind: 'text',
    label: params.label?.trim() || firstLine,
    text: clean.slice(0, 500_000),
    charCount: clean.length,
    sourceToolId: params.sourceToolId,
    createdAt: Date.now(),
  }

  const db = await openShelfDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(rec)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
    await pruneOldRecords(db)
  }

  return toShelfItem(rec) as ShelfTextItem
}

export async function putShelfFiles(params: {
  files: File[]
  sourceToolId?: string
}): Promise<ShelfFileItem[]> {
  if (params.files.length === 0) return []
  const db = await openShelfDb()
  const created: ShelfFileItem[] = []

  const now = Date.now()
  const records: RawShelfRecord[] = params.files.map((file, i) => ({
    id: `shf_f_${(now + i).toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    kind: 'file',
    label: file.name,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    blob: file,
    sourceToolId: params.sourceToolId,
    createdAt: now + i,
  }))

  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        for (const rec of records) {
          store.put(rec)
        }
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
    await pruneOldRecords(db)
  }

  for (const rec of records) {
    created.push(toShelfItem(rec) as ShelfFileItem)
  }
  return created
}

export async function deleteShelfItem(id: string): Promise<void> {
  const db = await openShelfDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearAllShelfItems(): Promise<void> {
  const db = await openShelfDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export function shelfFileItemToFile(item: ShelfFileItem): File {
  return new File([item.blob], item.fileName, {
    type: item.mimeType || 'application/octet-stream',
    lastModified: item.createdAt,
  })
}
