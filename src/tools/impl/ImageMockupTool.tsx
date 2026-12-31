import { Check, Copy, Download, Monitor, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type FrameStyle = 'macos-dark' | 'macos-light' | 'browser' | 'glass' | 'none'
type AspectMode = 'auto' | '16:9' | '4:3' | '1:1' | '4:5'
type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg'

interface GradientPreset {
  id: string
  from: string
  via?: string
  to: string
  angle: number
}

const GRADIENTS: readonly GradientPreset[] = [
  { id: 'indigo', from: '#1e1b4b', via: '#3730a3', to: '#0ea5e9', angle: 135 },
  { id: 'sunset', from: '#f97316', via: '#ec4899', to: '#6366f1', angle: 135 },
  { id: 'ukiyo', from: '#1d3557', via: '#457b9d', to: '#e63946', angle: 135 },
  { id: 'emerald', from: '#064e3b', via: '#059669', to: '#34d399', angle: 135 },
  { id: 'amber', from: '#fef3c7', via: '#f59e0b', to: '#b45309', angle: 135 },
  { id: 'slate', from: '#0f172a', via: '#1e293b', to: '#334155', angle: 135 },
  { id: 'paper', from: '#f5f0e6', to: '#e5dcc8', angle: 180 },
  { id: 'rose', from: '#fff1f2', via: '#fda4af', to: '#e11d48', angle: 135 },
]

interface MockupCopy {
  loadError: string
  copyError: string
  controlsEyebrow: string
  controlsTitle: string
  bgPresetLabel: string
  customColorLabel: string
  frameLabel: string
  frameMacDark: string
  frameMacLight: string
  frameBrowser: string
  frameGlass: string
  frameNone: string
  urlBarLabel: string
  aspectLabel: string
  aspectAuto: string
  paddingLabel: (v: number) => string
  radiusLabel: (v: number) => string
  shadowLabel: (v: number) => string
  formatLabel: string
  copyImage: string
  copied: string
  download: string
  previewEyebrow: string
  previewTitle: (w: number, h: number) => string
}

const COPY: Record<LocaleId, MockupCopy> = {
  en: {
    loadError: 'Unable to load screenshot',
    copyError: 'Unable to copy image to clipboard. Try downloading instead.',
    controlsEyebrow: 'Backdrop & Frame',
    controlsTitle: 'Screenshot Beautifier',
    bgPresetLabel: 'Backdrop Gradient',
    customColorLabel: 'Or Solid Color',
    frameLabel: 'Window / Device Frame',
    frameMacDark: 'macOS Dark Window',
    frameMacLight: 'macOS Light Window',
    frameBrowser: 'Browser Address Bar',
    frameGlass: 'Frosted Glass Border',
    frameNone: 'No Frame (Shadow Only)',
    urlBarLabel: 'Address Bar Text',
    aspectLabel: 'Canvas Aspect Ratio',
    aspectAuto: 'Auto (Fit Screenshot)',
    paddingLabel: (v) => `Outer Padding (${v} px)`,
    radiusLabel: (v) => `Corner Radius (${v} px)`,
    shadowLabel: (v) => `Drop Shadow (${v}%)`,
    formatLabel: 'Output Format',
    copyImage: 'Copy PNG',
    copied: 'Copied!',
    download: 'Download Mockup',
    previewEyebrow: 'Showcase Preview',
    previewTitle: (w, h) => `Beautified Output (${w} × ${h} px)`,
  },
  'zh-CN': {
    loadError: '无法加载截图',
    copyError: '无法复制图片到剪贴板，请尝试直接导出下载。',
    controlsEyebrow: '背景与套壳',
    controlsTitle: '截图美化与设备边框',
    bgPresetLabel: '渐变背景预设',
    customColorLabel: '或自定义纯色',
    frameLabel: '窗口 / 套壳样式',
    frameMacDark: 'macOS 深色窗口栏',
    frameMacLight: 'macOS 浅色窗口栏',
    frameBrowser: '浏览器地址栏',
    frameGlass: '磨砂玻璃描边',
    frameNone: '无外框（仅阴影圆角）',
    urlBarLabel: '浏览器地址栏文字',
    aspectLabel: '画布比例',
    aspectAuto: '自适应截图比例',
    paddingLabel: (v) => `背景留白（${v} px）`,
    radiusLabel: (v) => `窗口圆角（${v} px）`,
    shadowLabel: (v) => `投影深度（${v}%）`,
    formatLabel: '导出格式',
    copyImage: '复制图片',
    copied: '已复制',
    download: '导出美化截图',
    previewEyebrow: '效果预览',
    previewTitle: (w, h) => `成品画布（${w} × ${h} px）`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    copyError: 'クリップボードにコピーできませんでした。保存をお試しください。',
    controlsEyebrow: '背景とフレーム',
    controlsTitle: 'スクショ装飾＆モックアップ',
    bgPresetLabel: 'グラデーション背景',
    customColorLabel: '単色背景を使用',
    frameLabel: 'ウィンドウ枠スタイル',
    frameMacDark: 'macOS ダーク枠',
    frameMacLight: 'macOS ライト枠',
    frameBrowser: 'ブラウザアドレスバー',
    frameGlass: 'フロストガラス枠',
    frameNone: '枠なし（影のみ）',
    urlBarLabel: 'アドレスバー表示文字',
    aspectLabel: 'キャンバス比率',
    aspectAuto: '自動（画像に合わせる）',
    paddingLabel: (v) => `外側余白（${v} px）`,
    radiusLabel: (v) => `角丸（${v} px）`,
    shadowLabel: (v) => `影の強さ（${v}%）`,
    formatLabel: '出力形式',
    copyImage: '画像をコピー',
    copied: 'コピー済み',
    download: '画像を保存',
    previewEyebrow: 'プレビュー',
    previewTitle: (w, h) => `出力サイズ（${w} × ${h} px）`,
  },
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

export function ImageMockupTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [gradientId, setGradientId] = useState('indigo')
  const [useSolid, setUseSolid] = useState(false)
  const [solidColor, setSolidColor] = useState('#1e293b')
  const [frame, setFrame] = useState<FrameStyle>('macos-dark')
  const [urlText, setUrlText] = useState('')
  const [aspect, setAspect] = useState<AspectMode>('auto')
  const [padding, setPadding] = useState(72)
  const [radius, setRadius] = useState(14)
  const [shadow, setShadow] = useState(60)
  const [format, setFormat] = useState<ExportFormat>('image/png')
  const [dims, setDims] = useState({ w: 0, h: 0 })
  const [copied, setCopied] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)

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
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return

    const hasTitleBar = frame === 'macos-dark' || frame === 'macos-light' || frame === 'browser'
    const barH = hasTitleBar ? Math.max(34, Math.round(image.width * 0.038)) : 0
    const glassInset = frame === 'glass' ? Math.max(10, Math.round(image.width * 0.014)) : 0

    const cardW = image.width + glassInset * 2
    const cardH = image.height + barH + glassInset * 2

    let canvasW = cardW + padding * 2
    let canvasH = cardH + padding * 2

    if (aspect !== 'auto') {
      const ratios: Record<Exclude<AspectMode, 'auto'>, number> = {
        '16:9': 16 / 9,
        '4:3': 4 / 3,
        '1:1': 1,
        '4:5': 4 / 5,
      }
      const targetRatio = ratios[aspect]
      if (canvasW / canvasH < targetRatio) {
        canvasW = Math.round(canvasH * targetRatio)
      } else {
        canvasH = Math.round(canvasW / targetRatio)
      }
    }

    canvas.width = canvasW
    canvas.height = canvasH
    setDims({ w: canvasW, h: canvasH })

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Backdrop
    if (useSolid) {
      ctx.fillStyle = solidColor
      ctx.fillRect(0, 0, canvasW, canvasH)
    } else {
      const preset = GRADIENTS.find((g) => g.id === gradientId) ?? GRADIENTS[0]
      const rad = (preset.angle * Math.PI) / 180
      const cx = canvasW / 2
      const cy = canvasH / 2
      const len = (Math.abs(canvasW * Math.sin(rad)) + Math.abs(canvasH * Math.cos(rad))) / 2
      const dx = Math.sin(rad) * len
      const dy = -Math.cos(rad) * len
      const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
      grad.addColorStop(0, preset.from)
      if (preset.via) grad.addColorStop(0.5, preset.via)
      grad.addColorStop(1, preset.to)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, canvasW, canvasH)
    }

    const cardX = Math.round((canvasW - cardW) / 2)
    const cardY = Math.round((canvasH - cardH) / 2)

    // Shadow layer
    ctx.save()
    if (shadow > 0) {
      ctx.shadowColor = `rgba(0, 0, 0, ${(shadow / 100) * 0.58})`
      ctx.shadowBlur = Math.round((shadow / 100) * 75)
      ctx.shadowOffsetY = Math.round((shadow / 100) * 28)
    }
    roundRect(ctx, cardX, cardY, cardW, cardH, radius)
    ctx.fillStyle = frame === 'glass' ? 'rgba(255,255,255,0.22)' : frame === 'macos-dark' ? '#1e2028' : '#f4f4f5'
    ctx.fill()
    ctx.restore()

    // Clip card body
    ctx.save()
    roundRect(ctx, cardX, cardY, cardW, cardH, radius)
    ctx.clip()

    if (hasTitleBar) {
      const isDark = frame === 'macos-dark'
      ctx.fillStyle = isDark ? '#1e2028' : '#f3f4f6'
      ctx.fillRect(cardX, cardY, cardW, barH)

      // Traffic lights
      const dotR = Math.max(5, Math.round(barH * 0.17))
      const dotY = cardY + barH / 2
      const startX = cardX + barH * 0.55
      const colors = ['#ff5f56', '#ffbd2e', '#27c93f']
      colors.forEach((c, i) => {
        ctx.beginPath()
        ctx.arc(startX + i * dotR * 3.1, dotY, dotR, 0, Math.PI * 2)
        ctx.fillStyle = c
        ctx.fill()
      })

      if (frame === 'browser') {
        const trafficLightsEnd = startX + 2 * dotR * 3.1 + dotR + 8
        const idealPillW = Math.min(cardW * 0.52, 420)
        const centeredPillX = cardX + (cardW - idealPillW) / 2
        const pillX = Math.max(centeredPillX, trafficLightsEnd)
        const pillW = Math.max(0, Math.min(idealPillW, cardX + cardW - pillX - 10))
        const pillH = barH * 0.62
        const pillY = cardY + (barH - pillH) / 2
        if (pillW > 8) {
          roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2)
          ctx.fillStyle = '#ffffff'
          ctx.fill()
          ctx.strokeStyle = 'rgba(0,0,0,0.08)'
          ctx.lineWidth = 1
          ctx.stroke()

          const padX = Math.min(10, pillW * 0.15)
          const innerW = Math.max(0, pillW - padX * 2)
          if (innerW > 4) {
            ctx.save()
            roundRect(ctx, pillX + padX, pillY, innerW, pillH, pillH / 2)
            ctx.clip()
            ctx.fillStyle = '#6b7280'
            ctx.font = `500 ${Math.max(11, Math.round(barH * 0.34))}px ui-monospace, SFMono-Regular, monospace`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(urlText || 'panetool.com', pillX + pillW / 2, dotY, innerW)
            ctx.restore()
          }
        }
      }

      // Subtle divider
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
      ctx.fillRect(cardX, cardY + barH - 1, cardW, 1)
    }

    if (frame === 'glass') {
      ctx.save()
      roundRect(
        ctx,
        cardX + glassInset,
        cardY + glassInset,
        image.width,
        image.height,
        Math.max(0, radius - glassInset * 0.5),
      )
      ctx.clip()
      ctx.drawImage(image.element, cardX + glassInset, cardY + glassInset)
      ctx.restore()
    } else {
      ctx.drawImage(image.element, cardX, cardY + barH)
    }
    ctx.restore()

    // Crisp outer rim
    ctx.save()
    roundRect(ctx, cardX, cardY, cardW, cardH, radius)
    ctx.strokeStyle = frame === 'glass' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }, [image, gradientId, useSolid, solidColor, frame, urlText, aspect, padding, radius, shadow])

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, format, 0.94)
    const base = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${base}-mockup.${FORMAT_META[format].ext}`)
  }

  const handleCopyPng = async () => {
    if (!canvasRef.current) return
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setError(copy.copyError)
      return
    }
    try {
      setError(null)
      const blobPromise = canvasToBlob(canvasRef.current, 'image/png', 1)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError(copy.copyError)
    }
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
  })

  const activeGradient = GRADIENTS.find((g) => g.id === gradientId) ?? GRADIENTS[0]
  const previewBackdropStyle = useSolid
    ? solidColor
    : activeGradient.via
      ? `linear-gradient(${activeGradient.angle}deg, ${activeGradient.from}, ${activeGradient.via}, ${activeGradient.to})`
      : `linear-gradient(${activeGradient.angle}deg, ${activeGradient.from}, ${activeGradient.to})`

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Monitor className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Screenshot Showcase Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Backdrop + Window Frame Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Monitor className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {aspect}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden p-5 transition-all"
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  background: previewBackdropStyle,
                }}
              >
                <div
                  className={`flex h-full w-full flex-col overflow-hidden transition-all ${
                    frame === 'glass'
                      ? 'border border-white/40 bg-white/20 p-1.5 backdrop-blur-sm'
                      : 'border border-white/15 bg-[#1e2028]'
                  }`}
                  style={{
                    borderRadius: `${Math.min(18, Math.round(radius * 0.8))}px`,
                    boxShadow:
                      shadow > 0
                        ? `0 ${Math.round(shadow * 0.22)}px ${Math.round(shadow * 0.5)}px rgba(0,0,0,${(shadow / 100) * 0.55})`
                        : 'none',
                  }}
                >
                  {(frame === 'macos-dark' || frame === 'macos-light' || frame === 'browser') && (
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 ${
                        frame === 'macos-dark' ? 'bg-[#1e2028]' : 'bg-slate-100'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full bg-[#ff5f56]" />
                      <span className="h-2 w-2 rounded-full bg-[#ffbd2e]" />
                      <span className="h-2 w-2 rounded-full bg-[#27c93f]" />
                      {frame === 'browser' && (
                        <span className="mx-auto truncate rounded-full bg-white px-2.5 py-0.5 pt-mono text-[0.75rem] text-slate-500">
                          {urlText || 'panetool.com'}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 bg-slate-900/80 px-3 text-center">
                    <Upload className="h-5 w-5 text-white/80 transition-transform group-hover:scale-110" />
                    <span className="pt-mono text-[0.75rem] font-semibold text-white/80">
                      {stage.stageCopy.dropOrPasteHint}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>PNG · WEBP · JPEG</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Monitor className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {aspect} · {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Backdrop & Frame Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.bgPresetLabel}>
                <div className="grid grid-cols-4 gap-1.5">
                  {GRADIENTS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setGradientId(g.id)
                        setUseSolid(false)
                      }}
                      className={`h-7 cursor-pointer border ${!useSolid && gradientId === g.id ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                      style={{
                        borderRadius: 'var(--pt-radius-input)',
                        background: g.via
                          ? `linear-gradient(${g.angle}deg, ${g.from}, ${g.via}, ${g.to})`
                          : `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                      }}
                      aria-label={g.id}
                    />
                  ))}
                </div>
              </ToolField>

              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.frameLabel}>
                  <ToolSelect
                    size="sm"
                    value={frame}
                    onChange={(e) => setFrame(e.target.value as FrameStyle)}
                  >
                    <option value="macos-dark">{copy.frameMacDark}</option>
                    <option value="macos-light">{copy.frameMacLight}</option>
                    <option value="browser">{copy.frameBrowser}</option>
                    <option value="glass">{copy.frameGlass}</option>
                    <option value="none">{copy.frameNone}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.aspectLabel}>
                  <ToolSelect
                    size="sm"
                    value={aspect}
                    onChange={(e) => setAspect(e.target.value as AspectMode)}
                  >
                    <option value="auto">{copy.aspectAuto}</option>
                    <option value="16:9">16:9</option>
                    <option value="4:3">4:3</option>
                    <option value="1:1">1:1</option>
                    <option value="4:5">4:5</option>
                  </ToolSelect>
                </ToolField>
              </div>

              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Monitor className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-4 gap-1.5">
              {GRADIENTS.slice(0, 4).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGradientId(g.id)
                    setUseSolid(false)
                  }}
                  className={`h-7 cursor-pointer border ${!useSolid && gradientId === g.id ? 'ring-2 ring-[var(--pt-accent)]' : 'border-[var(--pt-border)]'}`}
                  style={{
                    borderRadius: 'var(--pt-radius-input)',
                    background: g.via
                      ? `linear-gradient(${g.angle}deg, ${g.from}, ${g.via}, ${g.to})`
                      : `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                  }}
                  aria-label={g.id}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Screenshot Mockup Studio */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={image}
            onClear={() => {
              revokeLoadedImage(image)
              setImage(null)
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.bgPresetLabel}>
                    <div className="grid grid-cols-4 gap-1.5">
                      {GRADIENTS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setGradientId(g.id)
                            setUseSolid(false)
                          }}
                          className={`h-8 cursor-pointer border ${!useSolid && gradientId === g.id ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                          style={{
                            borderRadius: 'var(--pt-radius-input)',
                            background: g.via
                              ? `linear-gradient(${g.angle}deg, ${g.from}, ${g.via}, ${g.to})`
                              : `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                          }}
                          aria-label={g.id}
                        />
                      ))}
                    </div>
                  </ToolField>

                  <ToolField label={copy.customColorLabel}>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={useSolid}
                        onChange={(e) => setUseSolid(e.target.checked)}
                        className="accent-[var(--pt-accent)]"
                      />
                      <input
                        type="color"
                        value={solidColor}
                        onChange={(e) => {
                          setSolidColor(e.target.value)
                          setUseSolid(true)
                        }}
                        className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">{solidColor}</span>
                    </div>
                  </ToolField>

                  <ToolField label={copy.frameLabel}>
                    <ToolSelect
                      size="sm"
                      value={frame}
                      onChange={(e) => setFrame(e.target.value as FrameStyle)}
                    >
                      <option value="macos-dark">{copy.frameMacDark}</option>
                      <option value="macos-light">{copy.frameMacLight}</option>
                      <option value="browser">{copy.frameBrowser}</option>
                      <option value="glass">{copy.frameGlass}</option>
                      <option value="none">{copy.frameNone}</option>
                    </ToolSelect>
                  </ToolField>

                  {frame === 'browser' && (
                    <ToolField label={copy.urlBarLabel}>
                      <ToolInput
                        size="sm"
                        value={urlText}
                        onChange={(e) => setUrlText(e.target.value)}
                        placeholder="https://panetool.com"
                      />
                    </ToolField>
                  )}

                  <ToolField label={copy.aspectLabel}>
                    <ToolSelect
                      size="sm"
                      value={aspect}
                      onChange={(e) => setAspect(e.target.value as AspectMode)}
                    >
                      <option value="auto">{copy.aspectAuto}</option>
                      <option value="16:9">16:9 (Widescreen / X)</option>
                      <option value="4:3">4:3 (Slide / Dribbble)</option>
                      <option value="1:1">1:1 (Square)</option>
                      <option value="4:5">4:5 (Portrait Social)</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.paddingLabel(padding)}>
                    <input
                      type="range"
                      min={16}
                      max={180}
                      value={padding}
                      onChange={(e) => setPadding(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.radiusLabel(radius)}>
                    <input
                      type="range"
                      min={0}
                      max={36}
                      value={radius}
                      onChange={(e) => setRadius(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.shadowLabel(shadow)}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={shadow}
                      onChange={(e) => setShadow(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.formatLabel}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.formatLabel}
                    />
                  </ToolField>

                  <div className="flex gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleCopyPng}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? copy.copied : copy.copyImage}</span>
                    </ToolButton>
                    <ToolButton
                      variant="primary"
                      className="flex-1"
                      onClick={handleDownload}
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {copy.download} {getImageFormatLabel(format)}
                      </span>
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                eyebrow={copy.previewEyebrow}
                title={copy.previewTitle(dims.w, dims.h)}
              >
                <CheckerboardStage className="min-h-[340px]">
                  <canvas ref={canvasRef} className="max-h-[62svh] max-w-full shadow-md" />
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
