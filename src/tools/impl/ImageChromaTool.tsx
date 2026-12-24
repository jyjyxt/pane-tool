import { Download, Pipette, RotateCcw } from 'lucide-react'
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
import {
  applyChromaKey,
  hexToRgbTuple,
  rgbTupleToHex,
} from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

interface ChromaCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  actionLabel: string
  actionTransparent: string
  actionReplace: string
  matchModeLabel: string
  modeContiguous: string
  modeGlobal: string
  targetColorLabel: string
  replaceColorLabel: string
  toleranceLabel: (v: number) => string
  featherLabel: (v: number) => string
  autoCorners: string
  clearSeeds: string
  download: string
  stageEyebrow: string
  stageTitle: string
  stageHint: string
  seedsLabel: (n: number) => string
}

const COPY: Record<LocaleId, ChromaCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Color Key & Magic Wand',
    controlsTitle: 'Solid Background & Color Replace',
    actionLabel: 'Operation',
    actionTransparent: 'Remove to Transparent (PNG)',
    actionReplace: 'Replace With Target Color',
    matchModeLabel: 'Selection Scope',
    modeContiguous: 'Contiguous Magic Wand (Click Area)',
    modeGlobal: 'Global Color Match (Whole Image)',
    targetColorLabel: 'Color to Remove / Key',
    replaceColorLabel: 'Replacement Color',
    toleranceLabel: (v) => `Color Tolerance (${v})`,
    featherLabel: (v) => `Edge Feathering (${v})`,
    autoCorners: 'Auto-Pick 4 Corners',
    clearSeeds: 'Reset Clicks',
    download: 'Export Transparent PNG',
    stageEyebrow: 'Click Image to Sample Background',
    stageTitle: 'Live Cutout Preview',
    stageHint: 'Click any background area to pick its color and add a flood-fill seed point. Ideal for logos, signatures, stamps, and white-background graphics.',
    seedsLabel: (n) => `${n} seed point(s)`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '纯色去背 / 魔棒抠图',
    controlsTitle: '背景透明化与色彩替换',
    actionLabel: '处理方式',
    actionTransparent: '去除为透明背景（PNG）',
    actionReplace: '替换为指定颜色',
    matchModeLabel: '选取范围',
    modeContiguous: '连续区域魔棒（点击背景区域）',
    modeGlobal: '全图同色匹配',
    targetColorLabel: '目标背景色',
    replaceColorLabel: '替换为颜色',
    toleranceLabel: (v) => `颜色容差（${v}）`,
    featherLabel: (v) => `边缘羽化平滑（${v}）`,
    autoCorners: '自动采样四角背景',
    clearSeeds: '重置点击点',
    download: '导出透明 PNG',
    stageEyebrow: '点击图片吸色并去背',
    stageTitle: '实时透明抠图预览',
    stageHint: '点击任意纯色背景即可自动吸色并泛洪抠图，适合 Logo、电子签名、印章与白底商品图，无需加载大模型。',
    seedsLabel: (n) => `已选 ${n} 个锚点`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: '単色透過＆色置換',
    controlsTitle: '背景透過・マジックワンド',
    actionLabel: '処理モード',
    actionTransparent: '背景を透過にする（PNG）',
    actionReplace: '別の色に置換する',
    matchModeLabel: '選択範囲',
    modeContiguous: '隣接領域のみ（クリック位置から）',
    modeGlobal: '画像全体の同色を対象',
    targetColorLabel: '対象カラー',
    replaceColorLabel: '置換後カラー',
    toleranceLabel: (v) => `許容値（${v}）`,
    featherLabel: (v) => `境界フェザー（${v}）`,
    autoCorners: '四隅から自動選択',
    clearSeeds: '選択点をリセット',
    download: '透過PNGを保存',
    stageEyebrow: '画像をクリックして色を抽出',
    stageTitle: 'リアルタイム透過プレビュー',
    stageHint: '背景部分をクリックすると色を自動取得して透過します。ロゴ・署名・白背景素材に最適です。',
    seedsLabel: (n) => `${n} 箇所選択`,
  },
}

export function ImageChromaTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'transparent' | 'replace'>('transparent')
  const [contiguous, setContiguous] = useState(true)
  const [targetHex, setTargetHex] = useState('#ffffff')
  const [replaceHex, setReplaceHex] = useState('#2563eb')
  const [tolerance, setTolerance] = useState(28)
  const [feather, setFeather] = useState(8)
  const [seeds, setSeeds] = useState<Array<{ x: number; y: number }>>([])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sourceDataRef = useRef<ImageData | null>(null)

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!files[0]) return
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        const off = document.createElement('canvas')
        off.width = loaded.width
        off.height = loaded.height
        const ctx = off.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(loaded.element, 0, 0)
          const imgData = ctx.getImageData(0, 0, loaded.width, loaded.height)
          sourceDataRef.current = imgData
          // Sample top-left pixel as initial background color
          const r = imgData.data[0]
          const g = imgData.data[1]
          const b = imgData.data[2]
          setTargetHex(rgbTupleToHex(r, g, b))
          setSeeds([
            { x: 0, y: 0 },
            { x: loaded.width - 1, y: 0 },
            { x: 0, y: loaded.height - 1 },
            { x: loaded.width - 1, y: loaded.height - 1 },
          ])
        }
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
    const srcData = sourceDataRef.current
    if (!canvas || !image || !srcData) return
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (contiguous && seeds.length === 0) {
      ctx.putImageData(srcData, 0, 0)
      return
    }

    const processed = applyChromaKey(srcData, {
      targetColor: hexToRgbTuple(targetHex),
      tolerance,
      feather,
      contiguous,
      seeds,
      mode,
      replaceColor: hexToRgbTuple(replaceHex),
    })
    ctx.putImageData(processed, 0, 0)
  }, [image, targetHex, replaceHex, tolerance, feather, contiguous, seeds, mode])

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const srcData = sourceDataRef.current
    if (!canvas || !image || !srcData) return
    const rect = canvas.getBoundingClientRect()
    const x = Math.max(
      0,
      Math.min(image.width - 1, Math.round(((e.clientX - rect.left) * image.width) / Math.max(1, rect.width))),
    )
    const y = Math.max(
      0,
      Math.min(image.height - 1, Math.round(((e.clientY - rect.top) * image.height) / Math.max(1, rect.height))),
    )
    const idx = (y * image.width + x) * 4
    const pickedHex = rgbTupleToHex(srcData.data[idx], srcData.data[idx + 1], srcData.data[idx + 2])
    setTargetHex(pickedHex)
    setSeeds((prev) => [...prev, { x, y }])
  }

  const handleAutoCorners = () => {
    if (!image || !sourceDataRef.current) return
    const d = sourceDataRef.current.data
    setTargetHex(rgbTupleToHex(d[0], d[1], d[2]))
    setSeeds([
      { x: 0, y: 0 },
      { x: image.width - 1, y: 0 },
      { x: 0, y: image.height - 1 },
      { x: image.width - 1, y: image.height - 1 },
    ])
  }

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, 'image/png', 1)
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${baseName}-cutout.png`)
  }

  return (
    <div className="space-y-4">
      {image && (
        <ImageDropzone
          onFiles={handleFiles}
          sampleVariant="emblem"
          compact
          currentImage={image}
          onClear={() => {
            revokeLoadedImage(image)
            setImage(null)
            sourceDataRef.current = null
            setSeeds([])
          }}
        />
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.actionLabel}>
                <ToolSelect
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'transparent' | 'replace')}
                >
                  <option value="transparent">{copy.actionTransparent}</option>
                  <option value="replace">{copy.actionReplace}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.matchModeLabel}>
                <ToolSelect
                  value={contiguous ? 'contiguous' : 'global'}
                  onChange={(e) => setContiguous(e.target.value === 'contiguous')}
                >
                  <option value="contiguous">{copy.modeContiguous}</option>
                  <option value="global">{copy.modeGlobal}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.targetColorLabel}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={targetHex}
                    onChange={(e) => setTargetHex(e.target.value)}
                    className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {targetHex.toUpperCase()}
                  </span>
                </div>
              </ToolField>

              {mode === 'replace' && (
                <ToolField label={copy.replaceColorLabel}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={replaceHex}
                      onChange={(e) => setReplaceHex(e.target.value)}
                      className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                    <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                      {replaceHex.toUpperCase()}
                    </span>
                  </div>
                </ToolField>
              )}

              <ToolField label={copy.toleranceLabel(tolerance)}>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.featherLabel(feather)}>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <div className="flex flex-wrap gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleAutoCorners}
                  disabled={!image}
                >
                  <Pipette className="h-3.5 w-3.5" />
                  <span>{copy.autoCorners}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSeeds([])}
                  disabled={!image || seeds.length === 0}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.clearSeeds}</span>
                </ToolButton>
              </div>

              <ToolButton
                variant="primary"
                className="w-full"
                onClick={handleDownload}
                disabled={!image}
              >
                <Download className="h-4 w-4" />
                <span>{copy.download}</span>
              </ToolButton>
            </div>
          </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={
              image && (
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {copy.seedsLabel(seeds.length)}
                </span>
              )
            }
          >
            {image ? (
              <>
                <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.stageHint}</p>
                <CheckerboardStage className="min-h-[340px]">
                  <canvas
                    ref={canvasRef}
                    onClick={handleCanvasClick}
                    className="max-h-[600px] max-w-full cursor-crosshair shadow-sm"
                  />
                </CheckerboardStage>
              </>
            ) : (
              <ImageDropzone onFiles={handleFiles} sampleVariant="emblem" />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
