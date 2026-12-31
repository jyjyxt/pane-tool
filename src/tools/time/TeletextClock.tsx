import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import {
  observeDevicePixelRatio,
  observeElementVisibility,
} from '#/lib/canvasRuntime'
import {
  getIsoWeekAndDayOfYear,
  isTypingTarget,
  pad2,
} from '#/tools/time/timeFormat'

export type TeletextPageId = '100' | '101' | '200' | '300'

export const TELETEXT_PAGES: readonly TeletextPageId[] = ['100', '101', '200', '300']

export function isTeletextPageId(value: string): value is TeletextPageId {
  return TELETEXT_PAGES.includes(value as TeletextPageId)
}

export interface TeletextClockProps {
  timeZone: string
  scale: 'compact' | 'large' | 'giant'
  isFullscreen: boolean
  fitViewport?: boolean
  rotated90?: boolean
  dimMode: boolean
  use24h: boolean
  showSeconds: boolean
  showDate: boolean
  showTimezone: boolean
  blinkColon: boolean
  initialPage?: TeletextPageId
  onPageChange?: (page: TeletextPageId) => void
  ariaLabel?: string
}

interface TeletextDisplayOpts {
  use24h: boolean
  showSeconds: boolean
  showDate: boolean
  showTimezone: boolean
  blinkColon: boolean
}

// Authentic 40x24 Teletext Level 1.0 grid geometry
const COLS = 40
const ROWS = 24

// Integer cell size so 2x3 mosaic sub-blocks are exact 11x9 pixels (zero subpixel gaps)
const CELL_W = 22
const CELL_H = 27
const GRID_W = COLS * CELL_W // 880
const GRID_H = ROWS * CELL_H // 648

// 4:3 CRT picture tube logical canvas
const BEZEL_X = 40
const BEZEL_Y = 36
const CRT_W = GRID_W + BEZEL_X * 2 // 960
const CRT_H = GRID_H + BEZEL_Y * 2 // 720 (exact 4:3)

// Standard 8 Teletext Level 1.0 RGB colours (3-bit primaries)
const enum Color {
  Black = 0,
  Red = 1,
  Green = 2,
  Yellow = 3,
  Blue = 4,
  Magenta = 5,
  Cyan = 6,
  White = 7,
}

const PALETTE: readonly string[] = [
  '#000000', // 0 Black
  '#FF1A1A', // 1 Red
  '#14F53A', // 2 Green
  '#FFEF1A', // 3 Yellow
  '#1E4BFF', // 4 Blue
  '#FF26E8', // 5 Magenta
  '#18F4FF', // 6 Cyan
  '#F5F7FA', // 7 White
]

// Authentic Teletext Level 1.0 serial control codes (each occupies 1 blank cell!)
const CC = {
  ALPHA_RED: 0x01,
  ALPHA_GREEN: 0x02,
  ALPHA_YELLOW: 0x03,
  ALPHA_BLUE: 0x04,
  ALPHA_MAGENTA: 0x05,
  ALPHA_CYAN: 0x06,
  ALPHA_WHITE: 0x07,
  FLASH: 0x08,
  STEADY: 0x09,
  NORMAL_HEIGHT: 0x0c,
  DOUBLE_HEIGHT: 0x0d,
  MOSAIC_RED: 0x11,
  MOSAIC_GREEN: 0x12,
  MOSAIC_YELLOW: 0x13,
  MOSAIC_BLUE: 0x14,
  MOSAIC_MAGENTA: 0x15,
  MOSAIC_CYAN: 0x16,
  MOSAIC_WHITE: 0x17,
  CONTIGUOUS: 0x19,
  SEPARATED: 0x1a,
  BLACK_BG: 0x1c,
  NEW_BG: 0x1d,
} as const

// Mosaic cell encoding: 0x100 | 6-bit mask (b0=TL, b1=TR, b2=ML, b3=MR, b4=BL, b5=BR)
const MOSAIC_BASE = 0x100
function mosaicCell(bits: number): number {
  return MOSAIC_BASE | (bits & 0x3f)
}

function charCell(ch: string): number {
  const code = ch.charCodeAt(0)
  return code >= 0x20 && code <= 0x7e ? code : 0x20
}

type CellRow = number[] // length 40

function blankRow(): CellRow {
  return new Array<number>(COLS).fill(0x20)
}

function putText(row: CellRow, col: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    const c = col + i
    if (c >= 0 && c < COLS) {
      row[c] = charCell(text[i])
    }
  }
}

function putCode(row: CellRow, col: number, code: number): void {
  if (col >= 0 && col < COLS) {
    row[col] = code
  }
}

function putMosaicRun(row: CellRow, col: number, count: number, bits: number): void {
  const cell = mosaicCell(bits)
  for (let i = 0; i < count; i++) {
    const c = col + i
    if (c >= 0 && c < COLS) {
      row[c] = cell
    }
  }
}

/**
 * Pack a binary bitmap (width = 2*cellCols, height = 3*cellRows) into 2x3 Teletext mosaic cells.
 */
function packBitmapToMosaics(lines: readonly string[]): number[][] {
  const h = lines.length
  const w = lines[0]?.length ?? 0
  const cellRows = Math.ceil(h / 3)
  const cellCols = Math.ceil(w / 2)
  const out: number[][] = []
  for (let cr = 0; cr < cellRows; cr++) {
    const r: number[] = []
    for (let cc = 0; cc < cellCols; cc++) {
      let bits = 0
      const py = cr * 3
      const px = cc * 2
      const at = (dx: number, dy: number) =>
        lines[py + dy]?.[px + dx] === '#' ? 1 : 0
      if (at(0, 0)) bits |= 1
      if (at(1, 0)) bits |= 2
      if (at(0, 1)) bits |= 4
      if (at(1, 1)) bits |= 8
      if (at(0, 2)) bits |= 16
      if (at(1, 2)) bits |= 32
      r.push(mosaicCell(bits))
    }
    out.push(r)
  }
  return out
}

// Big Cyan Mosaic Digits: 14x18 sub-blocks = 7 cells wide x 6 rows tall (sculpted chamfered Ceefax corners!)
const BIG_DIGIT_BITMAPS: Record<string, readonly string[]> = {
  '0': [
    '.############.',
    '##############',
    '##############',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '##############',
    '##############',
    '.############.',
  ],
  '1': [
    '.....####.....',
    '....#####.....',
    '..#######.....',
    '..###.###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '..###########.',
    '..###########.',
    '..###########.',
  ],
  '2': [
    '.############.',
    '##############',
    '##############',
    '###........###',
    '...........###',
    '...........###',
    '...........###',
    '.############.',
    '##############',
    '##############',
    '###...........',
    '###...........',
    '###...........',
    '###...........',
    '###...........',
    '##############',
    '##############',
    '##############',
  ],
  '3': [
    '.############.',
    '##############',
    '##############',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '....#########.',
    '....##########',
    '....#########.',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '##############',
    '##############',
    '.############.',
  ],
  '4': [
    '###.......###.',
    '###.......###.',
    '###.......###.',
    '###.......###.',
    '###.......###.',
    '###.......###.',
    '###.......###.',
    '##############',
    '##############',
    '##############',
    '..........###.',
    '..........###.',
    '..........###.',
    '..........###.',
    '..........###.',
    '..........###.',
    '..........###.',
    '..........###.',
  ],
  '5': [
    '##############',
    '##############',
    '##############',
    '###...........',
    '###...........',
    '###...........',
    '###...........',
    '#############.',
    '##############',
    '##############',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '##############',
    '##############',
    '.############.',
  ],
  '6': [
    '.############.',
    '##############',
    '##############',
    '###...........',
    '###...........',
    '###...........',
    '###...........',
    '#############.',
    '##############',
    '##############',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '##############',
    '##############',
    '.############.',
  ],
  '7': [
    '##############',
    '##############',
    '##############',
    '###........###',
    '..........###.',
    '..........###.',
    '.........###..',
    '.........###..',
    '........###...',
    '........###...',
    '.......###....',
    '.......###....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
    '......###.....',
  ],
  '8': [
    '.############.',
    '##############',
    '##############',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '.############.',
    '..##########..',
    '.############.',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '##############',
    '##############',
    '.############.',
  ],
  '9': [
    '.############.',
    '##############',
    '##############',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '##############',
    '##############',
    '.#############',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '...........###',
    '##############',
    '##############',
    '.############.',
  ],
}

const BIG_COLON_BITMAP: readonly string[] = [
  '....',
  '....',
  '....',
  '....',
  '.##.',
  '.##.',
  '.##.',
  '....',
  '....',
  '....',
  '....',
  '.##.',
  '.##.',
  '.##.',
  '....',
  '....',
  '....',
  '....',
]

// Small Yellow Mosaic Digits: 8x9 sub-blocks = 4 cells wide x 3 rows tall
const SMALL_DIGIT_BITMAPS: Record<string, readonly string[]> = {
  '0': [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '##....##',
    '##....##',
    '##....##',
    '########',
    '.######.',
  ],
  '1': [
    '...###..',
    '..####..',
    '.##.##..',
    '....##..',
    '....##..',
    '....##..',
    '....##..',
    '.######.',
    '.######.',
  ],
  '2': [
    '.######.',
    '########',
    '......##',
    '......##',
    '.######.',
    '##......',
    '##......',
    '########',
    '########',
  ],
  '3': [
    '.######.',
    '########',
    '......##',
    '......##',
    '..#####.',
    '......##',
    '......##',
    '########',
    '.######.',
  ],
  '4': [
    '##...##.',
    '##...##.',
    '##...##.',
    '########',
    '########',
    '.....##.',
    '.....##.',
    '.....##.',
    '.....##.',
  ],
  '5': [
    '########',
    '########',
    '##......',
    '##......',
    '#######.',
    '......##',
    '......##',
    '########',
    '.######.',
  ],
  '6': [
    '.######.',
    '########',
    '##......',
    '##......',
    '#######.',
    '##....##',
    '##....##',
    '########',
    '.######.',
  ],
  '7': [
    '########',
    '########',
    '......##',
    '.....##.',
    '....##..',
    '...##...',
    '...##...',
    '...##...',
    '...##...',
  ],
  '8': [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '.######.',
    '##....##',
    '##....##',
    '########',
    '.######.',
  ],
  '9': [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '.#######',
    '......##',
    '......##',
    '########',
    '.######.',
  ],
}

const SMALL_COLON_BITMAP: readonly string[] = [
  '..',
  '..',
  '##',
  '##',
  '..',
  '##',
  '##',
  '..',
  '..',
]

const BIG_DIGITS: Record<string, number[][]> = Object.fromEntries(
  Object.entries(BIG_DIGIT_BITMAPS).map(([k, v]) => [k, packBitmapToMosaics(v)]),
)
const BIG_COLON = packBitmapToMosaics(BIG_COLON_BITMAP)
const SMALL_DIGITS: Record<string, number[][]> = Object.fromEntries(
  Object.entries(SMALL_DIGIT_BITMAPS).map(([k, v]) => [k, packBitmapToMosaics(v)]),
)
const SMALL_COLON = packBitmapToMosaics(SMALL_COLON_BITMAP)

function stampMosaics(
  grid: CellRow[],
  startRow: number,
  startCol: number,
  mosaics: number[][],
): void {
  for (let r = 0; r < mosaics.length; r++) {
    const gr = startRow + r
    if (gr < 0 || gr >= ROWS) continue
    const row = grid[gr]
    const mr = mosaics[r]
    for (let c = 0; c < mr.length; c++) {
      const gc = startCol + c
      if (gc >= 0 && gc < COLS) {
        row[gc] = mr[c]
      }
    }
  }
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

interface ZonedTimeInfo {
  y: number
  m: number
  d: number
  h24: number
  min: number
  sec: number
  weekday: string
  monthShort: string
  tzLabel: string
}

function resolveZonedTime(
  date: Date,
  timeZone: string,
  formatter: Intl.DateTimeFormat | null,
): ZonedTimeInfo {
  let y = date.getFullYear()
  let m = date.getMonth() + 1
  let d = date.getDate()
  let h24 = date.getHours()
  let min = date.getMinutes()
  let sec = date.getSeconds()

  if (timeZone !== 'local' && formatter) {
    try {
      const parts = formatter.formatToParts(date)
      for (const part of parts) {
        const num = Number(part.value)
        if (!Number.isFinite(num)) continue
        if (part.type === 'year') y = num
        else if (part.type === 'month') m = num
        else if (part.type === 'day') d = num
        else if (part.type === 'hour') h24 = num === 24 ? 0 : num
        else if (part.type === 'minute') min = num
        else if (part.type === 'second') sec = num
      }
    } catch {
      // fall back to local values
    }
  }

  const utcAnchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  const weekday = WEEKDAYS_EN[utcAnchor.getUTCDay()] ?? 'Mon'
  const monthShort = MONTHS_EN[Math.max(0, Math.min(11, m - 1))] ?? 'Jan'
  const tzLabel =
    timeZone === 'local'
      ? 'LOCAL'
      : timeZone === 'UTC'
        ? 'UTC'
        : (timeZone.split('/').pop() ?? timeZone).replaceAll('_', ' ').toUpperCase()

  return { y, m, d, h24, min, sec, weekday, monthShort, tzLabel }
}

function buildHeaderRow(
  info: ZonedTimeInfo,
  pageId: TeletextPageId,
  opts: TeletextDisplayOpts,
  rollingPage: number | null,
  typedBuffer: string,
  notFoundFlash: boolean,
): CellRow {
  const row = blankRow()
  const displayHour = opts.use24h ? info.h24 : info.h24 % 12 || 12
  const period = opts.use24h ? null : info.h24 >= 12 ? 'PM' : 'AM'
  const dateStr = `${info.weekday} ${String(info.d).padStart(2, ' ')} ${info.monthShort}` // exact 10 chars
  const timeStr = opts.showSeconds
    ? `${pad2(displayHour)}:${pad2(info.min)}:${pad2(info.sec)}`
    : period
      ? `${pad2(displayHour)}:${pad2(info.min)} ${period}`
      : `   ${pad2(displayHour)}:${pad2(info.min)}` // exact 8 chars

  // Authentic 40-cell Teletext header row (every colour change sits in its own blank cell!)
  if (notFoundFlash) {
    putCode(row, 0, CC.ALPHA_RED)
    putText(row, 1, 'P---')
  } else if (typedBuffer.length > 0) {
    putCode(row, 0, CC.ALPHA_GREEN)
    putText(row, 1, `P${typedBuffer.padEnd(3, '-')}`)
  } else if (rollingPage !== null) {
    putCode(row, 0, CC.ALPHA_GREEN)
    putText(row, 1, `P${String(rollingPage).padStart(3, '0')}`)
  } else {
    putCode(row, 0, CC.ALPHA_WHITE)
    putText(row, 1, `P${pageId}`)
  }

  putCode(row, 6, CC.ALPHA_CYAN)
  putText(row, 7, 'PANETEXT')
  putText(row, 15, ` ${pageId}`)
  if (opts.showDate) {
    putCode(row, 19, CC.ALPHA_WHITE)
    putText(row, 20, dateStr)
  }
  putCode(row, 31, CC.ALPHA_YELLOW)
  putText(row, 32, timeStr)
  return row
}

function buildBannerRow(
  title: string,
  bgColourCode: number,
  badgeColourCode: number,
): CellRow {
  // Double-height banner with New Background (spans row 1 + row 2, 1-cell black margins at cols 0 & 39)
  const row = blankRow()
  putCode(row, 0, bgColourCode)
  putCode(row, 1, CC.NEW_BG)
  putCode(row, 2, CC.DOUBLE_HEIGHT)
  putCode(row, 3, badgeColourCode)
  row[4] = mosaicCell(0x3f)
  row[5] = mosaicCell(0x2a)
  putCode(row, 6, CC.ALPHA_YELLOW)
  const trimmed = title.slice(0, 27)
  const padLeft = Math.floor((27 - trimmed.length) / 2)
  putText(row, 7 + padLeft, trimmed)
  putCode(row, 34, badgeColourCode)
  row[35] = mosaicCell(0x15)
  row[36] = mosaicCell(0x3f)
  putCode(row, 39, CC.BLACK_BG)
  return row
}

function buildFastextRow(activePage: TeletextPageId): CellRow {
  // Bottom row (row 23): Red, Green, Yellow, Cyan Fastext remote buttons
  const row = blankRow()
  const labels: Array<[number, number, string, TeletextPageId]> = [
    [0, CC.ALPHA_RED, 'Clock', '100'],
    [10, CC.ALPHA_GREEN, 'Calendar', '101'],
    [20, CC.ALPHA_YELLOW, 'World', '200'],
    [30, CC.ALPHA_CYAN, 'TestCard', '300'],
  ]
  for (const [col, code, label, pid] of labels) {
    putCode(row, col, code)
    const text = activePage === pid ? `>${label}` : ` ${label}`
    putText(row, col + 1, text.slice(0, 9))
  }
  return row
}

function buildClockPage(
  info: ZonedTimeInfo,
  opts: TeletextDisplayOpts,
  rollingPage: number | null,
  typedBuffer: string,
  notFoundFlash: boolean,
): CellRow[] {
  const grid = Array.from({ length: ROWS }, blankRow)

  // Row 0: Teletext Header
  grid[0] = buildHeaderRow(info, '100', opts, rollingPage, typedBuffer, notFoundFlash)

  // Rows 1-2: Double-height New-Background Banner
  grid[1] = buildBannerRow('TIME & SIGNAL SERVICE', CC.ALPHA_BLUE, CC.MOSAIC_CYAN)

  // Row 3: Thin red mosaic divider
  putCode(grid[3], 1, CC.MOSAIC_RED)
  putMosaicRun(grid[3], 2, 36, 0x0c)

  // Row 4: Sub-bar (12h/24h mode + timezone & week)
  const displayHour = opts.use24h ? info.h24 : info.h24 % 12 || 12
  const period = opts.use24h ? null : info.h24 >= 12 ? 'PM' : 'AM'
  if (opts.showTimezone) {
    const { dayOfYear, isoWeek } = getIsoWeekAndDayOfYear({
      y: info.y,
      m: info.m,
      d: info.d,
    })
    putCode(grid[4], 1, CC.ALPHA_WHITE)
    putText(
      grid[4],
      2,
      `${opts.use24h ? '24H' : `12H ${period}`} ${info.tzLabel.slice(0, opts.use24h ? 14 : 11)}`,
    )
    putCode(grid[4], 21, CC.ALPHA_GREEN)
    putText(grid[4], 22, `WK ${pad2(isoWeek)} / DAY ${String(dayOfYear).padStart(3, '0')}`)
  } else if (period) {
    putCode(grid[4], 1, CC.ALPHA_YELLOW)
    putText(grid[4], 2, `12-HOUR CLOCK (${period})`)
  }

  // Rows 6-11 (or 7-12 when seconds hidden): BIG CYAN MOSAIC HH:MM (7x6 cells per digit)
  const hh = pad2(displayHour)
  const mm = pad2(info.min)
  const showColon = !opts.blinkColon || info.sec % 2 === 0
  const bigStartRow = opts.showSeconds ? 6 : 8

  for (let r = bigStartRow; r <= bigStartRow + 5; r++) {
    putCode(grid[r], 2, CC.MOSAIC_CYAN)
  }
  stampMosaics(grid, bigStartRow, 3, BIG_DIGITS[hh[0]] ?? BIG_DIGITS['0'])
  stampMosaics(grid, bigStartRow, 11, BIG_DIGITS[hh[1]] ?? BIG_DIGITS['0'])
  if (showColon) {
    stampMosaics(grid, bigStartRow, 19, BIG_COLON)
  }
  stampMosaics(grid, bigStartRow, 22, BIG_DIGITS[mm[0]] ?? BIG_DIGITS['0'])
  stampMosaics(grid, bigStartRow, 30, BIG_DIGITS[mm[1]] ?? BIG_DIGITS['0'])

  // Rows 13-15: SMALLER YELLOW MOSAIC SECONDS (4x3 cells per digit, centered below) + AM/PM badge in 12h mode
  if (opts.showSeconds) {
    const ss = pad2(info.sec)
    for (let r = 13; r <= 15; r++) {
      putCode(grid[r], 14, CC.MOSAIC_YELLOW)
    }
    stampMosaics(grid, 13, 15, SMALL_DIGITS[ss[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 13, 20, SMALL_DIGITS[ss[1]] ?? SMALL_DIGITS['0'])
    if (period) {
      putCode(grid[15], 25, CC.ALPHA_YELLOW)
      putText(grid[15], 26, period)
    }
  } else if (period) {
    putCode(grid[14], 15, CC.ALPHA_YELLOW)
    putText(grid[14], 16, `-- ${period} --`)
  }

  // Row 16: Subtle blue mosaic bar framing the index block
  putCode(grid[16], 1, CC.MOSAIC_BLUE)
  putMosaicRun(grid[16], 2, 36, 0x0c)

  // Rows 17-20: Invented Ceefax-style Index Directory (clickable directly on CRT!)
  putCode(grid[17], 1, CC.ALPHA_YELLOW)
  putText(grid[17], 2, 'PANETEXT INDEX')
  putCode(grid[17], 22, CC.ALPHA_CYAN)
  putText(grid[17], 23, 'VBI LINE 16/329')

  const indexRows: Array<[number, string, string, string, string]> = [
    [18, 'TIME & CLOCK', '100', 'WORLD TIME', '200'],
    [19, 'ALMANAC & WK', '101', 'TEST CARD ', '300'],
    [20, 'TYPE 100-300', 'KEY', 'FASTEXT   ', 'RGYC'],
  ]
  for (const [r, leftLabel, leftPg, rightLabel, rightPg] of indexRows) {
    putCode(grid[r], 1, r === 20 ? CC.ALPHA_CYAN : CC.ALPHA_GREEN)
    putText(grid[r], 2, leftLabel)
    putCode(grid[r], 15, CC.ALPHA_WHITE)
    putText(grid[r], 16, leftPg)
    putCode(grid[r], 21, r === 20 ? CC.ALPHA_CYAN : CC.ALPHA_GREEN)
    putText(grid[r], 22, rightLabel)
    putCode(grid[r], 34, CC.ALPHA_WHITE)
    putText(grid[r], 35, rightPg)
  }

  // Row 21: 60-second magenta mosaic progress strip (only when showSeconds is on)
  if (opts.showSeconds) {
    putCode(grid[21], 1, CC.ALPHA_YELLOW)
    putText(grid[21], 2, '00')
    putCode(grid[21], 4, CC.MOSAIC_MAGENTA)
    for (let i = 0; i < 30; i++) {
      const leftFilled = info.sec > i * 2
      const rightFilled = info.sec > i * 2 + 1
      let bits = 0x30 // bottom track pips
      if (leftFilled) bits |= 0x15
      if (rightFilled) bits |= 0x2a
      grid[21][5 + i] = mosaicCell(bits)
    }
    putCode(grid[21], 35, CC.ALPHA_YELLOW)
    putText(grid[21], 36, '60')
  }

  // Row 23: 4-colour Fastext Prompt Bar
  grid[23] = buildFastextRow('100')

  return grid
}

function buildCalendarPage(
  info: ZonedTimeInfo,
  opts: TeletextDisplayOpts,
  rollingPage: number | null,
  typedBuffer: string,
  notFoundFlash: boolean,
): CellRow[] {
  const grid = Array.from({ length: ROWS }, blankRow)
  grid[0] = buildHeaderRow(info, '101', opts, rollingPage, typedBuffer, notFoundFlash)
  grid[1] = buildBannerRow('CALENDAR & ALMANAC', CC.ALPHA_GREEN, CC.MOSAIC_YELLOW)

  putCode(grid[3], 1, CC.MOSAIC_YELLOW)
  putMosaicRun(grid[3], 2, 36, 0x0c)

  // Compact live mosaic HH:MM(:SS) on rows 5-7
  const displayHour = opts.use24h ? info.h24 : info.h24 % 12 || 12
  const period = opts.use24h ? null : info.h24 >= 12 ? 'PM' : 'AM'
  const hh = pad2(displayHour)
  const mm = pad2(info.min)
  const ss = pad2(info.sec)
  const showColon = !opts.blinkColon || info.sec % 2 === 0

  if (opts.showSeconds) {
    for (let r = 5; r <= 7; r++) {
      putCode(grid[r], 2, CC.MOSAIC_CYAN)
      putCode(grid[r], 26, CC.MOSAIC_YELLOW)
    }
    stampMosaics(grid, 5, 3, SMALL_DIGITS[hh[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 5, 8, SMALL_DIGITS[hh[1]] ?? SMALL_DIGITS['0'])
    if (showColon) stampMosaics(grid, 5, 13, SMALL_COLON)
    stampMosaics(grid, 5, 15, SMALL_DIGITS[mm[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 5, 20, SMALL_DIGITS[mm[1]] ?? SMALL_DIGITS['0'])
    if (showColon) stampMosaics(grid, 5, 25, SMALL_COLON)
    stampMosaics(grid, 5, 27, SMALL_DIGITS[ss[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 5, 32, SMALL_DIGITS[ss[1]] ?? SMALL_DIGITS['0'])
    if (period) {
      putCode(grid[7], 36, CC.ALPHA_YELLOW)
      putText(grid[7], 37, period)
    }
  } else {
    for (let r = 5; r <= 7; r++) {
      putCode(grid[r], 8, CC.MOSAIC_CYAN)
    }
    stampMosaics(grid, 5, 9, SMALL_DIGITS[hh[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 5, 14, SMALL_DIGITS[hh[1]] ?? SMALL_DIGITS['0'])
    if (showColon) stampMosaics(grid, 5, 19, SMALL_COLON)
    stampMosaics(grid, 5, 21, SMALL_DIGITS[mm[0]] ?? SMALL_DIGITS['0'])
    stampMosaics(grid, 5, 26, SMALL_DIGITS[mm[1]] ?? SMALL_DIGITS['0'])
    if (period) {
      putCode(grid[7], 31, CC.ALPHA_YELLOW)
      putText(grid[7], 32, period)
    }
  }

  putCode(grid[9], 1, CC.MOSAIC_BLUE)
  putMosaicRun(grid[9], 2, 36, 0x0c)

  const { dayOfYear, isoWeek } = getIsoWeekAndDayOfYear({
    y: info.y,
    m: info.m,
    d: info.d,
  })
  const isLeap = (info.y % 4 === 0 && info.y % 100 !== 0) || info.y % 400 === 0
  const daysInYear = isLeap ? 366 : 365
  const quarter = Math.floor((info.m - 1) / 3) + 1
  const secOfDay = info.h24 * 3600 + info.min * 60 + info.sec
  const dayPct = Math.round((secOfDay / 86400) * 100)
  const yearPct = Math.round((dayOfYear / daysInYear) * 100)

  const elapsedLine = opts.showSeconds
    ? `${String(secOfDay).padStart(5, ' ')} / 86400 s (${dayPct}%)`
    : `${String(Math.floor(secOfDay / 60)).padStart(4, ' ')} / 1440 m (${dayPct}%)`

  const lines: Array<[number, string, string]> = [
    [11, 'DATE (ISO)   ', `${info.y}-${pad2(info.m)}-${pad2(info.d)} (${info.weekday})`],
    [12, 'DAY OF YEAR  ', `Day ${dayOfYear} of ${daysInYear} (${yearPct}%)`],
    [13, 'ISO WEEK     ', `Week ${pad2(isoWeek)} / Quarter Q${quarter}`],
    ...(opts.showTimezone
      ? ([[14, 'TIMEZONE     ', info.tzLabel.slice(0, 20)]] as Array<[number, string, string]>)
      : []),
    [15, 'DAY ELAPSED  ', elapsedLine],
  ]

  for (const [r, label, val] of lines) {
    putCode(grid[r], 1, CC.ALPHA_YELLOW)
    putText(grid[r], 2, label)
    putCode(grid[r], 16, CC.ALPHA_WHITE)
    putText(grid[r], 17, val.slice(0, 22))
  }

  // Mosaic Day-Progress Bar (rows 17-18)
  putCode(grid[17], 1, CC.ALPHA_CYAN)
  putText(grid[17], 2, `DAY PROGRESS  ${String(dayPct).padStart(3, ' ')}%`)
  putCode(grid[18], 1, CC.MOSAIC_GREEN)
  const dayBlocks = Math.round((secOfDay / 86400) * 34)
  for (let i = 0; i < 34; i++) {
    grid[18][2 + i] = mosaicCell(i < dayBlocks ? 0x3f : 0x0c)
  }

  // Mosaic Year-Progress Bar (rows 20-21)
  putCode(grid[20], 1, CC.ALPHA_MAGENTA)
  putText(grid[20], 2, `YEAR PROGRESS ${String(yearPct).padStart(3, ' ')}%`)
  putCode(grid[21], 1, CC.MOSAIC_YELLOW)
  const yearBlocks = Math.round((dayOfYear / daysInYear) * 34)
  for (let i = 0; i < 34; i++) {
    grid[21][2 + i] = mosaicCell(i < yearBlocks ? 0x3f : 0x0c)
  }

  grid[23] = buildFastextRow('101')
  return grid
}

const WORLD_CITIES: readonly { city: string; tz: string }[] = [
  { city: 'LONDON     ', tz: 'Europe/London' },
  { city: 'PARIS      ', tz: 'Europe/Paris' },
  { city: 'NEW YORK   ', tz: 'America/New_York' },
  { city: 'LOS ANGELES', tz: 'America/Los_Angeles' },
  { city: 'DUBAI      ', tz: 'Asia/Dubai' },
  { city: 'SHANGHAI   ', tz: 'Asia/Shanghai' },
  { city: 'TOKYO      ', tz: 'Asia/Tokyo' },
  { city: 'SYDNEY     ', tz: 'Australia/Sydney' },
]

function formatCityHm(
  date: Date,
  tz: string,
  use24h: boolean,
  showSeconds: boolean,
): { hm: string; h: number; day: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    let h = 0
    let m = 0
    let s = 0
    let day = '---'
    for (const p of parts) {
      if (p.type === 'weekday') day = p.value.slice(0, 3)
      else if (p.type === 'hour') h = Number(p.value) === 24 ? 0 : Number(p.value)
      else if (p.type === 'minute') m = Number(p.value)
      else if (p.type === 'second') s = Number(p.value)
    }
    const dh = use24h ? h : h % 12 || 12
    const period = use24h ? '' : h >= 12 ? 'P' : 'A'
    const hm = showSeconds
      ? `${pad2(dh)}:${pad2(m)}:${pad2(s)}${period}`
      : `${pad2(dh)}:${pad2(m)}${use24h ? '' : h >= 12 ? ' PM' : ' AM'}`
    return { hm, h, day }
  } catch {
    return { hm: showSeconds ? '--:--:--' : '--:--', h: 12, day: '---' }
  }
}

function buildWorldPage(
  now: Date,
  info: ZonedTimeInfo,
  opts: TeletextDisplayOpts,
  rollingPage: number | null,
  typedBuffer: string,
  notFoundFlash: boolean,
): CellRow[] {
  const grid = Array.from({ length: ROWS }, blankRow)
  grid[0] = buildHeaderRow(info, '200', opts, rollingPage, typedBuffer, notFoundFlash)
  grid[1] = buildBannerRow('WORLD TIME BOARD', CC.ALPHA_BLUE, CC.MOSAIC_YELLOW)

  putCode(grid[3], 1, CC.MOSAIC_CYAN)
  putMosaicRun(grid[3], 2, 36, 0x0c)

  putCode(grid[5], 1, CC.ALPHA_YELLOW)
  putText(grid[5], 2, 'CITY')
  putCode(grid[5], 16, CC.ALPHA_YELLOW)
  putText(grid[5], 17, 'DAY')
  putCode(grid[5], 22, CC.ALPHA_YELLOW)
  putText(grid[5], 23, opts.use24h ? '24H TIME' : '12H TIME')
  putCode(grid[5], 33, CC.ALPHA_YELLOW)
  putText(grid[5], 34, 'LIGHT')

  for (let i = 0; i < WORLD_CITIES.length; i++) {
    const r = 7 + i
    const entry = WORLD_CITIES[i]
    const res = formatCityHm(now, entry.tz, opts.use24h, opts.showSeconds)
    const isDay = res.h >= 7 && res.h < 19
    putCode(grid[r], 1, CC.ALPHA_WHITE)
    putText(grid[r], 2, entry.city)
    putCode(grid[r], 16, CC.ALPHA_GREEN)
    putText(grid[r], 17, res.day)
    putCode(grid[r], 22, isDay ? CC.ALPHA_CYAN : CC.ALPHA_YELLOW)
    putText(grid[r], 23, res.hm.slice(0, 9))
    putCode(grid[r], 33, isDay ? CC.ALPHA_YELLOW : CC.ALPHA_MAGENTA)
    putText(grid[r], 34, isDay ? 'DAY' : 'NIGHT')
  }

  putCode(grid[16], 1, CC.MOSAIC_RED)
  putMosaicRun(grid[16], 2, 36, 0x0c)

  const utc = formatCityHm(now, 'UTC', opts.use24h, opts.showSeconds)
  putCode(grid[18], 1, CC.ALPHA_WHITE)
  putText(grid[18], 2, 'UTC REFERENCE SIGNAL')
  putCode(grid[18], 24, CC.ALPHA_YELLOW)
  putText(grid[18], 25, `${utc.day} ${utc.hm}`.slice(0, 14))

  putCode(grid[20], 1, CC.ALPHA_CYAN)
  putText(grid[20], 2, 'PRESS RED (100) FOR BIG MOSAIC CLOCK')

  grid[23] = buildFastextRow('200')
  return grid
}

function buildTestCardPage(
  info: ZonedTimeInfo,
  opts: TeletextDisplayOpts,
  rollingPage: number | null,
  typedBuffer: string,
  notFoundFlash: boolean,
): CellRow[] {
  const grid = Array.from({ length: ROWS }, blankRow)
  grid[0] = buildHeaderRow(info, '300', opts, rollingPage, typedBuffer, notFoundFlash)
  grid[1] = buildBannerRow('WST LEVEL 1 TEST CARD', CC.ALPHA_RED, CC.MOSAIC_WHITE)

  putCode(grid[3], 1, CC.ALPHA_WHITE)
  putText(grid[3], 2, '8-COLOUR NEW-BACKGROUND BAR:')

  // Rows 5-6: Full 8-colour broadcast test bars using serial control codes + NEW_BG
  for (const r of [5, 6]) {
    const bars: Array<[number, number]> = [
      [1, CC.ALPHA_WHITE],
      [6, CC.ALPHA_YELLOW],
      [11, CC.ALPHA_CYAN],
      [16, CC.ALPHA_GREEN],
      [21, CC.ALPHA_MAGENTA],
      [26, CC.ALPHA_RED],
      [31, CC.ALPHA_BLUE],
    ]
    for (const [col, c] of bars) {
      putCode(grid[r], col, c)
      putCode(grid[r], col + 1, CC.NEW_BG)
    }
    putCode(grid[r], 37, CC.BLACK_BG)
  }

  putCode(grid[7], 1, CC.ALPHA_WHITE)
  putText(grid[7], 3, 'WHT  YEL  CYN  GRN  MAG  RED  BLU')

  // Row 9-11: Contiguous vs Separated 2x3 Mosaic Block Check
  putCode(grid[9], 1, CC.ALPHA_YELLOW)
  putText(grid[9], 2, '2x3 MOSAICS: CONTIGUOUS / SEPARATED')

  putCode(grid[11], 1, CC.MOSAIC_CYAN)
  putCode(grid[11], 2, CC.CONTIGUOUS)
  for (let i = 0; i < 16; i++) {
    grid[11][3 + i] = mosaicCell(0x3f)
  }
  putCode(grid[11], 20, CC.MOSAIC_YELLOW)
  putCode(grid[11], 21, CC.SEPARATED)
  for (let i = 0; i < 16; i++) {
    grid[11][22 + i] = mosaicCell(0x3f)
  }

  // Row 13-14: Double-height legibility verification
  putCode(grid[13], 1, CC.DOUBLE_HEIGHT)
  putCode(grid[13], 2, CC.ALPHA_GREEN)
  putText(grid[13], 3, 'DOUBLE HEIGHT 40x24 CHECK')

  // Rows 16-20: Technical heritage summary
  putCode(grid[16], 1, CC.MOSAIC_BLUE)
  putMosaicRun(grid[16], 2, 36, 0x0c)

  putCode(grid[17], 1, CC.ALPHA_CYAN)
  putText(grid[17], 2, 'BBC CEEFAX (1974) / ITV ORACLE STD')
  putCode(grid[18], 1, CC.ALPHA_WHITE)
  putText(grid[18], 2, '40 COLS x 24 ROWS - 8 RGB COLOURS')
  putCode(grid[19], 1, CC.ALPHA_WHITE)
  putText(grid[19], 2, 'SERIAL CONTROL CODES CONSUME 1 CELL')
  const testHour = opts.use24h ? info.h24 : info.h24 % 12 || 12
  const testPeriod = opts.use24h ? '' : info.h24 >= 12 ? ' PM' : ' AM'
  const testTime = opts.showSeconds
    ? `${pad2(testHour)}:${pad2(info.min)}:${pad2(info.sec)}${testPeriod}`
    : `${pad2(testHour)}:${pad2(info.min)}${testPeriod}`
  putCode(grid[20], 1, CC.ALPHA_YELLOW)
  putText(grid[20], 2, `LIVE VBI CLOCK: ${testTime}`)

  grid[23] = buildFastextRow('300')
  return grid
}

/**
 * Render a 40x24 Teletext page strictly following Level 1.0 serial control-code rules!
 */
function renderTeletextGrid(
  ctx: CanvasRenderingContext2D,
  grid: CellRow[],
  flashOn: boolean,
): void {
  ctx.fillStyle = PALETTE[Color.Black]
  ctx.fillRect(0, 0, GRID_W, GRID_H)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  let skipNextRow = false

  for (let r = 0; r < ROWS; r++) {
    if (skipNextRow) {
      skipNextRow = false
      continue
    }

    const row = grid[r]
    // Reset serial decoder state at start of every row
    let fg: Color = Color.White
    let bg: Color = Color.Black
    let mosaicMode = false
    let separated = false
    let doubleHeight = false
    let flash = false

    let rowHasDoubleHeight = false
    for (let c = 0; c < COLS; c++) {
      if (row[c] === CC.DOUBLE_HEIGHT) {
        rowHasDoubleHeight = true
        break
      }
    }
    if (rowHasDoubleHeight && r < ROWS - 1) {
      skipNextRow = true
    }

    const cellY = r * CELL_H
    const drawH = rowHasDoubleHeight && r < ROWS - 1 ? CELL_H * 2 : CELL_H

    for (let c = 0; c < COLS; c++) {
      const token = row[c]
      const cellX = c * CELL_W

      // Set-At control codes take effect immediately at this cell
      if (token === CC.BLACK_BG) {
        bg = Color.Black
      } else if (token === CC.NEW_BG) {
        bg = fg
      } else if (token === CC.CONTIGUOUS) {
        separated = false
      } else if (token === CC.SEPARATED) {
        separated = true
      }

      // Paint active background for this cell
      if (bg !== Color.Black) {
        ctx.fillStyle = PALETTE[bg]
        ctx.fillRect(cellX, cellY, CELL_W, drawH)
      }

      // Set-After control codes occupy 1 blank cell and take effect on the NEXT cell
      if (token < 0x20) {
        if (token >= CC.ALPHA_RED && token <= CC.ALPHA_WHITE) {
          fg = token as Color
          mosaicMode = false
        } else if (token >= CC.MOSAIC_RED && token <= CC.MOSAIC_WHITE) {
          fg = (token - 0x10) as Color
          mosaicMode = true
        } else if (token === CC.FLASH) {
          flash = true
        } else if (token === CC.STEADY) {
          flash = false
        } else if (token === CC.DOUBLE_HEIGHT) {
          doubleHeight = true
        } else if (token === CC.NORMAL_HEIGHT) {
          doubleHeight = false
        }
        continue
      }

      if (flash && !flashOn) {
        continue
      }

      // Render 2x3 Teletext mosaic block cell
      if (token >= MOSAIC_BASE) {
        if (!mosaicMode) continue
        const bits = token & 0x3f
        if (bits === 0) continue

        ctx.fillStyle = PALETTE[fg]
        const cellHeight = doubleHeight && r < ROWS - 1 ? CELL_H * 2 : CELL_H
        const subW = CELL_W / 2 // 11
        const subH = cellHeight / 3 // 9 or 18
        const padX = separated ? 1.5 : 0
        const padY = separated ? 1.5 : 0

        for (let rowSub = 0; rowSub < 3; rowSub++) {
          for (let colSub = 0; colSub < 2; colSub++) {
            const bit = 1 << (rowSub * 2 + colSub)
            if (bits & bit) {
              ctx.fillRect(
                cellX + colSub * subW + padX,
                cellY + rowSub * subH + padY,
                subW - padX * 2,
                subH - padY * 2,
              )
            }
          }
        }
        continue
      }

      // Render alphanumeric character cell (tall broadcast monospace proportions)
      if (token > 0x20 && token <= 0x7e) {
        const ch = String.fromCharCode(token)
        ctx.fillStyle = PALETTE[fg]
        ctx.font =
          '700 19.5px "JetBrains Mono", "SF Mono", "Menlo", "Consolas", "Courier New", monospace'

        if (doubleHeight && r < ROWS - 1) {
          ctx.save()
          ctx.translate(cellX + CELL_W * 0.5, cellY + CELL_H)
          ctx.scale(0.98, 2.12)
          ctx.fillText(ch, 0, 0.5)
          ctx.restore()
        } else {
          ctx.save()
          ctx.translate(cellX + CELL_W * 0.5, cellY + CELL_H * 0.53)
          ctx.scale(0.95, 1.07)
          ctx.fillText(ch, 0, 0)
          ctx.restore()
        }
      }
    }
  }
}

function createCrtMaskPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null
  const tile = document.createElement('canvas')
  tile.width = 6
  tile.height = 3
  const tctx = tile.getContext('2d')
  if (!tctx) return null
  tctx.clearRect(0, 0, 6, 3)

  // Ultra-subtle RGB aperture-grille phosphor subpixel columns
  tctx.fillStyle = 'rgba(255, 40, 40, 0.045)'
  tctx.fillRect(0, 0, 2, 2)
  tctx.fillStyle = 'rgba(40, 255, 80, 0.045)'
  tctx.fillRect(2, 0, 2, 2)
  tctx.fillStyle = 'rgba(60, 120, 255, 0.045)'
  tctx.fillRect(4, 0, 2, 2)

  // Authentic PAL horizontal scanline every 3 logical pixels
  tctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
  tctx.fillRect(0, 2, 6, 1)

  return ctx.createPattern(tile, 'repeat')
}

function addRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

const FASTEXT_BUTTONS: readonly {
  page: TeletextPageId
  label: string
  colorClass: string
  dotColor: string
}[] = [
  { page: '100', label: 'P100 Clock', colorClass: 'border-[#ff3b3b]/60', dotColor: '#FF2A2A' },
  { page: '101', label: 'P101 Calendar', colorClass: 'border-[#25e84a]/60', dotColor: '#1BE842' },
  { page: '200', label: 'P200 World', colorClass: 'border-[#ffe824]/60', dotColor: '#FFE81A' },
  { page: '300', label: 'P300 TestCard', colorClass: 'border-[#1eeeff]/60', dotColor: '#18F4FF' },
]

export function TeletextClock({
  timeZone,
  scale,
  isFullscreen,
  fitViewport = false,
  rotated90 = false,
  dimMode,
  use24h,
  showSeconds,
  showDate,
  showTimezone,
  blinkColon,
  initialPage = '100',
  onPageChange,
  ariaLabel,
}: TeletextClockProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [activePage, setActivePage] = useState<TeletextPageId>(initialPage)
  const [hoveringLink, setHoveringLink] = useState(false)

  // Displayed page holds steady while green VBI header searches, then snaps on arrival (authentic Ceefax!)
  const displayedPageRef = useRef<TeletextPageId>(initialPage)
  const targetPageRef = useRef<TeletextPageId>(initialPage)
  const rollUntilRef = useRef(0)
  const typedBufferRef = useRef('')
  const typedClearTimerRef = useRef<number | null>(null)
  const notFoundUntilRef = useRef(0)

  const timeZoneRef = useRef(timeZone)
  const scaleRef = useRef(scale)
  const dimModeRef = useRef(dimMode)
  const use24hRef = useRef(use24h)
  const showSecondsRef = useRef(showSeconds)
  const showDateRef = useRef(showDate)
  const showTimezoneRef = useRef(showTimezone)
  const blinkColonRef = useRef(blinkColon)
  const isFullscreenRef = useRef(isFullscreen)
  const rotated90Ref = useRef(rotated90)
  const onPageChangeRef = useRef(onPageChange)
  // Live CSS-normalized rectangle of the 40x24 Teletext grid inside the canvas (0..1 space) for exact hit-testing
  const gridNormRectRef = useRef({
    x: BEZEL_X / CRT_W,
    y: BEZEL_Y / CRT_H,
    w: GRID_W / CRT_W,
    h: GRID_H / CRT_H,
  })

  useEffect(() => {
    timeZoneRef.current = timeZone
  }, [timeZone])

  useEffect(() => {
    scaleRef.current = scale
  }, [scale])

  useEffect(() => {
    dimModeRef.current = dimMode
  }, [dimMode])

  useEffect(() => {
    use24hRef.current = use24h
  }, [use24h])

  useEffect(() => {
    showSecondsRef.current = showSeconds
  }, [showSeconds])

  useEffect(() => {
    showDateRef.current = showDate
  }, [showDate])

  useEffect(() => {
    showTimezoneRef.current = showTimezone
  }, [showTimezone])

  useEffect(() => {
    blinkColonRef.current = blinkColon
  }, [blinkColon])

  useEffect(() => {
    isFullscreenRef.current = isFullscreen
  }, [isFullscreen])

  useEffect(() => {
    rotated90Ref.current = rotated90
  }, [rotated90])

  useEffect(() => {
    onPageChangeRef.current = onPageChange
  }, [onPageChange])

  // Sync if initialPage changes from URL hydration
  useEffect(() => {
    displayedPageRef.current = initialPage
    targetPageRef.current = initialPage
    setActivePage(initialPage)
  }, [initialPage])

  const selectPage = useCallback((nextPage: TeletextPageId) => {
    if (nextPage === targetPageRef.current && rollUntilRef.current === 0) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    targetPageRef.current = nextPage
    setActivePage(nextPage)
    onPageChangeRef.current?.(nextPage)

    if (reduced) {
      displayedPageRef.current = nextPage
      rollUntilRef.current = 0
    } else {
      // Hold current page while green header rolls through VBI carousel (~260ms), then snap cleanly!
      rollUntilRef.current = performance.now() + 260
    }
  }, [])

  // Keyboard remote-control support: type 3-digit page numbers (100/101/200/300)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key >= '0' && e.key <= '9') {
        const nextBuf = (typedBufferRef.current + e.key).slice(0, 3)
        typedBufferRef.current = nextBuf

        if (typedClearTimerRef.current !== null) {
          window.clearTimeout(typedClearTimerRef.current)
          typedClearTimerRef.current = null
        }

        if (nextBuf.length === 3) {
          typedBufferRef.current = ''
          if (isTeletextPageId(nextBuf)) {
            notFoundUntilRef.current = 0
            selectPage(nextBuf)
          } else {
            notFoundUntilRef.current = performance.now() + 900
          }
        } else {
          typedClearTimerRef.current = window.setTimeout(() => {
            typedBufferRef.current = ''
            typedClearTimerRef.current = null
          }, 2200)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (typedClearTimerRef.current !== null) {
        window.clearTimeout(typedClearTimerRef.current)
        typedClearTimerRef.current = null
      }
    }
  }, [selectPage])

  // Hit-test clicks on bottom Row 23 (Fastext) and P100 index entries (rows 18-19) using live grid bounds (supports 90° rotation!)
  const getTargetPageFromPointer = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): TeletextPageId | null => {
      const canvas = canvasRef.current
      if (!canvas) return null
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const nx = rotated90Ref.current
        ? (e.clientY - rect.top) / rect.height
        : (e.clientX - rect.left) / rect.width
      const ny = rotated90Ref.current
        ? 1 - (e.clientX - rect.left) / rect.width
        : (e.clientY - rect.top) / rect.height
      const g = gridNormRectRef.current
      if (g.w <= 0 || g.h <= 0) return null

      const col = Math.floor(((nx - g.x) / g.w) * COLS)
      const row = Math.floor(((ny - g.y) / g.h) * ROWS)
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null

      // Row 23: Fastext Red / Green / Yellow / Cyan buttons
      if (row === 23) {
        if (col < 10) return '100'
        if (col < 20) return '101'
        if (col < 30) return '200'
        return '300'
      }

      // Clickable index links on P100 rows 18-19
      if (displayedPageRef.current === '100') {
        if (row === 18) {
          if (col >= 1 && col <= 19) return '100'
          if (col >= 21 && col <= 38) return '200'
        } else if (row === 19) {
          if (col >= 1 && col <= 19) return '101'
          if (col >= 21 && col <= 38) return '300'
        }
      }

      return null
    },
    [],
  )

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const page = getTargetPageFromPointer(e)
      if (page) {
        e.stopPropagation()
        selectPage(page)
      }
    },
    [getTargetPageFromPointer, selectPage],
  )

  const handleCanvasDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (getTargetPageFromPointer(e) !== null) {
        e.stopPropagation()
      }
    },
    [getTargetPageFromPointer],
  )

  const handleCanvasMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const page = getTargetPageFromPointer(e)
      setHoveringLink(page !== null)
    },
    [getTargetPageFromPointer],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Offscreen crisp 40x24 grid buffer + dual-scale optical CRT phosphor bloom buffers (100% Safari-safe!)
    const gridCanvas = document.createElement('canvas')
    gridCanvas.width = GRID_W
    gridCanvas.height = GRID_H
    const gridCtx = gridCanvas.getContext('2d')
    if (!gridCtx) return

    const bloomTight = document.createElement('canvas')
    bloomTight.width = 220
    bloomTight.height = 162
    const bloomTightCtx = bloomTight.getContext('2d')

    const bloomWide = document.createElement('canvas')
    bloomWide.width = 110
    bloomWide.height = 81
    const bloomWideCtx = bloomWide.getContext('2d')

    const crtMaskPattern = createCrtMaskPattern(ctx)

    let currentDpr = 1
    let lastRenderKey = ''
    let paintCurrentFrame: (() => void) | null = null
    const syncSize = () => {
      const cssW = container.clientWidth
      const cssH = container.clientHeight
      if (cssW <= 0 || cssH <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      currentDpr = dpr
      const targetW = Math.max(240, Math.round(cssW * dpr))
      const targetH = Math.max(200, Math.round(cssH * dpr))
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
        lastRenderKey = ''
        paintCurrentFrame?.()
      }
    }
    syncSize()

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncSize)
      ro.observe(container)
    }
    window.addEventListener('resize', syncSize)
    const stopDprObserver = observeDevicePixelRatio(syncSize)

    let cachedTz = ''
    let tzFormatter: Intl.DateTimeFormat | null = null
    let rafId = 0
    let isDisposed = false
    let isVisible = !document.hidden

    const drawIfNeeded = () => {
      const nowMs = Date.now()
      const perfNow = performance.now()
      const secEpoch = Math.floor(nowMs / 1000)
      const flashOn = Math.floor(nowMs / 500) % 2 === 0

      // Authentic VBI carousel roll: keep previous page until arrival, then snap to targetPage!
      let isRolling = false
      let rollBucket = -1
      if (rollUntilRef.current > 0) {
        if (perfNow < rollUntilRef.current) {
          isRolling = true
          rollBucket = Math.floor(perfNow / 36)
        } else {
          rollUntilRef.current = 0
          displayedPageRef.current = targetPageRef.current
        }
      }
      const rollingPage = isRolling ? 100 + ((rollBucket * 37) % 299) : null
      const typedBuffer = typedBufferRef.current
      const notFoundFlash = notFoundUntilRef.current > perfNow

      const activeTz = timeZoneRef.current
      if (activeTz !== cachedTz) {
        cachedTz = activeTz
        if (activeTz !== 'local') {
          try {
            tzFormatter = new Intl.DateTimeFormat('en-US', {
              timeZone: activeTz,
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hourCycle: 'h23',
            })
          } catch {
            tzFormatter = null
          }
        } else {
          tzFormatter = null
        }
      }

      const renderKey = `${secEpoch}|${activeTz}|${displayedPageRef.current}|${scaleRef.current}|${dimModeRef.current}|${use24hRef.current ? 1 : 0}|${showSecondsRef.current ? 1 : 0}|${showDateRef.current ? 1 : 0}|${showTimezoneRef.current ? 1 : 0}|${blinkColonRef.current ? 1 : 0}|${isFullscreenRef.current ? 1 : 0}|${rollBucket}|${typedBuffer}|${notFoundFlash ? 1 : 0}|${canvas.width}x${canvas.height}`

      if (renderKey !== lastRenderKey) {
        lastRenderKey = renderKey
        const now = new Date(nowMs)
        const info = resolveZonedTime(now, activeTz, tzFormatter)
        const opts: TeletextDisplayOpts = {
          use24h: use24hRef.current,
          showSeconds: showSecondsRef.current,
          showDate: showDateRef.current,
          showTimezone: showTimezoneRef.current,
          blinkColon: blinkColonRef.current,
        }

        let grid: CellRow[]
        const page = displayedPageRef.current
        if (page === '101') {
          grid = buildCalendarPage(info, opts, rollingPage, typedBuffer, notFoundFlash)
        } else if (page === '200') {
          grid = buildWorldPage(now, info, opts, rollingPage, typedBuffer, notFoundFlash)
        } else if (page === '300') {
          grid = buildTestCardPage(info, opts, rollingPage, typedBuffer, notFoundFlash)
        } else {
          grid = buildClockPage(info, opts, rollingPage, typedBuffer, notFoundFlash)
        }

        // 1. Render authentic 40x24 Teletext cells into gridCanvas
        renderTeletextGrid(gridCtx, grid, flashOn)

        // 2. Downscale into tight + wide phosphor bloom buffers
        if (bloomTightCtx) {
          bloomTightCtx.clearRect(0, 0, bloomTight.width, bloomTight.height)
          bloomTightCtx.imageSmoothingEnabled = true
          bloomTightCtx.drawImage(
            gridCanvas,
            0,
            0,
            bloomTight.width,
            bloomTight.height,
          )
          if (bloomWideCtx) {
            bloomWideCtx.clearRect(0, 0, bloomWide.width, bloomWide.height)
            bloomWideCtx.imageSmoothingEnabled = true
            bloomWideCtx.drawImage(
              bloomTight,
              0,
              0,
              bloomWide.width,
              bloomWide.height,
            )
          }
        }

        // 3. Composite onto main CRT picture tube canvas
        const fullBleed = isFullscreenRef.current

        if (fullBleed) {
          // TRUE FULLSCREEN CRT: entire 100vw x 100dvh viewport becomes the glowing Teletext picture tube!
          const viewW = canvas.width / currentDpr
          const viewH = canvas.height / currentDpr
          const fillMult =
            scaleRef.current === 'giant'
              ? 1.0
              : scaleRef.current === 'large'
                ? 0.93
                : 0.8
          const padX = Math.max(14, viewW * 0.022)
          const padY = Math.max(14, viewH * 0.025)
          const availW = Math.max(100, (viewW - padX * 2) * fillMult)
          const availH = Math.max(100, (viewH - padY * 2) * fillMult)

          const maxAspectStretch =
            scaleRef.current === 'giant' ? 1.18 : scaleRef.current === 'large' ? 1.08 : 1.0
          const baseAspect = GRID_W / GRID_H
          let drawW = availW
          let drawH = availH
          if (availW / availH > baseAspect * maxAspectStretch) {
            drawH = availH
            drawW = drawH * baseAspect * maxAspectStretch
          } else if (availW / availH < baseAspect * 0.92) {
            drawW = availW
            drawH = drawW / baseAspect
          }
          const drawX = (viewW - drawW) * 0.5
          const drawY = (viewH - drawH) * 0.5

          gridNormRectRef.current = {
            x: drawX / viewW,
            y: drawY / viewH,
            w: drawW / viewW,
            h: drawH / viewH,
          }

          ctx.save()
          ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0)
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = 1

          // Continuous full-bleed deep CRT phosphor glass across 100% of the monitor
          ctx.fillStyle = '#000000'
          ctx.fillRect(0, 0, viewW, viewH)

          // Crisp 40x24 Teletext grid filling the screen
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(gridCanvas, drawX, drawY, drawW, drawH)

          // Dual-pass optical phosphor bloom
          if (bloomTightCtx) {
            ctx.save()
            ctx.globalCompositeOperation = 'lighter'
            ctx.imageSmoothingEnabled = true
            ctx.globalAlpha = dimModeRef.current ? 0.18 : 0.34
            ctx.drawImage(bloomTight, drawX - 3, drawY - 3, drawW + 6, drawH + 6)
            if (bloomWideCtx) {
              ctx.globalAlpha = dimModeRef.current ? 0.1 : 0.2
              ctx.drawImage(bloomWide, drawX - 10, drawY - 10, drawW + 20, drawH + 20)
            }
            ctx.restore()
          }

          // Continuous PAL scanlines & RGB aperture grille edge-to-edge
          if (crtMaskPattern) {
            ctx.fillStyle = crtMaskPattern
            ctx.fillRect(0, 0, viewW, viewH)
          }

          // Subtle outer picture-tube glass corner vignette across full screen
          const vig = ctx.createRadialGradient(
            viewW * 0.5,
            viewH * 0.5,
            Math.min(viewW, viewH) * 0.38,
            viewW * 0.5,
            viewH * 0.5,
            Math.hypot(viewW * 0.55, viewH * 0.55),
          )
          vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
          vig.addColorStop(0.8, 'rgba(0, 0, 0, 0.06)')
          vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)')
          ctx.fillStyle = vig
          ctx.fillRect(0, 0, viewW, viewH)

          if (dimModeRef.current) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'
            ctx.fillRect(0, 0, viewW, viewH)
          }

          ctx.restore()
        } else {
          // Card preview mode: framed 4:3 CRT television cabinet bezel
          gridNormRectRef.current = {
            x: BEZEL_X / CRT_W,
            y: BEZEL_Y / CRT_H,
            w: GRID_W / CRT_W,
            h: GRID_H / CRT_H,
          }

          const sx = canvas.width / CRT_W
          const sy = canvas.height / CRT_H
          ctx.save()
          ctx.setTransform(sx, 0, 0, sy, 0, 0)
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = 1

          // Outer matte-graphite television cabinet bezel
          ctx.fillStyle = '#0e1015'
          ctx.fillRect(0, 0, CRT_W, CRT_H)

          // Recessed TV bezel rim
          ctx.beginPath()
          addRoundedRectPath(ctx, 10, 10, CRT_W - 20, CRT_H - 20, 26)
          ctx.fillStyle = '#06070a'
          ctx.fill()
          ctx.strokeStyle = '#252b36'
          ctx.lineWidth = 2.4
          ctx.stroke()

          // Clip to curved CRT glass aperture
          ctx.save()
          ctx.beginPath()
          addRoundedRectPath(ctx, 18, 18, CRT_W - 36, CRT_H - 36, 22)
          ctx.clip()

          // Deep CRT phosphor black backing
          ctx.fillStyle = '#040507'
          ctx.fillRect(18, 18, CRT_W - 36, CRT_H - 36)

          // Crisp 40x24 Teletext signal
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(gridCanvas, BEZEL_X, BEZEL_Y, GRID_W, GRID_H)

          // Dual-pass optical CRT phosphor halation (100% Safari/iOS safe, no ctx.filter!)
          if (bloomTightCtx) {
            ctx.save()
            ctx.globalCompositeOperation = 'lighter'
            ctx.imageSmoothingEnabled = true
            ctx.globalAlpha = dimModeRef.current ? 0.18 : 0.34
            ctx.drawImage(bloomTight, BEZEL_X - 2, BEZEL_Y - 2, GRID_W + 4, GRID_H + 4)
            if (bloomWideCtx) {
              ctx.globalAlpha = dimModeRef.current ? 0.1 : 0.2
              ctx.drawImage(bloomWide, BEZEL_X - 8, BEZEL_Y - 8, GRID_W + 16, GRID_H + 16)
            }
            ctx.restore()
          }

          // Authentic PAL scanlines + micro RGB aperture grille
          if (crtMaskPattern) {
            ctx.fillStyle = crtMaskPattern
            ctx.fillRect(18, 18, CRT_W - 36, CRT_H - 36)
          }

          // Curved picture-tube glass corner vignette
          const vig = ctx.createRadialGradient(
            CRT_W * 0.5,
            CRT_H * 0.5,
            CRT_H * 0.36,
            CRT_W * 0.5,
            CRT_H * 0.5,
            CRT_W * 0.64,
          )
          vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
          vig.addColorStop(0.78, 'rgba(0, 0, 0, 0.06)')
          vig.addColorStop(1, 'rgba(0, 0, 0, 0.46)')
          ctx.fillStyle = vig
          ctx.fillRect(18, 18, CRT_W - 36, CRT_H - 36)

          // Subtle curved CRT glass studio reflection sheen in upper-left
          const sheen = ctx.createLinearGradient(18, 18, CRT_W * 0.45, CRT_H * 0.42)
          sheen.addColorStop(0, 'rgba(255, 255, 255, 0.055)')
          sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.012)')
          sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
          ctx.fillStyle = sheen
          ctx.fillRect(18, 18, CRT_W - 36, CRT_H - 36)

          // Dim mode lowers CRT brightness gently inside the tube
          if (dimModeRef.current) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'
            ctx.fillRect(18, 18, CRT_W - 36, CRT_H - 36)
          }

          ctx.restore() // end CRT glass clip

          // Subtle inner glass bezel shadow
          ctx.beginPath()
          addRoundedRectPath(ctx, 18, 18, CRT_W - 36, CRT_H - 36, 22)
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)'
          ctx.lineWidth = 4
          ctx.stroke()

          // Tiny authentic CRT power-on LED in bottom-right bezel + embossed standard label
          ctx.save()
          ctx.fillStyle = '#535b6b'
          ctx.font = '600 9.5px "JetBrains Mono", "SF Mono", Menlo, monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText('WST LEVEL 1.0  40x24', 34, CRT_H - 9)

          const ledX = CRT_W - 34
          const ledY = CRT_H - 9
          const ledAlpha = dimModeRef.current ? 0.45 : 0.9
          ctx.beginPath()
          ctx.arc(ledX, ledY, 6.5, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(24, 240, 88, ${(ledAlpha * 0.22).toFixed(3)})`
          ctx.fill()
          ctx.beginPath()
          ctx.arc(ledX, ledY, 2.8, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(36, 248, 102, ${ledAlpha.toFixed(3)})`
          ctx.fill()
          ctx.restore()

          ctx.restore()
        }
      }
    }

    paintCurrentFrame = drawIfNeeded

    const paintFrame = () => {
      if (isDisposed || !isVisible) {
        rafId = 0
        return
      }
      drawIfNeeded()
      if (!isDisposed && isVisible) {
        rafId = window.requestAnimationFrame(paintFrame)
      }
    }

    const stopVisibilityObserver = observeElementVisibility(
      container,
      (visible) => {
        isVisible = visible
        if (!visible) {
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
        } else if (!isDisposed && rafId === 0) {
          rafId = window.requestAnimationFrame(paintFrame)
        }
      },
    )

    if (isVisible) {
      rafId = window.requestAnimationFrame(paintFrame)
    }

    return () => {
      isDisposed = true
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      stopVisibilityObserver()
      stopDprObserver()
      window.removeEventListener('resize', syncSize)
      ro?.disconnect()
    }
  }, [])

  const sizeClass = isFullscreen
    ? 'h-full w-full'
    : fitViewport
      ? scale === 'giant'
        ? 'w-full max-w-[880px] lg:max-w-[min(880px,calc((100svh-21.5rem)*1.333))]'
        : scale === 'large'
          ? 'w-full max-w-[740px] lg:max-w-[min(740px,calc((100svh-22rem)*1.333))]'
          : 'w-full max-w-[580px] lg:max-w-[min(580px,calc((100svh-23rem)*1.333))]'
      : scale === 'giant'
        ? 'w-full max-w-[880px]'
        : scale === 'large'
          ? 'w-full max-w-[740px]'
          : 'w-full max-w-[580px]'

  return (
    <div
      className={cn(
        'mx-auto flex flex-col items-center select-none',
        isFullscreen ? 'h-full w-full' : 'gap-3',
        sizeClass,
      )}
    >
      <div
        ref={containerRef}
        className={cn(
          'relative w-full overflow-hidden',
          isFullscreen ? 'h-full' : 'aspect-[4/3]',
        )}
        style={{
          borderRadius: isFullscreen ? '0px' : '18px',
          boxShadow: isFullscreen
            ? 'none'
            : '0 14px 36px rgba(8, 12, 20, 0.36)',
        }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={ariaLabel ?? 'Teletext 40x24 Broadcast Clock'}
          onClick={handleCanvasClick}
          onDoubleClick={handleCanvasDoubleClick}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveringLink(false)}
          className={cn(
            'block h-full w-full',
            hoveringLink && 'cursor-pointer',
          )}
        />
      </div>

      {/* Compact Fastext remote-control bar (outside fullscreen; in fullscreen click row 23 directly or type 100/101/200/300) */}
      {!isFullscreen && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {FASTEXT_BUTTONS.map((btn) => {
            const active = activePage === btn.page
            return (
              <button
                key={btn.page}
                type="button"
                aria-pressed={active}
                data-active={active ? 'true' : 'false'}
                onClick={() => selectPage(btn.page)}
                className={cn(
                  'pt-tab flex items-center gap-1.5 px-2.5 py-1 pt-mono text-xs',
                  active && btn.colorClass,
                )}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: btn.dotColor }}
                />
                <span>{btn.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
