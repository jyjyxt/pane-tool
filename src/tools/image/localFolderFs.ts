import { trackToolOutput } from '#/lib/analytics'

/**
 * Browser File System Access API utilities for local folder batch processing
 * and watch-folder automation (zero server uploads, Chromium native support
 * with clean fallback on unsupported browsers).
 */

export interface FsWritableFileStream {
  write: (data: Blob | BufferSource | string) => Promise<void>
  close: () => Promise<void>
}

export interface FsFileHandle {
  readonly kind: 'file'
  readonly name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<FsWritableFileStream>
}

export interface FsDirectoryHandle {
  readonly kind: 'directory'
  readonly name: string
  values: () => AsyncIterableIterator<FsFileHandle | FsDirectoryHandle>
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FsDirectoryHandle>
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FsFileHandle>
  queryPermission?: (descriptor: {
    mode?: 'read' | 'readwrite'
  }) => Promise<'granted' | 'denied' | 'prompt'>
  requestPermission?: (descriptor: {
    mode?: 'read' | 'readwrite'
  }) => Promise<'granted' | 'denied' | 'prompt'>
}

interface WindowWithFsAccess extends Window {
  showDirectoryPicker?: (options?: {
    id?: string
    mode?: 'read' | 'readwrite'
    startIn?: 'desktop' | 'documents' | 'downloads' | 'pictures'
  }) => Promise<FsDirectoryHandle>
}

const IMAGE_FILE_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico)$/i
const HEIC_FILE_RE = /\.(heic|heif)$/i

export const DEFAULT_OUTPUT_SUBDIR = 'panetool-output'

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false
  return typeof (window as WindowWithFsAccess).showDirectoryPicker === 'function'
}

export function isSupportedImageFile(
  file: Pick<File, 'name' | 'type'>,
  options?: { includeHeic?: boolean },
): boolean {
  if (options?.includeHeic) {
    const lowerType = file.type.toLowerCase()
    if (
      lowerType === 'image/heic' ||
      lowerType === 'image/heif' ||
      HEIC_FILE_RE.test(file.name)
    ) {
      return true
    }
  }
  return file.type.startsWith('image/') || IMAGE_FILE_RE.test(file.name)
}

export function getFileFingerprint(file: Pick<File, 'name' | 'size' | 'lastModified'>): string {
  return `${file.name}::${file.size}::${file.lastModified}`
}

export async function pickLocalDirectory(options?: {
  mode?: 'read' | 'readwrite'
  id?: string
}): Promise<FsDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) return null
  const picker = (window as WindowWithFsAccess).showDirectoryPicker!
  try {
    const handle = await picker({
      id: options?.id ?? 'panetool-folder',
      mode: options?.mode ?? 'readwrite',
      startIn: 'pictures',
    })
    if (options?.mode === 'readwrite' && typeof handle.queryPermission === 'function') {
      const state = await handle.queryPermission({ mode: 'readwrite' })
      if (state !== 'granted' && typeof handle.requestPermission === 'function') {
        const req = await handle.requestPermission({ mode: 'readwrite' })
        if (req !== 'granted') return null
      }
    }
    return handle
  } catch (err) {
    // User cancelled picker
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null
    }
    throw err
  }
}

export interface ScannedFolderFile {
  file: File
  fingerprint: string
}

/**
 * Reads image files directly inside a chosen local folder (non-recursive by default
 * so output subdirectories are never accidentally re-ingested).
 */
export async function scanDirectoryImages(
  dirHandle: FsDirectoryHandle,
  options?: { maxFiles?: number; includeHeic?: boolean },
): Promise<ScannedFolderFile[]> {
  const maxFiles = options?.maxFiles ?? 300
  const results: ScannedFolderFile[] = []

  for await (const entry of dirHandle.values()) {
    if (results.length >= maxFiles) break
    if (entry.kind !== 'file') continue
    if (entry.name.startsWith('.')) continue
    try {
      const file = await entry.getFile()
      if (!isSupportedImageFile(file, { includeHeic: options?.includeHeic })) continue
      if (file.size <= 0) continue
      results.push({
        file,
        fingerprint: getFileFingerprint(file),
      })
    } catch {
      // Skip transient or unreadable files (e.g., still being copied)
    }
  }

  results.sort((a, b) => a.file.name.localeCompare(b.file.name))
  return results
}

function sanitizeFilename(name: string): string {
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim() || 'output.bin'
}

export async function writeBlobToDirectory(
  targetDir: FsDirectoryHandle,
  filename: string,
  blob: Blob,
): Promise<string> {
  const safeName = sanitizeFilename(filename)
  const fileHandle = await targetDir.getFileHandle(safeName, { create: true })
  const writable = await fileHandle.createWritable()
  try {
    await writable.write(blob)
  } finally {
    await writable.close()
  }
  trackToolOutput('download')
  return safeName
}

export async function getOrCreateSubdirectory(
  rootDir: FsDirectoryHandle,
  subdirName: string = DEFAULT_OUTPUT_SUBDIR,
): Promise<FsDirectoryHandle> {
  return rootDir.getDirectoryHandle(subdirName, { create: true })
}

export function deduplicateFilename(
  rawName: string,
  usedNames: Map<string, number>,
): string {
  const safe = sanitizeFilename(rawName)
  const count = (usedNames.get(safe) ?? 0) + 1
  usedNames.set(safe, count)
  if (count === 1) return safe
  if (/\.[^/.]+$/.test(safe)) {
    return safe.replace(/(\.[^/.]+)$/, `_${count}$1`)
  }
  return `${safe}_${count}`
}
