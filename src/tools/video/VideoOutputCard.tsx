import { Download } from 'lucide-react'
import { StatTile, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { EngineResultBadge } from './VideoEngineBar'
import type { VideoJobResult } from './types'
import { describeSizeDelta, downloadBlob, formatBytes } from './videoUtils'

const OUTPUT_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    download: string
    originalSize: string
    outputSize: string
    delta: string
    saved: (pct: string) => string
    larger: (pct: string) => string
    filename: string
  }
> = {
  en: {
    eyebrow: 'Output Ready',
    title: 'Export Preview',
    download: 'Download',
    originalSize: 'Original',
    outputSize: 'Output',
    delta: 'Size Delta',
    saved: (pct) => `Saved ${pct}%`,
    larger: (pct) => `+${pct}% larger`,
    filename: 'Filename',
  },
  'zh-CN': {
    eyebrow: '处理完成',
    title: '导出预览',
    download: '下载文件',
    originalSize: '原始体积',
    outputSize: '导出体积',
    delta: '体积变化',
    saved: (pct) => `减少 ${pct}%`,
    larger: (pct) => `增加 ${pct}%`,
    filename: '文件名',
  },
  ja: {
    eyebrow: '出力完了',
    title: '書き出しプレビュー',
    download: 'ダウンロード',
    originalSize: '元サイズ',
    outputSize: '出力サイズ',
    delta: 'サイズ変化',
    saved: (pct) => `${pct}% 削減`,
    larger: (pct) => `+${pct}% 増加`,
    filename: 'ファイル名',
  },
}

export function VideoOutputCard({
  result,
  originalSize,
  mediaKind = 'video',
}: {
  result: VideoJobResult
  originalSize: number
  mediaKind?: 'video' | 'audio' | 'image'
}) {
  const copy = useLocalizedCopy(OUTPUT_COPY)
  const delta = describeSizeDelta(originalSize, result.size)

  return (
    <ToolPanel
      eyebrow={copy.eyebrow}
      title={copy.title}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <EngineResultBadge engine={result.engine} elapsedMs={result.elapsedMs} />
          <ToolButton
            variant="primary"
            size="sm"
            onClick={() => downloadBlob(result.blob, result.filename)}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{copy.download}</span>
          </ToolButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label={copy.originalSize} value={formatBytes(originalSize)} />
          <StatTile label={copy.outputSize} value={formatBytes(result.size)} />
          <StatTile
            label={copy.delta}
            value={
              delta.savedPercent >= 0
                ? copy.saved(delta.savedPercent.toFixed(1))
                : copy.larger(Math.abs(delta.savedPercent).toFixed(1))
            }
          />
        </div>

        <div
          className="flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90 p-2"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {mediaKind === 'audio' ? (
            <div className="w-full bg-[var(--pt-surface-elevated)] p-4">
              <audio src={result.url} controls className="w-full" />
            </div>
          ) : mediaKind === 'image' ? (
            <img
              src={result.url}
              alt={result.filename}
              className="max-h-[420px] max-w-full object-contain"
            />
          ) : (
            <video
              src={result.url}
              controls
              playsInline
              className="max-h-[420px] w-full object-contain"
            />
          )}
        </div>

        <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          {copy.filename}:{' '}
          <span className="font-semibold text-[var(--pt-ink)]">{result.filename}</span>
        </div>
      </div>
    </ToolPanel>
  )
}
