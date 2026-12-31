import {
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Gauge,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfPasswordGate } from '#/tools/pdf/PdfPasswordGate'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import {
  COMPRESS_PRESETS,
  compressPdfBytes,
  generateCompressDemoPdf,
  type CompressOptions,
  type CompressPresetId,
  type CompressResult,
} from '#/tools/pdf/pdfCompressEngine'
import { formatPdfBytes, stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    presetLabel: string
    presetLossless: string
    presetLosslessDesc: string
    presetBalanced: string
    presetBalancedDesc: string
    presetCompact: string
    presetCompactDesc: string
    presetCustom: string
    dpiLabel: string
    qualityLabel: string
    grayscaleToggle: string
    stripMetaToggle: string
    compressBtn: string
    compressingBtn: (done: number, total: number) => string
    downloadBtn: string
    statOriginal: string
    statCompressed: string
    statSaved: string
    statPages: string
    alreadyOptimal: string
    doneMsg: (savedPct: string, outSize: string) => string
    errPdf: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF to shrink its file size',
    dropSub: 'Lossless object-stream cleanup or smart image downsampling with DPI & JPEG quality controls.',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load Heavy Demo PDF',
    presetLabel: 'Compression Profile',
    presetLossless: 'Lossless',
    presetLosslessDesc: 'Keeps vector text & links crisp; optimizes streams & strips metadata.',
    presetBalanced: 'Balanced (144 DPI)',
    presetBalancedDesc: 'Best for email & portals — sharp pages with major size savings.',
    presetCompact: 'Smallest (96 DPI)',
    presetCompactDesc: 'Maximum size reduction for scans, receipts & quick previews.',
    presetCustom: 'Custom',
    dpiLabel: 'Render DPI',
    qualityLabel: 'JPEG Quality',
    grayscaleToggle: 'Convert pages to grayscale (smaller scans)',
    stripMetaToggle: 'Strip hidden metadata & XMP streams',
    compressBtn: 'Compress PDF',
    compressingBtn: (d, t) => `Compressing (${d}/${t})…`,
    downloadBtn: 'Download Compressed PDF',
    statOriginal: 'Original Size',
    statCompressed: 'Compressed Size',
    statSaved: 'Space Saved',
    statPages: 'Pages',
    alreadyOptimal: 'This PDF is already tightly compressed under this preset — original bytes kept.',
    doneMsg: (pct, size) => `Compressed to ${size} (${pct} smaller).`,
    errPdf: 'Could not read or compress this PDF. Check that it is valid.',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，快速压缩瘦身',
    dropSub: '支持无损流结构清理与智能降采样重编码，灵活控制 DPI、JPEG 画质与灰度模式。',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载大图示例 PDF',
    presetLabel: '压缩档位',
    presetLossless: '无损瘦身',
    presetLosslessDesc: '保留矢量文字与链接，压缩对象流并清理冗余元数据。',
    presetBalanced: '均衡推荐 (144 DPI)',
    presetBalancedDesc: '适合邮件与网申上传，兼顾清晰度与显著体积缩减。',
    presetCompact: '极限压缩 (96 DPI)',
    presetCompactDesc: '大幅缩小扫描件、照片和长文档体积。',
    presetCustom: '自定义',
    dpiLabel: '渲染分辨率 (DPI)',
    qualityLabel: 'JPEG 画质',
    grayscaleToggle: '转为黑白灰度（进一步缩小扫描件）',
    stripMetaToggle: '同步清理隐藏元数据与 XMP 流',
    compressBtn: '开始压缩 PDF',
    compressingBtn: (d, t) => `正在压缩 (${d}/${t})…`,
    downloadBtn: '下载压缩后的 PDF',
    statOriginal: '压缩前体积',
    statCompressed: '压缩后体积',
    statSaved: '节省空间',
    statPages: '总页数',
    alreadyOptimal: '当前档位下原文件已足够紧凑，已保留更小的原始文件。',
    doneMsg: (pct, size) => `压缩完成：输出 ${size}（减小 ${pct}）。`,
    errPdf: '无法解析或压缩此 PDF，请确认文件完整。',
  },
  ja: {
    dropTitle: 'PDF をドロップしてファイルサイズを圧縮',
    dropSub: '可逆ストリーム最適化から DPI・JPEG 品質指定の再圧縮まで、目的に合わせて軽量化します。',
    pickPdf: 'PDF を選択',
    loadDemo: '重いサンプル PDF 読込',
    presetLabel: '圧縮プリセット',
    presetLossless: '可逆最適化',
    presetLosslessDesc: 'ベクター文字を維持しつつ構造とメタデータを最適化します。',
    presetBalanced: 'バランス (144 DPI)',
    presetBalancedDesc: 'メール添付や提出用に最適。画質と容量のバランスを両立。',
    presetCompact: '最小サイズ (96 DPI)',
    presetCompactDesc: 'スキャン文書や写真付き資料の容量を最大限に削減します。',
    presetCustom: 'カスタム',
    dpiLabel: '解像度 (DPI)',
    qualityLabel: 'JPEG 品質',
    grayscaleToggle: 'グレースケール化（スキャン文書をさらに軽量化）',
    stripMetaToggle: 'メタデータ・XMP ストリームを削除',
    compressBtn: 'PDF を圧縮',
    compressingBtn: (d, t) => `圧縮中 (${d}/${t})…`,
    downloadBtn: '圧縮済み PDF を保存',
    statOriginal: '元サイズ',
    statCompressed: '圧縮後サイズ',
    statSaved: '削減率',
    statPages: 'ページ数',
    alreadyOptimal: 'この設定では元の PDF の方が小さいため、元データを維持しました。',
    doneMsg: (pct, size) => `${size} に圧縮しました（${pct} 削減）。`,
    errPdf: 'PDF の読み込みまたは圧縮に失敗しました。',
  },
}

export function PdfCompressTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const dragDepthRef = useRef(0)

  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [lockedPending, setLockedPending] = useState<{ name: string; bytes: Uint8Array } | null>(
    null,
  )

  const [options, setOptions] = useState<CompressOptions>({
    preset: 'balanced',
    ...COMPRESS_PRESETS.balanced,
  })
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<CompressResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const applyPreset = (preset: CompressPresetId) => {
    if (preset === 'custom') {
      setOptions((prev) => ({ ...prev, preset: 'custom' }))
    } else {
      setOptions({ preset, ...COMPRESS_PRESETS[preset] })
    }
    setResult(null)
  }

  const loadPdfBuffer = async (name: string, bytes: Uint8Array) => {
    abortRef.current?.abort()
    setErrorMsg(null)
    setResult(null)
    setLockedPending(null)
    try {
      const { PDFDocument } = await import('pdf-lib')
      let doc
      try {
        doc = await PDFDocument.load(bytes, { ignoreEncryption: false })
      } catch (err) {
        if (err instanceof Error && /encrypted/i.test(err.message)) {
          setLockedPending({ name, bytes })
          return
        }
        throw err
      }
      const count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(c.errPdf)
        return
      }
      setFileName(name)
      setPdfBytes(bytes)
      setPageCount(count)
    } catch {
      setErrorMsg(c.errPdf)
    }
  }

  const handleFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    await loadPdfBuffer(file.name, bytes)
  }

  const handleFileRef = useRef(handleFile)
  handleFileRef.current = handleFile

  useRelayedFiles('pdf-compress', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFileRef.current(f)
  })

  const runCompress = async () => {
    if (!pdfBytes || busy) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setBusy(true)
    setErrorMsg(null)
    setProgress({ done: 0, total: pageCount })
    try {
      const res = await compressPdfBytes(
        pdfBytes,
        options,
        (done, total) => setProgress({ done, total }),
        controller.signal,
      )
      if (controller.signal.aborted) return
      setResult(res)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setErrorMsg(c.errPdf)
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        setProgress(null)
      }
    }
  }

  const handleDownload = () => {
    if (!result) return
    const outName = `${stripPdfExt(fileName)}-compressed.pdf`
    downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' }), outName)
  }

  const savedRatio =
    result && result.originalBytes > 0
      ? Math.max(0, (1 - result.compressedBytes / result.originalBytes) * 100)
      : 0

  const presetItems: Array<{ id: CompressPresetId; label: string; desc: string }> = [
    { id: 'lossless', label: c.presetLossless, desc: c.presetLosslessDesc },
    { id: 'balanced', label: c.presetBalanced, desc: c.presetBalancedDesc },
    { id: 'compact', label: c.presetCompact, desc: c.presetCompactDesc },
    { id: 'custom', label: c.presetCustom, desc: `${options.dpi} DPI · ${Math.round(options.jpegQuality * 100)}%` },
  ]

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (file) void handleFile(file)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleFile(f)
          e.currentTarget.value = ''
        }}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <FileDown className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold text-[var(--pt-ink)]">{c.dropTitle}</div>
        </div>
      )}

      {lockedPending && (
        <div className="py-6 lg:my-auto">
          <PdfPasswordGate
            fileName={lockedPending.name}
            encryptedBytes={lockedPending.bytes}
            onUnlocked={(unlockedBytes) => {
              const name = lockedPending.name
              setLockedPending(null)
              void loadPdfBuffer(name, unlockedBytes)
            }}
            onCancel={() => setLockedPending(null)}
          />
        </div>
      )}

      {/* EMPTY LANDING DECK */}
      {!lockedPending && !pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileDown className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  PDF COMPRESSOR
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  LOSSLESS · DPI · JPEG
                </span>
              </div>
              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="my-auto flex items-center justify-center gap-4">
                  <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-3 text-center">
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">INPUT</div>
                    <div className="pt-mono text-lg font-extrabold text-[var(--pt-ink)]">8.4 MB</div>
                  </div>
                  <Gauge className="h-6 w-6 text-[var(--pt-accent)]" />
                  <div className="rounded-lg border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-4 py-3 text-center">
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-accent)]">OUTPUT</div>
                    <div className="pt-mono text-lg font-extrabold text-[var(--pt-accent)]">1.6 MB</div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{c.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">{c.pickPdf} →</span>
                </div>
              </div>
            </button>

            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Gauge className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold uppercase text-[var(--pt-ink-soft)]">
                {options.preset}
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {c.presetLabel}
                </span>
                <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {presetItems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`cursor-pointer rounded-[var(--pt-radius-input)] border px-3 py-2 text-left transition-colors ${
                      options.preset === p.id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-bold">{p.label}</div>
                    <div className="mt-0.5 line-clamp-1 text-xs text-[var(--pt-ink-muted)]">
                      {p.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <FileDown className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{c.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{c.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() =>
                void generateCompressDemoPdf().then((b) => loadPdfBuffer('heavy-deck-demo.pdf', b))
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.loadDemo}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE WORKSPACE */}
      {!lockedPending && pdfBytes && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatPdfBytes(pdfBytes.byteLength)} · {pageCount}p
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{c.pickPdf}</span>
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statOriginal} value={formatPdfBytes(pdfBytes.byteLength)} />
            <StatTile
              label={c.statCompressed}
              value={result ? formatPdfBytes(result.compressedBytes) : '—'}
            />
            <StatTile
              label={c.statSaved}
              value={result ? `${savedRatio.toFixed(1)}%` : '—'}
            />
            <StatTile label={c.statPages} value={pageCount} />
          </div>

          <ToolPanel>
            <div className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {presetItems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`cursor-pointer rounded-[var(--pt-radius-input)] border p-3 text-left transition-colors ${
                      options.preset === p.id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--pt-ink)]">{p.label}</span>
                      {options.preset === p.id && <ToolBadge tone="accent">ON</ToolBadge>}
                    </div>
                    <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">{p.desc}</p>
                  </button>
                ))}
              </div>

              {options.preset !== 'lossless' && (
                <div className="grid gap-4 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 sm:grid-cols-2">
                  <ToolField label={`${c.dpiLabel}: ${options.dpi} DPI`}>
                    <input
                      type="range"
                      min={72}
                      max={220}
                      step={12}
                      value={options.dpi}
                      onChange={(e) => {
                        setOptions((prev) => ({
                          ...prev,
                          preset: 'custom',
                          dpi: Number(e.target.value),
                        }))
                        setResult(null)
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={`${c.qualityLabel}: ${Math.round(options.jpegQuality * 100)}%`}>
                    <input
                      type="range"
                      min={35}
                      max={92}
                      step={5}
                      value={Math.round(options.jpegQuality * 100)}
                      onChange={(e) => {
                        setOptions((prev) => ({
                          ...prev,
                          preset: 'custom',
                          jpegQuality: Number(e.target.value) / 100,
                        }))
                        setResult(null)
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-5">
                {options.preset !== 'lossless' && (
                  <ToolToggle
                    checked={options.grayscale}
                    onChange={(v) => {
                      setOptions((prev) => ({ ...prev, grayscale: v }))
                      setResult(null)
                    }}
                    label={c.grayscaleToggle}
                  />
                )}
                <ToolToggle
                  checked={options.stripMetadata}
                  onChange={(v) => {
                    setOptions((prev) => ({ ...prev, stripMetadata: v }))
                    setResult(null)
                  }}
                  label={c.stripMetaToggle}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <ToolButton
                  variant="primary"
                  disabled={busy}
                  onClick={() => void runCompress()}
                >
                  <FileDown className="h-4 w-4" />
                  <span>
                    {busy && progress
                      ? c.compressingBtn(progress.done, progress.total)
                      : c.compressBtn}
                  </span>
                </ToolButton>

                {result && (
                  <ToolButton variant="secondary" onClick={handleDownload}>
                    <Download className="h-4 w-4" />
                    <span>{c.downloadBtn}</span>
                  </ToolButton>
                )}
              </div>

              {result && (
                <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                  <span>
                    {result.usedOriginalFallback
                      ? c.alreadyOptimal
                      : c.doneMsg(`${savedRatio.toFixed(1)}%`, formatPdfBytes(result.compressedBytes))}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
                  {errorMsg}
                </div>
              )}
            </div>
          </ToolPanel>

          <PdfRelayBar
            currentToolId="pdf-compress"
            getPdfFile={() => {
              if (result) {
                return createPdfFileFromBytes(result.bytes, `${stripPdfExt(fileName)}-compressed.pdf`)
              }
              return createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
            }}
          />
        </>
      )}
    </div>
  )
}
