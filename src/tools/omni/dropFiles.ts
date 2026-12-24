export const MAX_DROPPED_FILES = 200

const MAX_TEXT_RELAY_BYTES = 5 * 1024 * 1024

export interface DroppedFileEntry {
  file: File
  relativePath: string
}

interface WebkitEntryLike {
  name?: string
  fullPath?: string
  isFile: boolean
  isDirectory: boolean
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntryLike[]) => void, err?: (e: unknown) => void) => void
  }
}

function sanitizeRelativePath(raw: string, fallbackName: string): string {
  const parts = raw
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg && seg !== '.' && seg !== '..')
  if (parts.length === 0) return fallbackName
  return parts.join('/')
}

async function readEntryFiles(
  entry: WebkitEntryLike,
  out: DroppedFileEntry[],
  prefix: string,
): Promise<void> {
  if (out.length >= MAX_DROPPED_FILES) return
  if (entry.isFile && entry.file) {
    const file = await new Promise<File | null>((resolve) => {
      entry.file!(
        (f) => resolve(f),
        () => resolve(null),
      )
    })
    if (file && !file.name.startsWith('.')) {
      const candidate = entry.fullPath
        ? entry.fullPath.replace(/^\/+/, '')
        : prefix
          ? `${prefix}/${file.name}`
          : file.name
      out.push({
        file,
        relativePath: sanitizeRelativePath(candidate, file.name),
      })
    }
    return
  }
  if (entry.isDirectory && entry.createReader) {
    const dirName = entry.name?.trim() || ''
    if (dirName.startsWith('.')) return
    const nextPrefix = prefix ? `${prefix}/${dirName}` : dirName
    const reader = entry.createReader()
    const readBatch = (): Promise<WebkitEntryLike[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([]),
        )
      })
    while (out.length < MAX_DROPPED_FILES) {
      const batch = await readBatch()
      if (batch.length === 0) break
      for (const child of batch) {
        if (out.length >= MAX_DROPPED_FILES) break
        await readEntryFiles(child, out, nextPrefix)
      }
    }
  }
}

/**
 * Extract dropped files from a DataTransfer, recursively traversing folders
 * while preserving each file's sanitized relative path.
 */
export async function extractDroppedFilesWithPaths(
  dt: DataTransfer,
): Promise<DroppedFileEntry[]> {
  const items = dt.items
  if (items && items.length > 0) {
    const entries: WebkitEntryLike[] = []
    for (const item of Array.from(items)) {
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => WebkitEntryLike | null
      }
      const entry = withEntry.webkitGetAsEntry?.()
      if (entry) entries.push(entry)
    }
    if (entries.length > 0) {
      const out: DroppedFileEntry[] = []
      for (const entry of entries) {
        if (out.length >= MAX_DROPPED_FILES) break
        await readEntryFiles(entry, out, '')
      }
      if (out.length > 0) return out
    }
  }
  return Array.from(dt.files ?? [])
    .slice(0, MAX_DROPPED_FILES)
    .map((file) => {
      const webkitRel = (file as File & { webkitRelativePath?: string }).webkitRelativePath
      return {
        file,
        relativePath: sanitizeRelativePath(webkitRel || file.name, file.name),
      }
    })
}

/**
 * Extract dropped files from a DataTransfer, recursively traversing folders when present.
 */
export async function extractDroppedFiles(dt: DataTransfer): Promise<File[]> {
  const entries = await extractDroppedFilesWithPaths(dt)
  return entries.map((e) => e.file)
}

export function hasDroppedFiles(dt: DataTransfer | null | undefined): boolean {
  if (!dt) return false
  return Array.from(dt.types ?? []).includes('Files')
}

const TEXT_LIKE_EXT =
  /\.(txt|md|markdown|json|jsonl|ndjson|csv|tsv|ya?ml|xml|html?|css|scss|less|js|mjs|cjs|ts|tsx|jsx|sql|log|env|ini|toml|conf|sh|py|go|rs|java|svg|pem|crt|csr|diff|patch)$/i

export function isTextLikeFile(file: File): boolean {
  if (file.size > MAX_TEXT_RELAY_BYTES) return false
  if (
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    file.type === 'application/javascript' ||
    file.type === 'image/svg+xml'
  ) {
    return true
  }
  return TEXT_LIKE_EXT.test(file.name)
}
