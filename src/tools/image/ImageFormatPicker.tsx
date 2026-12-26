import { useEffect, useRef, useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { detectWebpSupport } from './imageUtils'

export type StandardImageFormat = 'image/png' | 'image/jpeg' | 'image/webp'

const DEFAULT_FORMATS: readonly StandardImageFormat[] = [
  'image/png',
  'image/webp',
  'image/jpeg',
]

const WEBP_UNSUPPORTED_LABEL: Record<LocaleId, string> = {
  en: 'WebP encoding is not supported in this browser',
  'zh-CN': '当前浏览器不支持导出 WebP 格式',
  ja: 'このブラウザでは WebP の書き出しに対応していません',
}

export function getImageFormatLabel(format: StandardImageFormat): string {
  if (format === 'image/png') return 'PNG'
  if (format === 'image/webp') return 'WebP'
  return 'JPEG'
}

export function ImageFormatPicker<T extends StandardImageFormat = StandardImageFormat>({
  value,
  onChange,
  formats = DEFAULT_FORMATS as readonly T[],
  webpSupported,
  disabledFormats,
  ariaLabel = 'Output Format',
  disabled = false,
}: {
  value: T
  onChange: (next: T) => void
  formats?: readonly T[]
  /** Pass explicitly if parent already detects WebP support; otherwise auto-detected. */
  webpSupported?: boolean
  /** Optional map of format -> tooltip reason when disabled (e.g. circleMask disables JPEG). */
  disabledFormats?: Partial<Record<T, string | boolean>>
  ariaLabel?: string
  disabled?: boolean
}) {
  const { locale } = useI18n()
  const [autoWebp, setAutoWebp] = useState<boolean>(webpSupported ?? true)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (webpSupported !== undefined) return
    let active = true
    void detectWebpSupport().then((supported) => {
      if (active) setAutoWebp(supported)
    })
    return () => {
      active = false
    }
  }, [webpSupported])

  const effectiveWebpSupported = webpSupported ?? autoWebp

  // Safari WebP race guard: if WebP is detected unsupported while selected, fall back to PNG (or first valid format)
  useEffect(() => {
    if (effectiveWebpSupported || value !== 'image/webp') return
    const fallback =
      (formats.find((fmt) => fmt === 'image/png') as T | undefined) ??
      formats.find((fmt) => fmt !== 'image/webp')
    if (fallback) {
      onChangeRef.current(fallback)
    }
  }, [effectiveWebpSupported, value, formats])

  const webpUnsupportedTooltip = WEBP_UNSUPPORTED_LABEL[locale] ?? WEBP_UNSUPPORTED_LABEL.en

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex gap-1.5"
    >
      {formats.map((fmt) => {
        const active = value === fmt
        const customDisable = disabledFormats?.[fmt]
        const webpUnavailable = fmt === 'image/webp' && !effectiveWebpSupported
        const isDisabled = disabled || webpUnavailable || Boolean(customDisable)
        const title =
          typeof customDisable === 'string'
            ? customDisable
            : webpUnavailable
              ? webpUnsupportedTooltip
              : undefined

        return (
          <button
            key={fmt}
            type="button"
            role="radio"
            aria-checked={active}
            data-active={active}
            disabled={isDisabled}
            title={title}
            onClick={() => onChange(fmt)}
            className="pt-tab flex-1 cursor-pointer px-2 py-1.5 text-center pt-mono text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          >
            {getImageFormatLabel(fmt)}
          </button>
        )
      })}
    </div>
  )
}
