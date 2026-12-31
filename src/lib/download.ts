import { trackToolOutput } from '#/lib/analytics'

export interface DownloadOptions {
  /** Prepend `panetool-` unless the filename already starts with `panetool-`. Default: false. */
  brand?: boolean
  /** Append a local `YYYYMMDD-HHmmss` timestamp (plus `-ms` on same-second collision) unless already stamped. Default: true. */
  unique?: boolean
}

const EXISTING_STAMP_RE = /(?:^|[-_])(?:\d{8}-\d{6}(?:-\d{3})?|\d{13})$/

let lastStampBucket: { stamp: string; used: Set<string> } = {
  stamp: '',
  used: new Set(),
}

function formatLocalStamp(now: Date): string {
  const pad2 = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`
}

function splitFilename(filename: string): { stem: string; ext: string } {
  const clean = filename.trim() || 'download'
  const lastDot = clean.lastIndexOf('.')
  if (lastDot > 0) {
    return {
      stem: clean.slice(0, lastDot),
      ext: clean.slice(lastDot),
    }
  }
  return { stem: clean, ext: '' }
}

/**
 * Formats a download filename with optional `panetool-` brand prefix and a
 * collision-free local timestamp (`YYYYMMDD-HHmmss`, plus `-ms` on same-second
 * repeat downloads) so browsers do not append ` (1)`.
 */
export function formatDownloadFilename(
  filename: string,
  options?: DownloadOptions,
): string {
  const brand = options?.brand ?? false
  const unique = options?.unique ?? true
  if (!brand && !unique) return filename

  let { stem, ext } = splitFilename(filename)

  if (brand && !/^panetool[-_]/i.test(stem)) {
    stem = `panetool-${stem}`
  }

  if (!unique) {
    return `${stem}${ext}`
  }

  const now = new Date()
  const stamp = formatLocalStamp(now)
  const base = EXISTING_STAMP_RE.test(stem) ? stem : `${stem}-${stamp}`

  if (lastStampBucket.stamp !== stamp) {
    lastStampBucket = { stamp, used: new Set() }
  }

  let candidate = `${base}${ext}`
  if (lastStampBucket.used.has(candidate)) {
    const ms = String(now.getMilliseconds()).padStart(3, '0')
    candidate = `${base}-${ms}${ext}`
    let seq = 2
    while (lastStampBucket.used.has(candidate)) {
      candidate = `${base}-${ms}-${seq}${ext}`
      seq++
    }
  }
  lastStampBucket.used.add(candidate)
  return candidate
}

function triggerAnchorDownload(href: string, filename: string): void {
  if (typeof document === 'undefined') return
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  trackToolOutput('download')
}

export function downloadBlob(
  blob: Blob,
  filename: string,
  options?: DownloadOptions,
): void {
  if (typeof window === 'undefined') return
  const url = URL.createObjectURL(blob)
  triggerAnchorDownload(url, formatDownloadFilename(filename, options))
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(
  content: string,
  filename: string,
  mime = 'text/plain;charset=utf-8',
  options?: DownloadOptions,
): void {
  downloadBlob(new Blob([content], { type: mime }), filename, options)
}

export function downloadDataUrl(
  dataUrl: string,
  filename: string,
  options?: DownloadOptions,
): void {
  if (typeof window === 'undefined') return
  triggerAnchorDownload(dataUrl, formatDownloadFilename(filename, options))
}

export function downloadObjectUrl(
  url: string,
  filename: string,
  options?: DownloadOptions,
): void {
  if (typeof window === 'undefined') return
  triggerAnchorDownload(url, formatDownloadFilename(filename, options))
}
