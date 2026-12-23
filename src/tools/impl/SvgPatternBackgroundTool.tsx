import {
  Download,
  Grid2x2,
  Shuffle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'

type PatternId =
  | 'dots'
  | 'grid'
  | 'diagonal'
  | 'checker'
  | 'plus'
  | 'hex'
  | 'isometric'
  | 'waves'
  | 'seigaiha'

interface PatternMeta {
  id: PatternId
  label: Record<LocaleId, string>
}

const PATTERNS: PatternMeta[] = [
  { id: 'dots', label: { en: 'Polka Dots', 'zh-CN': '波尔卡圆点', ja: 'ドット' } },
  { id: 'grid', label: { en: 'Graph Grid', 'zh-CN': '方格坐标网', ja: '方眼グリッド' } },
  { id: 'diagonal', label: { en: 'Diagonal Hatch', 'zh-CN': '45° 斜线排线', ja: '斜めハッチ' } },
  { id: 'checker', label: { en: 'Checkerboard', 'zh-CN': '棋盘格', ja: '市松模様' } },
  { id: 'plus', label: { en: 'Swiss Plus', 'zh-CN': '十字星纹', ja: 'クロスプラス' } },
  { id: 'hex', label: { en: 'Honeycomb Hex', 'zh-CN': '蜂窝六边形', ja: 'ハニカム六角' } },
  { id: 'isometric', label: { en: 'Isometric Cubes', 'zh-CN': '等距立方体', ja: '等角キューブ' } },
  { id: 'waves', label: { en: 'Sine Waves', 'zh-CN': '柔和波浪', ja: 'ウェーブ' } },
  { id: 'seigaiha', label: { en: 'Seigaiha Arcs', 'zh-CN': '青海波同心弧', ja: '青海波' } },
]

function buildPatternSvg(
  id: PatternId,
  size: number,
  strokeWidth: number,
  fg: string,
  opacity: number,
  rotate: number,
  canvasSize?: { width: number; height: number },
): { svg: string; width: number; height: number } {
  const s = Math.max(8, size)
  const sw = strokeWidth
  const op = opacity.toFixed(2)
  const rotAttr = rotate !== 0 ? ` patternTransform="rotate(${rotate})"` : ''

  let w = s
  let h = s
  let inner = ''

  if (id === 'dots') {
    const r = Math.max(1, sw * 1.1)
    inner = `<circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="${fg}" fill-opacity="${op}"/>`
  } else if (id === 'grid') {
    inner = `<path d="M ${s} 0 L 0 0 0 ${s}" fill="none" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  } else if (id === 'diagonal') {
    inner = `<path d="M -${s / 4} ${s / 4} L ${s / 4} -${s / 4} M 0 ${s} L ${s} 0 M ${(3 * s) / 4} ${(5 * s) / 4} L ${(5 * s) / 4} ${(3 * s) / 4}" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  } else if (id === 'checker') {
    const half = s / 2
    inner = `<rect x="0" y="0" width="${half}" height="${half}" fill="${fg}" fill-opacity="${op}"/><rect x="${half}" y="${half}" width="${half}" height="${half}" fill="${fg}" fill-opacity="${op}"/>`
  } else if (id === 'plus') {
    const c = s / 2
    const arm = Math.max(2.5, s * 0.18)
    inner = `<path d="M ${c - arm} ${c} H ${c + arm} M ${c} ${c - arm} V ${c + arm}" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}" stroke-linecap="round"/>`
  } else if (id === 'hex') {
    w = Math.round(s * 1.5)
    const r = s * 0.5
    h = Math.round(r * Math.sqrt(3))
    const dy = h / 2
    inner = `<path d="M 0 ${dy} L ${r * 0.5} 0 H ${r * 1.5} L ${r * 2} ${dy} L ${r * 1.5} ${h} H ${r * 0.5} Z M ${r * 2} ${dy} H ${w}" fill="none" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  } else if (id === 'isometric') {
    w = s
    h = Math.round(s * 1.155)
    const hw = w / 2
    const qh = h / 4
    inner = `<path d="M ${hw} 0 L ${w} ${qh} L ${w} ${qh * 3} L ${hw} ${h} L 0 ${qh * 3} L 0 ${qh} Z M ${hw} 0 V ${qh * 2} M ${hw} ${qh * 2} L ${w} ${qh * 3} M ${hw} ${qh * 2} L 0 ${qh * 3}" fill="none" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  } else if (id === 'waves') {
    h = Math.round(s * 0.6)
    const mid = h / 2
    inner = `<path d="M 0 ${mid} Q ${s * 0.25} ${mid - h * 0.35} ${s * 0.5} ${mid} T ${s} ${mid}" fill="none" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  } else if (id === 'seigaiha') {
    h = Math.round(s * 0.5)
    w = h * 2
    const R = h
    const fmt = (n: number) => Number(n.toFixed(2))
    const rings = [1, 0.68, 0.36]
    const arcParts: string[] = []
    const addFanArc = (cx: number, cy: number, rho: number) => {
      const r = rho * R
      const k = rho * rho + 0.25
      const disc = 16 * k * k - 20 * (k * k - rho * rho)
      const dx = ((4 * k + Math.sqrt(Math.max(0, disc))) / 10) * R
      const dy = (k - 2 * (dx / R)) * R
      arcParts.push(
        `M ${fmt(cx - dx)} ${fmt(cy + dy)} A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(cx + dx)} ${fmt(cy + dy)}`,
      )
    }
    const fans: Array<[number, number, number[]]> = [
      [R, 0.5 * R, rings],
      [0, R, rings],
      [w, R, rings],
      [R, 1.5 * R, rings],
      [0, 2 * R, [1]],
      [w, 2 * R, [1]],
    ]
    for (const [cx, cy, rhos] of fans) {
      for (const rho of rhos) addFanArc(cx, cy, rho)
    }
    inner = `<path d="${arcParts.join(' ')}" fill="none" stroke="${fg}" stroke-opacity="${op}" stroke-width="${sw}"/>`
  }

  const rootAttrs = canvasSize
    ? `width="${canvasSize.width}" height="${canvasSize.height}" viewBox="0 0 ${canvasSize.width} ${canvasSize.height}"`
    : rotate !== 0
      ? 'width="100%" height="100%"'
      : `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"`

  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" ${rootAttrs}><defs><pattern id="pt-pat" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${rotAttr}>${inner}</pattern></defs><rect width="100%" height="100%" fill="url(#pt-pat)"/></svg>`
  return { svg: tileSvg, width: w, height: h }
}

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)
    .replace(/%20/g, ' ')
    .replace(/%3D/g, '=')
    .replace(/%3A/g, ':')
    .replace(/%2F/g, '/')}`
}

const COLOR_PRESETS = [
  { bg: '#0B0B0C', fg: '#F5326F' },
  { bg: '#F8F6F0', fg: '#181816' },
  { bg: '#0F172A', fg: '#38BDF8' },
  { bg: '#FAF5FF', fg: '#7C3AED' },
  { bg: '#ECFDF5', fg: '#059669' },
  { bg: '#18181B', fg: '#EAB308' },
]

const COPY: Record<
  LocaleId,
  {
    patternsTitle: string
    controlsTitle: string
    previewTitle: string
    codeTitle: string
    sizeLabel: string
    strokeLabel: string
    opacityLabel: string
    rotateLabel: string
    fgLabel: string
    bgLabel: string
    randomizeBtn: string
    downloadSvg: string
    downloadPng: string
    tabCss: string
    tabSvg: string
    statTile: string
    statBytes: string
    statRotation: string
    statOpacity: string
  }
> = {
  en: {
    patternsTitle: 'Geometric Pattern Library',
    controlsTitle: 'Scale, Stroke & Palette',
    previewTitle: 'Seamless Tile Preview',
    codeTitle: 'Export CSS Data URI / Raw SVG',
    sizeLabel: 'Tile Scale (px)',
    strokeLabel: 'Stroke / Dot Weight',
    opacityLabel: 'Pattern Opacity',
    rotateLabel: 'Angle (°)',
    fgLabel: 'Ink / Stroke',
    bgLabel: 'Canvas Fill',
    randomizeBtn: 'Randomize',
    downloadSvg: 'Download SVG',
    downloadPng: 'Export PNG',
    tabCss: 'CSS Background',
    tabSvg: 'Raw SVG',
    statTile: 'Tile Unit',
    statBytes: 'URI Size',
    statRotation: 'Angle',
    statOpacity: 'Opacity',
  },
  'zh-CN': {
    patternsTitle: '几何无缝底纹库（9 种）',
    controlsTitle: '尺寸、线宽、旋转与配色',
    previewTitle: '无缝平铺实时画布',
    codeTitle: '导出 CSS Data URI 与原始 SVG',
    sizeLabel: '单元尺寸（px）',
    strokeLabel: '线宽 / 点径',
    opacityLabel: '纹理不透明度',
    rotateLabel: '旋转角度（°）',
    fgLabel: '纹理前景色',
    bgLabel: '底色背景',
    randomizeBtn: '随机灵感',
    downloadSvg: '下载 SVG',
    downloadPng: '导出高清 PNG',
    tabCss: 'CSS 代码',
    tabSvg: '原始 SVG',
    statTile: '平铺单元',
    statBytes: '代码体积',
    statRotation: '旋转角',
    statOpacity: '不透明度',
  },
  ja: {
    patternsTitle: 'シームレス幾何学パターン（9種）',
    controlsTitle: 'サイズ・線幅・配色設定',
    previewTitle: 'リアルタイムタイルプレビュー',
    codeTitle: 'CSS Data URI / SVG コード出力',
    sizeLabel: 'タイルサイズ (px)',
    strokeLabel: '線幅 / ドット径',
    opacityLabel: '不透明度',
    rotateLabel: '回転角度 (°)',
    fgLabel: 'パターン色',
    bgLabel: '背景色',
    randomizeBtn: 'ランダム',
    downloadSvg: 'SVG 保存',
    downloadPng: 'PNG 書き出し',
    tabCss: 'CSS 背景',
    tabSvg: 'SVG ソース',
    statTile: 'タイル寸法',
    statBytes: 'URI サイズ',
    statRotation: '角度',
    statOpacity: '不透明度',
  },
}

export function SvgPatternBackgroundTool() {
  const copy = useLocalizedCopy(COPY)
  const locale: LocaleId = copy === COPY['zh-CN'] ? 'zh-CN' : copy === COPY.ja ? 'ja' : 'en'

  const [patternId, setPatternId] = useState<PatternId>('seigaiha')
  const [size, setSize] = useState(36)
  const [strokeWidth, setStrokeWidth] = useState(1.5)
  const [opacity, setOpacity] = useState(0.32)
  const [rotate, setRotate] = useState(0)
  const [fgColor, setFgColor] = useState('#F5326F')
  const [bgColor, setBgColor] = useState('#121214')
  const [codeTab, setCodeTab] = useState<'css' | 'svg'>('css')

  const { svg, width, height } = useMemo(
    () => buildPatternSvg(patternId, size, strokeWidth, fgColor, opacity, rotate),
    [patternId, size, strokeWidth, fgColor, opacity, rotate],
  )

  const dataUri = useMemo(() => encodeSvgDataUri(svg), [svg])

  const cssSnippet = useMemo(
    () =>
      rotate === 0
        ? `background-color: ${bgColor};\nbackground-image: url("${dataUri}");\nbackground-repeat: repeat;`
        : `background-color: ${bgColor};\nbackground-image: url("${dataUri}");\nbackground-repeat: no-repeat;\nbackground-size: 100% 100%;`,
    [bgColor, dataUri, rotate],
  )

  const handleRandomize = () => {
    const p = PATTERNS[Math.floor(Math.random() * PATTERNS.length)]
    const c = COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)]
    setPatternId(p.id)
    setBgColor(c.bg)
    setFgColor(c.fg)
    setSize(20 + Math.floor(Math.random() * 20) * 2)
    setStrokeWidth(Number((1 + Math.random() * 2).toFixed(1)))
    setOpacity(Number((0.18 + Math.random() * 0.45).toFixed(2)))
    setRotate([0, 0, 15, 30, 45][Math.floor(Math.random() * 5)])
  }

  const handleDownloadSvg = () => {
    const standalone = svg.replace(
      '<rect width="100%" height="100%" fill="url(#pt-pat)"/>',
      `<rect width="100%" height="100%" fill="${bgColor}"/><rect width="100%" height="100%" fill="url(#pt-pat)"/>`,
    )
    downloadBlob(
      new Blob([standalone], { type: 'image/svg+xml;charset=utf-8' }),
      `panetool-pattern-${patternId}.svg`,
    )
  }

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 800
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const exportSvg = buildPatternSvg(patternId, size, strokeWidth, fgColor, opacity, rotate, {
      width: canvas.width,
      height: canvas.height,
    }).svg
    const img = new Image()
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, `panetool-pattern-${patternId}-1200x800.png`)
      }, 'image/png')
    }
    img.src = encodeSvgDataUri(exportSvg)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTile} value={`${width}×${height}px`} />
        <StatTile label={copy.statBytes} value={`${dataUri.length} B`} />
        <StatTile label={copy.statRotation} value={`${rotate}°`} />
        <StatTile label={copy.statOpacity} value={`${Math.round(opacity * 100)}%`} />
      </div>

      <ToolPanel
        title={copy.previewTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={handleRandomize}>
              <Shuffle className="h-3.5 w-3.5" />
              {copy.randomizeBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleDownloadSvg}>
              <Download className="h-3.5 w-3.5" />
              {copy.downloadSvg}
            </ToolButton>
            <ToolButton size="sm" variant="primary" onClick={handleDownloadPng}>
              <Download className="h-3.5 w-3.5" />
              {copy.downloadPng}
            </ToolButton>
          </div>
        }
      >
        <div
          style={{
            backgroundColor: bgColor,
            backgroundImage: `url("${dataUri}")`,
            backgroundRepeat: rotate === 0 ? 'repeat' : 'no-repeat',
            ...(rotate !== 0 ? { backgroundSize: '100% 100%' } : {}),
          }}
          className="h-56 w-full rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] sm:h-64"
        />
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel title={copy.patternsTitle}>
          <div className="grid grid-cols-3 gap-2">
            {PATTERNS.map((p) => (
              <ToolButton
                key={p.id}
                size="sm"
                variant={patternId === p.id ? 'primary' : 'secondary'}
                onClick={() => setPatternId(p.id)}
                className="justify-start"
              >
                <Grid2x2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{p.label[locale]}</span>
              </ToolButton>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
            {COLOR_PRESETS.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setBgColor(c.bg)
                  setFgColor(c.fg)
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[var(--pt-border)] px-2"
                style={{ backgroundColor: c.bg }}
                title={`${c.bg} / ${c.fg}`}
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.fg }} />
              </button>
            ))}
          </div>
        </ToolPanel>

        <ToolPanel title={copy.controlsTitle}>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <ToolField label={copy.sizeLabel} hint={`${size}px`}>
              <input
                type="range"
                min={12}
                max={96}
                step={2}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
            <ToolField label={copy.strokeLabel} hint={`${strokeWidth}px`}>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.25}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
            <ToolField label={copy.opacityLabel} hint={`${Math.round(opacity * 100)}%`}>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
            <ToolField label={copy.rotateLabel} hint={`${rotate}°`}>
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={rotate}
                onChange={(e) => setRotate(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={copy.fgLabel}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                />
                <span className="pt-mono text-xs">{fgColor}</span>
              </div>
            </ToolField>
            <ToolField label={copy.bgLabel}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                />
                <span className="pt-mono text-xs">{bgColor}</span>
              </div>
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.codeTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={codeTab === 'css' ? 'primary' : 'ghost'}
              onClick={() => setCodeTab('css')}
            >
              {copy.tabCss}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={codeTab === 'svg' ? 'primary' : 'ghost'}
              onClick={() => setCodeTab('svg')}
            >
              {copy.tabSvg}
            </ToolButton>
            <CopyButton value={codeTab === 'css' ? cssSnippet : svg} />
          </div>
        }
      >
        <CodeOutput
          value={codeTab === 'css' ? cssSnippet : svg}
          copyable={false}
          className="max-h-56 overflow-auto"
        />
      </ToolPanel>
    </div>
  )
}
