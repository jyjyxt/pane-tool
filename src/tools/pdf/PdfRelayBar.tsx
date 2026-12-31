import { useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { stageFileRelay } from '#/tools/omni/payloadRelay'
import { createPdfFileFromBytes } from './pdfSharedUtils'

export type PdfRelayTargetId =
  | 'pdf-page-organizer'
  | 'pdf-compress'
  | 'pdf-redact'
  | 'pdf-signature'
  | 'pdf-watermark'
  | 'pdf-page-numberer'
  | 'pdf-crop-layout'
  | 'pdf-security'
  | 'pdf-metadata-cleaner'
  | 'pdf-look-scanned'
  | 'pdf-ocr'
  | 'pdf-merger'
  | 'pdf-splitter'
  | 'pdf-to-markdown'

interface RelayTargetMeta {
  id: PdfRelayTargetId
  label: Record<LocaleId, string>
}

const TARGET_META: Record<PdfRelayTargetId, RelayTargetMeta> = {
  'pdf-page-organizer': {
    id: 'pdf-page-organizer',
    label: { en: 'Organize', 'zh-CN': '页面工作台', ja: 'ページ整理' },
  },
  'pdf-compress': {
    id: 'pdf-compress',
    label: { en: 'Compress', 'zh-CN': '压缩瘦身', ja: '圧縮' },
  },
  'pdf-redact': {
    id: 'pdf-redact',
    label: { en: 'Redact', 'zh-CN': '涂黑脱敏', ja: '墨消し' },
  },
  'pdf-signature': {
    id: 'pdf-signature',
    label: { en: 'Sign', 'zh-CN': '电子签名', ja: '署名' },
  },
  'pdf-watermark': {
    id: 'pdf-watermark',
    label: { en: 'Watermark', 'zh-CN': '加水印', ja: '透かし' },
  },
  'pdf-page-numberer': {
    id: 'pdf-page-numberer',
    label: { en: 'Page Numbers', 'zh-CN': '加页码', ja: 'ページ番号' },
  },
  'pdf-crop-layout': {
    id: 'pdf-crop-layout',
    label: { en: 'Crop & N-Up', 'zh-CN': '裁剪拼版', ja: 'トリミング/割付' },
  },
  'pdf-security': {
    id: 'pdf-security',
    label: { en: 'Protect / Unlock', 'zh-CN': '加密解锁', ja: '暗号化/解除' },
  },
  'pdf-metadata-cleaner': {
    id: 'pdf-metadata-cleaner',
    label: { en: 'Clean Metadata', 'zh-CN': '清理元数据', ja: 'メタデータ削除' },
  },
  'pdf-look-scanned': {
    id: 'pdf-look-scanned',
    label: { en: 'Look Scanned', 'zh-CN': '模拟扫描', ja: 'スキャン風' },
  },
  'pdf-ocr': {
    id: 'pdf-ocr',
    label: { en: 'OCR Searchable', 'zh-CN': 'OCR 识别', ja: 'OCR 検索化' },
  },
  'pdf-merger': {
    id: 'pdf-merger',
    label: { en: 'Merge', 'zh-CN': '合并 PDF', ja: '結合' },
  },
  'pdf-splitter': {
    id: 'pdf-splitter',
    label: { en: 'Split', 'zh-CN': '拆分提取', ja: '分割' },
  },
  'pdf-to-markdown': {
    id: 'pdf-to-markdown',
    label: { en: 'To Markdown', 'zh-CN': '转 Markdown', ja: 'Markdown 化' },
  },
}

const RECOMMENDED_NEXT: Partial<Record<PdfRelayTargetId, PdfRelayTargetId[]>> = {
  'pdf-merger': [
    'pdf-page-organizer',
    'pdf-compress',
    'pdf-page-numberer',
    'pdf-watermark',
    'pdf-signature',
    'pdf-security',
    'pdf-metadata-cleaner',
  ],
  'pdf-splitter': [
    'pdf-page-organizer',
    'pdf-compress',
    'pdf-redact',
    'pdf-signature',
    'pdf-watermark',
    'pdf-security',
  ],
  'pdf-page-organizer': [
    'pdf-compress',
    'pdf-page-numberer',
    'pdf-watermark',
    'pdf-crop-layout',
    'pdf-signature',
    'pdf-redact',
    'pdf-security',
  ],
  'pdf-compress': [
    'pdf-security',
    'pdf-signature',
    'pdf-watermark',
    'pdf-metadata-cleaner',
    'pdf-page-organizer',
  ],
  'pdf-redact': [
    'pdf-metadata-cleaner',
    'pdf-compress',
    'pdf-security',
    'pdf-watermark',
    'pdf-signature',
  ],
  'pdf-crop-layout': [
    'pdf-compress',
    'pdf-page-numberer',
    'pdf-watermark',
    'pdf-page-organizer',
    'pdf-security',
  ],
  'pdf-security': [
    'pdf-page-organizer',
    'pdf-compress',
    'pdf-redact',
    'pdf-signature',
    'pdf-watermark',
    'pdf-metadata-cleaner',
  ],
  'pdf-ocr': [
    'pdf-to-markdown',
    'pdf-redact',
    'pdf-compress',
    'pdf-page-organizer',
    'pdf-security',
  ],
  'pdf-watermark': [
    'pdf-compress',
    'pdf-security',
    'pdf-signature',
    'pdf-page-numberer',
    'pdf-metadata-cleaner',
  ],
  'pdf-page-numberer': [
    'pdf-watermark',
    'pdf-compress',
    'pdf-signature',
    'pdf-security',
    'pdf-metadata-cleaner',
  ],
  'pdf-metadata-cleaner': [
    'pdf-redact',
    'pdf-compress',
    'pdf-security',
    'pdf-signature',
    'pdf-watermark',
  ],
  'pdf-signature': [
    'pdf-look-scanned',
    'pdf-compress',
    'pdf-security',
    'pdf-metadata-cleaner',
    'pdf-watermark',
  ],
  'pdf-look-scanned': [
    'pdf-compress',
    'pdf-metadata-cleaner',
    'pdf-security',
    'pdf-signature',
    'pdf-ocr',
  ],
}

const DEFAULT_NEXT: PdfRelayTargetId[] = [
  'pdf-page-organizer',
  'pdf-compress',
  'pdf-redact',
  'pdf-signature',
  'pdf-watermark',
  'pdf-security',
]

const BAR_COPY: Record<LocaleId, { title: string; working: string }> = {
  en: { title: 'Continue with', working: 'Preparing…' },
  'zh-CN': { title: '下一步接力', working: '准备中…' },
  ja: { title: '次の処理へ連携', working: '準備中…' },
}

interface PdfRelayBarProps {
  currentToolId: PdfRelayTargetId
  /** Provide bytes directly or an async builder that generates the current PDF on demand. */
  getPdfFile: () => Promise<File | null> | File | null
  /** Optional custom list of target IDs; defaults to curated flow for currentToolId. */
  targets?: PdfRelayTargetId[]
  className?: string
}

export function PdfRelayBar({
  currentToolId,
  getPdfFile,
  targets,
  className,
}: PdfRelayBarProps) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(BAR_COPY)
  const navigate = useNavigate()
  const [busyId, setBusyId] = useState<PdfRelayTargetId | null>(null)

  const list = (targets ?? RECOMMENDED_NEXT[currentToolId] ?? DEFAULT_NEXT).filter(
    (id) => id !== currentToolId,
  )

  const handleRelay = async (targetId: PdfRelayTargetId) => {
    if (busyId) return
    setBusyId(targetId)
    try {
      const file = await getPdfFile()
      if (!file) return
      stageFileRelay({
        files: [file],
        targetToolId: targetId,
        fromToolId: currentToolId,
      })
      trackToolOutput('relay', currentToolId)
      void navigate({ to: '/tools/$toolId', params: { toolId: targetId } })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs',
        className,
      )}
    >
      <span className="font-semibold text-[var(--pt-ink-muted)] shrink-0">
        {busyId ? copy.working : `${copy.title}:`}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {list.map((id) => {
          const meta = TARGET_META[id]
          const isBusy = busyId === id
          return (
            <button
              key={id}
              type="button"
              disabled={busyId !== null}
              onClick={() => void handleRelay(id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50',
                isBusy && 'border-[var(--pt-accent)] text-[var(--pt-accent)]',
              )}
            >
              <span>{meta.label[locale] ?? meta.label.en}</span>
              <ArrowRight className="h-3 w-3 opacity-70" />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export { createPdfFileFromBytes }
