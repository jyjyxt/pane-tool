import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Grid3X3,
  Image as ImageIcon,
  Lightbulb,
  Pencil,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* ============================================================================
   TYPES
   ============================================================================ */

type StudioTab = 'maze' | 'sudoku'
type MazeAlgorithm = 'dfs' | 'prim' | 'kruskal'
type MazeShape = 'rect' | 'polar'
type ExportLayout = 'puzzle' | 'both'
type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert'

interface MazeCellMeta {
  id: number
  // Rectangular coordinates (for 'rect')
  row: number
  col: number
  // Polar coordinates (for 'polar')
  ring: number
  sector: number
  ringCount: number
  // SVG geometry centroid
  cx: number
  cy: number
}

interface GeneratedMaze {
  shape: MazeShape
  algorithm: MazeAlgorithm
  seed: string
  rows: number
  cols: number
  rings: number
  ringCounts: number[]
  ringOffsets: number[]
  cells: MazeCellMeta[]
  adj: number[][]
  startId: number
  exitId: number
  solutionPath: number[]
  deadEnds: number
  viewWidth: number
  viewHeight: number
  cellSize: number
  padding: number
  ringStep: number
  centerX: number
  centerY: number
}

interface GeneratedSudoku {
  seed: string
  difficulty: SudokuDifficulty
  symmetric: boolean
  puzzle: number[]
  solution: number[]
  clues: number
}

interface SudokuCheckFeedback {
  correct: number
  wrong: number
  empty: number
}

/* ============================================================================
   DETERMINISTIC SEEDED PRNG (100% SSR-SAFE)
   ============================================================================ */

const DEFAULT_SEED = '20261218'

function hashSeed(seedStr: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function createRng(seedStr: string): () => number {
  let a = hashSeed(seedStr) || 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function makeFreshRandomSeed(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return String(10000000 + (buf[0] % 90000000))
  }
  return String(10000000 + Math.floor(Math.random() * 90000000))
}

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60)
  const rem = sec % 60
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min
  return Math.max(min, Math.min(max, Math.round(val)))
}

/* ============================================================================
   MAZE ENGINE (RECTANGULAR + CIRCULAR POLAR · DFS / PRIM / KRUSKAL + BFS)
   ============================================================================ */

function buildPolarLayout(rings: number): {
  ringCounts: number[]
  ringOffsets: number[]
  totalCells: number
} {
  const ringCounts: number[] = [1]
  if (rings > 1) {
    ringCounts.push(6)
    for (let r = 2; r < rings; r++) {
      const prev = ringCounts[r - 1]
      const ratio = (2 * Math.PI * r) / prev
      ringCounts.push(ratio >= 1.55 ? prev * 2 : prev)
    }
  }
  const ringOffsets: number[] = []
  let offset = 0
  for (let r = 0; r < rings; r++) {
    ringOffsets.push(offset)
    offset += ringCounts[r]
  }
  return { ringCounts, ringOffsets, totalCells: offset }
}

function buildMazeGraph(
  shape: MazeShape,
  rows: number,
  cols: number,
  rings: number,
): {
  cells: MazeCellMeta[]
  neighbors: number[][]
  ringCounts: number[]
  ringOffsets: number[]
  startId: number
  exitId: number
  viewWidth: number
  viewHeight: number
  cellSize: number
  padding: number
  ringStep: number
  centerX: number
  centerY: number
} {
  if (shape === 'rect') {
    const padding = 22
    const maxDim = Math.max(rows, cols)
    const cellSize = maxDim <= 16 ? 28 : maxDim <= 24 ? 22 : 17
    const viewWidth = cols * cellSize + padding * 2
    const viewHeight = rows * cellSize + padding * 2
    const total = rows * cols
    const cells: MazeCellMeta[] = new Array(total)
    const neighbors: number[][] = Array.from({ length: total }, () => [])

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = r * cols + c
        cells[id] = {
          id,
          row: r,
          col: c,
          ring: 0,
          sector: 0,
          ringCount: 1,
          cx: padding + (c + 0.5) * cellSize,
          cy: padding + (r + 0.5) * cellSize,
        }
        if (r > 0) neighbors[id].push((r - 1) * cols + c)
        if (r + 1 < rows) neighbors[id].push((r + 1) * cols + c)
        if (c > 0) neighbors[id].push(r * cols + (c - 1))
        if (c + 1 < cols) neighbors[id].push(r * cols + (c + 1))
      }
    }

    return {
      cells,
      neighbors,
      ringCounts: [],
      ringOffsets: [],
      startId: 0,
      exitId: total - 1,
      viewWidth,
      viewHeight,
      cellSize,
      padding,
      ringStep: 0,
      centerX: viewWidth / 2,
      centerY: viewHeight / 2,
    }
  }

  // Circular / Polar Maze
  const { ringCounts, ringOffsets, totalCells } = buildPolarLayout(rings)
  const viewSize = 560
  const padding = 28
  const centerX = viewSize / 2
  const centerY = viewSize / 2
  const ringStep = (viewSize / 2 - padding) / rings

  const cells: MazeCellMeta[] = new Array(totalCells)
  const neighbors: number[][] = Array.from({ length: totalCells }, () => [])

  for (let r = 0; r < rings; r++) {
    const count = ringCounts[r]
    for (let s = 0; s < count; s++) {
      const id = ringOffsets[r] + s
      let cx = centerX
      let cy = centerY
      if (r > 0) {
        const thetaMid = -Math.PI / 2 + ((s + 0.5) / count) * 2 * Math.PI
        const radMid = (r + 0.5) * ringStep
        cx = centerX + Math.cos(thetaMid) * radMid
        cy = centerY + Math.sin(thetaMid) * radMid
      }
      cells[id] = {
        id,
        row: r,
        col: s,
        ring: r,
        sector: s,
        ringCount: count,
        cx,
        cy,
      }

      if (r === 0) {
        if (rings > 1) {
          for (let child = 0; child < ringCounts[1]; child++) {
            neighbors[id].push(ringOffsets[1] + child)
          }
        }
      } else {
        // Same-ring CW & CCW
        neighbors[id].push(ringOffsets[r] + ((s + 1) % count))
        neighbors[id].push(ringOffsets[r] + ((s - 1 + count) % count))

        // Inward parent
        if (r === 1) {
          neighbors[id].push(0)
        } else {
          const ratio = count / ringCounts[r - 1]
          const parentSector = Math.floor(s / ratio)
          neighbors[id].push(ringOffsets[r - 1] + parentSector)
        }

        // Outward children
        if (r + 1 < rings) {
          const nextCount = ringCounts[r + 1]
          if (nextCount === count) {
            neighbors[id].push(ringOffsets[r + 1] + s)
          } else {
            neighbors[id].push(ringOffsets[r + 1] + s * 2)
            neighbors[id].push(ringOffsets[r + 1] + s * 2 + 1)
          }
        }
      }
    }
  }

  return {
    cells,
    neighbors,
    ringCounts,
    ringOffsets,
    startId: 0,
    exitId: ringOffsets[rings - 1],
    viewWidth: viewSize,
    viewHeight: viewSize,
    cellSize: ringStep,
    padding,
    ringStep,
    centerX,
    centerY,
  }
}

function generateMaze(
  shape: MazeShape,
  algorithm: MazeAlgorithm,
  seedStr: string,
  rowsRaw: number,
  colsRaw: number,
  ringsRaw: number,
): GeneratedMaze {
  const rows = clampInt(rowsRaw, 8, 36)
  const cols = clampInt(colsRaw, 8, 36)
  const rings = clampInt(ringsRaw, 4, 12)
  const safeSeed = seedStr.trim() || DEFAULT_SEED

  const graph = buildMazeGraph(shape, rows, cols, rings)
  const total = graph.cells.length
  const adj: number[][] = Array.from({ length: total }, () => [])
  const rng = createRng(`${safeSeed}|${shape}|${algorithm}|${rows}x${cols}|${rings}`)

  const link = (a: number, b: number) => {
    adj[a].push(b)
    adj[b].push(a)
  }

  if (algorithm === 'dfs') {
    // Iterative Recursive Backtracker (DFS)
    const visited = new Uint8Array(total)
    const stack: number[] = [graph.startId]
    visited[graph.startId] = 1

    while (stack.length > 0) {
      const current = stack[stack.length - 1]
      const unvisited: number[] = []
      for (const nb of graph.neighbors[current]) {
        if (!visited[nb]) unvisited.push(nb)
      }
      if (unvisited.length === 0) {
        stack.pop()
      } else {
        const next = unvisited[Math.floor(rng() * unvisited.length)]
        visited[next] = 1
        link(current, next)
        stack.push(next)
      }
    }
  } else if (algorithm === 'prim') {
    // Randomized Prim's Algorithm
    const inMaze = new Uint8Array(total)
    const frontierEdges: Array<[number, number]> = []
    const startNode = Math.floor(rng() * total)
    inMaze[startNode] = 1
    for (const nb of graph.neighbors[startNode]) {
      frontierEdges.push([startNode, nb])
    }

    while (frontierEdges.length > 0) {
      const idx = Math.floor(rng() * frontierEdges.length)
      const [from, to] = frontierEdges[idx]
      frontierEdges[idx] = frontierEdges[frontierEdges.length - 1]
      frontierEdges.pop()

      if (inMaze[to]) continue
      inMaze[to] = 1
      link(from, to)
      for (const nb of graph.neighbors[to]) {
        if (!inMaze[nb]) frontierEdges.push([to, nb])
      }
    }
  } else {
    // Randomized Kruskal's Algorithm (Union-Find)
    const parent = new Int32Array(total)
    const rank = new Int32Array(total)
    for (let i = 0; i < total; i++) parent[i] = i

    const find = (x: number): number => {
      let root = x
      while (parent[root] !== root) root = parent[root]
      let curr = x
      while (parent[curr] !== root) {
        const nxt = parent[curr]
        parent[curr] = root
        curr = nxt
      }
      return root
    }

    const union = (a: number, b: number): boolean => {
      const ra = find(a)
      const rb = find(b)
      if (ra === rb) return false
      if (rank[ra] < rank[rb]) {
        parent[ra] = rb
      } else if (rank[ra] > rank[rb]) {
        parent[rb] = ra
      } else {
        parent[rb] = ra
        rank[ra]++
      }
      return true
    }

    const edges: Array<[number, number]> = []
    for (let u = 0; u < total; u++) {
      for (const v of graph.neighbors[u]) {
        if (u < v) edges.push([u, v])
      }
    }
    shuffleInPlace(edges, rng)
    for (const [u, v] of edges) {
      if (union(u, v)) {
        link(u, v)
      }
    }
  }

  // Exact BFS Shortest-Path Solver
  const prev = new Int32Array(total).fill(-1)
  const visitedBfs = new Uint8Array(total)
  const queue: number[] = [graph.startId]
  visitedBfs[graph.startId] = 1
  let qHead = 0

  while (qHead < queue.length) {
    const curr = queue[qHead++]
    if (curr === graph.exitId) break
    for (const nb of adj[curr]) {
      if (!visitedBfs[nb]) {
        visitedBfs[nb] = 1
        prev[nb] = curr
        queue.push(nb)
      }
    }
  }

  const solutionPath: number[] = []
  if (visitedBfs[graph.exitId]) {
    let curr = graph.exitId
    while (curr !== -1) {
      solutionPath.push(curr)
      curr = prev[curr]
    }
    solutionPath.reverse()
  }

  let deadEnds = 0
  for (let i = 0; i < total; i++) {
    if (i !== graph.startId && i !== graph.exitId && adj[i].length === 1) {
      deadEnds++
    }
  }

  return {
    shape,
    algorithm,
    seed: safeSeed,
    rows,
    cols,
    rings,
    ringCounts: graph.ringCounts,
    ringOffsets: graph.ringOffsets,
    cells: graph.cells,
    adj,
    startId: graph.startId,
    exitId: graph.exitId,
    solutionPath,
    deadEnds,
    viewWidth: graph.viewWidth,
    viewHeight: graph.viewHeight,
    cellSize: graph.cellSize,
    padding: graph.padding,
    ringStep: graph.ringStep,
    centerX: graph.centerX,
    centerY: graph.centerY,
  }
}

function buildMazeWallsPathD(maze: GeneratedMaze): string {
  const parts: string[] = []
  const isOpen = (a: number, b: number) => maze.adj[a].includes(b)

  if (maze.shape === 'rect') {
    const { rows, cols, cellSize, padding } = maze
    const x0 = padding
    const y0 = padding
    const w = cols * cellSize
    const h = rows * cellSize

    // Outer perimeter with entrance gap at top of (0,0) and exit gap at bottom of (rows-1, cols-1)
    parts.push(`M ${x0 + cellSize} ${y0} L ${x0 + w} ${y0}`)
    parts.push(`M ${x0 + w} ${y0} L ${x0 + w} ${y0 + h}`)
    parts.push(`M ${x0} ${y0 + h} L ${x0 + w - cellSize} ${y0 + h}`)
    parts.push(`M ${x0} ${y0} L ${x0} ${y0 + h}`)

    // Internal vertical walls
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c
        const b = a + 1
        if (!isOpen(a, b)) {
          const x = x0 + (c + 1) * cellSize
          const y1 = y0 + r * cellSize
          const y2 = y1 + cellSize
          parts.push(`M ${x} ${y1} L ${x} ${y2}`)
        }
      }
    }

    // Internal horizontal walls
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * cols + c
        const b = a + cols
        if (!isOpen(a, b)) {
          const x1 = x0 + c * cellSize
          const x2 = x1 + cellSize
          const y = y0 + (r + 1) * cellSize
          parts.push(`M ${x1} ${y} L ${x2} ${y}`)
        }
      }
    }

    return parts.join(' ')
  }

  // Polar walls
  const { rings, ringCounts, ringOffsets, ringStep, centerX, centerY, exitId } = maze
  const pt = (rad: number, theta: number) =>
    `${(centerX + Math.cos(theta) * rad).toFixed(2)} ${(centerY + Math.sin(theta) * rad).toFixed(2)}`

  for (let r = 1; r < rings; r++) {
    const count = ringCounts[r]
    const rInner = r * ringStep
    const rOuter = (r + 1) * ringStep

    for (let s = 0; s < count; s++) {
      const id = ringOffsets[r] + s
      const theta0 = -Math.PI / 2 + (s / count) * 2 * Math.PI
      const theta1 = -Math.PI / 2 + ((s + 1) / count) * 2 * Math.PI

      // Inward arc wall
      const parentId =
        r === 1 ? 0 : ringOffsets[r - 1] + Math.floor(s / (count / ringCounts[r - 1]))
      if (!isOpen(id, parentId)) {
        parts.push(
          `M ${pt(rInner, theta0)} A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 0 1 ${pt(rInner, theta1)}`,
        )
      }

      // CCW radial wall
      const ccwId = ringOffsets[r] + ((s - 1 + count) % count)
      if (!isOpen(id, ccwId)) {
        parts.push(`M ${pt(rInner, theta0)} L ${pt(rOuter, theta0)}`)
      }

      // Outer perimeter arc (skip exit doorway)
      if (r === rings - 1 && id !== exitId) {
        parts.push(
          `M ${pt(rOuter, theta0)} A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 0 1 ${pt(rOuter, theta1)}`,
        )
      }
    }
  }

  return parts.join(' ')
}

function buildMazeTrailPathD(maze: GeneratedMaze, cellIds: number[]): string {
  if (cellIds.length < 2) return ''
  const first = maze.cells[cellIds[0]]
  if (!first) return ''
  const parts: string[] = [`M ${first.cx.toFixed(2)} ${first.cy.toFixed(2)}`]

  for (let i = 1; i < cellIds.length; i++) {
    const prev = maze.cells[cellIds[i - 1]]
    const curr = maze.cells[cellIds[i]]
    if (!prev || !curr) continue
    if (maze.shape === 'polar' && prev.ring > 0 && prev.ring === curr.ring) {
      const rad = (curr.ring + 0.5) * maze.ringStep
      const delta = (curr.sector - prev.sector + curr.ringCount) % curr.ringCount
      const sweep = delta === 1 ? 1 : 0
      parts.push(
        `A ${rad.toFixed(2)} ${rad.toFixed(2)} 0 0 ${sweep} ${curr.cx.toFixed(2)} ${curr.cy.toFixed(2)}`,
      )
    } else {
      parts.push(`L ${curr.cx.toFixed(2)} ${curr.cy.toFixed(2)}`)
    }
  }
  return parts.join(' ')
}

function buildPolarCellPathD(maze: GeneratedMaze, cell: MazeCellMeta): string {
  const { ringStep, centerX, centerY } = maze
  const rInner = cell.ring * ringStep
  const rOuter = (cell.ring + 1) * ringStep
  const theta0 = -Math.PI / 2 + (cell.sector / cell.ringCount) * 2 * Math.PI
  const theta1 = -Math.PI / 2 + ((cell.sector + 1) / cell.ringCount) * 2 * Math.PI
  const pt = (rad: number, theta: number) =>
    `${(centerX + Math.cos(theta) * rad).toFixed(2)} ${(centerY + Math.sin(theta) * rad).toFixed(2)}`

  return [
    `M ${pt(rInner, theta0)}`,
    `L ${pt(rOuter, theta0)}`,
    `A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 0 1 ${pt(rOuter, theta1)}`,
    `L ${pt(rInner, theta1)}`,
    `A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 0 0 ${pt(rInner, theta0)}`,
    'Z',
  ].join(' ')
}

/* ============================================================================
   SUDOKU ENGINE (BITMASK MRV UNIQUE-SOLUTION GENERATOR)
   ============================================================================ */

const POPCOUNT_1024 = (() => {
  const tbl = new Uint8Array(1024)
  for (let i = 1; i < 1024; i++) {
    tbl[i] = tbl[i >> 1] + (i & 1)
  }
  return tbl
})()

const BOX_INDEX = (() => {
  const arr = new Uint8Array(81)
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9)
    const c = i % 9
    arr[i] = Math.floor(r / 3) * 3 + Math.floor(c / 3)
  }
  return arr
})()

const SUDOKU_TARGET_CLUES: Record<SudokuDifficulty, number> = {
  easy: 38,
  medium: 31,
  hard: 26,
  expert: 22,
}

function countSudokuSolutions(
  board: Int8Array,
  limit: number,
  maxNodes: number,
): { solutions: number; nodes: number } {
  const rowM = new Int32Array(9)
  const colM = new Int32Array(9)
  const boxM = new Int32Array(9)
  const work = Int8Array.from(board)

  for (let i = 0; i < 81; i++) {
    const d = work[i]
    if (d !== 0) {
      const bit = 1 << d
      const r = (i / 9) | 0
      const c = i % 9
      const b = BOX_INDEX[i]
      if ((rowM[r] & bit) || (colM[c] & bit) || (boxM[b] & bit)) {
        return { solutions: 0, nodes: 1 }
      }
      rowM[r] |= bit
      colM[c] |= bit
      boxM[b] |= bit
    }
  }

  let solutions = 0
  let nodes = 0

  const dfs = (): void => {
    if (solutions >= limit || nodes >= maxNodes) return
    nodes++

    let bestIdx = -1
    let bestMask = 0
    let bestCount = 10

    for (let i = 0; i < 81; i++) {
      if (work[i] !== 0) continue
      const r = (i / 9) | 0
      const c = i % 9
      const b = BOX_INDEX[i]
      const avail = ~(rowM[r] | colM[c] | boxM[b]) & 0x3fe
      if (avail === 0) return
      const cnt = POPCOUNT_1024[avail]
      if (cnt < bestCount) {
        bestCount = cnt
        bestIdx = i
        bestMask = avail
        if (cnt === 1) break
      }
    }

    if (bestIdx === -1) {
      solutions++
      return
    }

    const r = (bestIdx / 9) | 0
    const c = bestIdx % 9
    const b = BOX_INDEX[bestIdx]

    let mask = bestMask
    while (mask !== 0) {
      const bit = mask & -mask
      mask ^= bit
      const d = 31 - Math.clz32(bit)
      work[bestIdx] = d
      rowM[r] |= bit
      colM[c] |= bit
      boxM[b] |= bit

      dfs()

      work[bestIdx] = 0
      rowM[r] ^= bit
      colM[c] ^= bit
      boxM[b] ^= bit

      if (solutions >= limit || nodes >= maxNodes) return
    }
  }

  dfs()
  return { solutions: nodes >= maxNodes ? limit : solutions, nodes }
}

function generateSolvedSudokuGrid(rng: () => number): Int8Array {
  const board = new Int8Array(81)
  const rowM = new Int32Array(9)
  const colM = new Int32Array(9)
  const boxM = new Int32Array(9)

  // Fill independent diagonal 3x3 boxes first for instant randomness
  for (let box = 0; box < 9; box += 4) {
    const digits = shuffleInPlace([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)
    const br = Math.floor(box / 3) * 3
    const bc = (box % 3) * 3
    let idx = 0
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        const r = br + dr
        const c = bc + dc
        const d = digits[idx++]
        const bit = 1 << d
        board[r * 9 + c] = d
        rowM[r] |= bit
        colM[c] |= bit
        boxM[box] |= bit
      }
    }
  }

  const fill = (): boolean => {
    let bestIdx = -1
    let bestMask = 0
    let bestCount = 10

    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) continue
      const r = (i / 9) | 0
      const c = i % 9
      const b = BOX_INDEX[i]
      const avail = ~(rowM[r] | colM[c] | boxM[b]) & 0x3fe
      if (avail === 0) return false
      const cnt = POPCOUNT_1024[avail]
      if (cnt < bestCount) {
        bestCount = cnt
        bestIdx = i
        bestMask = avail
        if (cnt === 1) break
      }
    }

    if (bestIdx === -1) return true

    const candidates: number[] = []
    let mask = bestMask
    while (mask !== 0) {
      const bit = mask & -mask
      mask ^= bit
      candidates.push(31 - Math.clz32(bit))
    }
    shuffleInPlace(candidates, rng)

    const r = (bestIdx / 9) | 0
    const c = bestIdx % 9
    const b = BOX_INDEX[bestIdx]

    for (const d of candidates) {
      const bit = 1 << d
      board[bestIdx] = d
      rowM[r] |= bit
      colM[c] |= bit
      boxM[b] |= bit
      if (fill()) return true
      board[bestIdx] = 0
      rowM[r] ^= bit
      colM[c] ^= bit
      boxM[b] ^= bit
    }
    return false
  }

  fill()
  return board
}

function generateSudokuPuzzle(
  seedStr: string,
  difficulty: SudokuDifficulty,
  symmetric: boolean,
): GeneratedSudoku {
  const safeSeed = seedStr.trim() || DEFAULT_SEED
  const rng = createRng(`${safeSeed}|sudoku|${difficulty}|${symmetric ? 'sym' : 'asym'}`)
  const solution = generateSolvedSudokuGrid(rng)
  const targetClues = SUDOKU_TARGET_CLUES[difficulty]

  let totalNodes = 0
  const MAX_TOTAL_NODES = 180000
  const MAX_PER_CHECK_NODES = 12000
  const maxAttempts = difficulty === 'expert' ? 6 : difficulty === 'hard' ? 3 : 1

  let bestPuzzle = Int8Array.from(solution)
  let bestClues = 81

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (bestClues <= targetClues || totalNodes >= MAX_TOTAL_NODES) break
    const puzzle = Int8Array.from(solution)
    let clues = 81

    if (symmetric) {
      const halfIndices = Array.from({ length: 41 }, (_, i) => i)
      shuffleInPlace(halfIndices, rng)

      for (const i of halfIndices) {
        if (clues <= targetClues || totalNodes >= MAX_TOTAL_NODES) break
        const j = 80 - i
        const removeCount = i === j ? 1 : 2
        if (clues - removeCount < Math.max(17, targetClues - 1)) continue
        if (puzzle[i] === 0) continue

        const savedI = puzzle[i]
        const savedJ = puzzle[j]
        puzzle[i] = 0
        puzzle[j] = 0

        const check = countSudokuSolutions(puzzle, 2, MAX_PER_CHECK_NODES)
        totalNodes += check.nodes
        if (check.solutions === 1) {
          clues -= removeCount
        } else {
          puzzle[i] = savedI
          puzzle[j] = savedJ
        }
      }
    } else {
      const allIndices = Array.from({ length: 81 }, (_, i) => i)
      shuffleInPlace(allIndices, rng)

      for (const i of allIndices) {
        if (clues <= targetClues || totalNodes >= MAX_TOTAL_NODES) break
        if (puzzle[i] === 0) continue

        const saved = puzzle[i]
        puzzle[i] = 0

        const check = countSudokuSolutions(puzzle, 2, MAX_PER_CHECK_NODES)
        totalNodes += check.nodes
        if (check.solutions === 1) {
          clues -= 1
        } else {
          puzzle[i] = saved
        }
      }
    }

    if (clues < bestClues) {
      bestClues = clues
      bestPuzzle = puzzle
    }
  }

  return {
    seed: safeSeed,
    difficulty,
    symmetric,
    puzzle: Array.from(bestPuzzle),
    solution: Array.from(solution),
    clues: bestClues,
  }
}

function getSudokuConflicts(values: number[]): Set<number> {
  const conflicts = new Set<number>()
  for (let i = 0; i < 81; i++) {
    const v = values[i]
    if (v === 0) continue
    const r = (i / 9) | 0
    const c = i % 9
    const br = Math.floor(r / 3) * 3
    const bc = Math.floor(c / 3) * 3

    for (let k = 0; k < 9; k++) {
      const rIdx = r * 9 + k
      if (rIdx !== i && values[rIdx] === v) {
        conflicts.add(i)
        conflicts.add(rIdx)
      }
      const cIdx = k * 9 + c
      if (cIdx !== i && values[cIdx] === v) {
        conflicts.add(i)
        conflicts.add(cIdx)
      }
      const bIdx = (br + Math.floor(k / 3)) * 9 + (bc + (k % 3))
      if (bIdx !== i && values[bIdx] === v) {
        conflicts.add(i)
        conflicts.add(bIdx)
      }
    }
  }
  return conflicts
}

/* ============================================================================
   PRINT-READY SVG & HIGH-RES PNG EXPORTERS
   ============================================================================ */

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function buildMazePrintSvg(
  maze: GeneratedMaze,
  layout: ExportLayout,
  metaLine: string,
  puzzleTitle: string,
  solutionTitle: string,
): { svg: string; width: number; height: number } {
  const wallD = buildMazeWallsPathD(maze)
  const solD = buildMazeTrailPathD(maze, maze.solutionPath)
  const strokeW = maze.shape === 'rect' ? (maze.cellSize <= 18 ? 2 : 2.5) : 2.2
  const headerH = 54
  const gap = 36
  const singleW = maze.viewWidth
  const singleH = maze.viewHeight
  const totalW = layout === 'both' ? singleW * 2 + gap : singleW
  const totalH = singleH + headerH + 22

  const startCell = maze.cells[maze.startId]
  const exitCell = maze.cells[maze.exitId]
  const markerFont = maze.shape === 'rect' ? Math.max(9, Math.round(maze.cellSize * 0.52)) : 12

  const renderPanel = (offsetX: number, label: string, withSolution: boolean) => `
    <g transform="translate(${offsetX}, ${headerH})">
      <text x="${singleW / 2}" y="-10" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="700" fill="#222222">${escapeXml(label)}</text>
      ${
        withSolution && solD
          ? `<path d="${solD}" fill="none" stroke="#c81e1e" stroke-width="${Math.max(2, strokeW * 1.15).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 4" />`
          : ''
      }
      <path d="${wallD}" fill="none" stroke="#111111" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${startCell.cx.toFixed(2)}" cy="${startCell.cy.toFixed(2)}" r="${(markerFont * 0.68).toFixed(2)}" fill="#111111" />
      <text x="${startCell.cx.toFixed(2)}" y="${startCell.cy.toFixed(2)}" dy="0.35em" text-anchor="middle" font-family="ui-monospace, monospace" font-size="${markerFont}" font-weight="700" fill="#ffffff">S</text>
      <circle cx="${exitCell.cx.toFixed(2)}" cy="${exitCell.cy.toFixed(2)}" r="${(markerFont * 0.68).toFixed(2)}" fill="#ffffff" stroke="#111111" stroke-width="1.8" />
      <text x="${exitCell.cx.toFixed(2)}" y="${exitCell.cy.toFixed(2)}" dy="0.35em" text-anchor="middle" font-family="ui-monospace, monospace" font-size="${markerFont}" font-weight="700" fill="#111111">E</text>
    </g>
  `

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
    `<rect width="${totalW}" height="${totalH}" fill="#ffffff" />`,
    `<text x="${totalW / 2}" y="22" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" fill="#555555">${escapeXml(metaLine)}</text>`,
    renderPanel(0, puzzleTitle, false),
    layout === 'both' ? renderPanel(singleW + gap, solutionTitle, true) : '',
    `</svg>`,
  ].join('\n')

  return { svg, width: totalW, height: totalH }
}

function buildSudokuPrintSvg(
  sudoku: GeneratedSudoku,
  layout: ExportLayout,
  metaLine: string,
  puzzleTitle: string,
  solutionTitle: string,
): { svg: string; width: number; height: number } {
  const cellSize = 48
  const gridSize = cellSize * 9
  const pad = 28
  const headerH = 56
  const gap = 44
  const panelW = gridSize + pad * 2
  const totalW = layout === 'both' ? panelW * 2 + gap : panelW
  const totalH = gridSize + pad * 2 + headerH

  const renderGrid = (offsetX: number, label: string, showAnswer: boolean) => {
    const lines: string[] = []
    lines.push(`<g transform="translate(${offsetX + pad}, ${headerH + pad / 2})">`)
    lines.push(
      `<text x="${gridSize / 2}" y="-12" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="700" fill="#222222">${escapeXml(label)}</text>`,
    )
    lines.push(`<rect x="0" y="0" width="${gridSize}" height="${gridSize}" fill="#ffffff" />`)

    for (let i = 0; i <= 9; i++) {
      const pos = i * cellSize
      const thick = i % 3 === 0
      const sw = thick ? 3 : 1
      const stroke = thick ? '#111111' : '#777777'
      lines.push(`<line x1="${pos}" y1="0" x2="${pos}" y2="${gridSize}" stroke="${stroke}" stroke-width="${sw}" />`)
      lines.push(`<line x1="0" y1="${pos}" x2="${gridSize}" y2="${pos}" stroke="${stroke}" stroke-width="${sw}" />`)
    }

    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0
      const c = i % 9
      const given = sudoku.puzzle[i]
      const val = showAnswer ? sudoku.solution[i] : given
      if (val === 0) continue
      const isGiven = given !== 0
      const x = (c + 0.5) * cellSize
      const y = (r + 0.5) * cellSize
      lines.push(
        `<text x="${x}" y="${y}" dy="0.35em" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace" font-size="${isGiven ? 24 : 21}" font-weight="${isGiven ? 700 : 500}" fill="${isGiven ? '#111111' : '#b91c1c'}">${val}</text>`,
      )
    }

    lines.push('</g>')
    return lines.join('\n')
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
    `<rect width="${totalW}" height="${totalH}" fill="#ffffff" />`,
    `<text x="${totalW / 2}" y="24" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" fill="#555555">${escapeXml(metaLine)}</text>`,
    renderGrid(0, puzzleTitle, false),
    layout === 'both' ? renderGrid(panelW + gap, solutionTitle, true) : '',
    `</svg>`,
  ].join('\n')

  return { svg, width: totalW, height: totalH }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportSvgFile(svg: string, filename: string): void {
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename)
}

function exportPngFromSvg(svg: string, width: number, height: number, filename: string): void {
  const scale = width > 900 ? 2 : 3
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, filename)
      }, 'image/png')
    }
    URL.revokeObjectURL(url)
  }
  img.onerror = () => {
    URL.revokeObjectURL(url)
  }
  img.src = url
}

/* ============================================================================
   TRILINGUAL COPY (en / zh-CN / ja)
   ============================================================================ */

interface CopyShape {
  tabMaze: string
  tabSudoku: string
  studioEyebrow: string
  studioTitle: string
  controlsEyebrow: string
  controlsTitle: string
  exportEyebrow: string
  exportTitle: string
  seedLabel: string
  seedPlaceholder: string
  copySeed: string
  exportLayoutLabel: string
  exportPuzzleOnly: string
  exportSideBySide: string
  exportSvg: string
  exportPng: string
  // Maze
  mazeShapeLabel: string
  shapeRect: string
  shapePolar: string
  mazeAlgoLabel: string
  algoDfs: string
  algoDfsDesc: string
  algoPrim: string
  algoPrimDesc: string
  algoKruskal: string
  algoKruskalDesc: string
  rowsLabel: string
  colsLabel: string
  ringsLabel: string
  newRandomMaze: string
  showSolution: string
  resetWalk: string
  mazePlayEyebrow: string
  mazePlayTitle: string
  mazePlayHint: string
  statOptimalPath: string
  statDeadEnds: string
  statCells: string
  statSteps: string
  statTime: string
  mazeWonTitle: string
  mazeWonDesc: (steps: number, optimal: number, timeStr: string) => string
  dpadLabel: string
  printMazePuzzle: string
  printMazeSolution: string
  // Sudoku
  sudokuDiffLabel: string
  diffEasy: string
  diffMedium: string
  diffHard: string
  diffExpert: string
  symmetryLabel: string
  newRandomSudoku: string
  sudokuPlayEyebrow: string
  sudokuPlayTitle: string
  sudokuPlayHint: string
  notesMode: string
  hintBtn: string
  checkBtn: string
  showAnswer: string
  hideAnswer: string
  resetBoard: string
  eraseBtn: string
  stringLabel: string
  copyString: string
  statClues: string
  statRemaining: string
  statConflicts: string
  statHints: string
  sudokuWonTitle: string
  sudokuWonDesc: (timeStr: string, hints: number) => string
  checkAllGood: (correct: number, empty: number) => string
  checkHasErrors: (wrong: number, correct: number) => string
  printSudokuPuzzle: string
  printSudokuSolution: string
}

const COPY: Record<LocaleId, CopyShape> = {
  en: {
    tabMaze: 'Maze Studio',
    tabSudoku: 'Sudoku Studio',
    studioEyebrow: 'Interactive Puzzle Workbench',
    studioTitle: 'Maze & Sudoku Generator',
    controlsEyebrow: 'Generator Parameters',
    controlsTitle: 'Algorithm & Geometry',
    exportEyebrow: 'Print-Ready Exports',
    exportTitle: 'SVG Vector & High-Res PNG',
    seedLabel: 'Deterministic Seed',
    seedPlaceholder: 'e.g. 20261218',
    copySeed: 'Copy Seed',
    exportLayoutLabel: 'Print Sheet Layout',
    exportPuzzleOnly: 'Puzzle Only',
    exportSideBySide: 'Side-by-Side (Puzzle + Key)',
    exportSvg: 'Export SVG',
    exportPng: 'Export High-Res PNG',
    mazeShapeLabel: 'Maze Geometry',
    shapeRect: 'Rectangular Grid',
    shapePolar: 'Circular / Polar',
    mazeAlgoLabel: 'Carving Algorithm',
    algoDfs: 'Recursive Backtracker (DFS)',
    algoDfsDesc: 'Long, winding corridors with deep twists and fewer junctions.',
    algoPrim: "Randomized Prim's",
    algoPrimDesc: 'Organic, radial branching with abundant short dead-ends.',
    algoKruskal: "Randomized Kruskal's",
    algoKruskalDesc: 'Balanced union-find spanning tree with even texture everywhere.',
    rowsLabel: 'Rows (8–36)',
    colsLabel: 'Cols (8–36)',
    ringsLabel: 'Rings (4–12)',
    newRandomMaze: 'New Random Maze',
    showSolution: 'Show BFS Solution',
    resetWalk: 'Reset Walk',
    mazePlayEyebrow: 'Playable Labyrinth',
    mazePlayTitle: 'Navigate Start (S) → Exit (E)',
    mazePlayHint: 'Use Arrow keys / WASD, the D-pad, or click an adjacent open cell to move.',
    statOptimalPath: 'Shortest Path',
    statDeadEnds: 'Dead Ends',
    statCells: 'Total Cells',
    statSteps: 'Your Steps',
    statTime: 'Elapsed',
    mazeWonTitle: 'Maze Escaped!',
    mazeWonDesc: (steps, optimal, timeStr) =>
      `Solved in ${steps} steps (optimal BFS: ${optimal}) · Time ${timeStr}`,
    dpadLabel: 'Touch / On-Screen D-Pad',
    printMazePuzzle: 'MAZE PUZZLE',
    printMazeSolution: 'SOLUTION KEY',
    sudokuDiffLabel: 'Difficulty Tier',
    diffEasy: 'Easy (~38 clues)',
    diffMedium: 'Medium (~31 clues)',
    diffHard: 'Hard (~26 clues)',
    diffExpert: 'Expert (~22 clues)',
    symmetryLabel: '180° Rotational Symmetry',
    newRandomSudoku: 'New Random Sudoku',
    sudokuPlayEyebrow: 'Unique-Solution 9×9 Grid',
    sudokuPlayTitle: 'Interactive Sudoku Board',
    sudokuPlayHint: 'Select a cell and press 1–9 (or tap pad). Press N to toggle Pencil Notes.',
    notesMode: 'Pencil Notes (N)',
    hintBtn: 'Hint',
    checkBtn: 'Check Progress',
    showAnswer: 'Show Solution',
    hideAnswer: 'Hide Solution',
    resetBoard: 'Reset',
    eraseBtn: 'Erase',
    stringLabel: '81-Character Puzzle String',
    copyString: 'Copy 81-Char',
    statClues: 'Given Clues',
    statRemaining: 'Cells Left',
    statConflicts: 'Conflicts',
    statHints: 'Hints Used',
    sudokuWonTitle: 'Sudoku Solved!',
    sudokuWonDesc: (timeStr, hints) =>
      `Completed cleanly in ${timeStr} with ${hints} hint${hints === 1 ? '' : 's'}.`,
    checkAllGood: (correct, empty) =>
      `All ${correct} filled entries are valid! ${empty} cell${empty === 1 ? '' : 's'} remaining.`,
    checkHasErrors: (wrong, correct) =>
      `Found ${wrong} incorrect cell${wrong === 1 ? '' : 's'} (highlighted) · ${correct} correct.`,
    printSudokuPuzzle: 'SUDOKU PUZZLE',
    printSudokuSolution: 'ANSWER KEY',
  },
  'zh-CN': {
    tabMaze: '迷宫工坊',
    tabSudoku: '数独工坊',
    studioEyebrow: '交互式益智谜题工作室',
    studioTitle: '迷宫与数独生成器',
    controlsEyebrow: '生成参数',
    controlsTitle: '算法与网格规格',
    exportEyebrow: '打印级导出',
    exportTitle: '矢量 SVG 与高清 PNG',
    seedLabel: '确定性随机种子',
    seedPlaceholder: '例如 20261218',
    copySeed: '复制种子',
    exportLayoutLabel: '打印排版模式',
    exportPuzzleOnly: '仅题目',
    exportSideBySide: '左右对照（题目 + 答案）',
    exportSvg: '导出 SVG',
    exportPng: '导出高清 PNG',
    mazeShapeLabel: '迷宫形状',
    shapeRect: '矩形网格',
    shapePolar: '圆形 / 极坐标迷宫',
    mazeAlgoLabel: '生成算法',
    algoDfs: '递归回溯（DFS）',
    algoDfsDesc: '生成蜿蜒狭长的主通道，转折深、岔路较少。',
    algoPrim: '随机 Prim 算法',
    algoPrimDesc: '呈有机放射状分支，短死胡同分布丰富。',
    algoKruskal: '随机 Kruskal 算法（并查集）',
    algoKruskalDesc: '全局均衡连通的生成树，各区域纹理均匀。',
    rowsLabel: '行数 (8–36)',
    colsLabel: '列数 (8–36)',
    ringsLabel: '环数 (4–12)',
    newRandomMaze: '生成随机新迷宫',
    showSolution: '显示 BFS 最短路径',
    resetWalk: '重置路线',
    mazePlayEyebrow: '浏览器可玩迷宫',
    mazePlayTitle: '从起点 (S) 走到出口 (E)',
    mazePlayHint: '支持方向键 / WASD、屏幕方向键，或直接点击相邻可通行格移动。',
    statOptimalPath: '最短步数',
    statDeadEnds: '死胡同数',
    statCells: '格子总数',
    statSteps: '已走步数',
    statTime: '用时',
    mazeWonTitle: '成功走出迷宫！',
    mazeWonDesc: (steps, optimal, timeStr) =>
      `共走 ${steps} 步（BFS 最优解 ${optimal} 步）· 用时 ${timeStr}`,
    dpadLabel: '屏幕方向键',
    printMazePuzzle: '迷宫题目',
    printMazeSolution: '参考答案',
    sudokuDiffLabel: '难度分级',
    diffEasy: '简单（约 38 提示数）',
    diffMedium: '中等（约 31 提示数）',
    diffHard: '困难（约 26 提示数）',
    diffExpert: '专家（约 22 提示数）',
    symmetryLabel: '180° 中心旋转对称挖空',
    newRandomSudoku: '生成随机新数独',
    sudokuPlayEyebrow: '真唯一解 9×9 棋盘',
    sudokuPlayTitle: '交互式数独盘面',
    sudokuPlayHint: '选中格子后按键盘 1–9 或点击数字键输入；按 N 键切换候选笔记模式。',
    notesMode: '候选笔记 (N)',
    hintBtn: '提示一格',
    checkBtn: '检查进度',
    showAnswer: '显示答案',
    hideAnswer: '隐藏答案',
    resetBoard: '清空重填',
    eraseBtn: '擦除',
    stringLabel: '81 位标准数独字符串',
    copyString: '复制 81 位串',
    statClues: '初始提示数',
    statRemaining: '剩余空格',
    statConflicts: '规则冲突',
    statHints: '已用提示',
    sudokuWonTitle: '恭喜完成数独！',
    sudokuWonDesc: (timeStr, hints) => `完美通关！用时 ${timeStr}，共使用 ${hints} 次提示。`,
    checkAllGood: (correct, empty) => `已填的 ${correct} 格全部正确！还剩 ${empty} 个空格。`,
    checkHasErrors: (wrong, correct) => `发现 ${wrong} 格填写有误（已标红）· 另有 ${correct} 格正确。`,
    printSudokuPuzzle: '数独题目',
    printSudokuSolution: '标准答案',
  },
  ja: {
    tabMaze: '迷路スタジオ',
    tabSudoku: '数独スタジオ',
    studioEyebrow: 'インタラクティブパズル工房',
    studioTitle: '迷路＆数独ジェネレーター',
    controlsEyebrow: '生成パラメータ',
    controlsTitle: 'アルゴリズムと形状',
    exportEyebrow: '印刷対応エクスポート',
    exportTitle: 'SVG ベクター＆高解像度 PNG',
    seedLabel: '再現シード値',
    seedPlaceholder: '例: 20261218',
    copySeed: 'シードをコピー',
    exportLayoutLabel: '印刷レイアウト',
    exportPuzzleOnly: '問題のみ',
    exportSideBySide: '左右並び（問題＋解答）',
    exportSvg: 'SVG を書き出し',
    exportPng: '高解像度 PNG を書き出し',
    mazeShapeLabel: '迷路の形状',
    shapeRect: '長方形グリッド',
    shapePolar: '円形 / 極座標迷路',
    mazeAlgoLabel: '生成アルゴリズム',
    algoDfs: '再帰バックトラッカー (DFS)',
    algoDfsDesc: '長く曲がりくねった通路が特徴で、分岐が少なめです。',
    algoPrim: 'ランダム化プリム法',
    algoPrimDesc: '有機的に放射分岐し、短い行き止まりが豊富に生まれます。',
    algoKruskal: 'ランダム化クラスカル法',
    algoKruskalDesc: 'Union-Find による均整の取れた全域木で均一な手触りです。',
    rowsLabel: '行数 (8–36)',
    colsLabel: '列数 (8–36)',
    ringsLabel: 'リング数 (4–12)',
    newRandomMaze: '新しい迷路を生成',
    showSolution: 'BFS 最短経路を表示',
    resetWalk: '位置をリセット',
    mazePlayEyebrow: 'プレイ可能な迷路',
    mazePlayTitle: 'スタート (S) → ゴール (E)',
    mazePlayHint: '矢印キー / WASD、画面十字キー、または隣接する通行可能セルのクリックで移動。',
    statOptimalPath: '最短手数',
    statDeadEnds: '行き止まり',
    statCells: '総セル数',
    statSteps: '移動歩数',
    statTime: '経過時間',
    mazeWonTitle: '迷路クリア！',
    mazeWonDesc: (steps, optimal, timeStr) =>
      `${steps} 歩でゴール（最短 BFS: ${optimal} 歩）・タイム ${timeStr}`,
    dpadLabel: '画面コントロール',
    printMazePuzzle: 'MAZE PUZZLE',
    printMazeSolution: 'SOLUTION KEY',
    sudokuDiffLabel: '難易度',
    diffEasy: '初級（ヒント約38）',
    diffMedium: '中級（ヒント約31）',
    diffHard: '上級（ヒント約26）',
    diffExpert: '達人（ヒント約22）',
    symmetryLabel: '180° 点対称配置',
    newRandomSudoku: '新しい数独を生成',
    sudokuPlayEyebrow: '唯一解保証 9×9 盤面',
    sudokuPlayTitle: 'インタラクティブ数独',
    sudokuPlayHint: 'マスを選んで 1〜9 を入力（またはキーパッド）。N キーでメモ切替。',
    notesMode: '候補メモ (N)',
    hintBtn: 'ヒント',
    checkBtn: '進捗チェック',
    showAnswer: '解答を表示',
    hideAnswer: '解答を隠す',
    resetBoard: 'リセット',
    eraseBtn: '消去',
    stringLabel: '81文字パズル文字列',
    copyString: '81文字コピー',
    statClues: '初期ヒント',
    statRemaining: '残り空マス',
    statConflicts: '重複エラー',
    statHints: 'ヒント回数',
    sudokuWonTitle: '数独クリア！',
    sudokuWonDesc: (timeStr, hints) => `タイム ${timeStr}（ヒント ${hints} 回）で完全制覇！`,
    checkAllGood: (correct, empty) =>
      `入力済みの ${correct} マスはすべて正解です！残り ${empty} マス。`,
    checkHasErrors: (wrong, correct) =>
      `${wrong} マスに誤りがあります（赤強調）・${correct} マス正解。`,
    printSudokuPuzzle: 'SUDOKU PUZZLE',
    printSudokuSolution: 'ANSWER KEY',
  },
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

export function MazePuzzleGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [activeTab, setActiveTab] = useState<StudioTab>('maze')

  /* -------------------- MAZE STATE -------------------- */
  const [mazeShape, setMazeShape] = useState<MazeShape>('rect')
  const [mazeAlgo, setMazeAlgo] = useState<MazeAlgorithm>('dfs')
  const [mazeRows, setMazeRows] = useState<number>(16)
  const [mazeCols, setMazeCols] = useState<number>(16)
  const [mazeRowsInput, setMazeRowsInput] = useState<string>('16')
  const [mazeColsInput, setMazeColsInput] = useState<string>('16')
  const [mazeRings, setMazeRings] = useState<number>(7)
  const [mazeSeed, setMazeSeed] = useState<string>(DEFAULT_SEED)
  const [showMazeSolution, setShowMazeSolution] = useState<boolean>(false)
  const [mazeExportLayout, setMazeExportLayout] = useState<ExportLayout>('both')

  const commitMazeRows = useCallback(() => {
    const trimmed = mazeRowsInput.trim()
    if (trimmed === '') {
      setMazeRowsInput(String(mazeRows))
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) {
      setMazeRowsInput(String(mazeRows))
      return
    }
    const clamped = clampInt(parsed, 8, 36)
    setMazeRows(clamped)
    setMazeRowsInput(String(clamped))
  }, [mazeRows, mazeRowsInput])

  const commitMazeCols = useCallback(() => {
    const trimmed = mazeColsInput.trim()
    if (trimmed === '') {
      setMazeColsInput(String(mazeCols))
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) {
      setMazeColsInput(String(mazeCols))
      return
    }
    const clamped = clampInt(parsed, 8, 36)
    setMazeCols(clamped)
    setMazeColsInput(String(clamped))
  }, [mazeCols, mazeColsInput])

  const maze = useMemo(
    () => generateMaze(mazeShape, mazeAlgo, mazeSeed, mazeRows, mazeCols, mazeRings),
    [mazeShape, mazeAlgo, mazeSeed, mazeRows, mazeCols, mazeRings],
  )

  const mazeWallsD = useMemo(() => buildMazeWallsPathD(maze), [maze])
  const mazeSolutionD = useMemo(
    () => buildMazeTrailPathD(maze, maze.solutionPath),
    [maze],
  )

  const [playerCell, setPlayerCell] = useState<number>(maze.startId)
  const [trail, setTrail] = useState<number[]>([maze.startId])
  const [mazeSteps, setMazeSteps] = useState<number>(0)
  const [mazeElapsed, setMazeElapsed] = useState<number>(0)
  const [mazeTimerActive, setMazeTimerActive] = useState<boolean>(false)
  const [mazeWon, setMazeWon] = useState<boolean>(false)

  // Sync player walk state whenever maze changes
  useEffect(() => {
    setPlayerCell(maze.startId)
    setTrail([maze.startId])
    setMazeSteps(0)
    setMazeElapsed(0)
    setMazeTimerActive(false)
    setMazeWon(false)
  }, [maze])

  // Maze live timer
  useEffect(() => {
    if (!mazeTimerActive || mazeWon) return
    const id = window.setInterval(() => {
      setMazeElapsed((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [mazeTimerActive, mazeWon])

  const movePlayerTo = useCallback(
    (targetId: number) => {
      if (mazeWon) return
      if (!maze.adj[playerCell]?.includes(targetId)) return

      setPlayerCell(targetId)
      setMazeSteps((prev) => prev + 1)
      if (!mazeTimerActive) setMazeTimerActive(true)
      setTrail((prev) => {
        if (prev.length >= 2 && prev[prev.length - 2] === targetId) {
          return prev.slice(0, -1)
        }
        return [...prev, targetId]
      })
      if (targetId === maze.exitId) {
        setMazeWon(true)
        setMazeTimerActive(false)
      }
    },
    [maze, playerCell, mazeWon, mazeTimerActive],
  )

  const moveMazeDirection = useCallback(
    (dx: number, dy: number) => {
      if (mazeWon) return
      const curr = maze.cells[playerCell]
      if (!curr) return

      if (maze.shape === 'rect') {
        const nr = curr.row + dy
        const nc = curr.col + dx
        if (nr < 0 || nr >= maze.rows || nc < 0 || nc >= maze.cols) return
        const targetId = nr * maze.cols + nc
        movePlayerTo(targetId)
        return
      }

      // Polar directional matching by centroid dot product
      let bestId = -1
      let bestDot = 0.25
      for (const nbId of maze.adj[playerCell]) {
        const nb = maze.cells[nbId]
        const vx = nb.cx - curr.cx
        const vy = nb.cy - curr.cy
        const len = Math.hypot(vx, vy)
        if (len === 0) continue
        const dot = (vx * dx + vy * dy) / len
        if (dot > bestDot) {
          bestDot = dot
          bestId = nbId
        }
      }
      if (bestId !== -1) movePlayerTo(bestId)
    },
    [maze, playerCell, mazeWon, movePlayerTo],
  )

  const resetMazeWalk = useCallback(() => {
    setPlayerCell(maze.startId)
    setTrail([maze.startId])
    setMazeSteps(0)
    setMazeElapsed(0)
    setMazeTimerActive(false)
    setMazeWon(false)
  }, [maze.startId])

  const mazeTrailD = useMemo(() => buildMazeTrailPathD(maze, trail), [maze, trail])

  const openNeighbors = useMemo(() => new Set(maze.adj[playerCell] ?? []), [maze, playerCell])

  /* -------------------- SUDOKU STATE -------------------- */
  const [sudokuDifficulty, setSudokuDifficulty] = useState<SudokuDifficulty>('medium')
  const [sudokuSymmetric, setSudokuSymmetric] = useState<boolean>(true)
  const [sudokuSeed, setSudokuSeed] = useState<string>(DEFAULT_SEED)
  const [sudokuExportLayout, setSudokuExportLayout] = useState<ExportLayout>('both')

  const sudoku = useMemo(
    () => generateSudokuPuzzle(sudokuSeed, sudokuDifficulty, sudokuSymmetric),
    [sudokuSeed, sudokuDifficulty, sudokuSymmetric],
  )

  const [boardValues, setBoardValues] = useState<number[]>(() => [...sudoku.puzzle])
  const [boardNotes, setBoardNotes] = useState<number[]>(() => new Array(81).fill(0))
  const [selectedCell, setSelectedCell] = useState<number | null>(null)
  const [notesMode, setNotesMode] = useState<boolean>(false)
  const [showSudokuSolution, setShowSudokuSolution] = useState<boolean>(false)
  const [wrongCells, setWrongCells] = useState<Set<number>>(() => new Set())
  const [checkFeedback, setCheckFeedback] = useState<SudokuCheckFeedback | null>(null)
  const [hintsUsed, setHintsUsed] = useState<number>(0)
  const [sudokuElapsed, setSudokuElapsed] = useState<number>(0)
  const [sudokuTimerActive, setSudokuTimerActive] = useState<boolean>(false)
  const [sudokuWon, setSudokuWon] = useState<boolean>(false)

  // Reset playable board whenever generated puzzle changes
  useEffect(() => {
    setBoardValues([...sudoku.puzzle])
    setBoardNotes(new Array(81).fill(0))
    setSelectedCell(null)
    setShowSudokuSolution(false)
    setWrongCells(new Set())
    setCheckFeedback(null)
    setHintsUsed(0)
    setSudokuElapsed(0)
    setSudokuTimerActive(false)
    setSudokuWon(false)
  }, [sudoku])

  // Sudoku live timer
  useEffect(() => {
    if (!sudokuTimerActive || sudokuWon) return
    const id = window.setInterval(() => {
      setSudokuElapsed((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [sudokuTimerActive, sudokuWon])

  const conflicts = useMemo(() => getSudokuConflicts(boardValues), [boardValues])

  const remainingCells = useMemo(
    () => boardValues.reduce((acc, v) => acc + (v === 0 ? 1 : 0), 0),
    [boardValues],
  )

  const digitCounts = useMemo(() => {
    const counts = new Array(10).fill(0)
    for (const v of boardValues) {
      if (v >= 1 && v <= 9) counts[v]++
    }
    return counts
  }, [boardValues])

  const sudokuString81 = useMemo(() => sudoku.puzzle.join(''), [sudoku.puzzle])

  const applySudokuDigit = useCallback(
    (digit: number) => {
      if (selectedCell === null || sudokuWon || showSudokuSolution) return
      if (sudoku.puzzle[selectedCell] !== 0) return

      if (!sudokuTimerActive) setSudokuTimerActive(true)
      setCheckFeedback(null)
      setWrongCells((prev) => {
        if (!prev.has(selectedCell)) return prev
        const next = new Set(prev)
        next.delete(selectedCell)
        return next
      })

      if (digit === 0) {
        setBoardValues((prev) => {
          const next = [...prev]
          next[selectedCell] = 0
          return next
        })
        setBoardNotes((prev) => {
          const next = [...prev]
          next[selectedCell] = 0
          return next
        })
        return
      }

      if (notesMode) {
        if (boardValues[selectedCell] !== 0) return
        setBoardNotes((prev) => {
          const next = [...prev]
          next[selectedCell] = prev[selectedCell] ^ (1 << digit)
          return next
        })
        return
      }

      const nextValues = [...boardValues]
      nextValues[selectedCell] = digit
      setBoardValues(nextValues)

      // Clear notes on this cell & matching pencil digit in peer row/col/box
      const r = (selectedCell / 9) | 0
      const c = selectedCell % 9
      const br = Math.floor(r / 3) * 3
      const bc = Math.floor(c / 3) * 3
      const clearBit = ~(1 << digit)
      setBoardNotes((prev) => {
        const next = [...prev]
        next[selectedCell] = 0
        for (let k = 0; k < 9; k++) {
          next[r * 9 + k] &= clearBit
          next[k * 9 + c] &= clearBit
          next[(br + Math.floor(k / 3)) * 9 + (bc + (k % 3))] &= clearBit
        }
        return next
      })

      // Auto-check victory
      let isComplete = true
      for (let i = 0; i < 81; i++) {
        if (nextValues[i] !== sudoku.solution[i]) {
          isComplete = false
          break
        }
      }
      if (isComplete) {
        setSudokuWon(true)
        setSudokuTimerActive(false)
      }
    },
    [selectedCell, sudokuWon, showSudokuSolution, sudoku, sudokuTimerActive, notesMode, boardValues],
  )

  const handleSudokuHint = useCallback(() => {
    if (sudokuWon || showSudokuSolution) return
    let target = -1
    if (
      selectedCell !== null &&
      sudoku.puzzle[selectedCell] === 0 &&
      boardValues[selectedCell] !== sudoku.solution[selectedCell]
    ) {
      target = selectedCell
    } else {
      const candidates: number[] = []
      for (let i = 0; i < 81; i++) {
        if (sudoku.puzzle[i] === 0 && boardValues[i] !== sudoku.solution[i]) {
          candidates.push(i)
        }
      }
      if (candidates.length === 0) return
      target = candidates[Math.floor(Math.random() * candidates.length)]
    }

    const answerDigit = sudoku.solution[target]
    const nextValues = [...boardValues]
    nextValues[target] = answerDigit
    setBoardValues(nextValues)
    setSelectedCell(target)
    setHintsUsed((h) => h + 1)
    setCheckFeedback(null)
    if (!sudokuTimerActive) setSudokuTimerActive(true)

    const r = (target / 9) | 0
    const c = target % 9
    const br = Math.floor(r / 3) * 3
    const bc = Math.floor(c / 3) * 3
    const clearBit = ~(1 << answerDigit)
    setBoardNotes((prev) => {
      const next = [...prev]
      next[target] = 0
      for (let k = 0; k < 9; k++) {
        next[r * 9 + k] &= clearBit
        next[k * 9 + c] &= clearBit
        next[(br + Math.floor(k / 3)) * 9 + (bc + (k % 3))] &= clearBit
      }
      return next
    })
    setWrongCells((prev) => {
      const next = new Set(prev)
      next.delete(target)
      return next
    })

    let isComplete = true
    for (let i = 0; i < 81; i++) {
      if (nextValues[i] !== sudoku.solution[i]) {
        isComplete = false
        break
      }
    }
    if (isComplete) {
      setSudokuWon(true)
      setSudokuTimerActive(false)
    }
  }, [sudokuWon, showSudokuSolution, selectedCell, sudoku, boardValues, sudokuTimerActive])

  const handleCheckProgress = useCallback(() => {
    let correct = 0
    let wrong = 0
    let empty = 0
    const wrongSet = new Set<number>()

    for (let i = 0; i < 81; i++) {
      if (sudoku.puzzle[i] !== 0) continue
      const v = boardValues[i]
      if (v === 0) {
        empty++
      } else if (v === sudoku.solution[i]) {
        correct++
      } else {
        wrong++
        wrongSet.add(i)
      }
    }

    setWrongCells(wrongSet)
    setCheckFeedback({ correct, wrong, empty })
  }, [boardValues, sudoku])

  const handleResetSudokuBoard = useCallback(() => {
    setBoardValues([...sudoku.puzzle])
    setBoardNotes(new Array(81).fill(0))
    setWrongCells(new Set())
    setCheckFeedback(null)
    setShowSudokuSolution(false)
    setHintsUsed(0)
    setSudokuElapsed(0)
    setSudokuTimerActive(false)
    setSudokuWon(false)
  }, [sudoku.puzzle])

  /* -------------------- GLOBAL KEYBOARD CONTROLS -------------------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (activeTab === 'maze') {
        switch (e.key) {
          case 'ArrowUp':
          case 'w':
          case 'W':
            e.preventDefault()
            moveMazeDirection(0, -1)
            break
          case 'ArrowDown':
          case 's':
          case 'S':
            e.preventDefault()
            moveMazeDirection(0, 1)
            break
          case 'ArrowLeft':
          case 'a':
          case 'A':
            e.preventDefault()
            moveMazeDirection(-1, 0)
            break
          case 'ArrowRight':
          case 'd':
          case 'D':
            e.preventDefault()
            moveMazeDirection(1, 0)
            break
        }
        return
      }

      // Sudoku keyboard controls
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setNotesMode((v) => !v)
        return
      }

      if (selectedCell === null) return

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault()
        applySudokuDigit(Number(e.key))
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault()
        applySudokuDigit(0)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedCell((prev) => (prev === null ? 0 : (prev + 72) % 81))
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedCell((prev) => (prev === null ? 0 : (prev + 9) % 81))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setSelectedCell((prev) => {
          if (prev === null) return 0
          const r = (prev / 9) | 0
          const c = (prev % 9 + 8) % 9
          return r * 9 + c
        })
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setSelectedCell((prev) => {
          if (prev === null) return 0
          const r = (prev / 9) | 0
          const c = (prev % 9 + 1) % 9
          return r * 9 + c
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTab, moveMazeDirection, selectedCell, applySudokuDigit])

  /* -------------------- EXPORT HANDLERS -------------------- */
  const handleExportMaze = useCallback(
    (format: 'svg' | 'png') => {
      const sizeStr =
        maze.shape === 'rect' ? `${maze.rows}x${maze.cols}` : `${maze.rings}-rings-polar`
      const meta = `PaneTool Maze · ${maze.algorithm.toUpperCase()} · ${sizeStr} · Seed ${maze.seed}`
      const { svg, width, height } = buildMazePrintSvg(
        maze,
        mazeExportLayout,
        meta,
        copy.printMazePuzzle,
        copy.printMazeSolution,
      )
      const base = `panetool-maze-${maze.shape}-${maze.algorithm}-${maze.seed}`
      if (format === 'svg') {
        exportSvgFile(svg, `${base}.svg`)
      } else {
        exportPngFromSvg(svg, width, height, `${base}.png`)
      }
    },
    [maze, mazeExportLayout, copy.printMazePuzzle, copy.printMazeSolution],
  )

  const handleExportSudoku = useCallback(
    (format: 'svg' | 'png') => {
      const meta = `PaneTool Sudoku · ${sudoku.difficulty.toUpperCase()} · ${sudoku.clues} Clues · Seed ${sudoku.seed}`
      const { svg, width, height } = buildSudokuPrintSvg(
        sudoku,
        sudokuExportLayout,
        meta,
        copy.printSudokuPuzzle,
        copy.printSudokuSolution,
      )
      const base = `panetool-sudoku-${sudoku.difficulty}-${sudoku.seed}`
      if (format === 'svg') {
        exportSvgFile(svg, `${base}.svg`)
      } else {
        exportPngFromSvg(svg, width, height, `${base}.png`)
      }
    },
    [sudoku, sudokuExportLayout, copy.printSudokuPuzzle, copy.printSudokuSolution],
  )

  /* -------------------- RENDER -------------------- */
  const activePlayerMeta = maze.cells[playerCell] ?? maze.cells[maze.startId]
  const startMeta = maze.cells[maze.startId]
  const exitMeta = maze.cells[maze.exitId]
  const optimalSteps = Math.max(0, maze.solutionPath.length - 1)
  const mazeStrokeW = maze.shape === 'rect' ? (maze.cellSize <= 18 ? 2 : 2.5) : 2.2
  const mazeMarkerR =
    maze.shape === 'rect'
      ? Math.max(5.5, maze.cellSize * 0.34)
      : Math.max(6.5, maze.ringStep * 0.32)

  const selectedVal =
    selectedCell !== null
      ? showSudokuSolution
        ? sudoku.solution[selectedCell]
        : boardValues[selectedCell]
      : 0

  return (
    <div className="space-y-4">
      {/* Studio Mode Switcher */}
      <ToolPanel
        eyebrow={copy.studioEyebrow}
        title={copy.studioTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant={activeTab === 'maze' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('maze')}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{copy.tabMaze}</span>
            </ToolButton>
            <ToolButton
              variant={activeTab === 'sudoku' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('sudoku')}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>{copy.tabSudoku}</span>
            </ToolButton>
          </div>
        }
      >
        {activeTab === 'maze' ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <StatTile label={copy.statOptimalPath} value={optimalSteps} sub="BFS" />
            <StatTile label={copy.statDeadEnds} value={maze.deadEnds} />
            <StatTile label={copy.statCells} value={maze.cells.length} />
            <StatTile label={copy.statSteps} value={mazeSteps} />
            <StatTile label={copy.statTime} value={formatTimer(mazeElapsed)} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <StatTile label={copy.statClues} value={sudoku.clues} sub="/ 81" />
            <StatTile label={copy.statRemaining} value={remainingCells} />
            <StatTile label={copy.statConflicts} value={conflicts.size} />
            <StatTile label={copy.statHints} value={hintsUsed} />
            <StatTile label={copy.statTime} value={formatTimer(sudokuElapsed)} />
          </div>
        )}
      </ToolPanel>

      {/* ====================================================================
          MAZE STUDIO
         ==================================================================== */}
      {activeTab === 'maze' && (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Left Column: Controls & Exports */}
          <div className="space-y-4">
            <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.mazeShapeLabel}>
                  <div className="grid grid-cols-2 gap-2">
                    <ToolButton
                      variant={mazeShape === 'rect' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setMazeShape('rect')}
                      className="w-full"
                    >
                      <Grid3X3 className="h-3.5 w-3.5" />
                      <span>{copy.shapeRect}</span>
                    </ToolButton>
                    <ToolButton
                      variant={mazeShape === 'polar' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setMazeShape('polar')}
                      className="w-full"
                    >
                      <Circle className="h-3.5 w-3.5" />
                      <span>{copy.shapePolar}</span>
                    </ToolButton>
                  </div>
                </ToolField>

                <ToolField label={copy.mazeAlgoLabel}>
                  <ToolSelect
                    value={mazeAlgo}
                    onChange={(e) => setMazeAlgo(e.target.value as MazeAlgorithm)}
                    className="w-full"
                  >
                    <option value="dfs">{copy.algoDfs}</option>
                    <option value="prim">{copy.algoPrim}</option>
                    <option value="kruskal">{copy.algoKruskal}</option>
                  </ToolSelect>
                  <p className="text-xs leading-snug text-[var(--pt-ink-muted)]">
                    {mazeAlgo === 'dfs'
                      ? copy.algoDfsDesc
                      : mazeAlgo === 'prim'
                        ? copy.algoPrimDesc
                        : copy.algoKruskalDesc}
                  </p>
                </ToolField>

                {mazeShape === 'rect' ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <ToolField label={copy.rowsLabel}>
                      <ToolInput
                        type="number"
                        min={8}
                        max={36}
                        value={mazeRowsInput}
                        onChange={(e) => {
                          const raw = e.target.value
                          setMazeRowsInput(raw)
                          if (raw.trim() !== '') {
                            const parsed = Number(raw)
                            if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 36) {
                              setMazeRows(Math.round(parsed))
                            }
                          }
                        }}
                        onBlur={commitMazeRows}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitMazeRows()
                        }}
                      />
                    </ToolField>
                    <ToolField label={copy.colsLabel}>
                      <ToolInput
                        type="number"
                        min={8}
                        max={36}
                        value={mazeColsInput}
                        onChange={(e) => {
                          const raw = e.target.value
                          setMazeColsInput(raw)
                          if (raw.trim() !== '') {
                            const parsed = Number(raw)
                            if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 36) {
                              setMazeCols(Math.round(parsed))
                            }
                          }
                        }}
                        onBlur={commitMazeCols}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitMazeCols()
                        }}
                      />
                    </ToolField>
                  </div>
                ) : (
                  <ToolField label={copy.ringsLabel} hint={`${mazeRings}`}>
                    <input
                      type="range"
                      min={4}
                      max={12}
                      value={mazeRings}
                      onChange={(e) => setMazeRings(clampInt(Number(e.target.value), 4, 12))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                )}

                <ToolField
                  label={copy.seedLabel}
                  actions={<CopyButton value={maze.seed} label={copy.copySeed} size="sm" />}
                >
                  <ToolInput
                    value={mazeSeed}
                    onChange={(e) => setMazeSeed(e.target.value)}
                    placeholder={copy.seedPlaceholder}
                    className="pt-mono w-full"
                  />
                </ToolField>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <ToolToggle
                    checked={showMazeSolution}
                    onChange={setShowMazeSolution}
                    label={copy.showSolution}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <ToolButton
                    variant="primary"
                    onClick={() => setMazeSeed(makeFreshRandomSeed())}
                    className="w-full"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>{copy.newRandomMaze}</span>
                  </ToolButton>
                  <ToolButton variant="secondary" onClick={resetMazeWalk} className="w-full">
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.resetWalk}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>

            <ToolPanel eyebrow={copy.exportEyebrow} title={copy.exportTitle}>
              <div className="space-y-3">
                <ToolField label={copy.exportLayoutLabel}>
                  <ToolSelect
                    value={mazeExportLayout}
                    onChange={(e) => setMazeExportLayout(e.target.value as ExportLayout)}
                    className="w-full"
                  >
                    <option value="puzzle">{copy.exportPuzzleOnly}</option>
                    <option value="both">{copy.exportSideBySide}</option>
                  </ToolSelect>
                </ToolField>
                <div className="grid grid-cols-2 gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleExportMaze('svg')}
                    className="w-full"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.exportSvg}</span>
                  </ToolButton>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleExportMaze('png')}
                    className="w-full"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{copy.exportPng}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          </div>

          {/* Right Column: Interactive Playable Maze Canvas */}
          <ToolPanel
            eyebrow={copy.mazePlayEyebrow}
            title={copy.mazePlayTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <ToolBadge tone="neutral">
                  {maze.shape === 'rect' ? `${maze.rows}×${maze.cols}` : `${maze.rings} RINGS`}
                </ToolBadge>
                <ToolBadge tone="accent2">{maze.algorithm.toUpperCase()}</ToolBadge>
              </div>
            }
          >
            {mazeWon && (
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] px-3.5 py-2.5 text-[var(--pt-ink)]">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                  <div>
                    <div className="text-xs font-bold">{copy.mazeWonTitle}</div>
                    <div className="text-xs text-[var(--pt-ink-soft)]">
                      {copy.mazeWonDesc(mazeSteps, optimalSteps, formatTimer(mazeElapsed))}
                    </div>
                  </div>
                </div>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => setMazeSeed(makeFreshRandomSeed())}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.newRandomMaze}</span>
                </ToolButton>
              </div>
            )}

            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.mazePlayHint}</p>

            <div className="flex justify-center overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3">
              <svg
                viewBox={`0 0 ${maze.viewWidth} ${maze.viewHeight}`}
                className="h-auto max-h-[560px] w-full max-w-[580px] select-none"
                role="img"
                aria-label={copy.mazePlayTitle}
              >
                {/* Interactive Cell Hit Targets */}
                {maze.shape === 'rect'
                  ? maze.cells.map((cell) => {
                      const canStep = openNeighbors.has(cell.id)
                      const x = maze.padding + cell.col * maze.cellSize
                      const y = maze.padding + cell.row * maze.cellSize
                      return (
                        <rect
                          key={cell.id}
                          x={x}
                          y={y}
                          width={maze.cellSize}
                          height={maze.cellSize}
                          fill={canStep ? 'var(--pt-accent-soft)' : 'transparent'}
                          className={canStep ? 'cursor-pointer transition-opacity hover:opacity-100' : undefined}
                          opacity={canStep ? 0.55 : 1}
                          onClick={canStep ? () => movePlayerTo(cell.id) : undefined}
                        />
                      )
                    })
                  : maze.cells.map((cell) => {
                      const canStep = openNeighbors.has(cell.id)
                      if (cell.ring === 0) {
                        return (
                          <circle
                            key={cell.id}
                            cx={maze.centerX}
                            cy={maze.centerY}
                            r={maze.ringStep}
                            fill={canStep ? 'var(--pt-accent-soft)' : 'transparent'}
                            className={canStep ? 'cursor-pointer' : undefined}
                            opacity={canStep ? 0.65 : 1}
                            onClick={canStep ? () => movePlayerTo(cell.id) : undefined}
                          />
                        )
                      }
                      return (
                        <path
                          key={cell.id}
                          d={buildPolarCellPathD(maze, cell)}
                          fill={canStep ? 'var(--pt-accent-soft)' : 'transparent'}
                          className={canStep ? 'cursor-pointer' : undefined}
                          opacity={canStep ? 0.65 : 1}
                          onClick={canStep ? () => movePlayerTo(cell.id) : undefined}
                        />
                      )
                    })}

                {/* BFS Optimal Solution Overlay */}
                {showMazeSolution && mazeSolutionD && (
                  <path
                    d={mazeSolutionD}
                    fill="none"
                    stroke="var(--pt-accent)"
                    strokeWidth={Math.max(2.2, mazeStrokeW * 1.1)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="5 4"
                    opacity={0.85}
                    pointerEvents="none"
                  />
                )}

                {/* Player Breadcrumb Trail */}
                {mazeTrailD && (
                  <path
                    d={mazeTrailD}
                    fill="none"
                    stroke="var(--pt-success)"
                    strokeWidth={Math.max(2.4, mazeStrokeW * 1.25)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.78}
                    pointerEvents="none"
                  />
                )}

                {/* Maze Walls */}
                <path
                  d={mazeWallsD}
                  fill="none"
                  stroke="var(--pt-ink)"
                  strokeWidth={mazeStrokeW}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />

                {/* Start Marker (S) */}
                <g pointerEvents="none">
                  <circle
                    cx={startMeta.cx}
                    cy={startMeta.cy}
                    r={mazeMarkerR}
                    fill="var(--pt-accent-2)"
                  />
                  <text
                    x={startMeta.cx}
                    y={startMeta.cy}
                    dy="0.35em"
                    textAnchor="middle"
                    fontSize={Math.max(8, Math.round(mazeMarkerR * 1.2))}
                    fontWeight="700"
                    fill="var(--pt-accent-2-ink)"
                    className="pt-mono"
                  >
                    S
                  </text>
                </g>

                {/* Exit Marker (E) */}
                <g pointerEvents="none">
                  <circle
                    cx={exitMeta.cx}
                    cy={exitMeta.cy}
                    r={mazeMarkerR}
                    fill="var(--pt-success)"
                  />
                  <text
                    x={exitMeta.cx}
                    y={exitMeta.cy}
                    dy="0.35em"
                    textAnchor="middle"
                    fontSize={Math.max(8, Math.round(mazeMarkerR * 1.2))}
                    fontWeight="700"
                    fill="#f5f2ea"
                    className="pt-mono"
                  >
                    E
                  </text>
                </g>

                {/* Active Player Marker */}
                <circle
                  cx={activePlayerMeta.cx}
                  cy={activePlayerMeta.cy}
                  r={mazeMarkerR * 0.85}
                  fill="var(--pt-accent)"
                  stroke="var(--pt-surface-elevated)"
                  strokeWidth={2}
                  pointerEvents="none"
                />
              </svg>
            </div>

            {/* On-Screen D-Pad */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3.5">
              <div className="text-xs font-medium text-[var(--pt-ink-muted)]">
                {copy.dpadLabel}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => moveMazeDirection(0, -1)}
                  aria-label="Up"
                  className="px-2.5"
                >
                  <ArrowUp className="h-4 w-4" />
                </ToolButton>
                <div />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => moveMazeDirection(-1, 0)}
                  aria-label="Left"
                  className="px-2.5"
                >
                  <ArrowLeft className="h-4 w-4" />
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => moveMazeDirection(0, 1)}
                  aria-label="Down"
                  className="px-2.5"
                >
                  <ArrowDown className="h-4 w-4" />
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => moveMazeDirection(1, 0)}
                  aria-label="Right"
                  className="px-2.5"
                >
                  <ArrowRight className="h-4 w-4" />
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </div>
      )}

      {/* ====================================================================
          SUDOKU STUDIO
         ==================================================================== */}
      {activeTab === 'sudoku' && (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Left Column: Sudoku Controls & Exports */}
          <div className="space-y-4">
            <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.sudokuDiffLabel}>
                  <ToolSelect
                    value={sudokuDifficulty}
                    onChange={(e) => setSudokuDifficulty(e.target.value as SudokuDifficulty)}
                    className="w-full"
                  >
                    <option value="easy">{copy.diffEasy}</option>
                    <option value="medium">{copy.diffMedium}</option>
                    <option value="hard">{copy.diffHard}</option>
                    <option value="expert">{copy.diffExpert}</option>
                  </ToolSelect>
                </ToolField>

                <ToolToggle
                  checked={sudokuSymmetric}
                  onChange={setSudokuSymmetric}
                  label={copy.symmetryLabel}
                />

                <ToolField
                  label={copy.seedLabel}
                  actions={<CopyButton value={sudoku.seed} label={copy.copySeed} size="sm" />}
                >
                  <ToolInput
                    value={sudokuSeed}
                    onChange={(e) => setSudokuSeed(e.target.value)}
                    placeholder={copy.seedPlaceholder}
                    className="pt-mono w-full"
                  />
                </ToolField>

                <ToolButton
                  variant="primary"
                  onClick={() => setSudokuSeed(makeFreshRandomSeed())}
                  className="w-full"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{copy.newRandomSudoku}</span>
                </ToolButton>

                <ToolField
                  label={copy.stringLabel}
                  actions={<CopyButton value={sudokuString81} label={copy.copyString} size="sm" />}
                >
                  <div className="pt-code-output pt-mono break-all p-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {sudokuString81}
                  </div>
                </ToolField>
              </div>
            </ToolPanel>

            <ToolPanel eyebrow={copy.exportEyebrow} title={copy.exportTitle}>
              <div className="space-y-3">
                <ToolField label={copy.exportLayoutLabel}>
                  <ToolSelect
                    value={sudokuExportLayout}
                    onChange={(e) => setSudokuExportLayout(e.target.value as ExportLayout)}
                    className="w-full"
                  >
                    <option value="puzzle">{copy.exportPuzzleOnly}</option>
                    <option value="both">{copy.exportSideBySide}</option>
                  </ToolSelect>
                </ToolField>
                <div className="grid grid-cols-2 gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleExportSudoku('svg')}
                    className="w-full"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.exportSvg}</span>
                  </ToolButton>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleExportSudoku('png')}
                    className="w-full"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{copy.exportPng}</span>
                  </ToolButton>
                </div>
              </div>
            </ToolPanel>
          </div>

          {/* Right Column: Interactive Playable 9x9 Sudoku Board */}
          <ToolPanel
            eyebrow={copy.sudokuPlayEyebrow}
            title={copy.sudokuPlayTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolBadge tone="accent2">{sudoku.difficulty.toUpperCase()}</ToolBadge>
                <ToolBadge tone="neutral">{sudoku.clues} CLUES</ToolBadge>
              </div>
            }
          >
            {sudokuWon && (
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] px-3.5 py-2.5 text-[var(--pt-ink)]">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                  <div>
                    <div className="text-xs font-bold">{copy.sudokuWonTitle}</div>
                    <div className="text-xs text-[var(--pt-ink-soft)]">
                      {copy.sudokuWonDesc(formatTimer(sudokuElapsed), hintsUsed)}
                    </div>
                  </div>
                </div>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => setSudokuSeed(makeFreshRandomSeed())}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.newRandomSudoku}</span>
                </ToolButton>
              </div>
            )}

            {checkFeedback && !sudokuWon && (
              <div
                className={cn(
                  'mb-3 flex items-center gap-2 border px-3 py-2 text-xs font-medium',
                  checkFeedback.wrong > 0
                    ? 'border-[var(--pt-danger)] bg-[var(--pt-diff-del-bg)] text-[var(--pt-ink)]'
                    : 'border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] text-[var(--pt-ink)]',
                )}
              >
                <CheckCircle2
                  className={cn(
                    'h-4 w-4 shrink-0',
                    checkFeedback.wrong > 0
                      ? 'text-[var(--pt-danger)]'
                      : 'text-[var(--pt-success)]',
                  )}
                />
                <span>
                  {checkFeedback.wrong > 0
                    ? copy.checkHasErrors(checkFeedback.wrong, checkFeedback.correct)
                    : copy.checkAllGood(checkFeedback.correct, checkFeedback.empty)}
                </span>
              </div>
            )}

            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.sudokuPlayHint}</p>

            {/* 9x9 Grid */}
            <div className="mx-auto w-full max-w-[468px]">
              <div
                className="grid grid-cols-9 border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] select-none"
                role="grid"
                aria-label={copy.sudokuPlayTitle}
              >
                {Array.from({ length: 81 }, (_, idx) => {
                  const r = (idx / 9) | 0
                  const c = idx % 9
                  const isGiven = sudoku.puzzle[idx] !== 0
                  const shownVal = showSudokuSolution ? sudoku.solution[idx] : boardValues[idx]
                  const isSelected = selectedCell === idx
                  const selRow = selectedCell !== null ? (selectedCell / 9) | 0 : -1
                  const selCol = selectedCell !== null ? selectedCell % 9 : -1
                  const isPeer =
                    selectedCell !== null &&
                    !isSelected &&
                    (r === selRow || c === selCol || BOX_INDEX[idx] === BOX_INDEX[selectedCell])
                  const isSameDigit =
                    selectedVal !== 0 && shownVal === selectedVal && !isSelected
                  const hasConflict = !showSudokuSolution && conflicts.has(idx)
                  const isFlaggedWrong = !showSudokuSolution && wrongCells.has(idx)
                  const cellNotes = boardNotes[idx]

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedCell(idx)}
                      className={cn(
                        'relative flex aspect-square cursor-pointer items-center justify-center border-[var(--pt-border-subtle)] transition-colors focus:outline-none',
                        c % 3 === 2 && c !== 8
                          ? 'border-r-2 border-r-[var(--pt-border-strong)]'
                          : c !== 8 && 'border-r',
                        r % 3 === 2 && r !== 8
                          ? 'border-b-2 border-b-[var(--pt-border-strong)]'
                          : r !== 8 && 'border-b',
                        isSelected && 'bg-[var(--pt-accent-soft)] ring-2 ring-inset ring-[var(--pt-accent)]',
                        !isSelected && isSameDigit && 'bg-[var(--pt-accent-soft)]',
                        !isSelected && !isSameDigit && isPeer && 'bg-[var(--pt-surface-alt)]/55',
                        (hasConflict || isFlaggedWrong) && 'bg-[var(--pt-diff-del-bg)]',
                      )}
                    >
                      {shownVal !== 0 ? (
                        <span
                          className={cn(
                            'pt-mono text-base sm:text-xl leading-none tabular-nums',
                            isGiven
                              ? 'font-bold text-[var(--pt-ink)]'
                              : showSudokuSolution && boardValues[idx] !== sudoku.solution[idx]
                                ? 'font-semibold text-[var(--pt-accent)]'
                                : hasConflict || isFlaggedWrong
                                  ? 'font-bold text-[var(--pt-danger)]'
                                  : 'font-semibold text-[var(--pt-accent-2)]',
                          )}
                        >
                          {shownVal}
                        </span>
                      ) : cellNotes !== 0 ? (
                        <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <span
                              key={n}
                              className="pt-mono flex items-center justify-center text-[0.75rem] sm:text-[0.75rem] leading-none text-[var(--pt-ink-muted)]"
                            >
                              {(cellNotes & (1 << n)) !== 0 ? n : ''}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  )
                })}
              </div>

              {/* Number Pad */}
              <div className="mt-3.5 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
                  const completed = digitCounts[digit] >= 9
                  return (
                    <ToolButton
                      key={digit}
                      variant={notesMode ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => applySudokuDigit(digit)}
                      disabled={selectedCell === null || showSudokuSolution || sudokuWon}
                      className={cn(
                        'pt-mono flex-col gap-0 py-2 text-sm font-bold',
                        completed && 'opacity-50',
                      )}
                    >
                      <span>{digit}</span>
                    </ToolButton>
                  )
                })}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applySudokuDigit(0)}
                  disabled={selectedCell === null || showSudokuSolution || sudokuWon}
                  title={copy.eraseBtn}
                  className="py-2"
                >
                  <Eraser className="h-4 w-4" />
                </ToolButton>
              </div>

              {/* Action Toolbar */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ToolButton
                  variant={notesMode ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setNotesMode((v) => !v)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{copy.notesMode}</span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleSudokuHint}
                  disabled={sudokuWon || showSudokuSolution}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{copy.hintBtn}</span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCheckProgress}
                  disabled={sudokuWon || showSudokuSolution}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{copy.checkBtn}</span>
                </ToolButton>

                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSudokuSolution((v) => !v)}
                >
                  {showSudokuSolution ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span>{showSudokuSolution ? copy.hideAnswer : copy.showAnswer}</span>
                </ToolButton>

                <ToolButton variant="ghost" size="sm" onClick={handleResetSudokuBoard}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetBoard}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
