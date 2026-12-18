import type { LocaleId } from '#/i18n/types'
import type { OmniLocalizedText } from './types'

export function resolveLocalizedText(value: OmniLocalizedText, locale: LocaleId): string {
  if (typeof value === 'string') return value
  return value[locale] ?? value.en
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function formatLocalDate(date: Date, locale: LocaleId): string {
  try {
    return new Intl.DateTimeFormat(
      locale === 'zh-CN' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US',
      {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      },
    ).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function formatRelativeDelta(ms: number, locale: LocaleId): string {
  const diffSec = Math.round((ms - Date.now()) / 1000)
  const abs = Math.abs(diffSec)
  if (abs < 5) {
    return locale === 'zh-CN' ? '刚刚' : locale === 'ja' ? 'たった今' : 'just now'
  }
  const units: Array<{ s: number; en: string; zh: string; ja: string }> = [
    { s: 31_536_000, en: 'y', zh: '年', ja: '年' },
    { s: 2_592_000, en: 'mo', zh: '个月', ja: 'ヶ月' },
    { s: 86_400, en: 'd', zh: '天', ja: '日' },
    { s: 3_600, en: 'h', zh: '小时', ja: '時間' },
    { s: 60, en: 'm', zh: '分钟', ja: '分' },
    { s: 1, en: 's', zh: '秒', ja: '秒' },
  ]
  for (const u of units) {
    if (abs >= u.s) {
      const count = Math.floor(abs / u.s)
      const label =
        locale === 'zh-CN'
          ? `${count}${u.zh}`
          : locale === 'ja'
            ? `${count}${u.ja}`
            : `${count}${u.en}`
      if (diffSec < 0) {
        return locale === 'zh-CN' ? `${label}前` : locale === 'ja' ? `${label}前` : `${label} ago`
      }
      return locale === 'zh-CN' ? `${label}后` : locale === 'ja' ? `${label}後` : `in ${label}`
    }
  }
  return locale === 'zh-CN' ? '刚刚' : locale === 'ja' ? 'たった今' : 'just now'
}

export function decodeBase64UrlToUtf8(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const bin = atob(normalized + pad)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i)
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export function isMostlyPrintableUtf8(str: string): boolean {
  if (!str) return false
  let printable = 0
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      printable++
    }
  }
  return printable / str.length >= 0.94
}
