export interface StoredPartialTransfer {
  fileKey: string
  name: string
  relativePath?: string
  mime: string
  size: number
  chunkSize: number
  totalChunks: number
  nextChunkIndex: number
  receivedBytes: number
  targetToolId?: string
  fromScanner?: boolean
  updatedAt: number
  expiresAt: number
}

interface StoredChunkRecord {
  fileKey: string
  index: number
  data: ArrayBuffer
}

const DB_NAME = 'panetool-airpane-resume'
const DB_VERSION = 1
const STORE_TRANSFERS = 'transfers'
const STORE_CHUNKS = 'chunks'

/** Keep unfinished partial transfers locally for 24 hours so users can resume later. */
export const PARTIAL_TTL_MS = 24 * 60 * 60 * 1000

let dbPromise: Promise<IDBDatabase | null> | null = null
let useMemoryOnly = false

const memoryTransfers = new Map<string, StoredPartialTransfer>()
const memoryChunks = new Map<string, Map<number, Uint8Array>>()

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = 'name' in err ? String((err as { name?: unknown }).name) : ''
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
}

function openResumeDb(): Promise<IDBDatabase | null> {
  if (useMemoryOnly || typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_TRANSFERS)) {
          db.createObjectStore(STORE_TRANSFERS, { keyPath: 'fileKey' })
        }
        if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
          const chunkStore = db.createObjectStore(STORE_CHUNKS, {
            keyPath: ['fileKey', 'index'],
          })
          chunkStore.createIndex('by_file', 'fileKey', { unique: false })
        }
      }
      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }
      req.onerror = () => {
        useMemoryOnly = true
        dbPromise = null
        resolve(null)
      }
      req.onblocked = () => {
        useMemoryOnly = true
        dbPromise = null
        resolve(null)
      }
    } catch {
      useMemoryOnly = true
      dbPromise = null
      resolve(null)
    }
  })

  return dbPromise
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export async function purgeExpiredPartials(now = Date.now()): Promise<void> {
  for (const [key, meta] of memoryTransfers.entries()) {
    if (meta.expiresAt <= now) {
      memoryTransfers.delete(key)
      memoryChunks.delete(key)
    }
  }

  const db = await openResumeDb()
  if (!db) return

  try {
    const readTx = db.transaction(STORE_TRANSFERS, 'readonly')
    const all = (await reqToPromise(
      readTx.objectStore(STORE_TRANSFERS).getAll(),
    )) as StoredPartialTransfer[]
    const expiredKeys = all.filter((item) => item.expiresAt <= now).map((item) => item.fileKey)
    for (const key of expiredKeys) {
      await deletePartial(key)
    }
  } catch {
    // Ignore background cleanup failures
  }
}

export async function listPartials(): Promise<StoredPartialTransfer[]> {
  const now = Date.now()
  const db = await openResumeDb()
  if (!db) {
    return Array.from(memoryTransfers.values())
      .filter((item) => item.expiresAt > now)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }

  try {
    const tx = db.transaction(STORE_TRANSFERS, 'readonly')
    const rows = (await reqToPromise(
      tx.objectStore(STORE_TRANSFERS).getAll(),
    )) as StoredPartialTransfer[]
    return rows
      .filter((item) => item.expiresAt > now)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return Array.from(memoryTransfers.values())
      .filter((item) => item.expiresAt > now)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }
}

export async function getPartial(fileKey: string): Promise<StoredPartialTransfer | null> {
  const now = Date.now()
  const db = await openResumeDb()
  if (!db) {
    const mem = memoryTransfers.get(fileKey)
    if (!mem || mem.expiresAt <= now) return null
    return { ...mem }
  }

  try {
    const tx = db.transaction(STORE_TRANSFERS, 'readonly')
    const row = (await reqToPromise(
      tx.objectStore(STORE_TRANSFERS).get(fileKey),
    )) as StoredPartialTransfer | undefined
    if (!row || row.expiresAt <= now) return null
    return row
  } catch {
    const mem = memoryTransfers.get(fileKey)
    if (!mem || mem.expiresAt <= now) return null
    return { ...mem }
  }
}

export async function initOrUpdatePartial(meta: StoredPartialTransfer): Promise<void> {
  const db = await openResumeDb()
  if (!db) {
    memoryTransfers.set(meta.fileKey, { ...meta })
    if (!memoryChunks.has(meta.fileKey)) {
      memoryChunks.set(meta.fileKey, new Map())
    }
    return
  }

  try {
    const tx = db.transaction(STORE_TRANSFERS, 'readwrite')
    tx.objectStore(STORE_TRANSFERS).put(meta)
    await txDone(tx)
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error('storage-full')
    }
    // Fallback to memory if IDB unexpectedly fails
    memoryTransfers.set(meta.fileKey, { ...meta })
    if (!memoryChunks.has(meta.fileKey)) {
      memoryChunks.set(meta.fileKey, new Map())
    }
  }
}

export async function appendChunkBatch(
  meta: StoredPartialTransfer,
  batch: ReadonlyArray<{ index: number; bytes: Uint8Array }>,
): Promise<void> {
  if (batch.length === 0) {
    await initOrUpdatePartial(meta)
    return
  }

  const db = await openResumeDb()
  if (!db) {
    memoryTransfers.set(meta.fileKey, { ...meta })
    let map = memoryChunks.get(meta.fileKey)
    if (!map) {
      map = new Map()
      memoryChunks.set(meta.fileKey, map)
    }
    for (const item of batch) {
      map.set(item.index, item.bytes)
    }
    return
  }

  try {
    const tx = db.transaction([STORE_CHUNKS, STORE_TRANSFERS], 'readwrite')
    const chunkStore = tx.objectStore(STORE_CHUNKS)
    const transferStore = tx.objectStore(STORE_TRANSFERS)

    for (const item of batch) {
      const exactBuffer =
        item.bytes.byteOffset === 0 && item.bytes.byteLength === item.bytes.buffer.byteLength
          ? (item.bytes.buffer as ArrayBuffer)
          : item.bytes.slice().buffer
      const record: StoredChunkRecord = {
        fileKey: meta.fileKey,
        index: item.index,
        data: exactBuffer,
      }
      chunkStore.put(record)
    }
    transferStore.put(meta)
    await txDone(tx)
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error('storage-full')
    }
    throw err
  }
}

export async function assemblePartialFile(meta: StoredPartialTransfer): Promise<File | null> {
  if (meta.size === 0) {
    return new File([], meta.name, {
      type: meta.mime,
      lastModified: Date.now(),
    })
  }

  const db = await openResumeDb()
  if (!db) {
    const map = memoryChunks.get(meta.fileKey)
    if (!map) return null
    const parts: BlobPart[] = []
    for (let i = 0; i < meta.totalChunks; i++) {
      const chunk = map.get(i)
      if (!chunk) return null
      parts.push(chunk as unknown as BlobPart)
    }
    return new File(parts, meta.name, {
      type: meta.mime,
      lastModified: Date.now(),
    })
  }

  const tx = db.transaction(STORE_CHUNKS, 'readonly')
  const store = tx.objectStore(STORE_CHUNKS)
  const range = IDBKeyRange.bound([meta.fileKey, 0], [meta.fileKey, meta.totalChunks - 1])
  const records = (await reqToPromise(store.getAll(range))) as StoredChunkRecord[]

  if (records.length < meta.totalChunks) {
    return null
  }

  records.sort((a, b) => a.index - b.index)
  const parts: BlobPart[] = new Array<BlobPart>(meta.totalChunks)
  for (let i = 0; i < meta.totalChunks; i++) {
    const rec = records[i]
    if (!rec || rec.index !== i) return null
    parts[i] = rec.data
  }

  return new File(parts, meta.name, {
    type: meta.mime,
    lastModified: Date.now(),
  })
}

export async function deletePartial(fileKey: string): Promise<void> {
  memoryTransfers.delete(fileKey)
  memoryChunks.delete(fileKey)

  const db = await openResumeDb()
  if (!db) return

  try {
    const tx = db.transaction([STORE_CHUNKS, STORE_TRANSFERS], 'readwrite')
    tx.objectStore(STORE_TRANSFERS).delete(fileKey)
    const index = tx.objectStore(STORE_CHUNKS).index('by_file')
    const cursorReq = index.openKeyCursor(IDBKeyRange.only(fileKey))
    await new Promise<void>((resolve, reject) => {
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result
        if (cursor) {
          tx.objectStore(STORE_CHUNKS).delete(cursor.primaryKey)
          cursor.continue()
        } else {
          resolve()
        }
      }
      cursorReq.onerror = () => reject(cursorReq.error ?? new Error('Cursor failed'))
    })
    await txDone(tx)
  } catch {
    // Ignore deletion errors
  }
}

export async function clearAllPartials(): Promise<void> {
  memoryTransfers.clear()
  memoryChunks.clear()

  const db = await openResumeDb()
  if (!db) return

  try {
    const tx = db.transaction([STORE_CHUNKS, STORE_TRANSFERS], 'readwrite')
    tx.objectStore(STORE_CHUNKS).clear()
    tx.objectStore(STORE_TRANSFERS).clear()
    await txDone(tx)
  } catch {
    // Ignore clear errors
  }
}
