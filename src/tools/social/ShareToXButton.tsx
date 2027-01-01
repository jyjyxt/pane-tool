import { Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import {
  buildXShareIntentUrl,
  type XShareToolId,
} from '#/tools/social/xShareConfig'

interface ShareCopy {
  label: string
  copiedLabel: string
  titleWithImage: string
  titleLinkOnly: string
}

const SHARE_COPY: Record<LocaleId, ShareCopy> = {
  en: {
    label: 'Share on X',
    copiedLabel: 'Copied · Paste on X',
    titleWithImage: 'Copies PNG to clipboard and opens X composer',
    titleLinkOnly: 'Opens X composer with prefilled link',
  },
  'zh-CN': {
    label: '发到 X',
    copiedLabel: '已复制图 · 去 X 粘贴',
    titleWithImage: '自动复制图片到剪贴板并打开发帖页，粘贴即可发图',
    titleLinkOnly: '打开 X 发帖页并预填链接',
  },
  ja: {
    label: 'Xでシェア',
    copiedLabel: 'コピー済・Xに貼付',
    titleWithImage: '画像をコピーしてXの投稿画面を開きます',
    titleLinkOnly: 'Xの投稿画面を開きます',
  },
}

function XLogoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

export function ShareToXButton({
  toolId,
  pathQuery,
  customText,
  getImageBlob,
  disabled = false,
  size = 'sm',
  variant = 'secondary',
  className,
}: {
  toolId: XShareToolId
  pathQuery?: string
  customText?: string
  /**
   * Optional PNG blob provider. When supplied, clicking copies the image to the
   * clipboard using Safari-safe `ClipboardItem(Promise<Blob>)` while the native
   * `<a target="_blank">` opens X without tripping popup blockers.
   */
  getImageBlob?: () => Promise<Blob | null> | Blob | null
  disabled?: boolean
  size?: 'sm' | 'md'
  variant?: 'secondary' | 'ghost'
  className?: string
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(SHARE_COPY)
  const [copiedImage, setCopiedImage] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  const href = useMemo(
    () =>
      buildXShareIntentUrl({
        toolId,
        locale,
        pathQuery,
        customText,
      }),
    [toolId, locale, pathQuery, customText],
  )

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (disabled) {
      e.preventDefault()
      return
    }
    trackToolOutput('share', toolId)

    if (
      getImageBlob &&
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard?.write
    ) {
      const blobPromise = Promise.resolve()
        .then(() => getImageBlob())
        .then((blob) => {
          if (!blob) throw new Error('empty-image')
          return blob
        })
      // Prevent unhandled rejection noise if clipboard write fails or canvas is empty.
      void blobPromise.catch(() => {})
      void navigator.clipboard
        .write([new ClipboardItem({ 'image/png': blobPromise })])
        .then(() => {
          setCopiedImage(true)
          if (resetTimerRef.current !== null) {
            window.clearTimeout(resetTimerRef.current)
          }
          resetTimerRef.current = window.setTimeout(() => {
            setCopiedImage(false)
            resetTimerRef.current = null
          }, 2600)
        })
        .catch(() => {})
    }
  }

  return (
    <a
      href={disabled ? undefined : href}
      target="_blank"
      rel="noopener noreferrer"
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      title={getImageBlob ? copy.titleWithImage : copy.titleLinkOnly}
      onClick={handleClick}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap no-underline',
        variant === 'secondary' ? 'pt-btn-secondary' : 'pt-btn-ghost',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs',
        disabled
          ? 'cursor-not-allowed opacity-45'
          : 'cursor-pointer',
        className,
      )}
    >
      {copiedImage ? (
        <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
      ) : (
        <XLogoIcon className="h-3.5 w-3.5" />
      )}
      <span>{copiedImage ? copy.copiedLabel : copy.label}</span>
    </a>
  )
}
