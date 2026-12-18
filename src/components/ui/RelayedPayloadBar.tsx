import { Check, Copy, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  OMNI_RELAY_EVENTS,
  clearPendingRelay,
  peekPendingFileRelay,
  peekPendingTextRelay,
  type FileRelayPayload,
  type TextRelayPayload,
} from '#/tools/omni/payloadRelay'
import { formatByteSize } from '#/tools/omni/utils'

const RELAY_BAR_COPY: Record<
  LocaleId,
  {
    textReady: (chars: number) => string
    filesReady: (count: number, size: string) => string
    copyToPaste: string
    copied: string
    dismissAria: string
  }
> = {
  en: {
    textReady: (chars) => `Carried ${chars.toLocaleString()} chars from Omni entry`,
    filesReady: (count, size) => `Carried ${count} file(s) (${size}) from Omni entry`,
    copyToPaste: 'Copy to Paste Below',
    copied: 'Copied',
    dismissAria: 'Dismiss carried payload',
  },
  'zh-CN': {
    textReady: (chars) => `已从万能入口携带文本（${chars.toLocaleString()} 字符）`,
    filesReady: (count, size) => `已从万能入口携带 ${count} 个文件（${size}）`,
    copyToPaste: '一键复制以粘贴到下方',
    copied: '已复制',
    dismissAria: '关闭提示',
  },
  ja: {
    textReady: (chars) => `オムニ入力からテキスト（${chars.toLocaleString()} 文字）を引き継ぎました`,
    filesReady: (count, size) => `オムニ入力から ${count} 件のファイル（${size}）を引き継ぎました`,
    copyToPaste: 'コピーして下へ貼り付け',
    copied: 'コピー済み',
    dismissAria: '閉じる',
  },
}

/**
 * Zero-config fallback banner for tools that have not yet wired `useRelayedText` / `useRelayedFiles`.
 * Waits briefly after mount so tools with native auto-fill consume silently first.
 */
export function RelayedPayloadBar({ toolId }: { toolId: string }) {
  const copy = useLocalizedCopy(RELAY_BAR_COPY)
  const [textPayload, setTextPayload] = useState<TextRelayPayload | null>(null)
  const [filePayload, setFilePayload] = useState<FileRelayPayload | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setTextPayload(null)
    setFilePayload(null)

    const inspect = () => {
      setTextPayload(peekPendingTextRelay(toolId))
      setFilePayload(peekPendingFileRelay(toolId))
    }

    // Give lazy-loaded tool engines a brief window to auto-consume via useRelayedText/useRelayedFiles
    const timer = window.setTimeout(inspect, 320)

    const onConsumed = () => {
      setTextPayload(peekPendingTextRelay(toolId))
      setFilePayload(peekPendingFileRelay(toolId))
    }
    const onStaged = () => {
      window.setTimeout(inspect, 200)
    }

    window.addEventListener(OMNI_RELAY_EVENTS.consumed, onConsumed)
    window.addEventListener(OMNI_RELAY_EVENTS.text, onStaged)
    window.addEventListener(OMNI_RELAY_EVENTS.file, onStaged)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(OMNI_RELAY_EVENTS.consumed, onConsumed)
      window.removeEventListener(OMNI_RELAY_EVENTS.text, onStaged)
      window.removeEventListener(OMNI_RELAY_EVENTS.file, onStaged)
    }
  }, [toolId])

  if (!textPayload && !filePayload) return null

  const dismiss = () => {
    clearPendingRelay(toolId)
    setTextPayload(null)
    setFilePayload(null)
  }

  const handleCopyText = async () => {
    if (!textPayload) return
    try {
      await navigator.clipboard.writeText(textPayload.text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const fileTotalBytes = filePayload
    ? filePayload.files.reduce((sum, f) => sum + f.size, 0)
    : 0

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-2.5"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
        <div className="min-w-0">
          <div className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
            {textPayload
              ? copy.textReady(textPayload.text.length)
              : copy.filesReady(filePayload!.files.length, formatByteSize(fileTotalBytes))}
          </div>
          <div className="truncate pt-mono text-[11px] text-[var(--pt-ink-muted)]">
            {textPayload
              ? textPayload.text.slice(0, 120).replace(/\s+/g, ' ')
              : filePayload!.files
                  .slice(0, 3)
                  .map((f) => f.name)
                  .join(', ')}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {textPayload && (
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2.5 py-1 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] transition-opacity hover:opacity-90"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? copy.copied : copy.copyToPaste}</span>
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          aria-label={copy.dismissAria}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
