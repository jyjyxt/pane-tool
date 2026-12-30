import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { stageFileRelay, useRelayedFiles } from '#/tools/omni/payloadRelay'
import {
  SCANNER_PRESETS,
  type ScanColorMode,
  type ScanEffectOptions,
  type ScannerPresetId,
  applyScannerEffectToCanvas,
  buildScannedPdf,
  generateSampleContractPdf,
  getDefaultScanOptions,
  renderPdfPageToCanvas,
} from '#/tools/pdf/pdfScannerEngine'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function downloadBytes(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy.buffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickBtn: string
    demoBtn: string
    presetsLabel: string
    presets: Record<ScannerPresetId, string>
    colorShort: Record<ScanColorMode, string>
    controlsEyebrow: string
    controlsTitle: string
    colorMode: string
    colorModes: Record<ScanColorMode, string>
    dpiLabel: string
    tiltLabel: string
    noiseLabel: string
    dustLabel: string
    contrastLabel: string
    brightnessLabel: string
    blurLabel: string
    shadowLabel: string
    warmthLabel: string
    creaseLabel: string
    qualityLabel: string
    borderToggle: string
    rerollBtn: string
    resetBtn: string
    previewEyebrow: string
    previewTitle: string
    compareToggle: string
    originalLabel: string
    scannedLabel: string
    pageOf: (p: number, n: number) => string
    exportBtn: string
    exporting: (p: number, n: number) => string
    exportedReady: string
    downloadAgain: string
    relayLabel: string
    relaySign: string
    relayMeta: string
    statPages: string
    statInputSize: string
    statOutputSize: string
    statDpi: string
    errPdf: string
    renderingPreview: string
    relayedFromSign: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF here or click to select',
    dropSub:
      'Skip printing, signing, and re-scanning · Adds realistic tilt, paper grain, scanner shadow & flattens text into an unselectable scanned PDF',
    pickBtn: 'Select PDF',
    demoBtn: 'Load Sample Contract',
    presetsLabel: 'Scanner Presets',
    presets: {
      'office-bw': 'Office Copier (B&W)',
      'color-flatbed': 'Color Flatbed Scanner',
      'warm-fax': 'High-Contrast Fax',
      'phone-cam': 'Desk Camera Scan',
    },
    colorShort: {
      grayscale: 'Grayscale',
      color: 'Color Ink',
      'bw-threshold': 'B&W Fax',
    },
    controlsEyebrow: 'Scanner Calibration',
    controlsTitle: 'Fine-Tune Realistic Scan Artifacts',
    colorMode: 'Color Space',
    colorModes: {
      grayscale: 'Grayscale (Office Copier)',
      color: 'Full Color (Keeps Blue Ink)',
      'bw-threshold': 'High-Contrast B&W (Fax)',
    },
    dpiLabel: 'Scan Resolution (DPI)',
    tiltLabel: 'Random Page Tilt',
    noiseLabel: 'Sensor Grain / Noise',
    dustLabel: 'Scanner Glass Dust',
    contrastLabel: 'Contrast',
    brightnessLabel: 'Brightness',
    blurLabel: 'Optical Softness',
    shadowLabel: 'Flatbed Edge Shadow',
    warmthLabel: 'Paper Warmth',
    creaseLabel: 'Paper Fold Crease',
    qualityLabel: 'JPEG Compression',
    borderToggle: 'Show subtle scanner lid edge frame',
    rerollBtn: 'Re-Roll Tilt & Dust',
    resetBtn: 'Reset',
    previewEyebrow: 'Live Scanner Preview',
    previewTitle: 'Inspect Before Exporting',
    compareToggle: 'Split Before / After',
    originalLabel: 'Original Digital',
    scannedLabel: 'Simulated Scan',
    pageOf: (p, n) => `Page ${p} / ${n}`,
    exportBtn: 'Generate & Download Scanned PDF',
    exporting: (p, n) => `Scanning page ${p} of ${n}…`,
    exportedReady: 'Scanned PDF ready (all pages flattened & rasterized).',
    downloadAgain: 'Download Again',
    relayLabel: 'Continue with:',
    relaySign: 'Sign PDF First (A-48)',
    relayMeta: 'Clean PDF Metadata (A-43)',
    statPages: 'Pages',
    statInputSize: 'Original Size',
    statOutputSize: 'Scanned Size',
    statDpi: 'Output DPI',
    errPdf: 'Unable to read this PDF. Make sure it is a valid, unencrypted PDF file.',
    renderingPreview: 'Rendering scanner preview…',
    relayedFromSign:
      'Signed PDF received from PDF Signer (Color Flatbed selected to preserve ink & seal colors). Adjust sliders or export below.',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，或点击选择文档',
    dropSub:
      '告别“打印出来签字再扫描回传” · 自动添加自然微倾斜、纸张噪点、扫描仪阴影与轻微柔焦，同时彻底扁平化为不可选中文字的真实扫描 PDF',
    pickBtn: '选择 PDF 文件',
    demoBtn: '加载签字合同示例',
    presetsLabel: '扫描仪预设风格',
    presets: {
      'office-bw': '办公室黑白复印机',
      'color-flatbed': '彩色平板扫描仪（保留蓝笔签名）',
      'warm-fax': '高对比传真 / 老扫描件',
      'phone-cam': '手机桌面拍扫描感',
    },
    colorShort: {
      grayscale: '灰度复印',
      color: '保留彩墨',
      'bw-threshold': '黑白传真',
    },
    controlsEyebrow: '扫描参数微调',
    controlsTitle: '精细控制真实物理做旧细节',
    colorMode: '色彩模式',
    colorModes: {
      grayscale: '灰度（办公复印机）',
      color: '彩色（保留蓝印章/手写签名）',
      'bw-threshold': '高对比黑白（传真/档案）',
    },
    dpiLabel: '扫描分辨率 (DPI)',
    tiltLabel: '每页随机微倾斜',
    noiseLabel: '扫描仪噪点与纹理',
    dustLabel: '玻璃灰尘与碳粉微点',
    contrastLabel: '对比度',
    brightnessLabel: '亮度',
    blurLabel: '镜头轻微柔焦',
    shadowLabel: '平板盖板边缘阴影',
    warmthLabel: '纸张发黄暖度',
    creaseLabel: '折痕效果',
    qualityLabel: 'JPEG 压缩质量',
    borderToggle: '显示微弱扫描仪边缘缝隙框',
    rerollBtn: '重新随机倾斜与噪点',
    resetBtn: '重置预设',
    previewEyebrow: '实时效果预览',
    previewTitle: '导出前逐页核对真伪质感',
    compareToggle: '左右分屏对比原稿',
    originalLabel: '原始电子版',
    scannedLabel: '模拟扫描件',
    pageOf: (p, n) => `第 ${p} / ${n} 页`,
    exportBtn: '生成并下载扫描版 PDF',
    exporting: (p, n) => `正在逐页模拟扫描 (${p}/${n})…`,
    exportedReady: '扫描版 PDF 已生成（全部页面已扁平化栅格化，无隐藏可编辑层）。',
    downloadAgain: '再次下载',
    relayLabel: '下一步接力：',
    relaySign: '先去签手写名 (A-48)',
    relayMeta: '清理 PDF 元数据 (A-43)',
    statPages: '总页数',
    statInputSize: '原始体积',
    statOutputSize: '扫描版体积',
    statDpi: '输出 DPI',
    errPdf: '无法解析该 PDF 文件，请确认未加密且文件完整。',
    renderingPreview: '正在渲染扫描预览…',
    relayedFromSign:
      '已承接来自「PDF 电子签名」的已签合同（默认切换为彩色平板扫描以保留墨迹/红章原色），微调参数后即可导出。',
  },
  ja: {
    dropTitle: 'PDF をここにドロップ、またはクリックして選択',
    dropSub:
      '印刷・再スキャンの手間を省く · 微妙な傾き・紙ノイズ・スキャナ影を付与し、テキスト選択不可のフラット化 PDF を出力',
    pickBtn: 'PDF を選択',
    demoBtn: '署名済み契約書サンプル',
    presetsLabel: 'スキャナプリセット',
    presets: {
      'office-bw': 'オフィス白黒コピー機',
      'color-flatbed': 'カラースキャナ（青ペン保持）',
      'warm-fax': '高コントラスト FAX 風',
      'phone-cam': 'スマホ撮影スキャン風',
    },
    colorShort: {
      grayscale: 'グレースケール',
      color: 'カラー維持',
      'bw-threshold': '白黒 FAX',
    },
    controlsEyebrow: 'スキャン微調整',
    controlsTitle: '紙とスキャナの質感をカスタマイズ',
    colorMode: 'カラーモード',
    colorModes: {
      grayscale: 'グレースケール（コピー機）',
      color: 'カラー（印鑑・青署名を維持）',
      'bw-threshold': '高コントラスト白黒（FAX）',
    },
    dpiLabel: 'スキャン解像度 (DPI)',
    tiltLabel: 'ページごとの微妙な傾き',
    noiseLabel: 'センサーノイズ',
    dustLabel: 'ガラス面の微細ダスト',
    contrastLabel: 'コントラスト',
    brightnessLabel: '明るさ',
    blurLabel: '光学ソフトネス',
    shadowLabel: 'フタのフチ影',
    warmthLabel: '紙の暖色味',
    creaseLabel: '折り目シミュレーション',
    qualityLabel: 'JPEG 画質',
    borderToggle: 'わずかなスキャナ枠線を表示',
    rerollBtn: '傾き・ノイズを再生成',
    resetBtn: 'リセット',
    previewEyebrow: 'リアルタイムプレビュー',
    previewTitle: '書き出し前にページごとに確認',
    compareToggle: 'ビフォー・アフター分割比較',
    originalLabel: '元のデジタル PDF',
    scannedLabel: 'スキャン風変換後',
    pageOf: (p, n) => `${p} / ${n} ページ`,
    exportBtn: 'スキャン風 PDF を生成・ダウンロード',
    exporting: (p, n) => `ページ ${p}/${n} をスキャン処理中…`,
    exportedReady: 'スキャン風 PDF の生成が完了しました（全ページをラスタライズ済み）。',
    downloadAgain: '再ダウンロード',
    relayLabel: '次のツールへ連携：',
    relaySign: '先に電子署名 (A-48)',
    relayMeta: 'メタデータ削除 (A-43)',
    statPages: 'ページ数',
    statInputSize: '元のサイズ',
    statOutputSize: '出力サイズ',
    statDpi: '出力 DPI',
    errPdf: 'PDF を読み込めませんでした。破損またはパスワード保護されていないか確認してください。',
    renderingPreview: 'スキャンプレビューを描画中…',
    relayedFromSign:
      'PDF 電子署名ツールから署名済み PDF を引き継ぎました（インク・印影の色を保つカラースキャン設定を適用済み）。',
  },
}

interface RangeRowProps {
  label: string
  valueLabel: string
  min: number
  max: number
  step: number
  value: number
  onChange: (next: number) => void
}

function RangeRow({ label, valueLabel, min, max, step, value, onChange }: RangeRowProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--pt-ink)]">{label}</span>
        <span className="pt-mono text-[var(--pt-ink-muted)]">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[var(--pt-accent)]"
      />
    </div>
  )
}

export function PdfLookScannedTool() {
  const c = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const rawPageCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const origCanvasRef = useRef<HTMLCanvasElement>(null)

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [pageCount, setPageCount] = useState<number>(0)
  const [activePage, setActivePage] = useState<number>(1)
  const [options, setOptions] = useState<ScanEffectOptions>(getDefaultScanOptions)
  const optionsRef = useRef(options)
  optionsRef.current = options
  const [splitCompare, setSplitCompare] = useState<boolean>(true)
  const [splitPct, setSplitPct] = useState<number>(52)

  const [isRenderingPage, setIsRenderingPage] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<{ cur: number; total: number } | null>(null)
  const [lastOutputBytes, setLastOutputBytes] = useState<Uint8Array | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [relayedBanner, setRelayedBanner] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const dragDepthRef = useRef(0)

  const loadBytes = useCallback(async (bytes: Uint8Array, name: string) => {
    setError(null)
    setLastOutputBytes(null)
    setPdfBytes(bytes)
    setFileName(name)
    setActivePage(1)
  }, [])

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const file = Array.from(files).find(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
      )
      if (!file) return
      try {
        const buf = await file.arrayBuffer()
        await loadBytes(new Uint8Array(buf), file.name)
      } catch {
        setError(c.errPdf)
      }
    },
    [c.errPdf, loadBytes],
  )

  useRelayedFiles('pdf-look-scanned', (relayed, payload) => {
    if (relayed.length > 0) {
      if (payload.fromToolId === 'pdf-signature') {
        setOptions((prev) => ({
          ...prev,
          preset: 'color-flatbed',
          ...SCANNER_PRESETS['color-flatbed'],
        }))
        setRelayedBanner(true)
      }
      void handleFiles(relayed)
    }
  })

  // Render raw page via pdfjs whenever pdfBytes or activePage changes
  useEffect(() => {
    if (!pdfBytes) return
    let cancelled = false
    rawPageCanvasRef.current = null
    setIsRenderingPage(true)
    setError(null)

    void renderPdfPageToCanvas(pdfBytes, activePage, 144)
      .then(({ rendered, pageCount: total }) => {
        if (cancelled) return
        setPageCount(total)
        rawPageCanvasRef.current = rendered.canvas

        // Paint original reference canvas
        const origEl = origCanvasRef.current
        if (origEl) {
          origEl.width = rendered.canvas.width
          origEl.height = rendered.canvas.height
          const oCtx = origEl.getContext('2d')!
          oCtx.drawImage(rendered.canvas, 0, 0)
        }

        // Paint scanned canvas immediately with latest options
        const scanned = applyScannerEffectToCanvas(
          rendered.canvas,
          optionsRef.current,
          activePage - 1,
        )
        const prevEl = previewCanvasRef.current
        if (prevEl) {
          prevEl.width = scanned.width
          prevEl.height = scanned.height
          prevEl.getContext('2d')!.drawImage(scanned, 0, 0)
        }
      })
      .catch(() => {
        if (!cancelled) setError(c.errPdf)
      })
      .finally(() => {
        if (!cancelled) setIsRenderingPage(false)
      })

    return () => {
      cancelled = true
    }
    // Intentionally only re-render pdfjs base raster when document or page changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfBytes, activePage, c.errPdf])

  // Re-apply scanner filter live on cached raw page canvas whenever sliders change
  useEffect(() => {
    const raw = rawPageCanvasRef.current
    const prevEl = previewCanvasRef.current
    if (!raw || !prevEl) return
    const timer = window.setTimeout(() => {
      const scanned = applyScannerEffectToCanvas(raw, options, activePage - 1)
      prevEl.width = scanned.width
      prevEl.height = scanned.height
      prevEl.getContext('2d')!.drawImage(scanned, 0, 0)
    }, 35)
    return () => window.clearTimeout(timer)
  }, [options, activePage])

  const applyPreset = (presetId: ScannerPresetId) => {
    setOptions((prev) => ({
      ...prev,
      preset: presetId,
      ...SCANNER_PRESETS[presetId],
    }))
    setLastOutputBytes(null)
  }

  const updateOpt = <K extends keyof ScanEffectOptions>(key: K, val: ScanEffectOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: val }))
    setLastOutputBytes(null)
  }

  const outputFileName = useMemo(() => {
    const stem = (fileName || 'document').replace(/\.pdf$/i, '')
    return `${stem}-scanned.pdf`
  }, [fileName])

  const handleLoadDemo = async () => {
    setError(null)
    const demoBytes = await generateSampleContractPdf()
    await loadBytes(demoBytes, 'NDA-2026-signed.pdf')
  }

  const handleExport = async () => {
    if (!pdfBytes || isExporting) return
    setIsExporting(true)
    setError(null)
    setExportProgress({ cur: 1, total: Math.max(1, pageCount) })
    try {
      const result = await buildScannedPdf(pdfBytes, options, (cur, total) => {
        setExportProgress({ cur, total })
      })
      setLastOutputBytes(result.bytes)
      downloadBytes(result.bytes, outputFileName)
      trackToolOutput('download')
    } catch {
      setError(c.errPdf)
    } finally {
      setIsExporting(false)
      setExportProgress(null)
    }
  }

  const handleRelayTo = (targetToolId: string) => {
    const activeBytes = lastOutputBytes ?? pdfBytes
    if (!activeBytes) {
      void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
      return
    }
    const copy = new Uint8Array(activeBytes.byteLength)
    copy.set(activeBytes)
    const file = new File([copy.buffer], lastOutputBytes ? outputFileName : fileName || 'document.pdf', {
      type: 'application/pdf',
    })
    stageFileRelay({
      files: [file],
      targetToolId,
      fromToolId: 'pdf-look-scanned',
    })
    void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
  }

  const scannedPreviewFilter =
    options.colorMode === 'bw-threshold'
      ? 'grayscale(1) contrast(1.45)'
      : options.colorMode === 'grayscale'
        ? 'grayscale(1) contrast(1.12)'
        : options.preset === 'warm-fax'
          ? 'sepia(0.28) contrast(1.15)'
          : options.preset === 'phone-cam'
            ? 'sepia(0.14) contrast(1.06)'
            : 'contrast(1.06)'

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setIsDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setIsDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setIsDragging(false)
        if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {isDragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Upload className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {c.dropTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — Flatbed Scanner Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          {/* Desktop Dual-Card Scanner Stage */}
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Live Digital vs Scanned Paper Bed */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md cursor-pointer"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  FLATBED GLASS PREVIEW
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)]">
                  {options.dpi} DPI
                </span>
              </div>

              {/* Simulated Flatbed Bed with Split Digital / Scanned Sheet */}
              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#23262d] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="relative h-full w-[76%] overflow-hidden rounded-[2px] bg-white shadow-lg">
                  {/* Left Half: Digital Original */}
                  <div className="absolute inset-y-0 left-0 w-1/2 border-r border-[var(--pt-accent)] bg-white p-3">
                    <div className="h-2 w-16 rounded-sm bg-slate-800" />
                    <div className="mt-2 space-y-1.5">
                      <div className="h-1.5 w-full rounded-sm bg-slate-300" />
                      <div className="h-1.5 w-5/6 rounded-sm bg-slate-300" />
                      <div className="h-1.5 w-4/5 rounded-sm bg-slate-300" />
                    </div>
                    <div className="mt-4 h-4 w-14 rounded-sm border border-blue-600/50 bg-blue-500/10" />
                  </div>

                  {/* Right Half: Scanned Effect Reacting Live to Preset/Color */}
                  <div
                    className="absolute inset-y-0 right-0 w-1/2 p-3 transition-all duration-200"
                    style={{
                      background:
                        options.paperWarmth > 0.25 ? '#f5eedc' : '#f1f0ec',
                      filter: scannedPreviewFilter,
                      transform: `rotate(${Math.min(1.6, options.maxTiltDeg * 0.7)}deg)`,
                      boxShadow: 'inset -8px 0 14px rgba(0,0,0,0.16)',
                    }}
                  >
                    <div className="h-2 w-14 rounded-sm bg-slate-700/85" />
                    <div className="mt-2 space-y-1.5">
                      <div className="h-1.5 w-full rounded-sm bg-slate-400/85" />
                      <div className="h-1.5 w-4/5 rounded-sm bg-slate-400/85" />
                      <div className="h-1.5 w-5/6 rounded-sm bg-slate-400/85" />
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <div className="h-3.5 w-12 rounded-sm border border-blue-700/70 bg-blue-600/15" />
                      <div className="h-5 w-5 rounded-full border-2 border-red-600/75" />
                    </div>
                  </div>

                  {/* Split Labels */}
                  <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 pt-mono text-[9px] font-bold text-white uppercase">
                    {c.originalLabel}
                  </span>
                  <span className="absolute top-1.5 right-1.5 rounded bg-[var(--pt-accent)] px-1.5 py-0.5 pt-mono text-[9px] font-bold text-[var(--pt-accent-ink)] uppercase">
                    {c.scannedLabel}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span className="truncate">{c.dropTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {c.pickBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ArrowRight className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {options.dpi} DPI · {c.colorShort[options.colorMode]}
              </span>
            </div>

            {/* RIGHT CARD — Scanner Preset & Calibration Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {/* Presets 2x2 */}
              <div className="space-y-2">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {c.presetsLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['office-bw', 'color-flatbed', 'warm-fax', 'phone-cam'] as ScannerPresetId[]).map(
                    (pid) => {
                      const active = options.preset === pid
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => applyPreset(pid)}
                          className={`cursor-pointer border px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {c.presets[pid]}
                        </button>
                      )
                    },
                  )}
                </div>
              </div>

              {/* DPI Micro-Pills */}
              <div className="space-y-1.5">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {c.dpiLabel}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {([120, 150, 200, 300] as Array<ScanEffectOptions['dpi']>).map((dpi) => (
                    <button
                      key={dpi}
                      type="button"
                      onClick={() => updateOpt('dpi', dpi)}
                      className={`cursor-pointer border py-1.5 pt-mono text-xs font-bold transition-colors ${
                        options.dpi === dpi
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {dpi}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Space Micro-Pills */}
              <div className="space-y-1.5">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {c.colorMode}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['grayscale', 'color', 'bw-threshold'] as ScanColorMode[]).map((cm) => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => updateOpt('colorMode', cm)}
                      className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        options.colorMode === cm
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {c.colorShort[cm]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>document-scanned.pdf</span>
                <span>FLATTENED PDF</span>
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
              <div className="text-sm font-bold text-[var(--pt-ink)]">{c.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              {(['office-bw', 'color-flatbed', 'warm-fax', 'phone-cam'] as ScannerPresetId[]).map(
                (pid) => (
                  <ToolButton
                    key={pid}
                    size="sm"
                    variant={options.preset === pid ? 'primary' : 'secondary'}
                    onClick={() => applyPreset(pid)}
                  >
                    {c.presets[pid]}
                  </ToolButton>
                ),
              )}
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileText className="h-4 w-4" />
              <span>{c.pickBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => void handleLoadDemo()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.demoBtn}</span>
            </ToolButton>
          </div>

          {relayedBanner && (
            <div className="max-w-2xl border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--pt-ink)]">
              {c.relayedFromSign}
            </div>
          )}

          {error && (
            <div className="max-w-2xl border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — PDF Loaded Scanner Workspace
         ═══════════════════════════════════════════════════════════════ */}
      {pdfBytes && (
        <>
          {/* Compact Top Source & Preset Bar */}
          <div
            className="flex flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[var(--pt-ink)]">
                    {fileName}
                  </div>
                  <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {formatBytes(pdfBytes.byteLength)} · {pageCount || '—'}p
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{c.pickBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleLoadDemo()}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{c.demoBtn}</span>
                </ToolButton>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
              <span className="pt-label mr-1">{c.presetsLabel}:</span>
              {(['office-bw', 'color-flatbed', 'warm-fax', 'phone-cam'] as ScannerPresetId[]).map(
                (pid) => (
                  <ToolButton
                    key={pid}
                    size="sm"
                    variant={options.preset === pid ? 'primary' : 'secondary'}
                    onClick={() => applyPreset(pid)}
                  >
                    {c.presets[pid]}
                  </ToolButton>
                ),
              )}
            </div>

            {relayedBanner && (
              <div className="border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--pt-ink)]">
                {c.relayedFromSign}
              </div>
            )}

            {error && (
              <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                {error}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statPages} value={pageCount || '—'} />
            <StatTile label={c.statInputSize} value={formatBytes(pdfBytes.byteLength)} />
            <StatTile
              label={c.statOutputSize}
              value={lastOutputBytes ? formatBytes(lastOutputBytes.byteLength) : '—'}
            />
            <StatTile label={c.statDpi} value={`${options.dpi} DPI`} />
          </div>

          <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
            {/* Left Controls */}
            <ToolPanel
              eyebrow={c.controlsEyebrow}
              title={c.controlsTitle}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOptions(getDefaultScanOptions())
                    setLastOutputBytes(null)
                  }}
                >
                  {c.resetBtn}
                </ToolButton>
              }
            >
              <div className="space-y-3.5">
                <ToolField label={c.colorMode}>
                  <ToolSelect
                    size="sm"
                    value={options.colorMode}
                    onChange={(e) => updateOpt('colorMode', e.target.value as ScanColorMode)}
                  >
                    <option value="grayscale">{c.colorModes.grayscale}</option>
                    <option value="color">{c.colorModes.color}</option>
                    <option value="bw-threshold">{c.colorModes['bw-threshold']}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={c.dpiLabel}>
                  <ToolSelect
                    size="sm"
                    value={String(options.dpi)}
                    onChange={(e) =>
                      updateOpt('dpi', Number(e.target.value) as ScanEffectOptions['dpi'])
                    }
                  >
                    <option value="120">120 DPI (Compact / Small MB)</option>
                    <option value="150">150 DPI (Standard Office Scanner)</option>
                    <option value="200">200 DPI (Crisp Contract)</option>
                    <option value="300">300 DPI (High-Res Archive)</option>
                  </ToolSelect>
                </ToolField>

                <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                  <RangeRow
                    label={c.tiltLabel}
                    valueLabel={`±${options.maxTiltDeg.toFixed(1)}°`}
                    min={0}
                    max={3.5}
                    step={0.1}
                    value={options.maxTiltDeg}
                    onChange={(v) => updateOpt('maxTiltDeg', v)}
                  />
                  <RangeRow
                    label={c.noiseLabel}
                    valueLabel={`${Math.round(options.noise * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.noise}
                    onChange={(v) => updateOpt('noise', v)}
                  />
                  <RangeRow
                    label={c.dustLabel}
                    valueLabel={`${Math.round(options.dustSpecks * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.dustSpecks}
                    onChange={(v) => updateOpt('dustSpecks', v)}
                  />
                  <RangeRow
                    label={c.shadowLabel}
                    valueLabel={`${Math.round(options.edgeShadow * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.edgeShadow}
                    onChange={(v) => updateOpt('edgeShadow', v)}
                  />
                  <RangeRow
                    label={c.contrastLabel}
                    valueLabel={`${Math.round(options.contrast * 100)}%`}
                    min={0.85}
                    max={1.55}
                    step={0.02}
                    value={options.contrast}
                    onChange={(v) => updateOpt('contrast', v)}
                  />
                  <RangeRow
                    label={c.brightnessLabel}
                    valueLabel={`${Math.round(options.brightness * 100)}%`}
                    min={0.85}
                    max={1.15}
                    step={0.01}
                    value={options.brightness}
                    onChange={(v) => updateOpt('brightness', v)}
                  />
                  <RangeRow
                    label={c.blurLabel}
                    valueLabel={`${options.blurPx.toFixed(2)} px`}
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={options.blurPx}
                    onChange={(v) => updateOpt('blurPx', v)}
                  />
                  <RangeRow
                    label={c.warmthLabel}
                    valueLabel={`${Math.round(options.paperWarmth * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.paperWarmth}
                    onChange={(v) => updateOpt('paperWarmth', v)}
                  />
                  <RangeRow
                    label={c.creaseLabel}
                    valueLabel={`${Math.round(options.creaseStrength * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.creaseStrength}
                    onChange={(v) => updateOpt('creaseStrength', v)}
                  />
                  <RangeRow
                    label={c.qualityLabel}
                    valueLabel={`${Math.round(options.jpegQuality * 100)}%`}
                    min={0.45}
                    max={0.95}
                    step={0.01}
                    value={options.jpegQuality}
                    onChange={(v) => updateOpt('jpegQuality', v)}
                  />
                </div>

                <div className="border-t border-[var(--pt-border)] pt-3">
                  <ToolToggle
                    checked={options.borderFrame}
                    onChange={(next) => updateOpt('borderFrame', next)}
                    label={c.borderToggle}
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => updateOpt('seed', Math.floor(Math.random() * 1e9))}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {c.rerollBtn}
                  </ToolButton>

                  <ToolButton
                    variant="primary"
                    disabled={isExporting}
                    onClick={() => void handleExport()}
                    className="w-full"
                  >
                    <Download className="h-4 w-4" />
                    {isExporting && exportProgress
                      ? c.exporting(exportProgress.cur, exportProgress.total)
                      : c.exportBtn}
                  </ToolButton>

                  {lastOutputBytes && (
                    <div className="border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] p-2.5 text-xs text-[var(--pt-ink)]">
                      <div className="font-semibold text-[var(--pt-success)]">{c.exportedReady}</div>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="mt-1.5"
                        onClick={() => downloadBytes(lastOutputBytes, outputFileName)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {c.downloadAgain} ({formatBytes(lastOutputBytes.byteLength)})
                      </ToolButton>
                    </div>
                  )}
                </div>
              </div>
            </ToolPanel>

            {/* Right Interactive Preview */}
            <ToolPanel
              eyebrow={c.previewEyebrow}
              title={c.previewTitle}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ToolToggle
                    checked={splitCompare}
                    onChange={setSplitCompare}
                    label={c.compareToggle}
                  />
                  {pageCount > 1 && (
                    <div className="flex items-center gap-1">
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={activePage <= 1}
                        onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </ToolButton>
                      <span className="px-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {c.pageOf(activePage, pageCount)}
                      </span>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        disabled={activePage >= pageCount}
                        onClick={() => setActivePage((p) => Math.min(pageCount, p + 1))}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  )}
                </div>
              }
            >
              {splitCompare && (
                <div className="mb-3 flex items-center gap-3 text-xs text-[var(--pt-ink-muted)]">
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span>{c.originalLabel}</span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={splitPct}
                    onChange={(e) => setSplitPct(Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-[var(--pt-accent)]"
                  />
                  <span>{c.scannedLabel}</span>
                </div>
              )}

              <div className="relative mx-auto overflow-hidden border border-[var(--pt-border)] bg-[#e7e5df] p-3">
                {isRenderingPage && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/25 text-xs font-semibold text-white">
                    {c.renderingPreview}
                  </div>
                )}

                <div className="relative mx-auto max-w-[680px] select-none shadow-md">
                  {/* Base: Simulated Scanned Canvas */}
                  <canvas
                    ref={previewCanvasRef}
                    className="block h-auto w-full bg-white"
                  />

                  {/* Split Overlay: Original Digital Canvas clipped to left splitPct% */}
                  <div
                    className={splitCompare ? 'pointer-events-none absolute inset-0 overflow-hidden' : 'hidden'}
                    style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  >
                    <canvas
                      ref={origCanvasRef}
                      className="block h-auto w-full bg-white"
                    />
                  </div>

                  {splitCompare && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                        style={{ left: `${splitPct}%` }}
                      />
                      <span className="pointer-events-none absolute top-2 left-2 bg-black/70 px-2 py-0.5 pt-mono text-[10px] font-semibold text-white uppercase">
                        {c.originalLabel}
                      </span>
                      <span className="pointer-events-none absolute top-2 right-2 bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent-ink)] uppercase">
                        {c.scannedLabel}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Workflow Relay Bar */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--pt-border)] pt-3 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                <span className="font-semibold text-[var(--pt-ink-muted)]">{c.relayLabel}</span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRelayTo('pdf-signature')}
                >
                  {c.relaySign}
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRelayTo('pdf-metadata-cleaner')}
                >
                  {c.relayMeta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
