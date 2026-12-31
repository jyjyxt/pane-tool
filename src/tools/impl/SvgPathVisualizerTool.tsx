import {
  FlipHorizontal,
  FlipVertical,
  Grid3X3,
  Magnet,
  Maximize2,
  PaintBucket,
  Sparkles,
  Spline,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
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
  const commands: PathCommand[] = []
  const len = d.length
  let pos = 0
  let currentCmd = ''
  const numRe = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y

  const skipSep = () => {
    while (pos < len && (d[pos] === ',' || /\s/.test(d[pos]))) pos++
  }

  const readNumber = (): number | null => {
    skipSep()
    if (pos >= len) return null
    numRe.lastIndex = pos
    const match = numRe.exec(d)
    if (!match) return null
    const val = Number.parseFloat(match[0])
    if (!Number.isFinite(val)) return null
    pos = numRe.lastIndex
    return val
  }

  const readFlag = (): number | null => {
    skipSep()
    if (pos >= len) return null
    const ch = d[pos]
    if (ch === '0' || ch === '1') {
      pos++
      return ch === '1' ? 1 : 0
    }
    return null
  }

  const readArgsFor = (cmd: string): number[] | null => {
    const upper = cmd.toUpperCase()
    if (upper === 'A') {
      const rx = readNumber()
      const ry = readNumber()
      const rot = readNumber()
      const largeArc = readFlag()
      const sweep = readFlag()
      const x = readNumber()
      const y = readNumber()
      if (
        rx === null ||
        ry === null ||
        rot === null ||
        largeArc === null ||
        sweep === null ||
        x === null ||
        y === null
      ) {
        return null
      }
      return [rx, ry, rot, largeArc, sweep, x, y]
    }
    const need = PARAM_COUNTS[upper]
    if (!need) return null
    const args: number[] = []
    for (let k = 0; k < need; k++) {
      const n = readNumber()
      if (n === null) return null
      args.push(n)
    }
    return args
  }

  while (pos < len) {
    skipSep()
    if (pos >= len) break
    const beforePos = pos
    const ch = d[pos]
    if (/^[a-zA-Z]$/.test(ch)) {
      pos++
      const upper = ch.toUpperCase()
      if (!(upper in PARAM_COUNTS)) {
        currentCmd = ''
        continue
      }
      if (upper === 'Z') {
        commands.push({ cmd: ch, args: [] })
        currentCmd = ''
        continue
      }
      currentCmd = ch
      const args = readArgsFor(currentCmd)
      if (args) {
        commands.push({ cmd: currentCmd, args })
        // Subsequent implicit commands: M->L, m->l
        if (currentCmd === 'M') currentCmd = 'L'
        else if (currentCmd === 'm') currentCmd = 'l'
      } else {
        currentCmd = ''
      }
    } else if (currentCmd) {
      const args = readArgsFor(currentCmd)
      if (args) {
        commands.push({ cmd: currentCmd, args })
      } else {
        currentCmd = ''
        if (pos === beforePos) pos++
      }
    } else {
      pos++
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

function roundNum(n: number, dec: number): number {
  const v = Number(n.toFixed(dec))
  return Object.is(v, -0) ? 0 : v
}

function fmt(n: number, dec: number): string {
  return String(roundNum(n, dec))
}

interface SerializedCommand {
  displayCmd: string
  displayArgs: string[]
  token: string
}

function buildSerializedCommands(
  cmds: AbsCommand[],
  relative: boolean,
  decimals: number,
): SerializedCommand[] {
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0

  return cmds.map((c) => {
    if (c.cmd === 'Z') {
      cx = sx
      cy = sy
      const label = relative ? 'z' : 'Z'
      return { displayCmd: label, displayArgs: [], token: label }
    }
    if (!relative) {
      cx = c.endX
      cy = c.endY
      if (c.cmd === 'M') {
        sx = cx
        sy = cy
      }
      const displayArgs = c.args.map((v) => fmt(v, decimals))
      return {
        displayCmd: c.cmd,
        displayArgs,
        token: `${c.cmd} ${displayArgs.join(' ')}`,
      }
    }

    const lc = c.cmd.toLowerCase()
    let relArgs: number[] = []
    if (c.cmd === 'M' || c.cmd === 'L' || c.cmd === 'T') {
      const dx = roundNum(c.args[0] - cx, decimals)
      const dy = roundNum(c.args[1] - cy, decimals)
      relArgs = [dx, dy]
      cx = roundNum(cx + dx, decimals)
      cy = roundNum(cy + dy, decimals)
    } else if (c.cmd === 'H') {
      const dx = roundNum(c.args[0] - cx, decimals)
      relArgs = [dx]
      cx = roundNum(cx + dx, decimals)
    } else if (c.cmd === 'V') {
      const dy = roundNum(c.args[0] - cy, decimals)
      relArgs = [dy]
      cy = roundNum(cy + dy, decimals)
    } else if (c.cmd === 'C') {
      const dx1 = roundNum(c.args[0] - cx, decimals)
      const dy1 = roundNum(c.args[1] - cy, decimals)
      const dx2 = roundNum(c.args[2] - cx, decimals)
      const dy2 = roundNum(c.args[3] - cy, decimals)
      const dx = roundNum(c.args[4] - cx, decimals)
      const dy = roundNum(c.args[5] - cy, decimals)
      relArgs = [dx1, dy1, dx2, dy2, dx, dy]
      cx = roundNum(cx + dx, decimals)
      cy = roundNum(cy + dy, decimals)
    } else if (c.cmd === 'S' || c.cmd === 'Q') {
      const dx1 = roundNum(c.args[0] - cx, decimals)
      const dy1 = roundNum(c.args[1] - cy, decimals)
      const dx = roundNum(c.args[2] - cx, decimals)
      const dy = roundNum(c.args[3] - cy, decimals)
      relArgs = [dx1, dy1, dx, dy]
      cx = roundNum(cx + dx, decimals)
      cy = roundNum(cy + dy, decimals)
    } else if (c.cmd === 'A') {
      const dx = roundNum(c.args[5] - cx, decimals)
      const dy = roundNum(c.args[6] - cy, decimals)
      relArgs = [
        roundNum(c.args[0], decimals),
        roundNum(c.args[1], decimals),
        roundNum(c.args[2], decimals),
        c.args[3],
        c.args[4],
        dx,
        dy,
      ]
      cx = roundNum(cx + dx, decimals)
      cy = roundNum(cy + dy, decimals)
    }
    if (c.cmd === 'M') {
      sx = cx
      sy = cy
    }
    const displayArgs = relArgs.map((v) => fmt(v, decimals))
    return {
      displayCmd: lc,
      displayArgs,
      token: `${lc} ${displayArgs.join(' ')}`,
    }
  })
}

function serializeCommands(cmds: AbsCommand[], relative: boolean, decimals: number): string {
  return buildSerializedCommands(cmds, relative, decimals)
    .map((item) => item.token)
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
        flipped ? (args[2] === 0 ? 0 : -args[2]) : args[2],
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

function pushArcBounds(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  largeArcFlag: number,
  sweepFlag: number,
  x2: number,
  y2: number,
  push: (x: number, y: number) => void,
) {
  push(x1, y1)
  push(x2, y2)
  if (
    !Number.isFinite(x1) ||
    !Number.isFinite(y1) ||
    !Number.isFinite(x2) ||
    !Number.isFinite(y2) ||
    !Number.isFinite(phiDeg) ||
    (x1 === x2 && y1 === y2)
  ) {
    return
  }

  let rx = Math.abs(rxIn)
  let ry = Math.abs(ryIn)
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx === 0 || ry === 0) return

  const phi = (phiDeg * Math.PI) / 180
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)
  const dx2 = (x1 - x2) / 2
  const dy2 = (y1 - y2) / 2
  const x1p = cosPhi * dx2 + sinPhi * dy2
  const y1p = -sinPhi * dx2 + cosPhi * dy2

  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const scale = Math.sqrt(lambda)
    rx *= scale
    ry *= scale
  }

  const rx2 = rx * rx
  const ry2 = ry * ry
  const x1p2 = x1p * x1p
  const y1p2 = y1p * y1p
  const den = rx2 * y1p2 + ry2 * x1p2
  if (den === 0) return

  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2)
  const sign = Boolean(largeArcFlag) === Boolean(sweepFlag) ? -1 : 1
  const coef = sign * Math.sqrt(num / den)
  const cxp = coef * ((rx * y1p) / ry)
  const cyp = coef * (-(ry * x1p) / rx)

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2

  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy)
    if (len === 0) return 0
    const ratio = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / len))
    const ang = Math.acos(ratio)
    return ux * vy - uy * vx < 0 ? -ang : ang
  }

  const ux = (x1p - cxp) / rx
  const uy = (y1p - cyp) / ry
  const vx = (-x1p - cxp) / rx
  const vy = (-y1p - cyp) / ry
  const theta1 = vecAngle(1, 0, ux, uy)
  let dTheta = vecAngle(ux, uy, vx, vy)
  if (!sweepFlag && dTheta > 0) dTheta -= Math.PI * 2
  if (sweepFlag && dTheta < 0) dTheta += Math.PI * 2

  const twoPi = Math.PI * 2
  const inSweep = (a: number) => {
    if (dTheta >= 0) {
      const delta = (((a - theta1) % twoPi) + twoPi) % twoPi
      return delta <= dTheta + 1e-9
    }
    const delta = (((theta1 - a) % twoPi) + twoPi) % twoPi
    return delta <= -dTheta + 1e-9
  }

  const tx = Math.atan2(-ry * sinPhi, rx * cosPhi)
  const ty = Math.atan2(ry * cosPhi, rx * sinPhi)
  for (const a of [tx, tx + Math.PI, ty, ty + Math.PI]) {
    if (inSweep(a)) {
      const px = cx + rx * cosPhi * Math.cos(a) - ry * sinPhi * Math.sin(a)
      const py = cy + rx * sinPhi * Math.cos(a) + ry * cosPhi * Math.sin(a)
      push(px, py)
    }
  }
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
    if (c.cmd === 'A') {
      pushArcBounds(
        c.startX,
        c.startY,
        c.args[0],
        c.args[1],
        c.args[2],
        c.args[3],
        c.args[4],
        c.endX,
        c.endY,
        push,
      )
    } else if (c.cmd !== 'Z') {
      push(c.endX, c.endY)
    }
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

function updateCommandPoint(
  cmds: AbsCommand[],
  cmdIdx: number,
  kind: 'anchor' | 'control',
  ctrlIdx: number,
  nx: number,
  ny: number,
): AbsCommand[] {
  return cmds.map((c) => {
    if (c.index !== cmdIdx) return c
    const args = [...c.args]
    if (kind === 'control') {
      if (c.cmd === 'C') {
        if (ctrlIdx === 0) {
          args[0] = nx
          args[1] = ny
        } else {
          args[2] = nx
          args[3] = ny
        }
      } else if (c.cmd === 'S' || c.cmd === 'Q') {
        args[0] = nx
        args[1] = ny
      }
      return { ...c, args }
    }
    if (c.cmd === 'M' || c.cmd === 'L' || c.cmd === 'T') {
      args[0] = nx
      args[1] = ny
    } else if (c.cmd === 'H') {
      args[0] = nx
    } else if (c.cmd === 'V') {
      args[0] = ny
    } else if (c.cmd === 'C') {
      args[4] = nx
      args[5] = ny
    } else if (c.cmd === 'S' || c.cmd === 'Q') {
      args[2] = nx
      args[3] = ny
    } else if (c.cmd === 'A') {
      args[5] = nx
      args[6] = ny
    }
    return { ...c, args, endX: c.cmd === 'V' ? c.endX : nx, endY: c.cmd === 'H' ? c.endY : ny }
  })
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
    pathLabel: string
    commandsLabel: string
    outputTitle: string
    outputEyebrow: string
    scaleLabel: string
    offsetXLabel: string
    offsetYLabel: string
    decimalsLabel: string
    relativeToggle: string
    gridToggle: string
    handlesToggle: string
    snapToggle: string
    fillToggle: string
    flipH: string
    flipV: string
    normalizeBtn: string
    colIdx: string
    colCmd: string
    colArgs: string
    colEnd: string
    copyD: string
    copySvg: string
    dragHint: string
    cmdsUnit: string
  }
> = {
  en: {
    pathLabel: 'Path Data (d)',
    commandsLabel: 'Commands',
    outputTitle: 'Transformed Path & SVG Markup',
    outputEyebrow: 'READY TO COPY',
    scaleLabel: 'Scale',
    offsetXLabel: 'Tx',
    offsetYLabel: 'Ty',
    decimalsLabel: 'Precision',
    relativeToggle: 'Relative (m/l/c)',
    gridToggle: 'Grid',
    handlesToggle: 'Handles',
    snapToggle: 'Snap',
    fillToggle: 'Fill',
    flipH: 'Flip H',
    flipV: 'Flip V',
    normalizeBtn: 'Normalize',
    colIdx: '#',
    colCmd: 'Cmd',
    colArgs: 'Parameters',
    colEnd: 'End',
    copyD: 'Copy d',
    copySvg: 'Copy <svg>',
    dragHint:
      'Drag blue anchor nodes or purple Bézier handles directly on the canvas to reshape · Hover or click commands to highlight',
    cmdsUnit: 'cmds',
  },
  'zh-CN': {
    pathLabel: '路径数据 (d)',
    commandsLabel: '命令列表',
    outputTitle: '转换后路径与完整 SVG 代码',
    outputEyebrow: '一键复制优化结果',
    scaleLabel: '缩放',
    offsetXLabel: '平移 X',
    offsetYLabel: '平移 Y',
    decimalsLabel: '精度',
    relativeToggle: '相对坐标 (m/l/c)',
    gridToggle: '网格',
    handlesToggle: '控制柄',
    snapToggle: '吸附',
    fillToggle: '填充',
    flipH: '水平翻转',
    flipV: '垂直翻转',
    normalizeBtn: '归一化',
    colIdx: '#',
    colCmd: '命令',
    colArgs: '坐标 / 参数',
    colEnd: '终点',
    copyD: '复制 d',
    copySvg: '复制 <svg>',
    dragHint: '在画布上直接拖拽蓝色锚点或紫色贝塞尔控制柄可实时微调路径 · 点击右侧命令可高亮对应节点',
    cmdsUnit: '条命令',
  },
  ja: {
    pathLabel: 'パスデータ (d)',
    commandsLabel: 'コマンド一覧',
    outputTitle: '変換済み Path ＆ SVG コード',
    outputEyebrow: 'そのままコピー可能',
    scaleLabel: '拡大率',
    offsetXLabel: 'X 移動',
    offsetYLabel: 'Y 移動',
    decimalsLabel: '桁数',
    relativeToggle: '相対 (m/l/c)',
    gridToggle: 'グリッド',
    handlesToggle: '制御点',
    snapToggle: 'スナップ',
    fillToggle: '塗り',
    flipH: '左右反転',
    flipV: '上下反転',
    normalizeBtn: '正規化',
    colIdx: '#',
    colCmd: 'Cmd',
    colArgs: 'パラメータ',
    colEnd: '終点',
    copyD: 'd コピー',
    copySvg: '<svg> コピー',
    dragHint: 'キャンバス上の青いアンカーや紫のベジェ制御点を直接ドラッグして編集 · コマンド選択で該当点を強調',
    cmdsUnit: 'cmds',
  },
}

export function SvgPathVisualizerTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawD, setRawD] = useState<string>(PRESETS[0].d)
  const [scaleDraft, setScaleDraft] = useState<string>('1')
  const [txDraft, setTxDraft] = useState<string>('0')
  const [tyDraft, setTyDraft] = useState<string>('0')
  const [decimalsDraft, setDecimalsDraft] = useState<string>('1')
  const [flipX, setFlipX] = useState<boolean>(false)
  const [flipY, setFlipY] = useState<boolean>(false)
  const [asRelative, setAsRelative] = useState<boolean>(false)
  const [showGrid, setShowGrid] = useState<boolean>(true)
  const [showHandles, setShowHandles] = useState<boolean>(true)
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true)
  const [showFill, setShowFill] = useState<boolean>(true)
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const [lockedViewBox, setLockedViewBox] = useState<{
    x: number
    y: number
    w: number
    h: number
  } | null>(null)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragSessionRef = useRef<{
    cmdIdx: number
    kind: 'anchor' | 'control'
    ctrlIdx: number
    baseCmds: AbsCommand[]
  } | null>(null)

  const scale = useMemo(() => {
    const n = Number(scaleDraft.trim())
    if (!Number.isFinite(n) || n < 0.05) return 1
    return Math.min(20, n)
  }, [scaleDraft])

  const tx = useMemo(() => {
    const n = Number(txDraft.trim())
    return Number.isFinite(n) ? n : 0
  }, [txDraft])

  const ty = useMemo(() => {
    const n = Number(tyDraft.trim())
    return Number.isFinite(n) ? n : 0
  }, [tyDraft])

  const decimals = useMemo(() => {
    const n = Number(decimalsDraft.trim())
    if (!Number.isFinite(n)) return 1
    return Math.max(0, Math.min(4, Math.round(n)))
  }, [decimalsDraft])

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
  const serializedRows = useMemo(
    () => buildSerializedCommands(transformed, asRelative, decimals),
    [transformed, asRelative, decimals],
  )
  const outD = useMemo(
    () => serializedRows.map((item) => item.token).join(' '),
    [serializedRows],
  )

  const autoViewBox = useMemo(() => {
    const pad = Math.max(bounds.w, bounds.h) * 0.16
    return {
      x: bounds.minX - pad,
      y: bounds.minY - pad,
      w: bounds.w + pad * 2,
      h: bounds.h + pad * 2,
    }
  }, [bounds])

  const viewBox = lockedViewBox ?? autoViewBox

  const fullSvg = useMemo(
    () =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(bounds.minX, 1)} ${fmt(bounds.minY, 1)} ${fmt(bounds.w, 1)} ${fmt(bounds.h, 1)}">\n  <path d="${outD}" fill="${showFill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" />\n</svg>`,
    [bounds, outD, showFill],
  )

  const resetTransforms = () => {
    setScaleDraft('1')
    setTxDraft('0')
    setTyDraft('0')
    setFlipX(false)
    setFlipY(false)
  }

  const handleNormalize = () => {
    const b = computeBounds(transformed)
    const s = 84 / Math.max(1, Math.max(b.w, b.h))
    const newTx = 50 - (b.minX + b.w / 2) * s
    const newTy = 50 - (b.minY + b.h / 2) * s
    const normed = transformAbsCommands(transformed, newTx, newTy, s, s)
    setRawD(serializeCommands(normed, false, decimals))
    resetTransforms()
  }

  const clientToSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current
    if (!svg) return null
    const ctm = svg.getScreenCTM()
    if (ctm) {
      const pt = svg.createSVGPoint()
      pt.x = clientX
      pt.y = clientY
      const transformedPt = pt.matrixTransform(ctm.inverse())
      if (Number.isFinite(transformedPt.x) && Number.isFinite(transformedPt.y)) {
        return { x: transformedPt.x, y: transformedPt.y }
      }
    }
    return null
  }, [])

  const startHandleDrag = (
    e: ReactPointerEvent<SVGCircleElement>,
    cmdIdx: number,
    kind: 'anchor' | 'control',
    ctrlIdx: number,
  ) => {
    e.stopPropagation()
    e.preventDefault()
    const svg = svgRef.current
    if (svg) svg.setPointerCapture(e.pointerId)
    setActiveIdx(cmdIdx)
    setLockedViewBox(autoViewBox)
    dragSessionRef.current = {
      cmdIdx,
      kind,
      ctrlIdx,
      baseCmds: transformed,
    }
  }

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const session = dragSessionRef.current
    if (!session) return
    const pt = clientToSvgPoint(e.clientX, e.clientY)
    if (!pt) return
    const snapStep = viewBox.w > 240 ? Math.max(1, Math.round(viewBox.w / 100)) : 1
    const nx = snapToGrid ? Math.round(pt.x / snapStep) * snapStep : roundNum(pt.x, Math.max(1, decimals))
    const ny = snapToGrid ? Math.round(pt.y / snapStep) * snapStep : roundNum(pt.y, Math.max(1, decimals))
    const nextCmds = updateCommandPoint(
      session.baseCmds,
      session.cmdIdx,
      session.kind,
      session.ctrlIdx,
      nx,
      ny,
    )
    setRawD(serializeCommands(nextCmds, false, decimals))
    if (scale !== 1 || tx !== 0 || ty !== 0 || flipX || flipY) {
      resetTransforms()
    }
  }

  const handleSvgPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragSessionRef.current) return
    dragSessionRef.current = null
    setLockedViewBox(null)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const sizeDelta = outD.length - rawD.trim().length
  const gridStep = Math.max(5, Math.round(viewBox.w / 10))
  const handleScale = Math.max(viewBox.w, viewBox.h)

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Primary Desktop Viewport Stage Studio */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Studio Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)] pb-3">
          {/* Left: Presets + Live Telemetry */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const isPreset = rawD.trim() === p.d.trim()
              return (
                <ToolButton
                  key={p.name}
                  size="sm"
                  variant={isPreset ? 'primary' : 'secondary'}
                  onClick={() => {
                    setRawD(p.d)
                    resetTransforms()
                    setActiveIdx(null)
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{p.name}</span>
                </ToolButton>
              )
            })}
            <span className="hidden items-center gap-1.5 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] xl:inline-flex">
              <span>
                {transformed.length} {copy.cmdsUnit}
              </span>
              <span className="text-[var(--pt-ink-muted)]">·</span>
              <span>
                {fmt(bounds.w, 1)}×{fmt(bounds.h, 1)}
              </span>
            </span>
          </div>

          {/* Right: Stage Toggles + Transform Actions + Copy */}
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={showGrid ? 'primary' : 'secondary'}
              onClick={() => setShowGrid((v) => !v)}
              title={copy.gridToggle}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.gridToggle}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={showHandles ? 'primary' : 'secondary'}
              onClick={() => setShowHandles((v) => !v)}
              title={copy.handlesToggle}
            >
              <Spline className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.handlesToggle}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={snapToGrid ? 'primary' : 'secondary'}
              onClick={() => setSnapToGrid((v) => !v)}
              title={copy.snapToggle}
            >
              <Magnet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.snapToggle}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={showFill ? 'primary' : 'secondary'}
              onClick={() => setShowFill((v) => !v)}
              title={copy.fillToggle}
            >
              <PaintBucket className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.fillToggle}</span>
            </ToolButton>

            <span className="mx-0.5 hidden h-5 w-px bg-[var(--pt-border)] sm:inline-block" />

            <ToolButton
              size="sm"
              variant={flipX ? 'primary' : 'secondary'}
              onClick={() => setFlipX((v) => !v)}
              title={copy.flipH}
              aria-label={copy.flipH}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              size="sm"
              variant={flipY ? 'primary' : 'secondary'}
              onClick={() => setFlipY((v) => !v)}
              title={copy.flipV}
              aria-label={copy.flipV}
            >
              <FlipVertical className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleNormalize}>
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{copy.normalizeBtn}</span>
            </ToolButton>

            <CopyButton value={fullSvg} label={copy.copySvg} />
          </div>
        </div>

        {/* Centered 2-Column Studio Body */}
        <div className="grid gap-4 pt-3.5 pb-1 lg:my-auto lg:grid-cols-12 lg:items-center">
          {/* Left: svh-Clamped Interactive SVG Drafting Stage */}
          <div className="lg:col-span-7">
            <div
              className="relative flex w-full items-center justify-center overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[#0f1014] p-3"
              style={{ height: 'clamp(280px, calc(100svh - 21rem), 460px)' }}
            >
              <svg
                ref={svgRef}
                viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                className="h-full w-full touch-none select-none"
              >
                {showGrid && (
                  <>
                    <defs>
                      <pattern
                        id="svg-path-grid"
                        width={gridStep}
                        height={gridStep}
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
                          fill="none"
                          stroke="rgba(255,255,255,0.08)"
                          strokeWidth={handleScale * 0.002}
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
                  </>
                )}

                {/* Main Vector Path */}
                <path
                  d={outD}
                  fill={showFill ? 'rgba(245, 50, 111, 0.24)' : 'none'}
                  stroke="#F5326F"
                  strokeWidth={handleScale * 0.012}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Draggable Bézier Control Handles & Anchor Nodes */}
                {showHandles &&
                  transformed.map((c) => {
                    const isActive = activeIdx === c.index
                    const r = handleScale * (isActive ? 0.022 : 0.014)
                    return (
                      <g key={c.index}>
                        {c.controls.map((pt, j) => (
                          <g key={j}>
                            <line
                              x1={pt.fromX}
                              y1={pt.fromY}
                              x2={pt.x}
                              y2={pt.y}
                              stroke={isActive ? '#F5E648' : 'rgba(132, 87, 234, 0.78)'}
                              strokeWidth={handleScale * 0.005}
                              strokeDasharray={`${handleScale * 0.01} ${handleScale * 0.01}`}
                              className="pointer-events-none"
                            />
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={r * 0.92}
                              fill={isActive ? '#F5E648' : '#8457EA'}
                              stroke="#0f1014"
                              strokeWidth={handleScale * 0.004}
                              onPointerDown={(e) => startHandleDrag(e, c.index, 'control', j)}
                              className="cursor-grab active:cursor-grabbing"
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
                            strokeWidth={handleScale * 0.004}
                            onPointerDown={(e) => startHandleDrag(e, c.index, 'anchor', 0)}
                            className="cursor-grab active:cursor-grabbing"
                          />
                        )}
                      </g>
                    )
                  })}
              </svg>

              {/* Precision Canvas HUD Pill */}
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded bg-black/65 px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-white/80 backdrop-blur-sm">
                <span>
                  {fmt(bounds.w, 1)} × {fmt(bounds.h, 1)}
                </span>
                <span className="opacity-40">·</span>
                <span>{snapToGrid ? 'SNAP ON' : 'FREE'}</span>
                {activeIdx !== null && transformed[activeIdx] && (
                  <>
                    <span className="opacity-40">·</span>
                    <span className="text-[#F5E648]">
                      #{activeIdx + 1} {transformed[activeIdx].cmd} (
                      {fmt(transformed[activeIdx].endX, decimals)},{' '}
                      {fmt(transformed[activeIdx].endY, decimals)})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Compact Path Data + Transforms + Command Inspector */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <ToolField
              label={copy.pathLabel}
              actions={
                <div className="flex items-center gap-2">
                  <ToolToggle
                    checked={asRelative}
                    onChange={setAsRelative}
                    label={copy.relativeToggle}
                  />
                  <CopyButton value={outD} label={copy.copyD} />
                </div>
              }
            >
              <ToolTextarea
                rows={3}
                value={rawD}
                onChange={(e) => setRawD(e.target.value)}
                className="w-full pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>

            {/* Compact 4-Col Geometry Transform Row */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <ToolField label={copy.scaleLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  step="0.1"
                  min={0.05}
                  max={20}
                  value={scaleDraft}
                  onChange={(e) => setScaleDraft(e.target.value)}
                  onBlur={() => setScaleDraft(String(scale))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.offsetXLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  step={5}
                  value={txDraft}
                  onChange={(e) => setTxDraft(e.target.value)}
                  onBlur={() => setTxDraft(String(tx))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.offsetYLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  step={5}
                  value={tyDraft}
                  onChange={(e) => setTyDraft(e.target.value)}
                  onBlur={() => setTyDraft(String(ty))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.decimalsLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={0}
                  max={4}
                  value={decimalsDraft}
                  onChange={(e) => setDecimalsDraft(e.target.value)}
                  onBlur={() => setDecimalsDraft(String(decimals))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            {/* Compact Live Command List */}
            <div
              className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-center justify-between border-b border-[var(--pt-border)] px-2.5 py-1.5">
                <span className="pt-label">
                  {copy.commandsLabel} ({transformed.length})
                </span>
                <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {outD.length} chars ({sizeDelta >= 0 ? `+${sizeDelta}` : sizeDelta})
                </span>
              </div>
              <div className="max-h-[192px] overflow-y-auto px-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-[0.75rem] text-[var(--pt-ink-muted)] uppercase">
                      <th className="py-1 pr-1.5">{copy.colIdx}</th>
                      <th className="py-1 pr-1.5">{copy.colCmd}</th>
                      <th className="py-1 pr-1.5">{copy.colArgs}</th>
                      <th className="py-1 text-right">{copy.colEnd}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
                    {transformed.map((c, idx) => {
                      const row = serializedRows[idx]
                      return (
                        <tr
                          key={c.index}
                          onMouseEnter={() => setActiveIdx(c.index)}
                          onMouseLeave={() => setActiveIdx(null)}
                          onClick={() => setActiveIdx(activeIdx === c.index ? null : c.index)}
                          className={cn(
                            'cursor-pointer transition-colors hover:bg-[var(--pt-surface)]',
                            activeIdx === c.index && 'bg-[var(--pt-accent-soft)]',
                          )}
                        >
                          <td className="py-1 pr-1.5 text-[var(--pt-ink-muted)]">{c.index + 1}</td>
                          <td className="py-1 pr-1.5">
                            <ToolBadge
                              tone={c.cmd === 'C' || c.cmd === 'Q' ? 'accent2' : 'accent'}
                            >
                              {row ? row.displayCmd : asRelative ? c.cmd.toLowerCase() : c.cmd}
                            </ToolBadge>
                          </td>
                          <td className="max-w-[140px] truncate py-1 pr-1.5 text-[var(--pt-ink-soft)]">
                            {row && row.displayArgs.length > 0 ? row.displayArgs.join(', ') : '—'}
                          </td>
                          <td className="py-1 text-right whitespace-nowrap text-[var(--pt-ink)]">
                            ({fmt(c.endX, decimals)}, {fmt(c.endY, decimals)})
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Interactive Hint */}
      <p className="px-1 text-center text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</p>

      {/* Secondary Below-the-Fold Export Output */}
      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="neutral">
              {outD.length} chars · {sizeDelta > 0 ? `+${sizeDelta}` : sizeDelta}
            </ToolBadge>
            <CopyButton value={outD} label={copy.copyD} />
            <CopyButton value={fullSvg} label={copy.copySvg} />
          </div>
        }
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <CodeOutput value={outD} />
          <CodeOutput value={fullSvg} />
        </div>
      </ToolPanel>
    </div>
  )
}
