import { FlipHorizontal, FlipVertical, Maximize2, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface PathCommand {
  cmd: string
  args: number[]
}

interface AbsCommand {
  index: number
  cmd: string // uppercase: M, L, H, V, C, S, Q, T, A, Z
  args: number[]
  startX: number
  startY: number
  endX: number
  endY: number
  controls: Array<{ x: number; y: number; fromX: number; fromY: number }>
}

const PARAM_COUNTS: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
}

function parsePathData(d: string): PathCommand[] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)
  if (!tokens) return []

  const commands: PathCommand[] = []
  let i = 0
  let currentCmd = ''

  while (i < tokens.length) {
    const tok = tokens[i]
    if (/^[a-zA-Z]$/.test(tok)) {
      currentCmd = tok
      i++
      const upper = currentCmd.toUpperCase()
      if (upper === 'Z') {
        commands.push({ cmd: currentCmd, args: [] })
        continue
      }
      const need = PARAM_COUNTS[upper]
      if (need === undefined) continue
      const args: number[] = []
      while (args.length < need && i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i])) {
        args.push(Number.parseFloat(tokens[i++]))
      }
      if (args.length === need) {
        commands.push({ cmd: currentCmd, args })
      }
      // Subsequent implicit commands: M->L, m->l
      if (currentCmd === 'M') currentCmd = 'L'
      else if (currentCmd === 'm') currentCmd = 'l'
    } else if (currentCmd) {
      const upper = currentCmd.toUpperCase()
      const need = PARAM_COUNTS[upper]
      if (!need) {
        i++
        continue
      }
      const args: number[] = []
      while (args.length < need && i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i])) {
        args.push(Number.parseFloat(tokens[i++]))
      }
      if (args.length === need) {
        commands.push({ cmd: currentCmd, args })
      }
    } else {
      i++
    }
  }
  return commands
}

function toAbsoluteCommands(raw: PathCommand[]): AbsCommand[] {
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0
  const out: AbsCommand[] = []

  raw.forEach((item, index) => {
    const rel = item.cmd === item.cmd.toLowerCase()
    const upper = item.cmd.toUpperCase()
    const a = item.args
    const startX = cx
    const startY = cy
    const controls: Array<{ x: number; y: number; fromX: number; fromY: number }> = []
    let absArgs: number[] = []

    if (upper === 'M' || upper === 'L' || upper === 'T') {
      const x = rel ? cx + a[0] : a[0]
      const y = rel ? cy + a[1] : a[1]
      absArgs = [x, y]
      cx = x
      cy = y
      if (upper === 'M') {
        sx = x
        sy = y
      }
    } else if (upper === 'H') {
      const x = rel ? cx + a[0] : a[0]
      absArgs = [x]
      cx = x
    } else if (upper === 'V') {
      const y = rel ? cy + a[0] : a[0]
      absArgs = [y]
      cy = y
    } else if (upper === 'C') {
      const x1 = rel ? cx + a[0] : a[0]
      const y1 = rel ? cy + a[1] : a[1]
      const x2 = rel ? cx + a[2] : a[2]
      const y2 = rel ? cy + a[3] : a[3]
      const x = rel ? cx + a[4] : a[4]
      const y = rel ? cy + a[5] : a[5]
      absArgs = [x1, y1, x2, y2, x, y]
      controls.push({ x: x1, y: y1, fromX: cx, fromY: cy })
      controls.push({ x: x2, y: y2, fromX: x, fromY: y })
      cx = x
      cy = y
    } else if (upper === 'S' || upper === 'Q') {
      const x1 = rel ? cx + a[0] : a[0]
      const y1 = rel ? cy + a[1] : a[1]
      const x = rel ? cx + a[2] : a[2]
      const y = rel ? cy + a[3] : a[3]
      absArgs = [x1, y1, x, y]
      controls.push({ x: x1, y: y1, fromX: upper === 'Q' ? cx : x, fromY: upper === 'Q' ? cy : y })
      cx = x
      cy = y
    } else if (upper === 'A') {
      const x = rel ? cx + a[5] : a[5]
      const y = rel ? cy + a[6] : a[6]
      absArgs = [a[0], a[1], a[2], a[3], a[4], x, y]
      cx = x
      cy = y
    } else if (upper === 'Z') {
      absArgs = []
      cx = sx
      cy = sy
    }

    out.push({
      index,
      cmd: upper,
      args: absArgs,
      startX,
      startY,
      endX: cx,
      endY: cy,
      controls,
    })
  })
  return out
}

function fmt(n: number, dec: number): string {
  const v = Number(n.toFixed(dec))
  return Object.is(v, -0) ? '0' : String(v)
}

function serializeCommands(cmds: AbsCommand[], relative: boolean, decimals: number): string {
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0

  return cmds
    .map((c) => {
      if (c.cmd === 'Z') {
        cx = sx
        cy = sy
        return relative ? 'z' : 'Z'
      }
      if (!relative) {
        cx = c.endX
        cy = c.endY
        if (c.cmd === 'M') {
          sx = cx
          sy = cy
        }
        return `${c.cmd} ${c.args.map((v) => fmt(v, decimals)).join(' ')}`
      }

      const lc = c.cmd.toLowerCase()
      let relArgs: number[] = []
      if (c.cmd === 'M' || c.cmd === 'L' || c.cmd === 'T') {
        relArgs = [c.args[0] - cx, c.args[1] - cy]
      } else if (c.cmd === 'H') {
        relArgs = [c.args[0] - cx]
      } else if (c.cmd === 'V') {
        relArgs = [c.args[0] - cy]
      } else if (c.cmd === 'C') {
        relArgs = [
          c.args[0] - cx,
          c.args[1] - cy,
          c.args[2] - cx,
          c.args[3] - cy,
          c.args[4] - cx,
          c.args[5] - cy,
        ]
      } else if (c.cmd === 'S' || c.cmd === 'Q') {
        relArgs = [c.args[0] - cx, c.args[1] - cy, c.args[2] - cx, c.args[3] - cy]
      } else if (c.cmd === 'A') {
        relArgs = [
          c.args[0],
          c.args[1],
          c.args[2],
          c.args[3],
          c.args[4],
          c.args[5] - cx,
          c.args[6] - cy,
        ]
      }
      cx = c.endX
      cy = c.endY
      if (c.cmd === 'M') {
        sx = cx
        sy = cy
      }
      return `${lc} ${relArgs.map((v) => fmt(v, decimals)).join(' ')}`
    })
    .join(' ')
}

function transformAbsCommands(
  cmds: AbsCommand[],
  tx: number,
  ty: number,
  sx: number,
  sy: number,
): AbsCommand[] {
  const mapX = (x: number) => x * sx + tx
  const mapY = (y: number) => y * sy + ty
  const flipped = sx * sy < 0

  return cmds.map((c) => {
    let args = [...c.args]
    if (c.cmd === 'M' || c.cmd === 'L' || c.cmd === 'T') {
      args = [mapX(args[0]), mapY(args[1])]
    } else if (c.cmd === 'H') {
      args = [mapX(args[0])]
    } else if (c.cmd === 'V') {
      args = [mapY(args[0])]
    } else if (c.cmd === 'C') {
      args = [
        mapX(args[0]),
        mapY(args[1]),
        mapX(args[2]),
        mapY(args[3]),
        mapX(args[4]),
        mapY(args[5]),
      ]
    } else if (c.cmd === 'S' || c.cmd === 'Q') {
      args = [mapX(args[0]), mapY(args[1]), mapX(args[2]), mapY(args[3])]
    } else if (c.cmd === 'A') {
      args = [
        Math.abs(args[0] * sx),
        Math.abs(args[1] * sy),
        args[2],
        args[3],
        flipped ? (args[4] ? 0 : 1) : args[4],
        mapX(args[5]),
        mapY(args[6]),
      ]
    }
    return {
      ...c,
      args,
      startX: mapX(c.startX),
      startY: mapY(c.startY),
      endX: mapX(c.endX),
      endY: mapY(c.endY),
      controls: c.controls.map((pt) => ({
        x: mapX(pt.x),
        y: mapY(pt.y),
        fromX: mapX(pt.fromX),
        fromY: mapY(pt.fromY),
      })),
    }
  })
}

function computeBounds(cmds: AbsCommand[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const push = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const c of cmds) {
    if (c.cmd !== 'Z') push(c.endX, c.endY)
    for (const pt of c.controls) push(pt.x, pt.y)
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 100, maxY: 100, w: 100, h: 100 }
  return {
    minX,
    minY,
    maxX,
    maxY,
    w: Math.max(1, maxX - minX),
    h: Math.max(1, maxY - minY),
  }
}

const PRESETS = [
  {
    name: 'Heart',
    d: 'M 50 85 C 50 85 12 60 12 34 C 12 19 24 10 36 10 C 44 10 48 15 50 20 C 52 15 56 10 64 10 C 76 10 88 19 88 34 C 88 60 50 85 50 85 Z',
  },
  {
    name: 'Bolt',
    d: 'M 56 6 L 16 56 L 46 56 L 40 94 L 84 42 L 54 42 Z',
  },
  {
    name: 'Cloud',
    d: 'M 26 74 H 74 C 85 74 92 66 92 56 C 92 47 85 40 76 39 C 74 24 61 14 46 14 C 31 14 19 25 18 40 C 11 42 6 49 6 57 C 6 67 15 74 26 74 Z',
  },
  {
    name: 'Wave',
    d: 'M 4 56 Q 25 18 50 52 T 96 48 L 96 92 L 4 92 Z',
  },
  {
    name: 'Badge Star',
    d: 'M 50 8 L 62 34 L 91 38 L 70 58 L 75 87 L 50 73 L 25 87 L 30 58 L 9 38 L 38 34 Z',
  },
]

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    inputEyebrow: string
    canvasTitle: string
    canvasEyebrow: string
    tableTitle: string
    tableEyebrow: string
    outputTitle: string
    outputEyebrow: string
    scaleLabel: string
    offsetXLabel: string
    offsetYLabel: string
    decimalsLabel: string
    relativeToggle: string
    showHandlesToggle: string
    showFillToggle: string
    flipH: string
    flipV: string
    normalizeBtn: string
    statCommands: string
    statBBox: string
    statBytes: string
    statSaved: string
    colIdx: string
    colCmd: string
    colArgs: string
    colEnd: string
    copyD: string
    copySvg: string
  }
> = {
  en: {
    inputTitle: 'SVG Path (d) Input & Transforms',
    inputEyebrow: 'PARSE · SCALE · TRANSLATE · ABSOLUTE ↔ RELATIVE',
    canvasTitle: 'Interactive Coordinate Grid & Control Handles',
    canvasEyebrow: 'HOVER OR CLICK COMMANDS TO HIGHLIGHT SEGMENTS',
    tableTitle: 'Command-by-Command Inspector',
    tableEyebrow: 'M / L / H / V / C / S / Q / T / A / Z',
    outputTitle: 'Transformed Path & SVG Markup',
    outputEyebrow: 'READY TO COPY',
    scaleLabel: 'Scale Factor',
    offsetXLabel: 'Translate X',
    offsetYLabel: 'Translate Y',
    decimalsLabel: 'Precision',
    relativeToggle: 'Output Relative Commands (m/l/c)',
    showHandlesToggle: 'Show Anchors & Bézier Handles',
    showFillToggle: 'Fill Shape',
    flipH: 'Flip H',
    flipV: 'Flip V',
    normalizeBtn: 'Normalize to 100×100',
    statCommands: 'Commands',
    statBBox: 'Bounding Box',
    statBytes: 'Output Length',
    statSaved: 'Size Delta',
    colIdx: '#',
    colCmd: 'Cmd',
    colArgs: 'Coordinates / Parameters',
    colEnd: 'End Point',
    copyD: 'Copy d',
    copySvg: 'Copy <svg>',
  },
  'zh-CN': {
    inputTitle: 'SVG Path 路径输入与几何变换',
    inputEyebrow: '解析 · 缩放 · 平移 · 翻转 · 绝对/相对坐标互转',
    canvasTitle: '坐标网格与贝塞尔控制柄可视化',
    canvasEyebrow: '点击下方命令表高亮对应路径段与锚点',
    tableTitle: '逐条路径命令解析表',
    tableEyebrow: '支持 M / L / H / V / C / S / Q / T / A / Z 全命令集',
    outputTitle: '转换后路径与完整 SVG 代码',
    outputEyebrow: '一键复制优化结果',
    scaleLabel: '缩放倍数',
    offsetXLabel: '水平平移 X',
    offsetYLabel: '垂直平移 Y',
    decimalsLabel: '小数精度',
    relativeToggle: '输出相对坐标命令 (m/l/c)',
    showHandlesToggle: '显示锚点与贝塞尔控制柄',
    showFillToggle: '填充闭合区域',
    flipH: '水平翻转',
    flipV: '垂直翻转',
    normalizeBtn: '归一化到 100×100',
    statCommands: '命令总数',
    statBBox: '包围盒尺寸',
    statBytes: '输出字符数',
    statSaved: '体积变化',
    colIdx: '#',
    colCmd: '命令',
    colArgs: '坐标 / 参数',
    colEnd: '终点',
    copyD: '复制 d 属性',
    copySvg: '复制完整 <svg>',
  },
  ja: {
    inputTitle: 'SVG Path (d) 入力＆ジオメトリ変換',
    inputEyebrow: '解析・拡大縮小・平行移動・絶対↔相対座標変換',
    canvasTitle: '座標グリッド＆ベジェ制御ハンドル表示',
    canvasEyebrow: 'コマンド行をクリックして該当セグメントを強調',
    tableTitle: 'コマンド分解インスペクタ',
    tableEyebrow: 'M / L / H / V / C / S / Q / T / A / Z 完全対応',
    outputTitle: '変換済み Path ＆ SVG コード',
    outputEyebrow: 'そのままコピー可能',
    scaleLabel: '拡大率',
    offsetXLabel: 'X 移動',
    offsetYLabel: 'Y 移動',
    decimalsLabel: '小数桁数',
    relativeToggle: '相対コマンド出力 (m/l/c)',
    showHandlesToggle: 'アンカー＆ベジェ制御点を表示',
    showFillToggle: '塗りつぶし表示',
    flipH: '左右反転',
    flipV: '上下反転',
    normalizeBtn: '100×100 に正規化',
    statCommands: 'コマンド数',
    statBBox: 'バウンディングボックス',
    statBytes: '出力文字数',
    statSaved: 'サイズ差分',
    colIdx: '#',
    colCmd: 'Cmd',
    colArgs: 'パラメータ',
    colEnd: '終点',
    copyD: 'd をコピー',
    copySvg: '<svg> コピー',
  },
}

export function SvgPathVisualizerTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawD, setRawD] = useState<string>(PRESETS[0].d)
  const [scale, setScale] = useState<number>(1)
  const [tx, setTx] = useState<number>(0)
  const [ty, setTy] = useState<number>(0)
  const [flipX, setFlipX] = useState<boolean>(false)
  const [flipY, setFlipY] = useState<boolean>(false)
  const [decimals, setDecimals] = useState<number>(1)
  const [asRelative, setAsRelative] = useState<boolean>(false)
  const [showHandles, setShowHandles] = useState<boolean>(true)
  const [showFill, setShowFill] = useState<boolean>(true)
  const [activeIdx, setActiveIdx] = useState<number | null>(null)

  const parsedAbs = useMemo(() => toAbsoluteCommands(parsePathData(rawD)), [rawD])

  const transformed = useMemo(() => {
    const rawBounds = computeBounds(parsedAbs)
    const cx = rawBounds.minX + rawBounds.w / 2
    const cy = rawBounds.minY + rawBounds.h / 2
    const sx = scale * (flipX ? -1 : 1)
    const sy = scale * (flipY ? -1 : 1)
    const adjTx = tx + (flipX ? 2 * cx * scale : 0)
    const adjTy = ty + (flipY ? 2 * cy * scale : 0)
    return transformAbsCommands(parsedAbs, adjTx, adjTy, sx, sy)
  }, [parsedAbs, scale, tx, ty, flipX, flipY])

  const bounds = useMemo(() => computeBounds(transformed), [transformed])
  const outD = useMemo(
    () => serializeCommands(transformed, asRelative, decimals),
    [transformed, asRelative, decimals],
  )

  const viewBox = useMemo(() => {
    const pad = Math.max(bounds.w, bounds.h) * 0.14
    return {
      x: bounds.minX - pad,
      y: bounds.minY - pad,
      w: bounds.w + pad * 2,
      h: bounds.h + pad * 2,
    }
  }, [bounds])

  const fullSvg = useMemo(
    () =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(bounds.minX, 1)} ${fmt(bounds.minY, 1)} ${fmt(bounds.w, 1)} ${fmt(bounds.h, 1)}">\n  <path d="${outD}" fill="${showFill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" />\n</svg>`,
    [bounds, outD, showFill],
  )

  const handleNormalize = () => {
    const b = computeBounds(parsedAbs)
    const s = 84 / Math.max(1, Math.max(b.w, b.h))
    const newTx = 50 - (b.minX + b.w / 2) * s
    const newTy = 50 - (b.minY + b.h / 2) * s
    const normed = transformAbsCommands(parsedAbs, newTx, newTy, s, s)
    setRawD(serializeCommands(normed, false, decimals))
    setScale(1)
    setTx(0)
    setTy(0)
    setFlipX(false)
    setFlipY(false)
  }

  const sizeDelta = outD.length - rawD.trim().length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCommands} value={transformed.length} />
        <StatTile
          label={copy.statBBox}
          value={`${fmt(bounds.w, 1)} × ${fmt(bounds.h, 1)}`}
        />
        <StatTile label={copy.statBytes} value={`${outD.length} chars`} />
        <StatTile
          label={copy.statSaved}
          value={`${sizeDelta > 0 ? '+' : ''}${sizeDelta} chars`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Input & Transforms */}
        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.inputEyebrow}
          title={copy.inputTitle}
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <ToolButton
                  key={p.name}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setRawD(p.d)
                    setScale(1)
                    setTx(0)
                    setTy(0)
                    setFlipX(false)
                    setFlipY(false)
                    setActiveIdx(null)
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {p.name}
                </ToolButton>
              ))}
            </div>

            <ToolTextarea
              rows={5}
              value={rawD}
              onChange={(e) => setRawD(e.target.value)}
              className="w-full pt-mono text-xs"
            />

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <ToolField label={copy.scaleLabel}>
                <ToolInput
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={20}
                  value={scale}
                  onChange={(e) => setScale(Math.max(0.05, Number(e.target.value) || 1))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.offsetXLabel}>
                <ToolInput
                  type="number"
                  step={5}
                  value={tx}
                  onChange={(e) => setTx(Number(e.target.value) || 0)}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.offsetYLabel}>
                <ToolInput
                  type="number"
                  step={5}
                  value={ty}
                  onChange={(e) => setTy(Number(e.target.value) || 0)}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.decimalsLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  max={4}
                  value={decimals}
                  onChange={(e) =>
                    setDecimals(Math.max(0, Math.min(4, Number(e.target.value) || 0)))
                  }
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                size="sm"
                variant={flipX ? 'primary' : 'secondary'}
                onClick={() => setFlipX((v) => !v)}
              >
                <FlipHorizontal className="h-3.5 w-3.5" />
                {copy.flipH}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={flipY ? 'primary' : 'secondary'}
                onClick={() => setFlipY((v) => !v)}
              >
                <FlipVertical className="h-3.5 w-3.5" />
                {copy.flipV}
              </ToolButton>
              <ToolButton size="sm" variant="secondary" onClick={handleNormalize}>
                <Maximize2 className="h-3.5 w-3.5" />
                {copy.normalizeBtn}
              </ToolButton>
            </div>

            <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={asRelative}
                onChange={setAsRelative}
                label={copy.relativeToggle}
              />
              <ToolToggle
                checked={showHandles}
                onChange={setShowHandles}
                label={copy.showHandlesToggle}
              />
              <ToolToggle checked={showFill} onChange={setShowFill} label={copy.showFillToggle} />
            </div>
          </div>
        </ToolPanel>

        {/* Coordinate Grid SVG Canvas */}
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.canvasEyebrow}
          title={copy.canvasTitle}
        >
          <div className="flex items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
            <svg
              viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
              className="h-[340px] w-full max-w-[520px] rounded bg-[#0f1014]"
            >
              <defs>
                <pattern
                  id="svg-path-grid"
                  width={Math.max(5, Math.round(viewBox.w / 10))}
                  height={Math.max(5, Math.round(viewBox.w / 10))}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${Math.max(5, Math.round(viewBox.w / 10))} 0 L 0 0 0 ${Math.max(5, Math.round(viewBox.w / 10))}`}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth={viewBox.w * 0.002}
                  />
                </pattern>
              </defs>
              <rect
                x={viewBox.x}
                y={viewBox.y}
                width={viewBox.w}
                height={viewBox.h}
                fill="url(#svg-path-grid)"
              />
              {/* Main Path */}
              <path
                d={outD}
                fill={showFill ? 'rgba(245, 50, 111, 0.24)' : 'none'}
                stroke="#F5326F"
                strokeWidth={viewBox.w * 0.012}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Control handles & Anchor nodes */}
              {showHandles &&
                transformed.map((c) => {
                  const isActive = activeIdx === c.index
                  const r = viewBox.w * (isActive ? 0.018 : 0.011)
                  return (
                    <g key={c.index}>
                      {c.controls.map((pt, j) => (
                        <g key={j}>
                          <line
                            x1={pt.fromX}
                            y1={pt.fromY}
                            x2={pt.x}
                            y2={pt.y}
                            stroke={isActive ? '#F5E648' : 'rgba(132, 87, 234, 0.7)'}
                            strokeWidth={viewBox.w * 0.005}
                            strokeDasharray={`${viewBox.w * 0.01} ${viewBox.w * 0.01}`}
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={r * 0.85}
                            fill={isActive ? '#F5E648' : '#8457EA'}
                          />
                        </g>
                      ))}
                      {c.cmd !== 'Z' && (
                        <circle
                          cx={c.endX}
                          cy={c.endY}
                          r={r}
                          fill={isActive ? '#F5E648' : '#10A8CB'}
                          stroke="#0f1014"
                          strokeWidth={viewBox.w * 0.004}
                        />
                      )}
                    </g>
                  )
                })}
            </svg>
          </div>
        </ToolPanel>
      </div>

      {/* Command Breakdown + Output */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.tableEyebrow}
          title={copy.tableTitle}
        >
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-2">{copy.colIdx}</th>
                  <th className="py-1.5 pr-2">{copy.colCmd}</th>
                  <th className="py-1.5 pr-2">{copy.colArgs}</th>
                  <th className="py-1.5 text-right">{copy.colEnd}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                {transformed.map((c) => (
                  <tr
                    key={c.index}
                    onMouseEnter={() => setActiveIdx(c.index)}
                    onMouseLeave={() => setActiveIdx(null)}
                    onClick={() => setActiveIdx(activeIdx === c.index ? null : c.index)}
                    className={`cursor-pointer transition-colors hover:bg-[var(--pt-surface-alt)] ${
                      activeIdx === c.index ? 'bg-[var(--pt-accent-soft)]' : ''
                    }`}
                  >
                    <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">{c.index + 1}</td>
                    <td className="py-1.5 pr-2">
                      <ToolBadge tone={c.cmd === 'C' || c.cmd === 'Q' ? 'accent2' : 'accent'}>
                        {asRelative ? c.cmd.toLowerCase() : c.cmd}
                      </ToolBadge>
                    </td>
                    <td className="py-1.5 pr-2 text-[var(--pt-ink-soft)]">
                      {c.args.length > 0 ? c.args.map((v) => fmt(v, decimals)).join(', ') : '—'}
                    </td>
                    <td className="py-1.5 text-right text-[var(--pt-ink)]">
                      ({fmt(c.endX, decimals)}, {fmt(c.endY, decimals)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.outputEyebrow}
          title={copy.outputTitle}
          actions={
            <div className="flex gap-1.5">
              <CopyButton value={outD} label={copy.copyD} />
              <CopyButton value={fullSvg} label={copy.copySvg} />
            </div>
          }
        >
          <div className="space-y-3">
            <CodeOutput value={outD} />
            <CodeOutput value={fullSvg} />
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
