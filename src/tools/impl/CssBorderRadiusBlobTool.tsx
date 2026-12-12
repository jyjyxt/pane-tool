import { Download, Shuffle, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'border-radius' | 'svg-blob'

interface RadiusState {
  top: number // 0..100 (tl-x = top, tr-x = 100 - top)
  bottom: number // 0..100 (bl-x = bottom, br-x = 100 - bottom)
  left: number // 0..100 (tl-y = left, bl-y = 100 - left)
  right: number // 0..100 (tr-y = right, br-y = 100 - right)
  // Full 8-point override toggle
  fullControl: boolean
  tlx: number
  trx: number
  brx: number
  blx: number
  tly: number
  trY: number
  bry: number
  bly: number
}

const RADIUS_PRESETS: Array<{ name: string; vals: [number, number, number, number, number, number, number, number] }> = [
  { name: 'Pebble', vals: [38, 62, 63, 37, 41, 44, 56, 59] },
  { name: 'Liquid Drop', vals: [66, 34, 48, 52, 30, 56, 44, 70] },
  { name: 'Soft Leaf', vals: [74, 26, 70, 30, 30, 68, 32, 70] },
  { name: 'Squircle+', vals: [24, 76, 26, 74, 72, 28, 72, 28] },
  { name: 'Cloud Pill', vals: [47, 53, 39, 61, 58, 43, 57, 42] },
]

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Generates a closed, smooth Catmull-Rom cubic Bezier SVG path around (cx, cy).
 */
function buildOrganicBlobPath(
  pointsCount: number,
  contrast: number,
  seed: number,
  cx = 200,
  cy = 200,
  baseRadius = 148,
): string {
  const rand = mulberry32(seed)
  const pts: Array<{ x: number; y: number }> = []
  const step = (Math.PI * 2) / pointsCount
  const spread = Math.max(0.04, Math.min(0.48, contrast / 100))

  for (let i = 0; i < pointsCount; i++) {
    const angle = i * step + (rand() - 0.5) * step * 0.25
    const r = baseRadius * (1 - spread + rand() * spread * 1.45)
    pts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    })
  }

  const n = pts.length
  const p = (i: number) => pts[((i % n) + n) % n]
  const tension = 0.2

  let d = `M ${p(0).x.toFixed(1)} ${p(0).y.toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p0 = p(i - 1)
    const p1 = p(i)
    const p2 = p(i + 1)
    const p3 = p(i + 2)
    const cp1x = p1.x + (p2.x - p0.x) * tension
    const cp1y = p1.y + (p2.y - p0.y) * tension
    const cp2x = p2.x - (p3.x - p1.x) * tension
    const cp2y = p2.y - (p3.y - p1.y) * tension
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return `${d} Z`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const COPY: Record<
  LocaleId,
  {
    modeRadius: string
    modeBlob: string
    previewTitle: string
    controlsTitle: string
    randomize: string
    presetsLabel: string
    full8Label: string
    edgeTop: string
    edgeBottom: string
    edgeLeft: string
    edgeRight: string
    boxSizeLabel: string
    colorStart: string
    colorEnd: string
    useGradient: string
    blobPoints: string
    blobContrast: string
    blobSeed: string
    layeredBlob: string
    cssOutputTitle: string
    svgOutputTitle: string
    cssBgUriLabel: string
    downloadSvg: string
    downloadPng: string
  }
> = {
  en: {
    modeRadius: '8-Point CSS Border-Radius',
    modeBlob: 'Organic SVG Blob Studio',
    previewTitle: 'Live Shape Preview',
    controlsTitle: 'Shape Geometry & Styling',
    randomize: 'Randomize',
    presetsLabel: 'Organic Presets',
    full8Label: 'Independent 8-Corner Sliders',
    edgeTop: 'Top Edge Split',
    edgeBottom: 'Bottom Edge Split',
    edgeLeft: 'Left Edge Split',
    edgeRight: 'Right Edge Split',
    boxSizeLabel: 'Preview Aspect',
    colorStart: 'Primary Color',
    colorEnd: 'Gradient End',
    useGradient: 'Linear Gradient Fill',
    blobPoints: 'Complexity (Vertices)',
    blobContrast: 'Organic Irregularity',
    blobSeed: 'Deterministic Seed',
    layeredBlob: 'Dual Layered Shadow Blob',
    cssOutputTitle: 'CSS Border-Radius Snippet',
    svgOutputTitle: 'Clean Vector SVG Markup',
    cssBgUriLabel: 'CSS background-image Data URI',
    downloadSvg: 'Download SVG',
    downloadPng: 'Download PNG (800px)',
  },
  'zh-CN': {
    modeRadius: '8 点 CSS 不规则圆角',
    modeBlob: '有机 SVG Blob 图形',
    previewTitle: '实时形状预览',
    controlsTitle: '形态几何与配色控制',
    randomize: '随机灵感',
    presetsLabel: '常用有机预设',
    full8Label: '开启 8 角独立微调',
    edgeTop: '顶边分割点',
    edgeBottom: '底边分割点',
    edgeLeft: '左边分割点',
    edgeRight: '右边分割点',
    boxSizeLabel: '预览容器尺寸',
    colorStart: '主色',
    colorEnd: '渐变尾色',
    useGradient: '线性渐变填充',
    blobPoints: '曲线节点数 (复杂度)',
    blobContrast: '有机不规则度',
    blobSeed: '随机种子 (Seed)',
    layeredBlob: '双层半透明叠加效果',
    cssOutputTitle: 'CSS border-radius 代码',
    svgOutputTitle: '精简 SVG 矢量源码',
    cssBgUriLabel: 'CSS background-image 编码',
    downloadSvg: '下载 SVG',
    downloadPng: '下载高清 PNG (800px)',
  },
  ja: {
    modeRadius: '8点 CSS Border-Radius',
    modeBlob: '有機 SVG Blob 生成',
    previewTitle: 'リアルタイムプレビュー',
    controlsTitle: '形状・カラー設定',
    randomize: 'ランダム生成',
    presetsLabel: '定番プリセット',
    full8Label: '8方向を個別に調整',
    edgeTop: '上辺の分割位置',
    edgeBottom: '下辺の分割位置',
    edgeLeft: '左辺の分割位置',
    edgeRight: '右辺の分割位置',
    boxSizeLabel: 'プレビュー比率',
    colorStart: 'ベース色',
    colorEnd: 'グラデーション終端',
    useGradient: 'グラデーション塗り',
    blobPoints: '頂点数（複雑さ）',
    blobContrast: 'ゆがみ・有機度',
    blobSeed: 'シード値 (Seed)',
    layeredBlob: '2層レイヤー演出',
    cssOutputTitle: 'CSS border-radius コード',
    svgOutputTitle: 'SVG ベクターコード',
    cssBgUriLabel: 'CSS background-image Data URI',
    downloadSvg: 'SVG を保存',
    downloadPng: 'PNG を保存 (800px)',
  },
}

export function CssBorderRadiusBlobTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<Mode>('border-radius')

  const [radius, setRadius] = useState<RadiusState>({
    top: 38,
    bottom: 63,
    left: 41,
    right: 44,
    fullControl: false,
    tlx: 38,
    trx: 62,
    brx: 63,
    blx: 37,
    tly: 41,
    trY: 44,
    bry: 56,
    bly: 59,
  })

  const [color1, setColor1] = useState('#f5326f')
  const [color2, setColor2] = useState('#8457ea')
  const [useGradient, setUseGradient] = useState(true)

  // SVG Blob controls
  const [points, setPoints] = useState(7)
  const [contrast, setContrast] = useState(32)
  const [seed, setSeed] = useState(42)
  const [layered, setLayered] = useState(true)

  const resolvedCorners = useMemo(() => {
    if (radius.fullControl) {
      return {
        tlx: radius.tlx,
        trx: radius.trx,
        brx: radius.brx,
        blx: radius.blx,
        tly: radius.tly,
        trY: radius.trY,
        bry: radius.bry,
        bly: radius.bly,
      }
    }
    return {
      tlx: radius.top,
      trx: 100 - radius.top,
      brx: 100 - radius.bottom,
      blx: radius.bottom,
      tly: radius.left,
      trY: radius.right,
      bry: 100 - radius.right,
      bly: 100 - radius.left,
    }
  }, [radius])

  const borderRadiusValue = `${resolvedCorners.tlx}% ${resolvedCorners.trx}% ${resolvedCorners.brx}% ${resolvedCorners.blx}% / ${resolvedCorners.tly}% ${resolvedCorners.trY}% ${resolvedCorners.bry}% ${resolvedCorners.bly}%`

  const cssFill = useGradient ? `linear-gradient(135deg, ${color1}, ${color2})` : color1

  const cssSnippet = `.organic-shape {\n  width: 280px;\n  height: 280px;\n  border-radius: ${borderRadiusValue};\n  background: ${cssFill};\n}`

  const blobPrimaryPath = useMemo(
    () => buildOrganicBlobPath(points, contrast, seed, 200, 200, 146),
    [points, contrast, seed],
  )
  const blobBackPath = useMemo(
    () => buildOrganicBlobPath(points, Math.min(45, contrast + 6), seed + 17, 204, 204, 156),
    [points, contrast, seed],
  )

  const svgMarkup = useMemo(() => {
    const gradDef = useGradient
      ? `  <defs>\n    <linearGradient id="blobGrad" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="${color1}" />\n      <stop offset="100%" stop-color="${color2}" />\n    </linearGradient>\n  </defs>\n`
      : ''
    const fillAttr = useGradient ? 'url(#blobGrad)' : color1
    const backLayer = layered
      ? `  <path d="${blobBackPath}" fill="${fillAttr}" opacity="0.28" />\n`
      : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">\n${gradDef}${backLayer}  <path d="${blobPrimaryPath}" fill="${fillAttr}" />\n</svg>`
  }, [blobPrimaryPath, blobBackPath, color1, color2, useGradient, layered])

  const cssBgDataUri = useMemo(
    () =>
      `background-image: url("data:image/svg+xml,${encodeURIComponent(svgMarkup.replace(/\n\s*/g, ' '))}");\nbackground-size: contain;\nbackground-repeat: no-repeat;`,
    [svgMarkup],
  )

  const randomizeShape = () => {
    if (mode === 'border-radius') {
      const r = () => Math.round(18 + Math.random() * 64)
      const top = r()
      const bottom = r()
      const left = r()
      const right = r()
      setRadius((prev) => ({
        ...prev,
        top,
        bottom,
        left,
        right,
        tlx: top,
        trx: 100 - top,
        brx: 100 - bottom,
        blx: bottom,
        tly: left,
        trY: right,
        bry: 100 - right,
        bly: 100 - left,
      }))
    } else {
      setSeed(Math.floor(Math.random() * 9999) + 1)
    }
  }

  const handleDownloadSvg = () => {
    downloadBlob(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }), `blob-seed-${seed}.svg`)
  }

  const handleDownloadPng = () => {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 800
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(img, 0, 0, 800, 800)
        canvas.toBlob((png) => {
          if (png) downloadBlob(png, `blob-seed-${seed}-800px.png`)
        }, 'image/png')
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <ToolButton
            variant={mode === 'border-radius' ? 'primary' : 'secondary'}
            onClick={() => setMode('border-radius')}
          >
            {copy.modeRadius}
          </ToolButton>
          <ToolButton
            variant={mode === 'svg-blob' ? 'primary' : 'secondary'}
            onClick={() => setMode('svg-blob')}
          >
            {copy.modeBlob}
          </ToolButton>
        </div>

        <ToolButton variant="secondary" size="sm" onClick={randomizeShape}>
          <Shuffle className="h-3.5 w-3.5" />
          {copy.randomize}
        </ToolButton>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <ToolPanel
          title={copy.previewTitle}
          actions={
            mode === 'svg-blob' ? (
              <div className="flex gap-1.5">
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadSvg}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadSvg}
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadPng}>
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </ToolButton>
              </div>
            ) : (
              <CopyButton value={`border-radius: ${borderRadiusValue};`} />
            )
          }
        >
          <div className="flex min-h-[320px] items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-6">
            {mode === 'border-radius' ? (
              <div className="relative h-60 w-60 border border-dashed border-[var(--pt-border-strong)]">
                <div
                  className="h-full w-full shadow-lg transition-[border-radius] duration-150"
                  style={{
                    borderRadius: borderRadiusValue,
                    background: cssFill,
                  }}
                />
                {/* Visual indicator pips on 4 edges */}
                {!radius.fullControl && (
                  <>
                    <div
                      className="pointer-events-none absolute -top-1.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white bg-[var(--pt-accent)] shadow"
                      style={{ left: `${radius.top}%` }}
                    />
                    <div
                      className="pointer-events-none absolute -bottom-1.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white bg-[var(--pt-accent)] shadow"
                      style={{ left: `${radius.bottom}%` }}
                    />
                    <div
                      className="pointer-events-none absolute -left-1.5 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--pt-accent-2)] shadow"
                      style={{ top: `${radius.left}%` }}
                    />
                    <div
                      className="pointer-events-none absolute -right-1.5 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--pt-accent-2)] shadow"
                      style={{ top: `${radius.right}%` }}
                    />
                  </>
                )}
              </div>
            ) : (
              <svg viewBox="0 0 400 400" className="h-64 w-64 drop-shadow-md">
                {useGradient && (
                  <defs>
                    <linearGradient id="previewBlobGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={color1} />
                      <stop offset="100%" stopColor={color2} />
                    </linearGradient>
                  </defs>
                )}
                {layered && (
                  <path
                    d={blobBackPath}
                    fill={useGradient ? 'url(#previewBlobGrad)' : color1}
                    opacity={0.28}
                  />
                )}
                <path
                  d={blobPrimaryPath}
                  fill={useGradient ? 'url(#previewBlobGrad)' : color1}
                />
              </svg>
            )}
          </div>
        </ToolPanel>

        <ToolPanel title={copy.controlsTitle}>
          <div className="space-y-4">
            {mode === 'border-radius' ? (
              <>
                <ToolField label={copy.presetsLabel}>
                  <div className="flex flex-wrap gap-1.5">
                    {RADIUS_PRESETS.map((p) => (
                      <ToolButton
                        key={p.name}
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setRadius((prev) => ({
                            ...prev,
                            top: p.vals[0],
                            bottom: p.vals[3],
                            left: p.vals[4],
                            right: p.vals[5],
                            tlx: p.vals[0],
                            trx: p.vals[1],
                            brx: p.vals[2],
                            blx: p.vals[3],
                            tly: p.vals[4],
                            trY: p.vals[5],
                            bry: p.vals[6],
                            bly: p.vals[7],
                          }))
                        }
                      >
                        <Sparkles className="h-3 w-3" />
                        {p.name}
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolToggle
                  checked={radius.fullControl}
                  onChange={(v) => setRadius((prev) => ({ ...prev, fullControl: v }))}
                  label={copy.full8Label}
                />

                {!radius.fullControl ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ['top', copy.edgeTop],
                        ['bottom', copy.edgeBottom],
                        ['left', copy.edgeLeft],
                        ['right', copy.edgeRight],
                      ] as const
                    ).map(([key, label]) => (
                      <ToolField key={key} label={`${label}: ${radius[key]}%`}>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={radius[key]}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            setRadius((prev) => ({
                              ...prev,
                              [key]: val,
                              ...(key === 'top' ? { tlx: val, trx: 100 - val } : {}),
                              ...(key === 'bottom' ? { blx: val, brx: 100 - val } : {}),
                              ...(key === 'left' ? { tly: val, bly: 100 - val } : {}),
                              ...(key === 'right' ? { trY: val, bry: 100 - val } : {}),
                            }))
                          }}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {(
                      [
                        ['tlx', 'TL-X'],
                        ['trx', 'TR-X'],
                        ['brx', 'BR-X'],
                        ['blx', 'BL-X'],
                        ['tly', 'TL-Y'],
                        ['trY', 'TR-Y'],
                        ['bry', 'BR-Y'],
                        ['bly', 'BL-Y'],
                      ] as const
                    ).map(([key, label]) => (
                      <ToolField key={key} label={`${label}: ${radius[key]}%`}>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={radius[key]}
                          onChange={(e) =>
                            setRadius((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                          }
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <ToolField label={`${copy.blobPoints}: ${points}`}>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.blobContrast}: ${contrast}%`}>
                  <input
                    type="range"
                    min={6}
                    max={46}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolField label={`${copy.blobSeed}: #${seed}`}>
                  <input
                    type="range"
                    min={1}
                    max={500}
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
                <ToolToggle checked={layered} onChange={setLayered} label={copy.layeredBlob} />
              </div>
            )}

            <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={useGradient}
                onChange={setUseGradient}
                label={copy.useGradient}
              />
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
                  <span>{copy.colorStart}</span>
                  <input
                    type="color"
                    value={color1}
                    onChange={(e) => setColor1(e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                  />
                </label>
                {useGradient && (
                  <label className="flex items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
                    <span>{copy.colorEnd}</span>
                    <input
                      type="color"
                      value={color2}
                      onChange={(e) => setColor2(e.target.value)}
                      className="h-7 w-10 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>

      {mode === 'border-radius' ? (
        <ToolPanel title={copy.cssOutputTitle} actions={<CopyButton value={cssSnippet} />}>
          <CodeOutput value={cssSnippet} />
        </ToolPanel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolPanel title={copy.svgOutputTitle} actions={<CopyButton value={svgMarkup} />}>
            <CodeOutput value={svgMarkup} className="max-h-[220px]" />
          </ToolPanel>
          <ToolPanel title={copy.cssBgUriLabel} actions={<CopyButton value={cssBgDataUri} />}>
            <CodeOutput value={cssBgDataUri} className="max-h-[220px]" />
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
