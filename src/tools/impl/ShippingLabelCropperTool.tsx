import {
  CheckSquare,
  Crop,
  Download,
  FileText,
  Lock,
  Printer,
  RotateCw,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import {
  type LabelCropPreset,
  type LabelPageItem,
  type LabelSourceFile,
  type NormalizedCropBox,
  type RotationMode,
  THERMAL_PAPERS,
  type ThermalExportOptions,
  type ThermalPaperId,
  analyzeShippingLabelPdf,
  buildThermalLabelsPdf,
  generateSampleShippingLabelPdf,
  getPresetCropBox,
  resolveAutoRotation,
} from '#/tools/pdf/shippingLabelEngine'

function downloadPdf(bytes: Uint8Array, filename: string) {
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
    uploadEyebrow: string
    uploadTitle: string
    dropTitle: string
    dropSub: string
    pickBtn: string
    demoBtn: string
    clearBtn: string
    privacyBadge: string
    vectorBadge: string
    settingsEyebrow: string
    settingsTitle: string
    presetLabel: string
    presets: Record<LabelCropPreset, string>
    paperLabel: string
    rotationLabel: string
    rotations: Record<RotationMode, string>
    marginLabel: string
    customBoxHint: string
    edgeLeft: string
    edgeRight: string
    edgeTop: string
    edgeBottom: string
    exportBtn: (n: number) => string
    exporting: string
    statFiles: string
    statSelected: string
    statPaper: string
    statMode: string
    vectorModeVal: string
    queueEyebrow: string
    queueTitle: string
    selectAll: string
    deselectAll: string
    blankTag: string
    previewEyebrow: string
    previewTitle: string
    cropOverlayHint: string
    printTipTitle: string
    printTipDesc: string
    errPdf: string
    analyzing: string
  }
> = {
  en: {
    uploadEyebrow: '100% Local Vector PDF Crop · Zero Address Uploads',
    uploadTitle: 'Batch Crop 8.5×11 / A4 Shipping Labels to 4×6 Thermal PDF',
    dropTitle: 'Drop one or more carrier PDFs here (eBay, USPS, UPS, FedEx, Mercari, Poshmark, DHL, Vinted)',
    dropSub:
      'Auto-detects label bounds, strips blank half-pages & packing slips, auto-rotates for Rollo / Munbyn / Zebra 4×6 thermal printers, and keeps barcodes 100% crisp vector',
    pickBtn: 'Add Label PDFs',
    demoBtn: 'Load 2-Page Sample Carrier PDF',
    clearBtn: 'Clear All',
    privacyBadge: 'Customer Addresses Stay Local',
    vectorBadge: 'Vector Barcodes Preserved',
    settingsEyebrow: 'Thermal Layout & Crop',
    settingsTitle: 'Carrier Crop & Printer Settings',
    presetLabel: 'Crop Region Preset',
    presets: {
      'auto-ink': 'Auto-Detect Label Bounds (Recommended)',
      'top-half': 'Top Half (USPS / eBay / Mercari / Poshmark)',
      'bottom-half': 'Bottom Half (8.5×11 / A4)',
      'left-half': 'Left Half (Landscape 2-Up UPS / FedEx)',
      'right-half': 'Right Half',
      'top-left-quad': 'Top-Left Quadrant (A4 4-Up / Vinted / DHL)',
      'top-right-quad': 'Top-Right Quadrant',
      custom: 'Custom Crop Coordinates (%)',
    },
    paperLabel: 'Thermal Paper Size',
    rotationLabel: 'Orientation / Rotation',
    rotations: {
      auto: 'Auto-Rotate Landscape Labels to Portrait (90°)',
      '0': 'No Rotation (0°)',
      '90': 'Rotate 90° Clockwise',
      '180': 'Rotate 180°',
      '270': 'Rotate 270° (90° CCW)',
    },
    marginLabel: 'Outer Quiet Margin',
    customBoxHint: 'Adjust exact crop edges (% of source page):',
    edgeLeft: 'Left %',
    edgeRight: 'Right %',
    edgeTop: 'Top %',
    edgeBottom: 'Bottom %',
    exportBtn: (n) => `Export ${n} Thermal Label${n === 1 ? '' : 's'} PDF`,
    exporting: 'Building vector 4×6 PDF…',
    statFiles: 'PDF Files',
    statSelected: 'Labels Selected',
    statPaper: 'Thermal Size',
    statMode: 'Barcode Quality',
    vectorModeVal: '100% Vector',
    queueEyebrow: 'Batch Queue',
    queueTitle: 'Click a Label to Inspect Crop Box',
    selectAll: 'Select All',
    deselectAll: 'Deselect All',
    blankTag: 'Blank',
    previewEyebrow: 'Crop Box Preview',
    previewTitle: 'Verify Highlighted Crop Region',
    cropOverlayHint: 'Highlighted frame shows the exact vector area extracted to your 4×6 thermal page.',
    printTipTitle: 'Thermal Printer Tip:',
    printTipDesc:
      'In your print dialog, pick 4×6 (100×150mm) paper and set Scale to "100% / Actual Size" so carrier barcodes scan cleanly at 203 DPI.',
    errPdf: 'Could not read one of the PDF files. Please make sure it is an unencrypted PDF.',
    analyzing: 'Detecting label bounds & barcodes…',
  },
  'zh-CN': {
    uploadEyebrow: '100% 本地矢量裁切 · 买家收货地址绝不上传',
    uploadTitle: '快递面单 A4 / Letter 批量裁切 4×6 热敏纸 PDF',
    dropTitle: '拖入单份或多份快递面单 PDF（支持 eBay / USPS / UPS / FedEx / DHL / Mercari / Vinted 等）',
    dropSub:
      '自动识别面单墨迹边框并剔除多余装箱单/半页留白 · 自动旋转适配 Rollo / Munbyn / 汉印 / 斑马 4×6 热敏机 · 全程保持条码 100% 原始矢量清晰度不发糊',
    pickBtn: '添加面单 PDF',
    demoBtn: '加载 2 页快递面单示例',
    clearBtn: '清空列表',
    privacyBadge: '买家地址零上传',
    vectorBadge: '保留原始矢量条码',
    settingsEyebrow: '裁切与热敏设置',
    settingsTitle: '裁切区域与热敏纸规格',
    presetLabel: '裁切区域预设',
    presets: {
      'auto-ink': '智能自动识别面单边界（推荐）',
      'top-half': '上半页（USPS / eBay / Mercari / Poshmark）',
      'bottom-half': '下半页（A4 / US Letter）',
      'left-half': '左半页（横向二合一 UPS / FedEx）',
      'right-half': '右半页',
      'top-left-quad': '左上四分之一（A4 四合一 / Vinted / DHL）',
      'top-right-quad': '右上四分之一',
      custom: '自定义精确裁切边距 (%)',
    },
    paperLabel: '目标热敏纸尺寸',
    rotationLabel: '方向与自动旋转',
    rotations: {
      auto: '自动把横向面单旋转 90° 填满竖版热敏纸',
      '0': '不旋转 (0°)',
      '90': '顺时针旋转 90°',
      '180': '旋转 180°',
      '270': '逆时针旋转 90° (270°)',
    },
    marginLabel: '热敏纸安全白边',
    customBoxHint: '微调精确裁切边界（占原页百分比）：',
    edgeLeft: '左边界 %',
    edgeRight: '右边界 %',
    edgeTop: '上边界 %',
    edgeBottom: '下边界 %',
    exportBtn: (n) => `批量导出 ${n} 张 4×6 热敏面单 PDF`,
    exporting: '正在生成矢量热敏 PDF…',
    statFiles: '面单文件数',
    statSelected: '已选面单页',
    statPaper: '输出规格',
    statMode: '条码画质',
    vectorModeVal: '100% 无损矢量',
    queueEyebrow: '批量面单队列',
    queueTitle: '点击任意一页核对裁切框（可勾选剔除装箱单）',
    selectAll: '全选',
    deselectAll: '全不选',
    blankTag: '空白页',
    previewEyebrow: '裁切框实时预览',
    previewTitle: '核对红色裁切区域',
    cropOverlayHint: '高亮方框内为实际提取并居中排版到 4×6 热敏纸的矢量区域，框外装箱单与留白会被自动裁掉。',
    printTipTitle: '热敏打印提示：',
    printTipDesc:
      '打印时请在系统弹窗选择 4×6（100×150mm）纸张并设为「100% / 实际大小」，避免缩放导致 203 DPI 条码发虚。',
    errPdf: '部分 PDF 无法解析，请确认文件完整且未设置打开密码。',
    analyzing: '正在智能检测面单边框与条码区域…',
  },
  ja: {
    uploadEyebrow: '完全ローカルベクター切り抜き · 宛先データ送信ゼロ',
    uploadTitle: 'A4 / Letter 配送ラベルを 4×6 サーマル用紙 PDF へ一括トリミング',
    dropTitle: '配送ラベル PDF を1件または複数ドロップ（eBay / USPS / UPS / DHL / FedEx / Vinted）',
    dropSub:
      'ラベル枠とバーコード領域を自動検出し納品書や余白をカット · 4×6 / 100×150mm サーマルプリンタ向けに自動回転 · バーコードはベクターのまま高精細出力',
    pickBtn: 'PDF を追加',
    demoBtn: '2ページのサンプルラベルを読み込む',
    clearBtn: 'すべてクリア',
    privacyBadge: '顧客住所を外部送信しません',
    vectorBadge: 'ベクターバーコード保持',
    settingsEyebrow: 'トリミング・用紙設定',
    settingsTitle: 'ラベル領域とサーマル用紙',
    presetLabel: '切り抜きプリセット',
    presets: {
      'auto-ink': 'ラベル枠を自動検出（おすすめ）',
      'top-half': '上半分（USPS / eBay / Mercari）',
      'bottom-half': '下半分（A4 / Letter）',
      'left-half': '左半分（横2面付け UPS / FedEx）',
      'right-half': '右半分',
      'top-left-quad': '左上 1/4（A4 4面付け / DHL / Vinted）',
      'top-right-quad': '右上 1/4',
      custom: 'カスタム座標 (%)',
    },
    paperLabel: 'サーマル用紙サイズ',
    rotationLabel: '向き・自動回転',
    rotations: {
      auto: '横長ラベルを自動で 90° 回転して縦向きフィット',
      '0': '回転なし (0°)',
      '90': '時計回りに 90°',
      '180': '180° 回転',
      '270': '反時計回りに 90° (270°)',
    },
    marginLabel: '外周余白',
    customBoxHint: '切り抜き境界をパーセントで調整：',
    edgeLeft: '左 %',
    edgeRight: '右 %',
    edgeTop: '上 %',
    edgeBottom: '下 %',
    exportBtn: (n) => `${n} 枚のサーマルラベル PDF を書き出す`,
    exporting: 'ベクター PDF を生成中…',
    statFiles: 'PDF 件数',
    statSelected: '出力ラベル数',
    statPaper: '用紙サイズ',
    statMode: 'バーコード品質',
    vectorModeVal: '100% ベクター',
    queueEyebrow: 'バッチキュー',
    queueTitle: 'ページをクリックして切り抜き枠を確認',
    selectAll: 'すべて選択',
    deselectAll: '選択解除',
    blankTag: '空白',
    previewEyebrow: '切り抜きプレビュー',
    previewTitle: '抽出エリアの確認',
    cropOverlayHint: 'ハイライト枠内がベクターのままサーマル用紙へ配置されます。',
    printTipTitle: '印刷のコツ：',
    printTipDesc:
      '印刷ダイアログで用紙サイズを 4×6（100×150mm）、倍率を「100% / 実際のサイズ」にするとバーコードが鮮明に印字されます。',
    errPdf: 'PDF の読み込みに失敗しました。暗号化されていない有効な PDF か確認してください。',
    analyzing: 'ラベル領域とバーコードを解析中…',
  },
}

export function ShippingLabelCropperTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [sourceFiles, setSourceFiles] = useState<LabelSourceFile[]>([])
  const [pages, setPages] = useState<LabelPageItem[]>([])
  const [activePageId, setActivePageId] = useState<string | null>(null)

  const [preset, setPreset] = useState<LabelCropPreset>('auto-ink')
  const [paper, setPaper] = useState<ThermalPaperId>('4x6-in')
  const [rotation, setRotation] = useState<RotationMode>('auto')
  const [marginMm, setMarginMm] = useState<number>(2)
  const [customBox, setCustomBox] = useState<NormalizedCropBox>({
    left: 0.05,
    top: 0.04,
    right: 0.95,
    bottom: 0.5,
  })

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addPdfBuffers = useCallback(
    async (entries: Array<{ name: string; bytes: Uint8Array }>) => {
      setError(null)
      setIsAnalyzing(true)
      try {
        const newFiles: LabelSourceFile[] = []
        const newPages: LabelPageItem[] = []

        for (const entry of entries) {
          const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
          const srcFile: LabelSourceFile = {
            fileId,
            fileName: entry.name,
            bytes: entry.bytes,
            pageCount: 0,
          }
          const analyzed = await analyzeShippingLabelPdf(srcFile)
          srcFile.pageCount = analyzed.length
          newFiles.push(srcFile)
          newPages.push(...analyzed)
        }

        setSourceFiles((prev) => [...prev, ...newFiles])
        setPages((prev) => {
          const merged = [...prev, ...newPages]
          if (!activePageId && merged.length > 0) {
            setActivePageId(merged[0].id)
          }
          return merged
        })
      } catch {
        setError(c.errPdf)
      } finally {
        setIsAnalyzing(false)
      }
    },
    [activePageId, c.errPdf],
  )

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const pdfs = Array.from(files).filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
      )
      if (!pdfs.length) return
      const loaded = await Promise.all(
        pdfs.map(async (f) => ({
          name: f.name,
          bytes: new Uint8Array(await f.arrayBuffer()),
        })),
      )
      await addPdfBuffers(loaded)
    },
    [addPdfBuffers],
  )

  useRelayedFiles('shipping-label-4x6-cropper', (relayed) => {
    if (relayed.length > 0) void handleFiles(relayed)
  })

  const handleLoadDemo = async () => {
    const bytes = await generateSampleShippingLabelPdf()
    await addPdfBuffers([{ name: 'ebay-usps-dhl-sample-labels.pdf', bytes }])
  }

  const handleClear = () => {
    setSourceFiles([])
    setPages([])
    setActivePageId(null)
    setError(null)
  }

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0] ?? null,
    [pages, activePageId],
  )

  const selectedCount = useMemo(() => pages.filter((p) => p.included).length, [pages])

  const activeCropBox = useMemo(() => {
    if (!activePage) return customBox
    return getPresetCropBox(preset, activePage.autoCropBox, customBox)
  }, [activePage, preset, customBox])

  const toggleInclude = (id: string) => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, included: !p.included } : p)))
  }

  const setAllIncluded = (val: boolean) => {
    setPages((prev) => prev.map((p) => ({ ...p, included: val })))
  }

  const handleExport = async () => {
    if (selectedCount === 0 || isExporting) return
    setIsExporting(true)
    setError(null)
    try {
      const exportOpts: ThermalExportOptions = {
        preset,
        customBox,
        paper,
        rotation,
        marginMm,
        trimExtraPaddingPct: 0.4,
      }
      const { bytes } = await buildThermalLabelsPdf(sourceFiles, pages, exportOpts)
      const paperTag = paper.replace(/[^a-z0-9]+/gi, '')
      downloadPdf(bytes, `thermal-labels-${paperTag}-${selectedCount}p.pdf`)
      trackToolOutput('download')
    } catch {
      setError(c.errPdf)
    } finally {
      setIsExporting(false)
    }
  }

  const updateCustomEdge = (edge: keyof NormalizedCropBox, pct: number) => {
    if (!Number.isFinite(pct)) return
    const minVal = edge === 'right' || edge === 'bottom' ? 0.05 : 0
    const maxVal = edge === 'left' || edge === 'top' ? 0.95 : 1
    const v = Math.max(minVal, Math.min(maxVal, pct / 100))
    setPreset('custom')
    setCustomBox((prev) => {
      const next = { ...prev, [edge]: v }
      if (edge === 'left' && next.right < next.left + 0.05) {
        next.right = Math.min(1, next.left + 0.05)
      } else if (edge === 'right' && next.right < next.left + 0.05) {
        next.left = Math.max(0, next.right - 0.05)
      }
      if (edge === 'top' && next.bottom < next.top + 0.05) {
        next.bottom = Math.min(1, next.top + 0.05)
      } else if (edge === 'bottom' && next.bottom < next.top + 0.05) {
        next.top = Math.max(0, next.bottom - 0.05)
      }
      return next
    })
  }

  return (
    <div className="space-y-5">
      {/* Batch Drop Zone */}
      <ToolPanel
        eyebrow={c.uploadEyebrow}
        title={c.uploadTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="success">
              <Lock className="h-3 w-3" />
              {c.privacyBadge}
            </ToolBadge>
            <ToolBadge tone="accent2">
              <Crop className="h-3 w-3" />
              {c.vectorBadge}
            </ToolBadge>
          </div>
        }
      >
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files)
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
              : 'border-[var(--pt-border)] hover:border-[var(--pt-accent)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
          <div>
            <div className="text-sm font-bold text-[var(--pt-ink)]">
              {isAnalyzing ? c.analyzing : c.dropTitle}
            </div>
            <p className="mt-1 max-w-2xl text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              {c.pickBtn}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                void handleLoadDemo()
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.demoBtn}
            </ToolButton>
            {pages.length > 0 && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  handleClear()
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {c.clearBtn}
              </ToolButton>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </div>
        )}
      </ToolPanel>

      {pages.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statFiles} value={sourceFiles.length} />
            <StatTile label={c.statSelected} value={`${selectedCount} / ${pages.length}`} />
            <StatTile label={c.statPaper} value={paper.toUpperCase()} />
            <StatTile label={c.statMode} value={c.vectorModeVal} />
          </div>

          <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
            {/* Left Settings + Queue */}
            <div className="space-y-5">
              <ToolPanel eyebrow={c.settingsEyebrow} title={c.settingsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={c.presetLabel}>
                    <ToolSelect
                      value={preset}
                      onChange={(e) => {
                        const next = e.target.value as LabelCropPreset
                        if (next === 'custom' && activePage) {
                          setCustomBox(activeCropBox)
                        }
                        setPreset(next)
                      }}
                    >
                      {(Object.keys(c.presets) as LabelCropPreset[]).map((k) => (
                        <option key={k} value={k}>
                          {c.presets[k]}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  {preset === 'custom' && (
                    <div className="space-y-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                      <div className="text-xs font-medium text-[var(--pt-ink-muted)]">
                        {c.customBoxHint}
                      </div>
                      {(
                        [
                          ['left', c.edgeLeft, 0, 95],
                          ['right', c.edgeRight, 5, 100],
                          ['top', c.edgeTop, 0, 95],
                          ['bottom', c.edgeBottom, 5, 100],
                        ] as const
                      ).map(([edge, label, minPct, maxPct]) => (
                        <div key={edge} className="flex items-center gap-2 text-xs">
                          <span className="w-16 shrink-0 font-medium text-[var(--pt-ink)]">
                            {label}
                          </span>
                          <input
                            type="range"
                            min={minPct}
                            max={maxPct}
                            step={1}
                            value={Math.round(customBox[edge] * 100)}
                            onChange={(e) => updateCustomEdge(edge, Number(e.target.value))}
                            className="h-1.5 flex-1 cursor-pointer accent-[var(--pt-accent)]"
                          />
                          <span className="w-9 text-right pt-mono text-[var(--pt-ink-muted)]">
                            {Math.round(customBox[edge] * 100)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <ToolField label={c.paperLabel}>
                    <ToolSelect
                      value={paper}
                      onChange={(e) => setPaper(e.target.value as ThermalPaperId)}
                    >
                      {Object.values(THERMAL_PAPERS).map((spec) => (
                        <option key={spec.id} value={spec.id}>
                          {spec.label}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={c.rotationLabel}>
                    <ToolSelect
                      value={rotation}
                      onChange={(e) => setRotation(e.target.value as RotationMode)}
                    >
                      {(Object.keys(c.rotations) as RotationMode[]).map((k) => (
                        <option key={k} value={k}>
                          {c.rotations[k]}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--pt-ink)]">{c.marginLabel}</span>
                      <span className="pt-mono text-[var(--pt-ink-muted)]">{marginMm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={marginMm}
                      onChange={(e) => setMarginMm(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-[var(--pt-accent)]"
                    />
                  </div>

                  <ToolButton
                    variant="primary"
                    disabled={selectedCount === 0 || isExporting}
                    onClick={() => void handleExport()}
                    className="w-full"
                  >
                    <Download className="h-4 w-4" />
                    {isExporting ? c.exporting : c.exportBtn(selectedCount)}
                  </ToolButton>

                  <div className="flex items-start gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 text-xs text-[var(--pt-ink-muted)]">
                    <Printer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                    <div>
                      <span className="font-semibold text-[var(--pt-ink)]">{c.printTipTitle} </span>
                      {c.printTipDesc}
                    </div>
                  </div>
                </div>
              </ToolPanel>

              {/* Page Queue */}
              <ToolPanel
                eyebrow={c.queueEyebrow}
                title={c.queueTitle}
                actions={
                  <div className="flex items-center gap-1">
                    <ToolButton variant="ghost" size="sm" onClick={() => setAllIncluded(true)}>
                      {c.selectAll}
                    </ToolButton>
                    <ToolButton variant="ghost" size="sm" onClick={() => setAllIncluded(false)}>
                      {c.deselectAll}
                    </ToolButton>
                  </div>
                }
              >
                <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                  {pages.map((p, idx) => {
                    const isActive = activePage?.id === p.id
                    return (
                      <div
                        key={p.id}
                        onClick={() => setActivePageId(p.id)}
                        className={`flex cursor-pointer items-center gap-2.5 border p-2 transition-colors ${
                          isActive
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                            : 'border-[var(--pt-border)] hover:border-[var(--pt-accent)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleInclude(p.id)
                          }}
                          className="shrink-0 text-[var(--pt-accent)]"
                          aria-label="Toggle include page"
                        >
                          {p.included ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                          )}
                        </button>
                        <img
                          src={p.previewDataUrl}
                          alt={`${p.fileName} page ${p.pageIndex + 1}`}
                          className="h-12 w-9 shrink-0 border border-[var(--pt-border)] bg-white object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                            #{idx + 1} · {p.fileName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                            <span>P.{p.pageIndex + 1}</span>
                            <span>
                              {Math.round(p.widthPt)}×{Math.round(p.heightPt)}pt
                            </span>
                            {p.isLikelyBlank && <ToolBadge tone="danger">{c.blankTag}</ToolBadge>}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ToolPanel>
            </div>

            {/* Right Visual Crop Box Preview */}
            {activePage && (
              <ToolPanel
                eyebrow={c.previewEyebrow}
                title={`${c.previewTitle} — ${activePage.fileName} (P.${activePage.pageIndex + 1})`}
                actions={
                  <ToolBadge tone="neutral">
                    <RotateCw className="h-3 w-3" />
                    {rotation === 'auto'
                      ? `Auto ${resolveAutoRotation(
                          (activeCropBox.right - activeCropBox.left) * activePage.widthPt,
                          (activeCropBox.bottom - activeCropBox.top) * activePage.heightPt,
                          THERMAL_PAPERS[paper],
                        )}°`
                      : `${rotation}°`}
                  </ToolBadge>
                }
              >
                <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{c.cropOverlayHint}</p>

                <div className="flex justify-center border border-[var(--pt-border)] bg-[#e7e5df] p-4">
                  <div className="relative inline-block max-w-[540px] shadow-md">
                    <img
                      src={activePage.previewDataUrl}
                      alt={`Crop preview for ${activePage.fileName}`}
                      className="block max-h-[680px] w-auto bg-white"
                    />

                    {/* Dimmed outside mask via 4 bars */}
                    <div
                      className="pointer-events-none absolute top-0 right-0 left-0 bg-black/40"
                      style={{ height: `${activeCropBox.top * 100}%` }}
                    />
                    <div
                      className="pointer-events-none absolute right-0 bottom-0 left-0 bg-black/40"
                      style={{ height: `${(1 - activeCropBox.bottom) * 100}%` }}
                    />
                    <div
                      className="pointer-events-none absolute left-0 bg-black/40"
                      style={{
                        top: `${activeCropBox.top * 100}%`,
                        height: `${(activeCropBox.bottom - activeCropBox.top) * 100}%`,
                        width: `${activeCropBox.left * 100}%`,
                      }}
                    />
                    <div
                      className="pointer-events-none absolute right-0 bg-black/40"
                      style={{
                        top: `${activeCropBox.top * 100}%`,
                        height: `${(activeCropBox.bottom - activeCropBox.top) * 100}%`,
                        width: `${(1 - activeCropBox.right) * 100}%`,
                      }}
                    />

                    {/* Active Vector Crop Frame */}
                    <div
                      className="pointer-events-none absolute border-2 border-[var(--pt-accent)] shadow-[0_0_0_1px_rgba(255,255,255,0.85)]"
                      style={{
                        left: `${activeCropBox.left * 100}%`,
                        top: `${activeCropBox.top * 100}%`,
                        width: `${(activeCropBox.right - activeCropBox.left) * 100}%`,
                        height: `${(activeCropBox.bottom - activeCropBox.top) * 100}%`,
                      }}
                    >
                      <span className="absolute -top-5 left-0 bg-[var(--pt-accent)] px-1.5 py-0.5 pt-mono text-[10px] font-bold text-[var(--pt-accent-ink)]">
                        {paper.toUpperCase()} VECTOR CROP
                      </span>
                    </div>
                  </div>
                </div>
              </ToolPanel>
            )}
          </div>
        </>
      )}
    </div>
  )
}
