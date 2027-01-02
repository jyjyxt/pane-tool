import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  Flame,
  Image as ImageIcon,
  Images,
  Lock,
  Radio,
  Sparkles,
  Upload,
  Webhook,
  X,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OmniFileResultCard, OmniTextResultCard } from '#/components/ui/OmniResultCard'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { importWithRetry } from '#/lib/chunkRecovery'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import {
  searchStandaloneModules,
  type StandaloneModuleSearchEntry,
} from '#/tools/catalog/standaloneModules'
import { ToolIcon } from '#/tools/icons'
import type {
  OmniFileDetection,
  OmniTextDetection,
  OmniToolAction,
} from '#/tools/omni/contentSniffer'
import { extractDroppedFiles, hasDroppedFiles } from '#/tools/omni/dropFiles'
import { executeOmniAction } from '#/tools/omni/omniRouter'
import { createSamplePhotoFile, SAMPLE_PHOTO_FILENAME } from '#/tools/omni/samplePhoto'
import type { ToolSummary } from '#/tools/types'

type SnifferModule = typeof import('#/tools/omni/contentSniffer')

let cachedSniffer: SnifferModule | null = null
let snifferPromise: Promise<SnifferModule> | null = null

function loadSniffer(): Promise<SnifferModule> {
  if (cachedSniffer) return Promise.resolve(cachedSniffer)
  if (!snifferPromise) {
    snifferPromise = importWithRetry(() => import('#/tools/omni/contentSniffer')).then(
      (mod) => {
        cachedSniffer = mod
        return mod
      },
    )
  }
  return snifferPromise
}

const OMNI_DESK_COPY: Record<
  LocaleId,
  {
    badge: string
    subtitle: string
    placeholder: string
    dropActivePrompt: string
    pickFiles: string
    clearLabel: string
    tryLabel: string
    copiedToast: string
    matchingTools: string
    noMatchHint: (searchKey: string) => string
    shortcutSingle: string
    shortcutMulti: (submitKey: string) => string
    statsCharsLines: (chars: number, lines: number) => string
    statsFiles: (count: number) => string
    sampleAirlockLabel: string
    sampleAirlockValue: string
    sampleTimezoneLabel: string
    sampleUnitLabel: string
    sampleColorLabel: string
    sampleUtmLabel: string
    samplePhotoLabel: string
  }
> = {
  en: {
    badge: 'OMNI DESK',
    subtitle: 'Type, paste multi-line notes, or drop photos, PDFs & folders right here',
    placeholder:
      'Paste client notes, meeting times (2:30 PM EST), units (72°F), UTM links, colors, or JSON — search any tool, or drag & drop photos, PDFs & folders directly onto this pad…',
    dropActivePrompt: 'Release to auto-detect & launch the right tool',
    pickFiles: 'Drop / Pick Files',
    clearLabel: 'Clear',
    tryLabel: 'Try live:',
    copiedToast: 'Copied result',
    matchingTools: 'Instant Tool Launch',
    noMatchHint: (searchKey) => `No direct match — press ${searchKey} to browse all tools`,
    shortcutSingle: '↵ copy/open · Tab carry to tool · Esc clear',
    shortcutMulti: (submitKey) => `${submitKey} copy result · Tab carry to tool · Esc clear`,
    statsCharsLines: (chars, lines) =>
      `${chars.toLocaleString()} chars · ${lines} ${lines === 1 ? 'line' : 'lines'}`,
    statsFiles: (count) => `${count} ${count === 1 ? 'file' : 'files'} staged`,
    sampleAirlockLabel: 'AI Client Redact',
    sampleAirlockValue:
      'Client: Sarah Jenkins (sarah.jenkins@acme.io, +1 415-555-0192)\nSSN: 123-45-6789 · Refund Card: 4532-0151-1283-0366\nPlease rewrite this billing dispute into a calm, polite follow-up email.',
    sampleTimezoneLabel: '2:30 PM EST',
    sampleUnitLabel: '72°F',
    sampleColorLabel: '#FF6B35',
    sampleUtmLabel: 'UTM Link',
    samplePhotoLabel: 'Sample Photo',
  },
  'zh-CN': {
    badge: '万能工作台',
    subtitle: '支持多行粘贴、直接输入、搜工具，或拖入图片、PDF 与文件夹',
    placeholder:
      '直接粘贴待脱敏邮件、跨时区时间 (2:30 PM EST)、单位 (72°F)、活动链接、色值或 JSON，或输入关键词找工具；也可以把图片、视频、PDF、整个文件夹直接拖到这块区域…',
    dropActivePrompt: '松手即可智能识别并直达对应工具',
    pickFiles: '拖入 / 选文件',
    clearLabel: '清空',
    tryLabel: '点一下立试：',
    copiedToast: '已复制结果',
    matchingTools: '直达工具',
    noMatchHint: (searchKey) => `未匹配到具体工具，可按 ${searchKey} 浏览全部目录`,
    shortcutSingle: '↵ 复制/启动 · Tab 带入精修 · Esc 清空',
    shortcutMulti: (submitKey) => `${submitKey} 复制结果 · Tab 带入精修 · Esc 清空`,
    statsCharsLines: (chars, lines) => `${chars.toLocaleString()} 字 · ${lines} 行`,
    statsFiles: (count) => `已载入 ${count} 个文件`,
    sampleAirlockLabel: 'AI 隐私脱敏',
    sampleAirlockValue:
      '客户：Sarah Jenkins (sarah.jenkins@acme.io, +1 415-555-0192)\nSSN：123-45-6789 · 退款卡号：4532-0151-1283-0366\n请帮我把这份账单申诉润色成一封得体、礼貌的英文跟进邮件。',
    sampleTimezoneLabel: '2:30 PM EST',
    sampleUnitLabel: '72°F 换算',
    sampleColorLabel: '#FF6B35',
    sampleUtmLabel: '活动链接',
    samplePhotoLabel: '试张示例图',
  },
  ja: {
    badge: 'オムニデスク',
    subtitle: '複数行の貼付・入力・ツール検索・画像／PDF／フォルダのドロップに対応',
    placeholder:
      '機密メール・時差 (2:30 PM EST)・単位 (72°F)・UTM リンク・色コード・JSON をそのまま貼付、またはキーワード検索。画像・動画・PDF・フォルダのドロップにも対応…',
    dropActivePrompt: 'ドロップして自動判別・最適ツールを起動',
    pickFiles: 'ファイル選択',
    clearLabel: 'クリア',
    tryLabel: '今すぐ試す：',
    copiedToast: '結果をコピーしました',
    matchingTools: 'ツールをすぐ開く',
    noMatchHint: (searchKey) => `一致するツールがありません（${searchKey} で全検索）`,
    shortcutSingle: '↵ コピー/起動 · Tab ツールへ送る · Esc クリア',
    shortcutMulti: (submitKey) => `${submitKey} コピー · Tab ツールへ送る · Esc クリア`,
    statsCharsLines: (chars, lines) => `${chars.toLocaleString()} 文字 · ${lines} 行`,
    statsFiles: (count) => `${count} 件のファイル`,
    sampleAirlockLabel: 'AI 機密マスク',
    sampleAirlockValue:
      '顧客: Sarah Jenkins (sarah.jenkins@acme.io, +1 415-555-0192)\nSSN: 123-45-6789 · 返金カード: 4532-0151-1283-0366\nこの請求に関する問い合わせを丁寧な英語メールに整えてください。',
    sampleTimezoneLabel: '2:30 PM EST',
    sampleUnitLabel: '72°F 換算',
    sampleColorLabel: '#FF6B35',
    sampleUtmLabel: 'UTM リンク',
    samplePhotoLabel: 'サンプル画像',
  },
}

const DEMO_UTM_LINK =
  'https://panetool.com/?utm_source=linkedin&utm_medium=social&utm_campaign=spring_launch'

/**
 * Multi-line interactive Live Omni Workbench mounted directly inside the homepage hero.
 * Supports typing, multi-line pastes (JSON, cURL, logs, JWT), pasting screenshots/files,
 * dragging files/folders, and instant tool lookup — all inline without modals.
 */
const OMNI_MODULE_ICONS: Record<StandaloneModuleSearchEntry['id'], typeof Radio> = {
  airpane: Radio,
  workflows: Images,
  airlock: Lock,
  drop: Flame,
  hookbin: Webhook,
}

export function OmniEntryBanner() {
  const navigate = useNavigate()
  const { locale, getCategoryCopy, getToolCopy } = useI18n()
  const copy = useLocalizedCopy(OMNI_DESK_COPY)
  const shortcuts = useShortcutLabels()
  const { activePack, hiddenToolIds, hiddenCategoryIds, isModuleVisible } = useToolboxStore()

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const sampleRequestIdRef = useRef(0)

  const [inputValue, setInputValue] = useState('')
  const [droppedFiles, setDroppedFiles] = useState<File[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [textDetection, setTextDetection] = useState<OmniTextDetection | null>(null)
  const [fileDetection, setFileDetection] = useState<OmniFileDetection | null>(null)
  const [toolMatches, setToolMatches] = useState<ToolSummary[]>([])
  const [searchingTools, setSearchingTools] = useState(false)
  const [copiedNotice, setCopiedNotice] = useState(false)

  const trimmed = inputValue.trim()
  const isMultiline = inputValue.includes('\n')
  const lineCount = inputValue ? inputValue.split('\n').length : 0

  const moduleMatches = useMemo(
    () =>
      droppedFiles.length > 0 || !trimmed || trimmed.length > 64 || isMultiline
        ? []
        : searchStandaloneModules(trimmed, locale, isModuleVisible),
    [droppedFiles.length, trimmed, isMultiline, locale, isModuleVisible],
  )

  // Auto-grow textarea smoothly between comfortable base height and capped scroll height
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    const minPx = 112
    const maxPx = 248
    const nextPx = Math.max(minPx, Math.min(el.scrollHeight, maxPx))
    el.style.height = `${nextPx}px`
  }, [inputValue])

  // Sniff text inline (lazy-loads sniffer on first use)
  useEffect(() => {
    if (droppedFiles.length > 0 || !trimmed) {
      setTextDetection(null)
      return
    }
    let cancelled = false
    const run = (mod: SnifferModule) => {
      if (cancelled) return
      const detected =
        mod.sniffText(trimmed, locale, { mode: 'search' }) ??
        mod.sniffText(trimmed, locale, { mode: 'paste' })
      setTextDetection(detected)
    }
    if (cachedSniffer) {
      run(cachedSniffer)
    } else {
      void loadSniffer().then(run)
    }
    return () => {
      cancelled = true
    }
  }, [trimmed, locale, droppedFiles.length])

  // Sniff files inline when files are dropped, pasted, or picked
  useEffect(() => {
    if (droppedFiles.length === 0) {
      setFileDetection(null)
      return
    }
    let cancelled = false
    const run = (mod: SnifferModule) => {
      if (cancelled) return
      setFileDetection(mod.sniffFiles(droppedFiles, locale))
    }
    if (cachedSniffer) {
      run(cachedSniffer)
    } else {
      void loadSniffer().then(run)
    }
    return () => {
      cancelled = true
    }
  }, [droppedFiles, locale])

  // Instant tool search fallback when typing plain keywords
  useEffect(() => {
    if (droppedFiles.length > 0 || !trimmed) {
      setToolMatches([])
      setSearchingTools(false)
      return
    }
    if (trimmed.length > 64 || trimmed.includes('\n')) {
      setToolMatches([])
      setSearchingTools(false)
      return
    }
    let cancelled = false
    setSearchingTools(true)
    const timer = window.setTimeout(() => {
      void catalogRepository
        .searchTools({
          query: trimmed,
          limit: 6,
          ids: activePack?.toolIds,
          hiddenToolIds,
          hiddenCategoryIds,
        })
        .then((items) => {
          if (!cancelled) {
            setToolMatches(items)
            setSearchingTools(false)
          }
        })
        .catch(() => {
          if (!cancelled) setSearchingTools(false)
        })
    }, 90)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmed, droppedFiles.length, activePack, hiddenToolIds, hiddenCategoryIds])

  const resetDesk = useCallback(() => {
    sampleRequestIdRef.current += 1
    setInputValue('')
    setDroppedFiles([])
    setTextDetection(null)
    setFileDetection(null)
    setToolMatches([])
  }, [])

  const handleRunAction = useCallback(
    (action: OmniToolAction) => {
      void executeOmniAction({
        action,
        files: droppedFiles.length > 0 ? droppedFiles : undefined,
        rawText: trimmed || undefined,
        navigate,
        onComplete: resetDesk,
      })
    },
    [droppedFiles, trimmed, navigate, resetDesk],
  )

  const handleFilesSelected = useCallback((files: File[]) => {
    if (files.length === 0) return
    sampleRequestIdRef.current += 1
    setInputValue('')
    setTextDetection(null)
    setToolMatches([])
    setDroppedFiles(files)
  }, [])

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items
    if (!items) return
    const pastedFiles: File[] = []
    for (const item of Array.from(items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile()
        if (f) pastedFiles.push(f)
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault()
      handleFilesSelected(pastedFiles)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      if (inputValue || droppedFiles.length > 0) {
        e.preventDefault()
        resetDesk()
      }
      return
    }
    if (e.key === 'Tab' && textDetection && textDetection.actions.length > 0) {
      e.preventDefault()
      handleRunAction(textDetection.actions[0])
      return
    }

    const isModEnter = e.key === 'Enter' && (e.metaKey || e.ctrlKey)
    const isPlainSingleEnter =
      e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !isMultiline

    if (isModEnter || isPlainSingleEnter) {
      if (textDetection) {
        e.preventDefault()
        void navigator.clipboard
          .writeText(textDetection.primaryCopyValue)
          .then(() => {
            trackToolOutput('copy', 'omni-desk')
            setCopiedNotice(true)
            window.setTimeout(() => setCopiedNotice(false), 1400)
          })
          .catch(() => {})
      } else if (fileDetection && fileDetection.actions.length > 0) {
        e.preventDefault()
        handleRunAction(fileDetection.actions[0])
      } else if (moduleMatches.length > 0) {
        e.preventDefault()
        void navigate({ to: moduleMatches[0].to })
      } else if (toolMatches.length > 0) {
        e.preventDefault()
        void navigate({
          to: '/tools/$toolId',
          params: { toolId: toolMatches[0].id },
        })
      }
    }
  }

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    e.preventDefault()
    dragDepthRef.current += 1
    setDragOver(true)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setDragOver(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    // Intentionally do not stopPropagation so OmniDropOverlay resets its dock state cleanly
    e.preventDefault()
    dragDepthRef.current = 0
    setDragOver(false)
    void extractDroppedFiles(e.dataTransfer).then(handleFilesSelected)
  }

  const handleTrySamplePhoto = useCallback(() => {
    const requestId = ++sampleRequestIdRef.current
    void createSamplePhotoFile()
      .then((file) => {
        if (sampleRequestIdRef.current !== requestId) return
        setInputValue('')
        setTextDetection(null)
        setToolMatches([])
        setDroppedFiles([file])
      })
      .catch(() => {})
  }, [])

  const demoChips = [
    { label: copy.sampleAirlockLabel, value: copy.sampleAirlockValue },
    { label: copy.sampleTimezoneLabel, value: '2:30 PM EST' },
    { label: copy.sampleUnitLabel, value: '72°F' },
    { label: copy.sampleColorLabel, value: '#FF6B35', swatch: '#FF6B35' },
    { label: copy.sampleUtmLabel, value: DEMO_UTM_LINK },
  ]

  const isSamplePhotoActive =
    droppedFiles.length === 1 && droppedFiles[0]?.name === SAMPLE_PHOTO_FILENAME

  const hasActiveResult = Boolean(
    textDetection ||
      fileDetection ||
      moduleMatches.length > 0 ||
      toolMatches.length > 0 ||
      (trimmed && !searchingTools),
  )

  return (
    <div
      data-pt-dropzone="omni-desk"
      data-pt-tool-panel="true"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`pt-panel relative overflow-hidden transition-all ${
        dragOver
          ? 'ring-2 ring-[var(--pt-accent)] ring-offset-2 ring-offset-[var(--pt-bg)]'
          : ''
      }`}
    >
      {/* Drag-Over Live Cue */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[2px]">
          <div
            className="flex items-center gap-2.5 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-5 py-3 shadow-sm"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Upload className="h-5 w-5 text-[var(--pt-accent)]" />
            <span className="pt-display text-sm font-bold text-[var(--pt-ink)] sm:text-base">
              {copy.dropActivePrompt}
            </span>
          </div>
        </div>
      )}

      {/* Top Instrument Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 sm:border-b sm:border-[var(--pt-border-subtle)] sm:bg-[var(--pt-surface-alt)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex shrink-0 items-center gap-1 bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-accent-ink)] uppercase"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Zap className="h-3 w-3" />
            <span>{copy.badge}</span>
          </span>
          <span className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
            {droppedFiles.length > 0
              ? copy.statsFiles(droppedFiles.length)
              : inputValue
                ? copy.statsCharsLines(inputValue.length, lineCount)
                : copy.subtitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {(inputValue || droppedFiles.length > 0) && (
            <button
              type="button"
              onClick={resetDesk}
              className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <X className="h-3 w-3" />
              <span>{copy.clearLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-surface)] px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)] transition-colors hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Upload className="h-3 w-3" />
            <span>{copy.pickFiles}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              if (files.length > 0) {
                handleFilesSelected(files)
              }
              e.target.value = ''
            }}
          />
        </div>
      </div>

      {/* Spacious Multi-Line Workbench Pad */}
      <div className="py-1 sm:p-3.5">
        <textarea
          ref={textareaRef}
          rows={4}
          value={inputValue}
          onChange={(e) => {
            sampleRequestIdRef.current += 1
            setDroppedFiles([])
            setInputValue(e.target.value)
          }}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder={copy.placeholder}
          aria-label={copy.badge}
          spellCheck={false}
          className="pt-input pt-mono min-h-[112px] w-full resize-none px-3.5 py-3 text-xs leading-relaxed"
        />

        {/* Bottom Live Try Chips + Shortcut Status */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 pt-mono text-[0.75rem] font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
              {copy.tryLabel}
            </span>
            {demoChips.map((chip) => {
              const isSelected = inputValue === chip.value
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    sampleRequestIdRef.current += 1
                    setDroppedFiles([])
                    setInputValue(chip.value)
                    textareaRef.current?.focus()
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-0.5 pt-mono text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {chip.swatch && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 border border-black/20"
                      style={{
                        backgroundColor: chip.swatch,
                        borderRadius: 'var(--pt-radius-pill)',
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{chip.label}</span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={handleTrySamplePhoto}
              className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-0.5 pt-mono text-xs font-semibold transition-colors ${
                isSamplePhotoActive
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <ImageIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{copy.samplePhotoLabel}</span>
            </button>
          </div>

          <div className="hidden items-center gap-2 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] 2xl:flex">
            {copiedNotice ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--pt-success)]">
                <Check className="h-3 w-3" />
                {copy.copiedToast}
              </span>
            ) : (
              <span>
                {isMultiline
                  ? copy.shortcutMulti(shortcuts.submit)
                  : copy.shortcutSingle}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Inline Live Results Drawer */}
      {hasActiveResult && (
        <div className="mt-2 border-t border-[var(--pt-border)] pt-3 sm:mt-0 sm:bg-[var(--pt-surface-elevated)] sm:p-4">
          {fileDetection ? (
            <OmniFileResultCard
              detection={fileDetection}
              onRunAction={handleRunAction}
            />
          ) : textDetection ? (
            <OmniTextResultCard
              detection={textDetection}
              enterCopiesHint={!isMultiline}
              onRunAction={handleRunAction}
            />
          ) : null}

          {/* Instant Tool & Workflow Matches when typing keywords */}
          {!fileDetection && (moduleMatches.length > 0 || toolMatches.length > 0) && (
            <div className={textDetection ? 'mt-3 border-t border-[var(--pt-border-subtle)] pt-3' : ''}>
              <div className="mb-2 flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
                <span>{copy.matchingTools}</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {moduleMatches.map((mod, idx) => {
                  const Icon = OMNI_MODULE_ICONS[mod.id]
                  const modCopy = mod.copy[locale] ?? mod.copy.en
                  return (
                    <Link
                      key={`omni-mod-${mod.id}`}
                      to={mod.to}
                      className={`group flex items-center justify-between gap-2 border px-2.5 py-2 transition-colors ${
                        idx === 0 && !textDetection
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="pt-icon-box flex h-7 w-7 shrink-0 items-center justify-center text-[var(--pt-accent)]">
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate pt-display text-xs font-bold text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                            {modCopy.shortName}
                          </div>
                          <div className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {mod.badge} · {modCopy.description}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--pt-accent)]" />
                    </Link>
                  )
                })}
                {toolMatches.map((tool, idx) => {
                  const catCopy = getCategoryCopy(tool.category)
                  const toolCopy = getToolCopy(tool)
                  return (
                    <Link
                      key={tool.id}
                      to="/tools/$toolId"
                      params={{ toolId: tool.id }}
                      className={`group flex items-center justify-between gap-2 border px-2.5 py-2 transition-colors ${
                        idx === 0 && moduleMatches.length === 0 && !textDetection
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="pt-icon-box flex h-7 w-7 shrink-0 items-center justify-center">
                          <ToolIcon name={tool.iconName} className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate pt-display text-xs font-bold text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                            {toolCopy?.shortName ?? tool.shortName}
                          </div>
                          <div className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {tool.code} · {catCopy.shortName}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--pt-accent)]" />
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          {!fileDetection && !textDetection && moduleMatches.length === 0 && toolMatches.length === 0 && trimmed && !searchingTools && (
            <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.noMatchHint(shortcuts.search)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
