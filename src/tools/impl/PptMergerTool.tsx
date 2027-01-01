import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FilePlus2,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import {
  ensureExtension,
  formatOfficeBytes,
  makeDefaultOfficeFilename,
} from '#/tools/office/officeShared'
import {
  type ParsedPptxFile,
  type ParsedPptxSlide,
  PptxEngineError,
  buildSamplePptxDecks,
  mergePptxSlides,
  parsePptxFile,
} from '#/tools/office/pptxMergeEngine'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'

type PptMergeMode = 'files' | 'slides'

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickFiles: string
    loadDemo: string
    clearAll: string
    sortAZ: string
    reverseOrder: string
    selectAll: string
    selectNone: string
    modeLabel: string
    modeFiles: string
    modeSlides: string
    modeFilesHint: string
    modeSlidesHint: string
    queueTitleFiles: string
    queueTitleSlides: string
    queueEyebrow: string
    settingsTitle: string
    settingsEyebrow: string
    outputNameLabel: string
    docTitleLabel: string
    docTitlePlaceholder: string
    mergeBtn: string
    mergingBtn: string
    downloadLast: string
    statFiles: string
    statSlides: string
    statInputSize: string
    statOutputSize: string
    slidesCount: (n: number) => string
    mediaCount: (n: number) => string
    mergedSuccess: (slides: number, size: string) => string
    legacyPptError: (name: string) => string
    loadError: (name: string) => string
    mergeError: string
    moveUp: string
    moveDown: string
    remove: string
    dragHintFiles: string
    dragHintSlides: string
    deckBadge: string
    busBadge: string
  }
> = {
  en: {
    dropTitle: 'Drop PowerPoint (.pptx) files here to merge',
    dropSub: 'Combine multiple decks in file order or pick and reorder individual slides while preserving themes and media',
    pickFiles: 'Add PPTX Files',
    loadDemo: 'Load Sample PPTX',
    clearAll: 'Clear Queue',
    sortAZ: 'Sort A–Z',
    reverseOrder: 'Reverse',
    selectAll: 'Select All',
    selectNone: 'Clear Selection',
    modeLabel: 'Merge Mode',
    modeFiles: 'By Files',
    modeSlides: 'Pick Slides',
    modeFilesHint: 'Combines all slides from each presentation in queue order.',
    modeSlidesHint: 'Click cards to include or exclude slides and drag to arrange any sequence.',
    queueTitleFiles: 'Presentation Queue',
    queueTitleSlides: 'Slide Picker & Reorder Grid',
    queueEyebrow: 'DRAG TO REORDER · PRESERVES THEMES & MEDIA',
    settingsTitle: 'Merge Output',
    settingsEyebrow: 'PPTX COMPILER',
    outputNameLabel: 'Output Filename',
    docTitleLabel: 'Presentation Title (optional)',
    docTitlePlaceholder: 'e.g. Q4 Combined Pitch Deck',
    mergeBtn: 'Merge & Download PPTX',
    mergingBtn: 'Merging PPTX…',
    downloadLast: 'Download Merged PPTX Again',
    statFiles: 'Files',
    statSlides: 'Output Slides',
    statInputSize: 'Input Size',
    statOutputSize: 'Merged Size',
    slidesCount: (n) => `${n} ${n === 1 ? 'slide' : 'slides'}`,
    mediaCount: (n) => `${n} media`,
    mergedSuccess: (slides, size) => `Merged ${slides} slides successfully (${size}). Download started.`,
    legacyPptError: (name) =>
      `"${name}" is a legacy binary .ppt file. Open it in PowerPoint / Keynote / WPS and Save As .pptx first.`,
    loadError: (name) => `Could not read "${name}". Make sure it is a valid, uncorrupted .pptx presentation.`,
    mergeError: 'Failed to merge presentations. One of the .pptx files may be corrupted.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    dragHintFiles: 'Drag rows or use arrows to set final presentation order',
    dragHintSlides: 'Click any slide to toggle inclusion; drag cards to set final slide order',
    deckBadge: 'PPTX MERGE QUEUE',
    busBadge: 'N → 1 PPTX',
  },
  'zh-CN': {
    dropTitle: '拖入多个 PowerPoint (.pptx) 文件进行合并',
    dropSub: '支持按文件顺序整份合并，或切换到单页模式自由勾选与拖拽重排幻灯片，保留主题母版与图片媒体',
    pickFiles: '添加 PPTX 文件',
    loadDemo: '加载示例 PPTX',
    clearAll: '清空列表',
    sortAZ: '按文件名排序',
    reverseOrder: '倒序排列',
    selectAll: '全选幻灯片',
    selectNone: '取消全选',
    modeLabel: '合并方式',
    modeFiles: '按文件合并',
    modeSlides: '单页筛选重排',
    modeFilesHint: '按文件列表顺序依次拼接每份演示文稿的全部幻灯片。',
    modeSlidesHint: '点击卡片勾选/排除单页，拖拽卡片跨文件调整最终播放顺序。',
    queueTitleFiles: '待合并演示文稿队列',
    queueTitleSlides: '幻灯片筛选与重排面板',
    queueEyebrow: '拖拽调整顺序 · 保留主题母版与图片',
    settingsTitle: '导出设置',
    settingsEyebrow: 'PPTX 合成',
    outputNameLabel: '输出文件名',
    docTitleLabel: '演示文稿标题（可选元数据）',
    docTitlePlaceholder: '例如：2027 季度汇报合并版',
    mergeBtn: '合并并下载 PPTX',
    mergingBtn: '正在合并…',
    downloadLast: '重新下载合并结果',
    statFiles: '文件数',
    statSlides: '输出幻灯片',
    statInputSize: '源文件体积',
    statOutputSize: '输出体积',
    slidesCount: (n) => `${n} 页`,
    mediaCount: (n) => `${n} 媒体`,
    mergedSuccess: (slides, size) => `合并完成！共 ${slides} 页幻灯片（${size}），已开始下载。`,
    legacyPptError: (name) =>
      `“${name}” 是旧版二进制 .ppt 格式。请先在 PowerPoint 或 WPS 中另存为 .pptx 后再合并。`,
    loadError: (name) => `无法解析 “${name}”，请确认它是未损坏的 .pptx 演示文稿。`,
    mergeError: '合并失败：部分 .pptx 文件可能结构异常或已损坏。',
    moveUp: '上移',
    moveDown: '下移',
    remove: '移除',
    dragHintFiles: '拖拽卡片或点击上下箭头调整最终合并顺序',
    dragHintSlides: '点击卡片切换是否保留，拖拽卡片调整单页顺序',
    deckBadge: 'PPTX 合并队列',
    busBadge: 'N → 1 PPTX',
  },
  ja: {
    dropTitle: 'PowerPoint (.pptx) ファイルをドロップして結合',
    dropSub: 'ファイル単位の結合やスライド単位の選択・並び替えに対応し、テーマ・レイアウト・画像を保持',
    pickFiles: 'PPTX を追加',
    loadDemo: 'サンプル PPTX を読込',
    clearAll: 'すべてクリア',
    sortAZ: '名前順',
    reverseOrder: '逆順',
    selectAll: 'すべて選択',
    selectNone: '選択解除',
    modeLabel: '結合モード',
    modeFiles: 'ファイル順',
    modeSlides: 'スライド選択',
    modeFilesHint: '各プレゼンテーションの全スライドをリスト順に結合します。',
    modeSlidesHint: 'クリックでスライドを選択・除外し、ドラッグで自由に並び替えできます。',
    queueTitleFiles: 'プレゼンテーション結合キュー',
    queueTitleSlides: 'スライド選択・並び替えグリッド',
    queueEyebrow: 'ドラッグで並び替え・テーマと画像を保持',
    settingsTitle: '出力設定',
    settingsEyebrow: 'PPTX 結合',
    outputNameLabel: '出力ファイル名',
    docTitleLabel: 'プレゼンタイトル（任意）',
    docTitlePlaceholder: '例：統合プレゼン資料',
    mergeBtn: '結合して PPTX をダウンロード',
    mergingBtn: 'PPTX を結合中…',
    downloadLast: '結合済み PPTX を再ダウンロード',
    statFiles: 'ファイル数',
    statSlides: '出力スライド数',
    statInputSize: '入力サイズ',
    statOutputSize: '結合サイズ',
    slidesCount: (n) => `${n} 枚`,
    mediaCount: (n) => `画像 ${n}`,
    mergedSuccess: (slides, size) => `${slides} 枚のスライドを結合しました（${size}）。ダウンロードを開始しました。`,
    legacyPptError: (name) =>
      `「${name}」は旧形式のバイナリ .ppt ファイルです。PowerPoint 等で .pptx に保存し直してください。`,
    loadError: (name) => `「${name}」を読み込めませんでした。有効な .pptx ファイルか確認してください。`,
    mergeError: '結合に失敗しました。破損した .pptx ファイルが含まれている可能性があります。',
    moveUp: '上へ',
    moveDown: '下へ',
    remove: '削除',
    dragHintFiles: 'ドラッグまたは矢印ボタンで結合順を変更できます',
    dragHintSlides: 'クリックで対象切替、ドラッグでスライド順を変更できます',
    deckBadge: 'PPTX 結合キュー',
    busBadge: 'N → 1 PPTX',
  },
}

export function PptMergerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const colorCounterRef = useRef(0)
  const loadRunIdRef = useRef(0)
  const dragDepthRef = useRef(0)

  const [files, setFiles] = useState<ParsedPptxFile[]>([])
  const [slides, setSlides] = useState<ParsedPptxSlide[]>([])
  const [mode, setMode] = useState<PptMergeMode>('files')
  const [outputName, setOutputName] = useState('ppt-panetool.pptx')
  const outputNameEditedRef = useRef(false)
  const [docTitle, setDocTitle] = useState('')

  useEffect(() => {
    if (!outputNameEditedRef.current) {
      setOutputName(makeDefaultOfficeFilename('ppt', '.pptx'))
    }
  }, [])
  const [draggingFiles, setDraggingFiles] = useState(false)
  const [dragFileIdx, setDragFileIdx] = useState<number | null>(null)
  const [dragSlideId, setDragSlideId] = useState<string | null>(null)
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [lastMerged, setLastMerged] = useState<{
    blob: Blob
    filename: string
    slides: number
    size: number
  } | null>(null)

  const fileMap = useMemo(() => new Map(files.map((f) => [f.id, f])), [files])

  const totals = useMemo(() => {
    const inputBytes = files.reduce((sum, f) => sum + f.size, 0)
    const outputSlides =
      mode === 'files'
        ? files.reduce((sum, f) => sum + f.slideCount, 0)
        : slides.filter((s) => s.selected).length
    return { inputBytes, outputSlides }
  }, [files, slides, mode])

  const invalidateOutput = () => {
    setLastMerged(null)
    setStatusMsg(null)
  }

  const ingestBuffers = async (entries: Array<{ name: string; buffer: ArrayBuffer }>) => {
    const runId = ++loadRunIdRef.current
    setLoadingFiles(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const addedFiles: ParsedPptxFile[] = []
      const addedSlides: ParsedPptxSlide[] = []
      const errors: string[] = []

      for (const entry of entries) {
        try {
          const parsed = await parsePptxFile(entry.name, entry.buffer, colorCounterRef.current++)
          addedFiles.push(parsed)
          addedSlides.push(...parsed.slides)
        } catch (err) {
          if (err instanceof PptxEngineError && err.code === 'LEGACY_PPT') {
            errors.push(copy.legacyPptError(entry.name))
          } else {
            errors.push(copy.loadError(entry.name))
          }
        }
      }

      if (runId !== loadRunIdRef.current) return
      if (addedFiles.length > 0) {
        setFiles((prev) => [...prev, ...addedFiles])
        setSlides((prev) => [...prev, ...addedSlides])
        invalidateOutput()
      }
      if (errors.length > 0) {
        setErrorMsg(errors[0])
      }
    } finally {
      if (runId === loadRunIdRef.current) setLoadingFiles(false)
    }
  }

  const handleFiles = async (fileList: FileList | File[]) => {
    const list = Array.from(fileList).filter((f) => /\.(pptx|ppt)$/i.test(f.name) || f.type.includes('presentation'))
    if (list.length === 0) return
    const buffers = await Promise.all(
      list.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() })),
    )
    await ingestBuffers(buffers)
  }

  const handleLoadDemo = async () => {
    setLoadingFiles(true)
    setErrorMsg(null)
    try {
      const samples = await buildSamplePptxDecks()
      await ingestBuffers(samples)
    } finally {
      setLoadingFiles(false)
    }
  }

  const moveFile = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return
    setFiles((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
    invalidateOutput()
  }

  const removeFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId))
    setSlides((prev) => prev.filter((s) => s.fileId !== fileId))
    invalidateOutput()
  }

  const toggleSlide = (slideId: string) => {
    setSlides((prev) => prev.map((s) => (s.id === slideId ? { ...s, selected: !s.selected } : s)))
    invalidateOutput()
  }

  const reorderSlides = (fromId: string, toId: string) => {
    if (fromId === toId) return
    setSlides((prev) => {
      const fromIdx = prev.findIndex((s) => s.id === fromId)
      const toIdx = prev.findIndex((s) => s.id === toId)
      if (fromIdx < 0 || toIdx < 0) return prev
      const next = [...prev]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      return next
    })
    invalidateOutput()
  }

  const handleMerge = async () => {
    if (files.length === 0 || totals.outputSlides === 0 || busy) return
    setBusy(true)
    setProgress(8)
    setErrorMsg(null)
    setStatusMsg(null)

    try {
      const selection =
        mode === 'files'
          ? files.flatMap((f) =>
              f.slides.map((s) => ({ archive: f.archive, slidePath: s.slidePath })),
            )
          : slides
              .filter((s) => s.selected)
              .flatMap((s) => {
                const owner = fileMap.get(s.fileId)
                return owner ? [{ archive: owner.archive, slidePath: s.slidePath }] : []
              })

      const blob = await mergePptxSlides(selection, {
        title: docTitle.trim() || undefined,
        onProgress: setProgress,
      })
      const finalName = ensureExtension(
        outputName,
        '.pptx',
        makeDefaultOfficeFilename('ppt', '.pptx'),
      )
      setLastMerged({
        blob,
        filename: finalName,
        slides: selection.length,
        size: blob.size,
      })
      downloadBlob(blob, finalName, { unique: false })
      setStatusMsg(copy.mergedSuccess(selection.length, formatOfficeBytes(blob.size)))
    } catch {
      setErrorMsg(copy.mergeError)
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }

  useRelayedFiles('ppt-merger', (relayed) => {
    const decks = relayed.filter(
      (f) => /\.(pptx|ppt)$/i.test(f.name) || f.type.includes('presentation'),
    )
    if (decks.length > 0) void handleFiles(decks)
  })

  const renderModePills = () => (
    <div className="grid grid-cols-2 gap-1.5">
      {(
        [
          { id: 'files' as const, label: copy.modeFiles, icon: List },
          { id: 'slides' as const, label: copy.modeSlides, icon: LayoutGrid },
        ]
      ).map(({ id, label, icon: Icon }) => {
        const active = mode === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMode(id)
              invalidateOutput()
            }}
            className={cn(
              'flex cursor-pointer items-center justify-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2.5 py-2 text-xs font-semibold transition-all',
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pptx"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFiles(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFiles(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFiles(false)
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(e.dataTransfer.files)
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFiles(e.target.files)
          }
          e.target.value = ''
        }}
      />

      {draggingFiles && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Layers className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — PPTX Merge Deck */}
      {files.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Multi-Slide Deck Stack Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Layers className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckBadge}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  16:9 · PPTX
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 items-center gap-3.5">
                  {[
                    {
                      idx: '#1',
                      name: '01-roadmap.pptx',
                      slides: '3s',
                      accent: '#F5326F',
                      kind: 'cover' as const,
                      checked: true,
                    },
                    {
                      idx: '#2',
                      name: '02-metrics.pptx',
                      slides: '2s',
                      accent: '#8457EA',
                      kind: 'chart' as const,
                      checked: true,
                    },
                    {
                      idx: '#3',
                      name: '03-appendix.pptx',
                      slides: '4s',
                      accent: '#10A8CB',
                      kind: 'split' as const,
                      checked: false,
                    },
                  ].map((deck) => (
                    <div key={deck.idx} className="relative flex flex-col gap-1.5">
                      {/* Stacked rear slide plate for deck depth */}
                      <div
                        className="pointer-events-none absolute -top-1 right-1.5 left-1.5 h-3 rounded-t border border-[var(--pt-border)] bg-[var(--pt-surface)] opacity-60 transition-transform group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                      {/* Primary 16:9 miniature slide */}
                      <div
                        className={cn(
                          'relative flex aspect-[16/10] w-full flex-col overflow-hidden rounded-md border bg-[var(--pt-surface)] shadow-sm transition-all group-hover:-translate-y-0.5',
                          mode === 'slides' && !deck.checked
                            ? 'border-[var(--pt-border)] opacity-55'
                            : 'border-[var(--pt-border-strong)]',
                        )}
                      >
                        {/* Slide top accent chrome */}
                        <div
                          className="flex h-2 w-full items-center justify-end px-1.5"
                          style={{ backgroundColor: deck.accent }}
                        />
                        {mode === 'slides' && (
                          <span
                            className={cn(
                              'absolute top-3 right-1.5 flex h-4 w-4 items-center justify-center rounded border',
                              deck.checked
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface)]',
                            )}
                          >
                            {deck.checked && <Check className="h-2.5 w-2.5" />}
                          </span>
                        )}
                        {/* Authentic vector slide layout miniature */}
                        <div className="flex flex-1 items-center justify-center p-2">
                          {deck.kind === 'cover' && (
                            <svg
                              viewBox="0 0 120 62"
                              className="h-full w-full"
                              aria-hidden="true"
                            >
                              <rect x="6" y="7" width="54" height="7" rx="2" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.78" />
                              <rect x="6" y="18" width="76" height="3.5" rx="1.5" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.45" />
                              <line x1="12" y1="42" x2="108" y2="42" stroke="currentColor" strokeWidth="1.5" className="text-[var(--pt-border-strong)]" />
                              <circle cx="22" cy="42" r="4.5" fill={deck.accent} />
                              <circle cx="60" cy="42" r="4.5" fill={deck.accent} opacity="0.7" />
                              <circle cx="98" cy="42" r="4.5" fill={deck.accent} opacity="0.45" />
                              <rect x="12" y="50" width="20" height="3" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.4" />
                              <rect x="50" y="50" width="20" height="3" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.4" />
                              <rect x="88" y="50" width="20" height="3" rx="1" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.4" />
                            </svg>
                          )}
                          {deck.kind === 'chart' && (
                            <svg
                              viewBox="0 0 120 62"
                              className="h-full w-full"
                              aria-hidden="true"
                            >
                              <rect x="6" y="6" width="44" height="5.5" rx="1.5" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.75" />
                              <rect x="10" y="37" width="12" height="19" rx="1.5" fill={deck.accent} opacity="0.35" />
                              <rect x="27" y="29" width="12" height="27" rx="1.5" fill={deck.accent} opacity="0.55" />
                              <rect x="44" y="21" width="12" height="35" rx="1.5" fill={deck.accent} opacity="0.78" />
                              <rect x="61" y="13" width="12" height="43" rx="1.5" fill={deck.accent} />
                              <path d="M16 33 L33 25 L50 18 L67 10" fill="none" stroke={deck.accent} strokeWidth="1.6" strokeLinecap="round" />
                              <rect x="82" y="16" width="32" height="16" rx="3" fill="currentColor" className="text-[var(--pt-surface-alt)]" stroke="currentColor" strokeWidth="1" opacity="0.9" />
                              <rect x="87" y="21" width="18" height="5" rx="1.5" fill={deck.accent} />
                              <rect x="82" y="37" width="32" height="16" rx="3" fill="currentColor" className="text-[var(--pt-surface-alt)]" stroke="currentColor" strokeWidth="1" opacity="0.9" />
                              <rect x="87" y="42" width="22" height="5" rx="1.5" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.55" />
                            </svg>
                          )}
                          {deck.kind === 'split' && (
                            <svg
                              viewBox="0 0 120 62"
                              className="h-full w-full"
                              aria-hidden="true"
                            >
                              <rect x="6" y="7" width="46" height="48" rx="3" fill={deck.accent} opacity="0.16" stroke={deck.accent} strokeWidth="1" strokeOpacity="0.45" />
                              <circle cx="20" cy="21" r="5" fill={deck.accent} opacity="0.65" />
                              <path d="M10 49 L24 33 L35 43 L42 36 L49 49 Z" fill={deck.accent} opacity="0.45" />
                              <rect x="60" y="9" width="44" height="5.5" rx="1.5" fill="currentColor" className="text-[var(--pt-ink)]" opacity="0.75" />
                              <circle cx="63" cy="24" r="2.2" fill={deck.accent} />
                              <rect x="69" y="22" width="42" height="3.5" rx="1.2" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.5" />
                              <circle cx="63" cy="34" r="2.2" fill={deck.accent} />
                              <rect x="69" y="32" width="36" height="3.5" rx="1.2" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.5" />
                              <circle cx="63" cy="44" r="2.2" fill={deck.accent} />
                              <rect x="69" y="42" width="40" height="3.5" rx="1.2" fill="currentColor" className="text-[var(--pt-ink-muted)]" opacity="0.5" />
                            </svg>
                          )}
                        </div>
                      </div>
                      {/* Deck caption bar */}
                      <div className="flex items-center justify-between gap-1 px-0.5 pt-mono text-[0.75rem]">
                        <span className="truncate font-semibold text-[var(--pt-ink-soft)]">
                          {deck.name}
                        </span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 font-bold"
                          style={{
                            backgroundColor: `${deck.accent}1f`,
                            color: deck.accent,
                          }}
                        >
                          {deck.slides}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{copy.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                    {copy.pickFiles} →
                  </span>
                </div>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Layers className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {copy.busBadge}
              </span>
            </div>

            {/* RIGHT CARD — Pre-load Settings Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.settingsEyebrow}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
              </div>

              <ToolField label={copy.modeLabel}>{renderModePills()}</ToolField>

              <ToolField label={copy.outputNameLabel}>
                <ToolInput
                  size="sm"
                  value={outputName}
                  onChange={(e) => {
                    outputNameEditedRef.current = true
                    setOutputName(e.target.value)
                  }}
                  placeholder="ppt-panetool-7k3m.pptx"
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{outputName.trim() || 'ppt-panetool.pptx'}</span>
                <span>{mode === 'files' ? copy.modeFiles : copy.modeSlides}</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>
            {renderModePills()}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              disabled={loadingFiles}
              onClick={() => fileInputRef.current?.click()}
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{copy.pickFiles}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingFiles}
              onClick={() => void handleLoadDemo()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded PPTX Queue Workspace */}
      {files.length > 0 && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--pt-ink)]">
                  {files.length} PPTX · {copy.slidesCount(totals.outputSlides)}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatOfficeBytes(totals.inputBytes)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                disabled={loadingFiles}
                onClick={() => fileInputRef.current?.click()}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>{copy.pickFiles}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={loadingFiles}
                onClick={() => void handleLoadDemo()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemo}</span>
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statFiles} value={files.length} />
            <StatTile label={copy.statSlides} value={totals.outputSlides} />
            <StatTile label={copy.statInputSize} value={formatOfficeBytes(totals.inputBytes)} />
            <StatTile
              label={copy.statOutputSize}
              value={lastMerged ? formatOfficeBytes(lastMerged.size) : '—'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Queue / Slide Picker */}
            <ToolPanel
              className="lg:col-span-8"
              eyebrow={copy.queueEyebrow}
              title={mode === 'files' ? copy.queueTitleFiles : copy.queueTitleSlides}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  {mode === 'files' ? (
                    <>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setFiles((prev) => [...prev].sort((a, b) => a.name.localeCompare(b.name)))
                          invalidateOutput()
                        }}
                      >
                        {copy.sortAZ}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setFiles((prev) => [...prev].reverse())
                          invalidateOutput()
                        }}
                      >
                        {copy.reverseOrder}
                      </ToolButton>
                    </>
                  ) : (
                    <>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSlides((prev) => prev.map((s) => ({ ...s, selected: true })))
                          invalidateOutput()
                        }}
                      >
                        {copy.selectAll}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSlides((prev) => prev.map((s) => ({ ...s, selected: false })))
                          invalidateOutput()
                        }}
                      >
                        {copy.selectNone}
                      </ToolButton>
                    </>
                  )}
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFiles([])
                      setSlides([])
                      outputNameEditedRef.current = false
                      setOutputName(makeDefaultOfficeFilename('ppt', '.pptx'))
                      invalidateOutput()
                      setErrorMsg(null)
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {copy.clearAll}
                  </ToolButton>
                </div>
              }
            >
              {mode === 'files' ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHintFiles}</p>
                  {files.map((item, idx) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDragFileIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragFileIdx !== null && dragFileIdx !== idx) {
                          moveFile(dragFileIdx, idx)
                        }
                        setDragFileIdx(null)
                      }}
                      onDragEnd={() => setDragFileIdx(null)}
                      className={cn(
                        'flex flex-col gap-3 rounded-[var(--pt-radius-input)] border p-3 transition-colors sm:flex-row sm:items-center',
                        dragFileIdx === idx
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex flex-col items-center gap-1 text-[var(--pt-ink-muted)]">
                          <GripVertical className="h-4 w-4 cursor-grab" />
                          <span className="pt-mono text-[0.75rem] font-bold">#{idx + 1}</span>
                        </div>
                        <div className="flex h-14 w-22 shrink-0 flex-col overflow-hidden rounded border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                          <div className="h-2 w-full" style={{ backgroundColor: item.color }} />
                          <div className="flex flex-1 flex-col justify-center px-2">
                            <span className="truncate text-[0.75rem] font-bold text-[var(--pt-ink)]">
                              {item.slides[0]?.title ?? 'Slide 1'}
                            </span>
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {item.aspectLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-sm font-semibold text-[var(--pt-ink)]">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ToolBadge tone="accent2">{copy.slidesCount(item.slideCount)}</ToolBadge>
                          <ToolBadge tone="neutral">{formatOfficeBytes(item.size)}</ToolBadge>
                          <ToolBadge tone="neutral">{item.aspectLabel}</ToolBadge>
                          {item.mediaCount > 0 && (
                            <ToolBadge tone="neutral">
                              <ImageIcon className="h-3 w-3" />
                              {copy.mediaCount(item.mediaCount)}
                            </ToolBadge>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === 0}
                          title={copy.moveUp}
                          onClick={() => moveFile(idx, idx - 1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          disabled={idx === files.length - 1}
                          title={copy.moveDown}
                          onClick={() => moveFile(idx, idx + 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant="ghost"
                          title={copy.remove}
                          onClick={() => removeFile(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                        </ToolButton>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHintSlides}</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {slides.map((slide, sIdx) => (
                      <div
                        key={slide.id}
                        draggable
                        onDragStart={() => setDragSlideId(slide.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragSlideId) reorderSlides(dragSlideId, slide.id)
                          setDragSlideId(null)
                        }}
                        onDragEnd={() => setDragSlideId(null)}
                        onClick={() => toggleSlide(slide.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            toggleSlide(slide.id)
                          }
                        }}
                        className={cn(
                          'group flex cursor-pointer flex-col overflow-hidden rounded-[var(--pt-radius-input)] border text-left transition-all',
                          slide.selected
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] opacity-60 hover:opacity-85',
                          dragSlideId === slide.id && 'ring-2 ring-[var(--pt-accent)]',
                        )}
                      >
                        <div className="h-2 w-full" style={{ backgroundColor: slide.color }} />
                        <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                              #{sIdx + 1} · S{slide.slideNumber}
                            </span>
                            <span
                              className={cn(
                                'flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors',
                                slide.selected
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface)]',
                              )}
                            >
                              {slide.selected && <Check className="h-3.5 w-3.5" />}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="line-clamp-2 text-xs font-bold text-[var(--pt-ink)]">
                              {slide.title}
                            </div>
                            {slide.snippet && (
                              <div className="line-clamp-2 text-[0.75rem] text-[var(--pt-ink-muted)]">
                                {slide.snippet}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: slide.color }}
                            />
                            <span className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {slide.sourceName}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </ToolPanel>

            {/* Output Controls */}
            <ToolPanel
              className="lg:col-span-4"
              eyebrow={copy.settingsEyebrow}
              title={copy.settingsTitle}
            >
              <div className="space-y-4">
                <ToolField
                  label={copy.modeLabel}
                >
                  {renderModePills()}
                  <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                    {mode === 'files' ? copy.modeFilesHint : copy.modeSlidesHint}
                  </p>
                </ToolField>

                <ToolField label={copy.outputNameLabel}>
                  <ToolInput
                    size="sm"
                    value={outputName}
                    onChange={(e) => {
                      outputNameEditedRef.current = true
                      setOutputName(e.target.value)
                    }}
                    placeholder="ppt-panetool-7k3m.pptx"
                    className="w-full pt-mono text-xs"
                  />
                </ToolField>

                <ToolField label={copy.docTitleLabel}>
                  <ToolInput
                    size="sm"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder={copy.docTitlePlaceholder}
                    className="w-full text-xs"
                  />
                </ToolField>

                {busy && progress > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                    <div
                      className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                      style={{ width: `${Math.min(100, progress)}%` }}
                    />
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={busy || totals.outputSlides === 0}
                    onClick={() => void handleMerge()}
                  >
                    <Layers className="h-4 w-4" />
                    {busy ? copy.mergingBtn : copy.mergeBtn}
                  </ToolButton>

                  {lastMerged && (
                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={() =>
                        downloadBlob(lastMerged.blob, lastMerged.filename, { unique: false })
                      }
                    >
                      <Download className="h-4 w-4" />
                      {copy.downloadLast}
                    </ToolButton>
                  )}
                </div>

                {statusMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                    {statusMsg}
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                    {errorMsg}
                  </div>
                )}
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
