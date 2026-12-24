import { Check, Copy, Download, EyeOff, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { StatTile, ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import { drawBlurredRegion } from '#/tools/image/canvasBlur'
import {
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
  type LoadedImage,
} from '#/tools/image/imageUtils'

export type RedactBrushMode = 'mosaic' | 'blur' | 'solid'

interface RedactRect {
  x: number
  y: number
  w: number
  h: number
  mode: RedactBrushMode
  strength: number
}

const REDACTOR_COPY: Record<
  LocaleId,
  {
    dropTitle: (pasteKey: string) => string
    dropSubtitle: string
    panelEyebrow: string
    panelTitle: string
    hint: string
    modeMosaic: string
    modeBlur: string
    modeSolid: string
    strengthLabel: string
    undo: string
    clearRegions: string
    replaceImage: string
    copyPng: string
    copiedPng: string
    copyUnsupported: string
    downloadPng: string
    statResolution: string
    statRegions: string
    statExif: string
    exifStripped: string
    dragHint: string
  }
> = {
  en: {
    dropTitle: (pasteKey) => `Drop or Paste (${pasteKey}) a Screenshot to Redact`,
    dropSubtitle: 'Drag rectangles to pixelate, blur, or blackout secrets. EXIF is stripped automatically.',
    panelEyebrow: 'Visual Redaction · Zero Upload',
    panelTitle: 'Screenshot & Document Masking Canvas',
    hint: 'Drag across sensitive areas (API keys, faces, IDs, account numbers) to redact before pasting into AI.',
    modeMosaic: 'Mosaic',
    modeBlur: 'Blur',
    modeSolid: 'Blackout',
    strengthLabel: 'Strength',
    undo: 'Undo',
    clearRegions: 'Clear Masks',
    replaceImage: 'New Image',
    copyPng: 'Copy Image for AI',
    copiedPng: 'Image Copied',
    copyUnsupported: 'Clipboard image copy not supported in this browser — use Download PNG.',
    downloadPng: 'Download Clean PNG',
    statResolution: 'Resolution',
    statRegions: 'Masked Zones',
    statExif: 'Metadata',
    exifStripped: 'EXIF Auto-Stripped',
    dragHint: 'Click & drag on the image to draw a redaction mask',
  },
  'zh-CN': {
    dropTitle: (pasteKey) => `拖入或 ${pasteKey} 粘贴截图开始隐私打码`,
    dropSubtitle: '鼠标/手指框选敏感区域，支持马赛克、高斯模糊或纯黑遮挡，导出自动剥离 EXIF 元数据。',
    panelEyebrow: '视觉打码 · 零上传',
    panelTitle: '截图 / 证件隐私打码画布',
    hint: '在截图上拖动画框遮盖手机号、密钥、姓名、人脸或证件号，完成后一键复制图片直接贴给 AI。',
    modeMosaic: '马赛克',
    modeBlur: '模糊遮挡',
    modeSolid: '纯黑涂抹',
    strengthLabel: '强度',
    undo: '撤销一步',
    clearRegions: '清空遮罩',
    replaceImage: '更换图片',
    copyPng: '复制图片贴给 AI',
    copiedPng: '已复制到剪贴板',
    copyUnsupported: '当前浏览器不支持复制图片到剪贴板，请使用「下载纯净 PNG」。',
    downloadPng: '下载纯净 PNG',
    statResolution: '分辨率',
    statRegions: '打码区域',
    statExif: '元数据',
    exifStripped: 'EXIF 已自动清空',
    dragHint: '在下方图片上按住拖拽框选需要打码的区域',
  },
  ja: {
    dropTitle: (pasteKey) =>
      `スクリーンショットをドロップまたは ${pasteKey} で貼付して黒塗り`,
    dropSubtitle: 'ドラッグでモザイク・ぼかし・黒塗り。書き出し時に EXIF メタデータも自動除去します。',
    panelEyebrow: '画像マスキング · ローカル処理',
    panelTitle: 'スクリーンショット・書類マスキングキャンバス',
    hint: '機密部分（API キー・氏名・ID・顔など）をドラッグで覆い、そのまま AI に貼り付けられます。',
    modeMosaic: 'モザイク',
    modeBlur: 'ぼかし',
    modeSolid: '黒塗り',
    strengthLabel: '強度',
    undo: '元に戻す',
    clearRegions: 'マスク全消去',
    replaceImage: '別の画像',
    copyPng: 'AI 用に画像をコピー',
    copiedPng: 'コピー済み',
    copyUnsupported: 'このブラウザは画像コピー非対応です。PNG をダウンロードしてください。',
    downloadPng: 'PNG を保存',
    statResolution: '解像度',
    statRegions: 'マスク数',
    statExif: 'メタデータ',
    exifStripped: 'EXIF 自動削除済み',
    dragHint: '画像上をドラッグして隠したい範囲を囲んでください',
  },
}

function renderRedactedCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  rects: readonly RedactRect[],
  draftRect: RedactRect | null,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const allRects = draftRect ? [...rects, draftRect] : rects

  for (const r of allRects) {
    const rx = Math.max(0, Math.round(r.x))
    const ry = Math.max(0, Math.round(r.y))
    const rw = Math.min(canvas.width - rx, Math.round(r.w))
    const rh = Math.min(canvas.height - ry, Math.round(r.h))
    if (rw < 2 || rh < 2) continue

    if (r.mode === 'solid') {
      ctx.save()
      ctx.fillStyle = '#0e0e11'
      ctx.fillRect(rx, ry, rw, rh)
      ctx.restore()
    } else if (r.mode === 'mosaic') {
      const blockSize = Math.max(6, Math.round((Math.min(canvas.width, canvas.height) / 110) * (r.strength / 10)))
      const sampleW = Math.max(1, Math.ceil(rw / blockSize))
      const sampleH = Math.max(1, Math.ceil(rh / blockSize))
      const off = document.createElement('canvas')
      off.width = sampleW
      off.height = sampleH
      const offCtx = off.getContext('2d')
      if (!offCtx) continue
      offCtx.imageSmoothingEnabled = true
      offCtx.drawImage(img, rx, ry, rw, rh, 0, 0, sampleW, sampleH)
      ctx.save()
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(off, 0, 0, sampleW, sampleH, rx, ry, rw, rh)
      ctx.restore()
    } else {
      const blurPx = Math.max(4, Math.round((Math.min(canvas.width, canvas.height) / 140) * (r.strength / 6)))
      drawBlurredRegion(ctx, img, canvas.width, canvas.height, { x: rx, y: ry, w: rw, h: rh }, blurPx)
    }
  }

  if (draftRect && draftRect.w > 1 && draftRect.h > 1) {
    ctx.save()
    ctx.strokeStyle = '#f5326f'
    ctx.lineWidth = Math.max(2, Math.round(canvas.width / 420))
    ctx.setLineDash([8, 6])
    ctx.strokeRect(draftRect.x, draftRect.y, draftRect.w, draftRect.h)
    ctx.restore()
  }
}

export function AirlockImageRedactor({
  initialFiles,
  onConsumedInitialFiles,
}: {
  initialFiles?: File[] | null
  onConsumedInitialFiles?: () => void
}) {
  const copy = useLocalizedCopy(REDACTOR_COPY)
  const shortcuts = useShortcutLabels()
  const [loaded, setLoaded] = useState<LoadedImage | null>(null)
  const [rects, setRects] = useState<RedactRect[]>([])
  const [draftRect, setDraftRect] = useState<RedactRect | null>(null)
  const [mode, setMode] = useState<RedactBrushMode>('mosaic')
  const [strength, setStrength] = useState(14)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const loadedRef = useRef<LoadedImage | null>(null)
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const first = files.find(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(f.name),
    )
    if (!first) return
    try {
      const next = await loadImageFromFile(first)
      if (loadedRef.current) revokeLoadedImage(loadedRef.current)
      loadedRef.current = next
      setLoaded(next)
      setRects([])
      setDraftRect(null)
      setNotice(null)
    } catch {
      // ignore unsupported file
    }
  }, [])

  useEffect(() => {
    if (initialFiles && initialFiles.length > 0) {
      void handleFiles(initialFiles).finally(() => onConsumedInitialFiles?.())
    }
  }, [initialFiles, handleFiles, onConsumedInitialFiles])

  useEffect(() => {
    return () => {
      if (loadedRef.current) revokeLoadedImage(loadedRef.current)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !loaded) return
    renderRedactedCanvas(canvas, loaded.element, rects, draftRect)
  }, [loaded, rects, draftRect])

  const getImageCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const box = canvas.getBoundingClientRect()
    const scaleX = canvas.width / Math.max(1, box.width)
    const scaleY = canvas.height / Math.max(1, box.height)
    return {
      x: Math.max(0, Math.min(canvas.width, (e.clientX - box.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (e.clientY - box.top) * scaleY)),
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loaded) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getImageCoords(e)
    dragStartRef.current = pt
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0, mode, strength })
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return
    const pt = getImageCoords(e)
    const start = dragStartRef.current
    setDraftRect({
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y),
      mode,
      strength,
    })
  }

  const commitDrag = () => {
    if (!dragStartRef.current) return
    dragStartRef.current = null
    if (draftRect && draftRect.w >= 4 && draftRect.h >= 4) {
      setRects((prev) => [...prev, draftRect])
    }
    setDraftRect(null)
  }

  const exportCleanBlob = useCallback(async (): Promise<Blob | null> => {
    const canvas = canvasRef.current
    if (!canvas || !loaded) return null
    // Render cleanly without dashed draft border
    renderRedactedCanvas(canvas, loaded.element, rects, null)
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    )
  }, [loaded, rects])

  const handleCopyPng = async () => {
    setNotice(null)
    const blob = await exportCleanBlob()
    if (!blob) return
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setNotice(copy.copyUnsupported)
      return
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setNotice(copy.copyUnsupported)
    }
  }

  const handleDownloadPng = async () => {
    const blob = await exportCleanBlob()
    if (!blob || !loaded) return
    const stem = loaded.name.replace(/\.[^.]+$/, '') || 'screenshot'
    downloadBlob(blob, `${stem}-airlock-clean.png`)
  }

  const getRelayFiles = useCallback(async (): Promise<File[] | null> => {
    const blob = await exportCleanBlob()
    if (!blob || !loaded) return null
    const stem = loaded.name.replace(/\.[^.]+$/, '') || 'screenshot'
    return [new File([blob], `${stem}-airlock-clean.png`, { type: 'image/png' })]
  }, [exportCleanBlob, loaded])

  if (!loaded) {
    return (
      <ToolPanel eyebrow={copy.panelEyebrow} title={copy.panelTitle}>
        <ImageDropzone
          onFiles={handleFiles}
          consumeRelay={false}
          title={copy.dropTitle(shortcuts.paste)}
          subtitle={copy.dropSubtitle}
        />
      </ToolPanel>
    )
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.panelEyebrow}
        title={copy.panelTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRects((prev) => prev.slice(0, -1))}
              disabled={rects.length === 0}
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>{copy.undo}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRects([])}
              disabled={rects.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearRegions}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => {
                if (loadedRef.current) revokeLoadedImage(loadedRef.current)
                loadedRef.current = null
                setLoaded(null)
                setRects([])
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.replaceImage}</span>
            </ToolButton>
          </div>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-soft)]">{copy.hint}</p>

        {/* Controls row */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5" style={{ borderRadius: 'var(--pt-radius-input)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ['mosaic', copy.modeMosaic],
              ['blur', copy.modeBlur],
              ['solid', copy.modeSolid],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
                  mode === id
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                <EyeOff className="h-3 w-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {mode !== 'solid' && (
            <label className="flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-soft)]">
              <span>{copy.strengthLabel}</span>
              <input
                type="range"
                min={6}
                max={28}
                step={2}
                value={strength}
                onChange={(e) => setStrength(Number(e.target.value))}
                className="w-24 accent-[var(--pt-accent)]"
              />
              <span className="w-6 text-right tabular-nums">{strength}</span>
            </label>
          )}
        </div>

        {/* Interactive Canvas */}
        <div
          className="relative overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2 text-center"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              {copy.dragHint}
            </span>
            <ToolBadge tone="success">{copy.exifStripped}</ToolBadge>
          </div>
          <div className="flex max-h-[60vh] items-center justify-center overflow-auto">
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={commitDrag}
              onPointerCancel={commitDrag}
              className="max-h-[56vh] max-w-full cursor-crosshair touch-none border border-[var(--pt-border-subtle)] shadow-sm"
            />
          </div>
        </div>

        {notice && (
          <div className="mt-3 border border-[var(--pt-warning)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs text-[var(--pt-warning)]" style={{ borderRadius: 'var(--pt-radius-input)' }}>
            {notice}
          </div>
        )}

        {/* Export actions & stats */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="grid flex-1 grid-cols-3 gap-2 sm:max-w-md">
            <StatTile
              label={copy.statResolution}
              value={`${loaded.width}×${loaded.height}`}
              sub={formatBytes(loaded.size)}
            />
            <StatTile label={copy.statRegions} value={rects.length} />
            <StatTile label={copy.statExif} value="0 B" sub="PNG" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" onClick={() => void handleCopyPng()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? copy.copiedPng : copy.copyPng}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={() => void handleDownloadPng()}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadPng}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      <ImageRelayBar currentToolId="airlock" getOutputFiles={getRelayFiles} />
    </div>
  )
}
