import { Download, Grid3X3, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { applyChromaKey } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

interface IdPreset {
  id: string
  mmW: number
  mmH: number
  pxW: number // 300 DPI
  pxH: number
  labelEn: string
  labelZh: string
  labelJa: string
}

const ID_PRESETS: readonly IdPreset[] = [
  { id: 'cn-1in', mmW: 25, mmH: 35, pxW: 295, pxH: 413, labelEn: '1-Inch CN (25×35 mm)', labelZh: '一寸证件照（25×35 mm）', labelJa: '1インチ（25×35 mm）' },
  { id: 'cn-s2in', mmW: 33, mmH: 48, pxW: 390, pxH: 567, labelEn: 'Small 2-Inch / CN Passport (33×48 mm)', labelZh: '小二寸 / 中国护照签证（33×48 mm）', labelJa: '中国パスポート（33×48 mm）' },
  { id: 'cn-2in', mmW: 35, mmH: 49, pxW: 413, pxH: 579, labelEn: '2-Inch CN (35×49 mm)', labelZh: '二寸证件照（35×49 mm）', labelJa: '2インチ（35×49 mm）' },
  { id: 'jp-resume', mmW: 30, mmH: 40, pxW: 354, pxH: 472, labelEn: 'Japan Resume (30×40 mm)', labelZh: '日本履历书（30×40 mm）', labelJa: '履歴書（30×40 mm）' },
  { id: 'eu-jp-pass', mmW: 35, mmH: 45, pxW: 413, pxH: 531, labelEn: 'Passport / Schengen / JP / UK (35×45 mm)', labelZh: '申根 / 英国 / 日本护照（35×45 mm）', labelJa: 'パスポート / マイナンバー（35×45 mm）' },
  { id: 'us-pass', mmW: 51, mmH: 51, pxW: 600, pxH: 600, labelEn: 'US Passport / Visa (2×2 in)', labelZh: '美国护照 / 签证（51×51 mm）', labelJa: '米国パスポート・ビザ（51×51 mm）' },
]

const BG_SWATCHES = [
  { id: 'white', hex: '#ffffff', en: 'White', zh: '纯白底', ja: '白' },
  { id: 'blue', hex: '#438edb', en: 'ID Blue', zh: '证件蓝', ja: '証明青' },
  { id: 'red', hex: '#d92626', en: 'ID Red', zh: '证件红', ja: '証明赤' },
  { id: 'gray', hex: '#e5e7eb', en: 'Light Gray', zh: '浅灰底', ja: '薄グレー' },
]

interface IdCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  presetLabel: string
  bgLabel: string
  keepOriginalBg: string
  aiCutoutBtn: string
  aiRunning: (pct: number) => string
  fastChromaBtn: string
  zoomLabel: (v: number) => string
  offsetXLabel: (v: number) => string
  offsetYLabel: (v: number) => string
  showGuide: string
  downloadSingle: string
  downloadSheet: string
  previewSingleTitle: (w: number, h: number) => string
  previewSheetTitle: (count: number) => string
  aiFailed: string
}

const COPY: Record<LocaleId, IdCopy> = {
  en: {
    loadError: 'Unable to load portrait image',
    controlsEyebrow: '300 DPI Standard',
    controlsTitle: 'ID Photo & Print Sheet',
    presetLabel: 'ID / Passport Size',
    bgLabel: 'Background Color',
    keepOriginalBg: 'Keep Original Photo Background',
    aiCutoutBtn: 'AI Auto Cutout (Swap BG)',
    aiRunning: (p) => `AI Segmenting ${p}%…`,
    fastChromaBtn: 'Fast Corner Key (Offline)',
    zoomLabel: (v) => `Zoom (${v}%)`,
    offsetXLabel: (v) => `Horizontal Shift (${v}%)`,
    offsetYLabel: (v) => `Vertical Shift (${v}%)`,
    showGuide: 'Show head & shoulder guide (preview only)',
    downloadSingle: 'Download Single ID Photo (300 DPI)',
    downloadSheet: 'Download 4×6" (6-Inch) Print Sheet',
    previewSingleTitle: (w, h) => `Single ID Photo (${w} × ${h} px @ 300 DPI)`,
    previewSheetTitle: (n) => `6-Inch 4×6" Printable Sheet (${n} copies)`,
    aiFailed: 'AI model unavailable; try Fast Corner Key or keep original background.',
  },
  'zh-CN': {
    loadError: '无法读取人像照片',
    controlsEyebrow: '300 DPI 标准冲印',
    controlsTitle: '证件照制作与六寸排版',
    presetLabel: '证件照规格',
    bgLabel: '底色选择',
    keepOriginalBg: '保留原图背景（仅裁切排版）',
    aiCutoutBtn: 'AI 智能抠图换底',
    aiRunning: (p) => `AI 抠图中 ${p}%…`,
    fastChromaBtn: '纯色背景快速换底（离线）',
    zoomLabel: (v) => `画面缩放（${v}%）`,
    offsetXLabel: (v) => `左右微调（${v}%）`,
    offsetYLabel: (v) => `上下微调（${v}%）`,
    showGuide: '显示人像构图参考线（导出不含）',
    downloadSingle: '下载单张高清证件照（300 DPI）',
    downloadSheet: '下载 6 寸冲印排版照（4×6 英寸）',
    previewSingleTitle: (w, h) => `单张电子版（${w} × ${h} px · 300 DPI）`,
    previewSheetTitle: (n) => `6 寸冲印排版预览（自动排布 ${n} 张 + 裁切线）`,
    aiFailed: 'AI 模型加载失败，可先使用「纯色背景快速换底」或直接裁切排版。',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: '300 DPI 印刷対応',
    controlsTitle: '証明写真作成＆L判プリント配置',
    presetLabel: '証明写真サイズ',
    bgLabel: '背景色',
    keepOriginalBg: '元の背景をそのまま使用',
    aiCutoutBtn: 'AI自動切り抜きで背景変更',
    aiRunning: (p) => `AI処理中 ${p}%…`,
    fastChromaBtn: '単色背景を高速置換（オフライン）',
    zoomLabel: (v) => `拡大縮小（${v}%）`,
    offsetXLabel: (v) => `左右調整（${v}%）`,
    offsetYLabel: (v) => `上下調整（${v}%）`,
    showGuide: '顔位置ガイドを表示（保存時は非表示）',
    downloadSingle: '単体データを保存（300 DPI）',
    downloadSheet: '4×6インチ印刷シートを保存',
    previewSingleTitle: (w, h) => `単体プレビュー（${w} × ${h} px）`,
    previewSheetTitle: (n) => `4×6印刷シート（${n} 面自動配置）`,
    aiFailed: 'AIモデルの読み込みに失敗しました。高速置換をお試しください。',
  },
}

export function ImageIdPhotoTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [cutoutEl, setCutoutEl] = useState<HTMLImageElement | HTMLCanvasElement | null>(null)
  const [presetId, setPresetId] = useState('cn-1in')
  const [bgColor, setBgColor] = useState('#438edb')
  const [useCutout, setUseCutout] = useState(false)
  const [zoom, setZoom] = useState(110)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [showGuide, setShowGuide] = useState(true)
  const [aiPct, setAiPct] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sheetCount, setSheetCount] = useState(0)

  const singleCanvasRef = useRef<HTMLCanvasElement>(null)
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null)

  const preset = ID_PRESETS.find((p) => p.id === presetId) ?? ID_PRESETS[0]

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setCutoutEl(null)
        setUseCutout(false)
        setZoom(110)
        setOffsetX(0)
        setOffsetY(0)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const renderSinglePhoto = useCallback(
    (target: HTMLCanvasElement, includeGuide: boolean) => {
      if (!image) return
      const w = preset.pxW
      const h = preset.pxH
      target.width = w
      target.height = h
      const ctx = target.getContext('2d')
      if (!ctx) return

      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, w, h)

      const src = useCutout && cutoutEl ? cutoutEl : image.element
      const srcW =
        src instanceof HTMLImageElement ? src.naturalWidth || image.width : src.width
      const srcH =
        src instanceof HTMLImageElement ? src.naturalHeight || image.height : src.height

      const baseScale = Math.max(w / Math.max(1, srcW), h / Math.max(1, srcH))
      const scale = baseScale * (zoom / 100)
      const dw = srcW * scale
      const dh = srcH * scale
      const dx = (w - dw) / 2 + (offsetX / 100) * w * 0.5
      const dy = (h - dh) / 2 + (offsetY / 100) * h * 0.5
      ctx.drawImage(src, dx, dy, dw, dh)

      if (includeGuide) {
        ctx.save()
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        // Head oval guide
        ctx.beginPath()
        ctx.ellipse(w * 0.5, h * 0.42, w * 0.24, h * 0.23, 0, 0, Math.PI * 2)
        ctx.stroke()
        // Eye line
        ctx.beginPath()
        ctx.moveTo(w * 0.15, h * 0.42)
        ctx.lineTo(w * 0.85, h * 0.42)
        ctx.stroke()
        ctx.restore()
      }
    },
    [image, preset, bgColor, useCutout, cutoutEl, zoom, offsetX, offsetY],
  )

  const renderPrintSheet = useCallback(
    (singleClean: HTMLCanvasElement, target: HTMLCanvasElement): number => {
      // Standard 6-inch (4x6 inch = 152x102 mm) @ 300 DPI = 1800 x 1200 px
      const sheetW = 1800
      const sheetH = 1200
      target.width = sheetW
      target.height = sheetH
      const ctx = target.getContext('2d')
      if (!ctx) return 0

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, sheetW, sheetH)

      const gap = 24
      const margin = 48
      const pw = preset.pxW
      const ph = preset.pxH

      const colsNormal = Math.floor((sheetW - margin * 2 + gap) / (pw + gap))
      const rowsNormal = Math.floor((sheetH - margin * 2 + gap) / (ph + gap))
      const totalNormal = colsNormal * rowsNormal

      const colsRot = Math.floor((sheetW - margin * 2 + gap) / (ph + gap))
      const rowsRot = Math.floor((sheetH - margin * 2 + gap) / (pw + gap))
      const totalRot = colsRot * rowsRot

      const rotateTile = totalRot > totalNormal
      const cols = Math.max(1, rotateTile ? colsRot : colsNormal)
      const rows = Math.max(1, rotateTile ? rowsRot : rowsNormal)
      const cellW = rotateTile ? ph : pw
      const cellH = rotateTile ? pw : ph

      const gridW = cols * cellW + (cols - 1) * gap
      const gridH = rows * cellH + (rows - 1) * gap
      const startX = Math.round((sheetW - gridW) / 2)
      const startY = Math.round((sheetH - gridH) / 2)

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * (cellW + gap)
          const y = startY + r * (cellH + gap)
          if (rotateTile) {
            ctx.save()
            ctx.translate(x + cellW / 2, y + cellH / 2)
            ctx.rotate(Math.PI / 2)
            ctx.drawImage(singleClean, -pw / 2, -ph / 2, pw, ph)
            ctx.restore()
          } else {
            ctx.drawImage(singleClean, x, y, cellW, cellH)
          }
          ctx.strokeStyle = '#cbd5e1'
          ctx.lineWidth = 1.5
          ctx.strokeRect(x, y, cellW, cellH)
        }
      }

      return cols * rows
    },
    [preset],
  )

  useEffect(() => {
    if (!image || !singleCanvasRef.current || !sheetCanvasRef.current) return
    renderSinglePhoto(singleCanvasRef.current, showGuide)
    const clean = document.createElement('canvas')
    renderSinglePhoto(clean, false)
    const count = renderPrintSheet(clean, sheetCanvasRef.current)
    setSheetCount(count)
  }, [image, showGuide, renderSinglePhoto, renderPrintSheet])

  const handleAiCutout = async () => {
    if (!image) return
    setError(null)
    setAiPct(5)
    try {
      const { removeBackground } = await import('@imgly/background-removal')
      const blob = await removeBackground(image.file, {
        model: 'isnet_quint8',
        progress: (_k: string, cur: number, tot: number) => {
          if (tot > 0) setAiPct(Math.min(99, Math.round((cur / tot) * 100)))
        },
        output: { format: 'image/png', quality: 1 },
      })
      const url = URL.createObjectURL(blob)
      const el = await new Promise<HTMLImageElement>((res, rej) => {
        const i = new Image()
        i.onload = () => res(i)
        i.onerror = rej
        i.src = url
      })
      setCutoutEl(el)
      setUseCutout(true)
    } catch {
      setError(copy.aiFailed)
    } finally {
      setAiPct(null)
    }
  }

  const handleFastChroma = () => {
    if (!image) return
    const c = document.createElement('canvas')
    c.width = image.width
    c.height = image.height
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(image.element, 0, 0)
    const imgData = ctx.getImageData(0, 0, image.width, image.height)
    const targetColor = { r: imgData.data[0], g: imgData.data[1], b: imgData.data[2] }
    const keyed = applyChromaKey(imgData, {
      targetColor,
      tolerance: 34,
      feather: 10,
      contiguous: true,
      seeds: [
        { x: 0, y: 0 },
        { x: image.width - 1, y: 0 },
      ],
      mode: 'transparent',
    })
    ctx.putImageData(keyed, 0, 0)
    setCutoutEl(c)
    setUseCutout(true)
  }

  const handleDownloadSingle = async () => {
    if (!image) return
    const clean = document.createElement('canvas')
    renderSinglePhoto(clean, false)
    const blob = await canvasToBlob(clean, 'image/jpeg', 0.96)
    downloadBlob(blob, `id-photo-${preset.id}-${preset.pxW}x${preset.pxH}.jpg`)
  }

  const handleDownloadSheet = async () => {
    if (!sheetCanvasRef.current) return
    const blob = await canvasToBlob(sheetCanvasRef.current, 'image/jpeg', 0.96)
    downloadBlob(blob, `id-photo-6inch-sheet-${preset.id}.jpg`)
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(image)}
        currentImage={image}
        onClear={() => {
          revokeLoadedImage(image)
          setImage(null)
          setCutoutEl(null)
        }}
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.presetLabel}>
                <ToolSelect
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                >
                  {ID_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.labelZh} / {p.labelEn}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.bgLabel}>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => setBgColor(sw.hex)}
                      className={`h-8 w-8 cursor-pointer border ${bgColor === sw.hex ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                      style={{ backgroundColor: sw.hex, borderRadius: 'var(--pt-radius-input)' }}
                      title={sw.en}
                    />
                  ))}
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                </div>
              </ToolField>

              <div className="space-y-1.5">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  disabled={aiPct !== null}
                  onClick={handleAiCutout}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{aiPct !== null ? copy.aiRunning(aiPct) : copy.aiCutoutBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={handleFastChroma}
                >
                  {copy.fastChromaBtn}
                </ToolButton>
                {cutoutEl && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={!useCutout}
                      onChange={(e) => setUseCutout(!e.target.checked)}
                      className="accent-[var(--pt-accent)]"
                    />
                    <span>{copy.keepOriginalBg}</span>
                  </label>
                )}
              </div>

              <ToolField label={copy.zoomLabel(zoom)}>
                <input
                  type="range"
                  min={60}
                  max={220}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.offsetXLabel(offsetX)}>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.offsetYLabel(offsetY)}>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={showGuide}
                  onChange={(e) => setShowGuide(e.target.checked)}
                  className="accent-[var(--pt-accent)]"
                />
                <span>{copy.showGuide}</span>
              </label>

              <div className="space-y-2 pt-1">
                <ToolButton variant="primary" className="w-full" onClick={handleDownloadSingle}>
                  <Download className="h-4 w-4" />
                  <span>{copy.downloadSingle}</span>
                </ToolButton>
                <ToolButton variant="secondary" className="w-full" onClick={handleDownloadSheet}>
                  <Grid3X3 className="h-4 w-4" />
                  <span>{copy.downloadSheet}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          <div className="space-y-4">
            <ToolPanel title={copy.previewSingleTitle(preset.pxW, preset.pxH)}>
              <CheckerboardStage className="min-h-[260px]">
                <canvas
                  ref={singleCanvasRef}
                  className="max-h-[340px] max-w-full border border-[var(--pt-border)] shadow-sm"
                />
              </CheckerboardStage>
            </ToolPanel>

            <ToolPanel title={copy.previewSheetTitle(sheetCount)}>
              <CheckerboardStage className="min-h-[220px]">
                <canvas
                  ref={sheetCanvasRef}
                  className="max-h-[340px] max-w-full border border-[var(--pt-border)] bg-white shadow-sm"
                />
              </CheckerboardStage>
            </ToolPanel>
          </div>
        </div>
      )}
    </div>
  )
}
