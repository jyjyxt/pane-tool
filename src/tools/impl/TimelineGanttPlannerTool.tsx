import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Copy,
  Diamond,
  Download,
  FileCode2,
  FileJson,
  Flame,
  Image as ImageIcon,
  Link2,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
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
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* ============================================================================
   TYPES
   ============================================================================ */

type ZoomLevel = 'day' | 'week' | 'month'
type TaskType = 'task' | 'milestone'
type TrackColorId = 'cobalt' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate'
type TemplateId =
  | 'product-launch'
  | 'website-redesign'
  | 'engineering-sprint'
  | 'conference-event'
type ExportCardTheme = 'light' | 'dark'
type ExportTextTab = 'markdown' | 'mermaid'

interface GanttTask {
  id: string
  title: string
  group: string
  colorId: TrackColorId
  type: TaskType
  startDate: string // YYYY-MM-DD
  duration: number // 1..180 for task, 0 for milestone
  progress: number // 0..100
  owner: string
  dependsOn: string | null
}

interface ScheduledTask {
  task: GanttTask
  effectiveStartDay: number
  effectiveEndDay: number // inclusive
  effectiveStartIso: string
  effectiveEndIso: string
  calendarDays: number
  workDays: number
  es: number
  ef: number
  ls: number
  lf: number
  slack: number
  isCritical: boolean
  hasConflict: boolean
  validDependsOn: string | null
}

interface ScheduleSummary {
  items: ScheduledTask[]
  byId: Map<string, ScheduledTask>
  minDay: number
  maxDay: number
  totalCalendarDays: number
  totalWorkDays: number
  taskCount: number
  milestoneCount: number
  groupCount: number
  weightedProgress: number
  criticalPathUnits: number
  criticalCount: number
  conflictCount: number
  brokenCycleCount: number
}

interface ProjectTemplateData {
  id: TemplateId
  projectTitle: string
  tasks: GanttTask[]
}

interface ChartMajorTick {
  key: string
  label: string
  x: number
  width: number
}

interface ChartMinorTick {
  key: string
  label: string
  subLabel?: string
  x: number
  width: number
  isWeekend: boolean
}

interface ChartRowGeom {
  item: ScheduledTask
  rowIndex: number
  y: number
  centerY: number
  barX: number
  barW: number
  progressW: number
  diamondCx: number
  diamondHalf: number
  anchorLeftX: number
  anchorRightX: number
}

interface ChartConnector {
  key: string
  fromId: string
  toId: string
  pathD: string
  isCritical: boolean
  hasConflict: boolean
}

interface ChartLayout {
  width: number
  height: number
  labelWidth: number
  headerHeight: number
  rowHeight: number
  barHeight: number
  barRadius: number
  dayWidth: number
  chartStartDay: number
  chartEndDay: number
  totalDays: number
  majorTicks: ChartMajorTick[]
  minorTicks: ChartMinorTick[]
  weekendSpans: Array<{ key: string; x: number; width: number }>
  rows: ChartRowGeom[]
  connectors: ChartConnector[]
  todayX: number | null
}

/* ============================================================================
   CURATED 6-COLOR TRACK PALETTE
   ============================================================================ */

interface TrackColorDef {
  id: TrackColorId
  barLight: string
  progressLight: string
  barDark: string
  progressDark: string
  dot: string
  textOnBar: string
}

const TRACK_COLOR_ORDER: readonly TrackColorId[] = [
  'cobalt',
  'emerald',
  'amber',
  'rose',
  'violet',
  'slate',
] as const

const TRACK_COLORS: Record<TrackColorId, TrackColorDef> = {
  cobalt: {
    id: 'cobalt',
    barLight: '#93c5fd',
    progressLight: '#2563eb',
    barDark: '#1e40af',
    progressDark: '#3b82f6',
    dot: '#2563eb',
    textOnBar: '#ffffff',
  },
  emerald: {
    id: 'emerald',
    barLight: '#6ee7b7',
    progressLight: '#059669',
    barDark: '#065f46',
    progressDark: '#10b981',
    dot: '#059669',
    textOnBar: '#ffffff',
  },
  amber: {
    id: 'amber',
    barLight: '#fcd34d',
    progressLight: '#d97706',
    barDark: '#92400e',
    progressDark: '#f59e0b',
    dot: '#d97706',
    textOnBar: '#ffffff',
  },
  rose: {
    id: 'rose',
    barLight: '#fda4af',
    progressLight: '#e11d48',
    barDark: '#9f1239',
    progressDark: '#f43f5e',
    dot: '#e11d48',
    textOnBar: '#ffffff',
  },
  violet: {
    id: 'violet',
    barLight: '#c4b5fd',
    progressLight: '#7c3aed',
    barDark: '#5b21b6',
    progressDark: '#8b5cf6',
    dot: '#7c3aed',
    textOnBar: '#ffffff',
  },
  slate: {
    id: 'slate',
    barLight: '#cbd5e1',
    progressLight: '#475569',
    barDark: '#334155',
    progressDark: '#64748b',
    dot: '#475569',
    textOnBar: '#ffffff',
  },
}

function isTrackColorId(value: unknown): value is TrackColorId {
  return (
    typeof value === 'string' &&
    (TRACK_COLOR_ORDER as readonly string[]).includes(value)
  )
}

/* ============================================================================
   DETERMINISTIC UTC-SAFE DATE & WORKDAY ENGINE (100% SSR-SAFE)
   ============================================================================ */

const MS_PER_DAY = 86_400_000
const DEFAULT_BASE_ISO = '2026-04-06' // Monday, April 6, 2026
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MON_ANCHOR_EPOCH_DAY = 4 // 1970-01-05 is Monday

const MONTH_ABBR: Record<LocaleId, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  'zh-CN': ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
}

const WEEKDAY_SHORT: Record<LocaleId, readonly string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  'zh-CN': ['日', '一', '二', '三', '四', '五', '六'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min
  return Math.max(min, Math.min(max, Math.round(val)))
}

function isValidIsoDate(iso: string): boolean {
  const m = ISO_RE.exec(iso)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (y < 1970 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const utc = Date.UTC(y, mo - 1, d)
  const check = new Date(utc)
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === mo - 1 &&
    check.getUTCDate() === d
  )
}

function parseIsoToEpochDay(iso: string): number {
  const m = ISO_RE.exec(iso)
  if (!m) return DEFAULT_BASE_DAY
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const utc = Date.UTC(y, mo - 1, d)
  if (!Number.isFinite(utc)) return DEFAULT_BASE_DAY
  return Math.floor(utc / MS_PER_DAY)
}

const DEFAULT_BASE_DAY = parseIsoToEpochDay(DEFAULT_BASE_ISO)

function epochDayToParts(day: number): { year: number; month: number; date: number } {
  const dt = new Date(day * MS_PER_DAY)
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    date: dt.getUTCDate(),
  }
}

function epochDayToIso(day: number): string {
  const { year, month, date } = epochDayToParts(day)
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
}

/** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
function getDayOfWeek(day: number): number {
  return (((day + 4) % 7) + 7) % 7
}

function isWeekendDay(day: number): boolean {
  const dow = getDayOfWeek(day)
  return dow === 0 || dow === 6
}

/** Mon–Fri continuous 5-day index; Sat/Sun snap forward to next Monday */
function dayToWorkIndex(day: number): number {
  const offset = day - MON_ANCHOR_EPOCH_DAY
  const week = Math.floor(offset / 7)
  const dowFromMon = offset - week * 7 // 0=Mon .. 6=Sun
  if (dowFromMon <= 4) {
    return week * 5 + dowFromMon
  }
  return (week + 1) * 5
}

/** Inverse of dayToWorkIndex: always returns a Mon–Fri epoch day */
function workIndexToDay(workIdx: number): number {
  const week = Math.floor(workIdx / 5)
  const dowFromMon = workIdx - week * 5 // 0..4
  return MON_ANCHOR_EPOCH_DAY + week * 7 + dowFromMon
}

function countWorkdaysInclusive(startDay: number, endDay: number): number {
  if (endDay < startDay) return 0
  const startIdx = dayToWorkIndex(startDay)
  const endDow = getDayOfWeek(endDay)
  // If endDay is Sat or Sun, last workday <= endDay is Friday before it
  const lastWorkDay =
    endDow === 6 ? endDay - 1 : endDow === 0 ? endDay - 2 : endDay
  if (lastWorkDay < startDay) return 0
  const endIdx = dayToWorkIndex(lastWorkDay)
  return Math.max(0, endIdx - startIdx + 1)
}

function shiftIsoDate(iso: string, deltaUnits: number, workdayMode: boolean): string {
  const day = parseIsoToEpochDay(iso)
  if (workdayMode) {
    const idx = dayToWorkIndex(day)
    return epochDayToIso(workIndexToDay(idx + deltaUnits))
  }
  return epochDayToIso(day + deltaUnits)
}

function formatShortDate(day: number, locale: LocaleId): string {
  const { month, date } = epochDayToParts(day)
  if (locale === 'en') {
    return `${MONTH_ABBR.en[month - 1]} ${date}`
  }
  return `${month}/${date}`
}

function formatMonthYear(year: number, month: number, locale: LocaleId): string {
  if (locale === 'en') {
    return `${MONTH_ABBR.en[month - 1]} ${year}`
  }
  if (locale === 'zh-CN') {
    return `${year}年${month}月`
  }
  return `${year}年${month}月`
}

function getMondayOnOrBefore(day: number): number {
  const dow = getDayOfWeek(day) // 0=Sun, 1=Mon..6=Sat
  const back = dow === 0 ? 6 : dow - 1
  return day - back
}

function getMonthStartDay(year: number, month1Based: number): number {
  return Math.floor(Date.UTC(year, month1Based - 1, 1) / MS_PER_DAY)
}

/** Must ONLY be called inside useEffect or client event handlers (never during render) */
function getClientTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/* ============================================================================
   CYCLE-SAFE DEPENDENCY & TRUE CPM CRITICAL PATH ENGINE
   ============================================================================ */

function wouldCreateCycle(
  tasks: readonly GanttTask[],
  taskId: string,
  candidatePredId: string | null,
): boolean {
  if (!candidatePredId) return false
  if (candidatePredId === taskId) return true
  const map = new Map<string, string | null>()
  for (const t of tasks) {
    map.set(t.id, t.id === taskId ? candidatePredId : t.dependsOn)
  }
  const visited = new Set<string>([taskId])
  let curr: string | null = candidatePredId
  while (curr) {
    if (visited.has(curr)) return true
    visited.add(curr)
    curr = map.get(curr) ?? null
  }
  return false
}

function computeSchedule(
  tasks: readonly GanttTask[],
  workdayMode: boolean,
  autoSchedule: boolean,
): ScheduleSummary {
  const taskMap = new Map<string, GanttTask>()
  for (const t of tasks) {
    taskMap.set(t.id, t)
  }

  // Step 1: Cycle detection & sanitizing validDependsOn
  const validDependsMap = new Map<string, string | null>()
  let brokenCycleCount = 0

  for (const t of tasks) {
    const dep = t.dependsOn
    if (!dep || dep === t.id || !taskMap.has(dep)) {
      validDependsMap.set(t.id, null)
    } else {
      validDependsMap.set(t.id, dep)
    }
  }

  // Detect any cycles and break the edge closing the cycle
  const state = new Map<string, 0 | 1 | 2>() // 0=unvisited, 1=visiting, 2=done
  for (const t of tasks) {
    if ((state.get(t.id) ?? 0) !== 0) continue
    const path: string[] = []
    const inPath = new Set<string>()
    let curr: string | null = t.id
    while (curr && (state.get(curr) ?? 0) === 0) {
      state.set(curr, 1)
      path.push(curr)
      inPath.add(curr)
      const next: string | null = validDependsMap.get(curr) ?? null
      if (next && inPath.has(next)) {
        // Breaking curr -> next breaks the cycle
        validDependsMap.set(curr, null)
        brokenCycleCount += 1
        break
      }
      curr = next
    }
    for (const nodeId of path) {
      state.set(nodeId, 2)
    }
  }

  // Step 2: Topological order (Kahn's algorithm preserving list order)
  const childrenMap = new Map<string, string[]>()
  const inDegree = new Map<string, number>()
  for (const t of tasks) {
    childrenMap.set(t.id, [])
    inDegree.set(t.id, 0)
  }
  for (const t of tasks) {
    const dep = validDependsMap.get(t.id) ?? null
    if (dep) {
      childrenMap.get(dep)?.push(t.id)
      inDegree.set(t.id, (inDegree.get(t.id) ?? 0) + 1)
    }
  }

  const queue: string[] = []
  for (const t of tasks) {
    if ((inDegree.get(t.id) ?? 0) === 0) {
      queue.push(t.id)
    }
  }

  const topoOrder: string[] = []
  let qHead = 0
  while (qHead < queue.length) {
    const id = queue[qHead++]
    topoOrder.push(id)
    const kids = childrenMap.get(id) ?? []
    for (const kid of kids) {
      const nextDeg = (inDegree.get(kid) ?? 1) - 1
      inDegree.set(kid, nextDeg)
      if (nextDeg === 0) {
        queue.push(kid)
      }
    }
  }

  // Fallback safeguard if anything remained
  if (topoOrder.length < tasks.length) {
    const seen = new Set(topoOrder)
    for (const t of tasks) {
      if (!seen.has(t.id)) topoOrder.push(t.id)
    }
  }

  // Step 3: Forward pass in active units (workdays or calendar days)
  const toUnit = (day: number) => (workdayMode ? dayToWorkIndex(day) : day)
  const fromUnit = (unit: number) => (workdayMode ? workIndexToDay(unit) : unit)

  const esMap = new Map<string, number>()
  const efMap = new Map<string, number>()
  const durMap = new Map<string, number>()
  const conflictMap = new Map<string, boolean>()

  let conflictCount = 0

  for (const id of topoOrder) {
    const task = taskMap.get(id)!
    const units =
      task.type === 'milestone' ? 0 : clampInt(task.duration, 1, 180)
    durMap.set(id, units)

    const manualStartDay = parseIsoToEpochDay(task.startDate)
    const manualStartUnit = toUnit(manualStartDay)
    const dep = validDependsMap.get(id) ?? null
    const predEf = dep !== null ? efMap.get(dep) : undefined

    let es = manualStartUnit
    let hasConflict = false
    if (autoSchedule && predEf !== undefined) {
      es = predEf
    } else if (!autoSchedule && predEf !== undefined && es < predEf) {
      hasConflict = true
      conflictCount += 1
    }

    const ef = es + units
    esMap.set(id, es)
    efMap.set(id, ef)
    conflictMap.set(id, hasConflict)
  }

  // Step 4: Backward pass (true CPM)
  let minEs = Infinity
  let projectFinish = -Infinity
  for (const id of topoOrder) {
    const es = esMap.get(id) ?? 0
    const ef = efMap.get(id) ?? 0
    if (es < minEs) minEs = es
    if (ef > projectFinish) projectFinish = ef
  }
  if (!Number.isFinite(projectFinish)) {
    minEs = 0
    projectFinish = 0
  }

  const lsMap = new Map<string, number>()
  const lfMap = new Map<string, number>()

  for (let i = topoOrder.length - 1; i >= 0; i--) {
    const id = topoOrder[i]
    const units = durMap.get(id) ?? 0
    const kids = childrenMap.get(id) ?? []
    let lf = projectFinish
    if (kids.length > 0) {
      let minChildLs = Infinity
      for (const kid of kids) {
        const childLs = lsMap.get(kid)
        if (childLs !== undefined && childLs < minChildLs) {
          minChildLs = childLs
        }
      }
      if (Number.isFinite(minChildLs)) {
        lf = minChildLs
      }
    }
    const ls = lf - units
    lfMap.set(id, lf)
    lsMap.set(id, ls)
  }

  // Step 5: Assemble scheduled items in original display order
  const items: ScheduledTask[] = []
  const byId = new Map<string, ScheduledTask>()

  let minDay = Infinity
  let maxDay = -Infinity
  let taskCount = 0
  let milestoneCount = 0
  let criticalCount = 0
  let weightedNum = 0
  let weightedDen = 0
  const groups = new Set<string>()

  for (const task of tasks) {
    const es = esMap.get(task.id) ?? 0
    const ef = efMap.get(task.id) ?? 0
    const ls = lsMap.get(task.id) ?? es
    const lf = lfMap.get(task.id) ?? ef
    const slack = ls - es
    const isCritical = tasks.length > 0 && slack <= 0
    const units = durMap.get(task.id) ?? 0

    const effectiveStartDay = fromUnit(es)
    const effectiveEndDay = units === 0 ? effectiveStartDay : fromUnit(ef - 1)
    const calendarDays =
      units === 0 ? 0 : Math.max(1, effectiveEndDay - effectiveStartDay + 1)
    const workDays =
      units === 0
        ? 0
        : countWorkdaysInclusive(effectiveStartDay, effectiveEndDay)

    const scheduled: ScheduledTask = {
      task,
      effectiveStartDay,
      effectiveEndDay,
      effectiveStartIso: epochDayToIso(effectiveStartDay),
      effectiveEndIso: epochDayToIso(effectiveEndDay),
      calendarDays,
      workDays,
      es,
      ef,
      ls,
      lf,
      slack,
      isCritical,
      hasConflict: conflictMap.get(task.id) ?? false,
      validDependsOn: validDependsMap.get(task.id) ?? null,
    }

    items.push(scheduled)
    byId.set(task.id, scheduled)

    if (effectiveStartDay < minDay) minDay = effectiveStartDay
    if (effectiveEndDay > maxDay) maxDay = effectiveEndDay

    if (task.type === 'milestone') {
      milestoneCount += 1
    } else {
      taskCount += 1
    }
    if (isCritical) criticalCount += 1

    const trimmedGroup = task.group.trim()
    if (trimmedGroup) groups.add(trimmedGroup)

    // Weighted progress: weight tasks by duration (units), milestones by 1 only if no tasks exist
    if (task.type === 'task') {
      const w = Math.max(1, units)
      weightedNum += clampInt(task.progress, 0, 100) * w
      weightedDen += w
    }
  }

  // Fallback weighted progress if project contains only milestones
  if (weightedDen === 0 && items.length > 0) {
    for (const item of items) {
      weightedNum += clampInt(item.task.progress, 0, 100)
      weightedDen += 1
    }
  }

  if (!Number.isFinite(minDay) || !Number.isFinite(maxDay)) {
    minDay = DEFAULT_BASE_DAY
    maxDay = DEFAULT_BASE_DAY + 14
  }

  const totalCalendarDays =
    items.length === 0 ? 0 : Math.max(1, maxDay - minDay + 1)
  const totalWorkDays =
    items.length === 0 ? 0 : countWorkdaysInclusive(minDay, maxDay)
  const criticalPathUnits =
    items.length === 0 ? 0 : Math.max(0, projectFinish - minEs)
  const weightedProgress =
    weightedDen === 0 ? 0 : Math.round(weightedNum / weightedDen)

  return {
    items,
    byId,
    minDay,
    maxDay,
    totalCalendarDays,
    totalWorkDays,
    taskCount,
    milestoneCount,
    groupCount: groups.size,
    weightedProgress,
    criticalPathUnits,
    criticalCount,
    conflictCount,
    brokenCycleCount,
  }
}

/* ============================================================================
   4 CURATED LOCALIZED PROJECT TEMPLATES (DETERMINISTIC DATES)
   ============================================================================ */

function buildTemplate(id: TemplateId, locale: LocaleId): ProjectTemplateData {
  if (id === 'product-launch') {
    const titles: Record<LocaleId, string> = {
      en: 'Q2 Product Launch Roadmap',
      'zh-CN': 'Q2 新产品发布路线图',
      ja: 'Q2 プロダクトローンチ計画',
    }
    const labels: Record<
      LocaleId,
      Array<{ title: string; group: string; owner: string }>
    > = {
      en: [
        { title: 'Market Discovery & PRD', group: 'Discovery', owner: 'PM' },
        { title: 'UX Flows & Information Arch', group: 'Design', owner: 'Design' },
        { title: 'Hi-Fi UI & Prototype', group: 'Design', owner: 'Design' },
        { title: 'Design Freeze', group: 'Design', owner: 'Lead' },
        { title: 'Core API & Data Pipeline', group: 'Engineering', owner: 'Backend' },
        { title: 'Web App & Client Views', group: 'Engineering', owner: 'Frontend' },
        { title: 'Launch Docs & GTM Assets', group: 'Marketing', owner: 'Growth' },
        { title: 'Private Beta Release', group: 'Release', owner: 'PM' },
        { title: 'QA Hardening & GA Launch', group: 'Release', owner: 'Team' },
      ],
      'zh-CN': [
        { title: '市场调研与 PRD 定稿', group: '需求探索', owner: '产品' },
        { title: '交互流程与信息架构', group: '设计', owner: '设计' },
        { title: '高保真界面与原型评审', group: '设计', owner: '设计' },
        { title: '设计方案冻结', group: '设计', owner: '负责人' },
        { title: '核心接口与数据链路开发', group: '研发', owner: '后端' },
        { title: 'Web 前端页面与交互实现', group: '研发', owner: '前端' },
        { title: '发布文档与推广素材筹备', group: '市场推广', owner: '增长' },
        { title: '内测 Beta 上线', group: '发布', owner: '产品' },
        { title: '全链路测试与正式发布', group: '发布', owner: '全员' },
      ],
      ja: [
        { title: '市場調査・PRD策定', group: '企画', owner: 'PM' },
        { title: 'UXフロー・情報設計', group: 'デザイン', owner: 'Design' },
        { title: 'UIモック・プロトタイプ', group: 'デザイン', owner: 'Design' },
        { title: 'デザイン凍結', group: 'デザイン', owner: 'Lead' },
        { title: 'コアAPI・データ基盤実装', group: '開発', owner: 'Backend' },
        { title: 'Webフロント画面実装', group: '開発', owner: 'Frontend' },
        { title: 'リリース記事・販促素材', group: 'マーケ', owner: 'Growth' },
        { title: 'クローズドベータ公開', group: 'リリース', owner: 'PM' },
        { title: 'QA強化・一般公開 (GA)', group: 'リリース', owner: 'Team' },
      ],
    }
    const l = labels[locale]
    return {
      id,
      projectTitle: titles[locale],
      tasks: [
        { id: 't1', title: l[0].title, group: l[0].group, colorId: 'cobalt', type: 'task', startDate: '2026-04-06', duration: 5, progress: 100, owner: l[0].owner, dependsOn: null },
        { id: 't2', title: l[1].title, group: l[1].group, colorId: 'violet', type: 'task', startDate: '2026-04-13', duration: 4, progress: 100, owner: l[1].owner, dependsOn: 't1' },
        { id: 't3', title: l[2].title, group: l[2].group, colorId: 'violet', type: 'task', startDate: '2026-04-17', duration: 5, progress: 80, owner: l[2].owner, dependsOn: 't2' },
        { id: 't4', title: l[3].title, group: l[3].group, colorId: 'violet', type: 'milestone', startDate: '2026-04-24', duration: 0, progress: 100, owner: l[3].owner, dependsOn: 't3' },
        { id: 't5', title: l[4].title, group: l[4].group, colorId: 'emerald', type: 'task', startDate: '2026-04-24', duration: 8, progress: 55, owner: l[4].owner, dependsOn: 't4' },
        { id: 't6', title: l[5].title, group: l[5].group, colorId: 'emerald', type: 'task', startDate: '2026-04-24', duration: 6, progress: 40, owner: l[5].owner, dependsOn: 't4' },
        { id: 't7', title: l[6].title, group: l[6].group, colorId: 'amber', type: 'task', startDate: '2026-04-24', duration: 5, progress: 30, owner: l[6].owner, dependsOn: 't4' },
        { id: 't8', title: l[7].title, group: l[7].group, colorId: 'rose', type: 'milestone', startDate: '2026-05-06', duration: 0, progress: 0, owner: l[7].owner, dependsOn: 't5' },
        { id: 't9', title: l[8].title, group: l[8].group, colorId: 'rose', type: 'task', startDate: '2026-05-06', duration: 5, progress: 0, owner: l[8].owner, dependsOn: 't8' },
      ],
    }
  }

  if (id === 'website-redesign') {
    const titles: Record<LocaleId, string> = {
      en: 'Brand Website Redesign',
      'zh-CN': '品牌官网全新改版计划',
      ja: 'コーポレートサイト刷新計画',
    }
    const labels: Record<
      LocaleId,
      Array<{ title: string; group: string; owner: string }>
    > = {
      en: [
        { title: 'Analytics & UX Audit', group: 'Strategy', owner: 'UX' },
        { title: 'Visual Tokens & Grid System', group: 'Design', owner: 'Brand' },
        { title: 'Responsive Page Layouts', group: 'Design', owner: 'Design' },
        { title: 'Design Sign-Off', group: 'Design', owner: 'Stakeholder' },
        { title: 'Frontend Component Build', group: 'Build', owner: 'Web' },
        { title: 'CMS Schema & Copy Migration', group: 'Content', owner: 'Editorial' },
        { title: 'Accessibility & Core Web Vitals', group: 'QA', owner: 'QA' },
        { title: 'DNS Cutover & Go-Live', group: 'Launch', owner: 'DevOps' },
      ],
      'zh-CN': [
        { title: '数据分析与体验诊断', group: '策略', owner: '用研' },
        { title: '品牌视觉规范与栅格体系', group: '设计', owner: '品牌' },
        { title: '响应式核心页面设计', group: '设计', owner: '视觉' },
        { title: '设计稿终审签字', group: '设计', owner: '评审组' },
        { title: '前端组件与页面重构', group: '开发', owner: '前端' },
        { title: 'CMS 结构搭建与文案迁移', group: '内容', owner: '编辑' },
        { title: '无障碍与性能指标调优', group: '质检', owner: '测试' },
        { title: '域名切换与正式上线', group: '上线', owner: '运维' },
      ],
      ja: [
        { title: 'アクセス解析・UX監査', group: '戦略', owner: 'UX' },
        { title: 'デザイントークン・基盤設計', group: 'デザイン', owner: 'Brand' },
        { title: 'レスポンシブ画面デザイン', group: 'デザイン', owner: 'Design' },
        { title: 'デザイン最終承認', group: 'デザイン', owner: '承認者' },
        { title: 'フロントコンポーネント実装', group: '実装', owner: 'Web' },
        { title: 'CMS構築・原稿移行', group: 'コンテンツ', owner: '編集' },
        { title: 'A11y・表示速度チューニング', group: 'QA', owner: 'QA' },
        { title: 'DNS切替・本番公開', group: '公開', owner: 'DevOps' },
      ],
    }
    const l = labels[locale]
    return {
      id,
      projectTitle: titles[locale],
      tasks: [
        { id: 't1', title: l[0].title, group: l[0].group, colorId: 'slate', type: 'task', startDate: '2026-04-06', duration: 4, progress: 100, owner: l[0].owner, dependsOn: null },
        { id: 't2', title: l[1].title, group: l[1].group, colorId: 'violet', type: 'task', startDate: '2026-04-10', duration: 4, progress: 100, owner: l[1].owner, dependsOn: 't1' },
        { id: 't3', title: l[2].title, group: l[2].group, colorId: 'violet', type: 'task', startDate: '2026-04-16', duration: 6, progress: 70, owner: l[2].owner, dependsOn: 't2' },
        { id: 't4', title: l[3].title, group: l[3].group, colorId: 'violet', type: 'milestone', startDate: '2026-04-24', duration: 0, progress: 100, owner: l[3].owner, dependsOn: 't3' },
        { id: 't5', title: l[4].title, group: l[4].group, colorId: 'cobalt', type: 'task', startDate: '2026-04-24', duration: 8, progress: 35, owner: l[4].owner, dependsOn: 't4' },
        { id: 't6', title: l[5].title, group: l[5].group, colorId: 'amber', type: 'task', startDate: '2026-04-24', duration: 5, progress: 50, owner: l[5].owner, dependsOn: 't4' },
        { id: 't7', title: l[6].title, group: l[6].group, colorId: 'emerald', type: 'task', startDate: '2026-05-06', duration: 4, progress: 0, owner: l[6].owner, dependsOn: 't5' },
        { id: 't8', title: l[7].title, group: l[7].group, colorId: 'rose', type: 'milestone', startDate: '2026-05-12', duration: 0, progress: 0, owner: l[7].owner, dependsOn: 't7' },
      ],
    }
  }

  if (id === 'engineering-sprint') {
    const titles: Record<LocaleId, string> = {
      en: 'Two-Week Engineering Sprint #14',
      'zh-CN': '双周研发冲刺 Sprint #14',
      ja: '2週間開発スプリント #14',
    }
    const labels: Record<
      LocaleId,
      Array<{ title: string; group: string; owner: string }>
    > = {
      en: [
        { title: 'Sprint Planning & Tech Spec', group: 'Planning', owner: 'Lead' },
        { title: 'API Auth & Rate Limit Layer', group: 'Backend', owner: 'API' },
        { title: 'Interactive Filter & Table UI', group: 'Frontend', owner: 'UI' },
        { title: 'Client Caching & Optimistic Sync', group: 'Fullstack', owner: 'Core' },
        { title: 'Feature Complete', group: 'Checkpoint', owner: 'Lead' },
        { title: 'E2E Regression & Bug Bash', group: 'Quality', owner: 'QA' },
        { title: 'Sprint Demo & Tag Release', group: 'Release', owner: 'Team' },
      ],
      'zh-CN': [
        { title: '冲刺规划与技术方案评审', group: '规划', owner: '负责人' },
        { title: '接口鉴权与限流中间件', group: '后端', owner: '服务端' },
        { title: '筛选器与数据表格组件', group: '前端', owner: '前端' },
        { title: '本地缓存与乐观更新联调', group: '联调', owner: '核心组' },
        { title: '功能开发封板', group: '里程碑', owner: '负责人' },
        { title: '端到端回归与缺陷清零', group: '质量', owner: '测试' },
        { title: '迭代演示与打版发布', group: '发布', owner: '团队' },
      ],
      ja: [
        { title: 'スプリント計画・技術設計', group: '計画', owner: 'Lead' },
        { title: '認証API・レート制限実装', group: 'バックエンド', owner: 'API' },
        { title: '検索フィルタ・一覧UI実装', group: 'フロント', owner: 'UI' },
        { title: 'キャッシュ・楽観的同期統合', group: '統合', owner: 'Core' },
        { title: '機能実装完了', group: '節⽬', owner: 'Lead' },
        { title: 'E2E回帰テスト・バグ修正', group: '品質', owner: 'QA' },
        { title: 'スプリントデモ・リリース', group: 'リリース', owner: 'Team' },
      ],
    }
    const l = labels[locale]
    return {
      id,
      projectTitle: titles[locale],
      tasks: [
        { id: 't1', title: l[0].title, group: l[0].group, colorId: 'slate', type: 'task', startDate: '2026-04-06', duration: 1, progress: 100, owner: l[0].owner, dependsOn: null },
        { id: 't2', title: l[1].title, group: l[1].group, colorId: 'cobalt', type: 'task', startDate: '2026-04-07', duration: 4, progress: 90, owner: l[1].owner, dependsOn: 't1' },
        { id: 't3', title: l[2].title, group: l[2].group, colorId: 'violet', type: 'task', startDate: '2026-04-07', duration: 3, progress: 100, owner: l[2].owner, dependsOn: 't1' },
        { id: 't4', title: l[3].title, group: l[3].group, colorId: 'emerald', type: 'task', startDate: '2026-04-13', duration: 2, progress: 50, owner: l[3].owner, dependsOn: 't2' },
        { id: 't5', title: l[4].title, group: l[4].group, colorId: 'amber', type: 'milestone', startDate: '2026-04-15', duration: 0, progress: 0, owner: l[4].owner, dependsOn: 't4' },
        { id: 't6', title: l[5].title, group: l[5].group, colorId: 'rose', type: 'task', startDate: '2026-04-15', duration: 3, progress: 0, owner: l[5].owner, dependsOn: 't5' },
        { id: 't7', title: l[6].title, group: l[6].group, colorId: 'rose', type: 'milestone', startDate: '2026-04-20', duration: 0, progress: 0, owner: l[6].owner, dependsOn: 't6' },
      ],
    }
  }

  // conference-event
  const titles: Record<LocaleId, string> = {
    en: 'Annual Summit & Conference Plan',
    'zh-CN': '年度技术峰会筹备排期',
    ja: '年次カンファレンス開催計画',
  }
  const labels: Record<
    LocaleId,
    Array<{ title: string; group: string; owner: string }>
  > = {
    en: [
      { title: 'Venue Booking & Floor Plan', group: 'Operations', owner: 'Ops' },
      { title: 'Call for Speakers & Curation', group: 'Program', owner: 'Program' },
      { title: 'Agenda & Tracks Locked', group: 'Program', owner: 'Chair' },
      { title: 'Ticketing Portal & Promo Campaign', group: 'Marketing', owner: 'Marketing' },
      { title: 'Sponsor Booths & Swag Orders', group: 'Partners', owner: 'Partners' },
      { title: 'AV, Stage & Livestream Rig', group: 'Production', owner: 'AV Team' },
      { title: 'On-Site Setup & Dress Rehearsal', group: 'Production', owner: 'Ops' },
      { title: 'Summit Opening Keynote', group: 'Event Day', owner: 'All' },
    ],
    'zh-CN': [
      { title: '场地签约与动线平面规划', group: '场地运营', owner: '运营' },
      { title: '讲师征集与议题筛选', group: '议程', owner: '出品人' },
      { title: '大会主议程与分论坛定稿', group: '议程', owner: '主席' },
      { title: '票务官网上线与宣发投放', group: '市场', owner: '市场' },
      { title: '赞助展位对接与物料定制', group: '合作', owner: '商务' },
      { title: '舞美音视频与直播方案', group: '制作', owner: '制作组' },
      { title: '现场搭建与全流程彩排', group: '制作', owner: '运营' },
      { title: '峰会开幕主旨演讲', group: '活动日', owner: '全员' },
    ],
    ja: [
      { title: '会場契約・フロア動線設計', group: '運営', owner: 'Ops' },
      { title: '登壇公募 (CFP)・選定', group: '企画', owner: 'Program' },
      { title: 'タイムテーブル確定', group: '企画', owner: 'Chair' },
      { title: 'チケット販売サイト・広報', group: '広報', owner: 'PR' },
      { title: 'スポンサー調整・ノベルティ手配', group: '協賛', owner: 'Sales' },
      { title: '音響・照明・配信機材手配', group: '制作', owner: 'AV' },
      { title: '会場設営・前日リハーサル', group: '制作', owner: 'Ops' },
      { title: 'カンファレンス開会基調講演', group: '本番', owner: '全員' },
    ],
  }
  const l = labels[locale]
  return {
    id,
    projectTitle: titles[locale],
    tasks: [
      { id: 't1', title: l[0].title, group: l[0].group, colorId: 'slate', type: 'task', startDate: '2026-04-06', duration: 5, progress: 100, owner: l[0].owner, dependsOn: null },
      { id: 't2', title: l[1].title, group: l[1].group, colorId: 'violet', type: 'task', startDate: '2026-04-13', duration: 8, progress: 85, owner: l[1].owner, dependsOn: 't1' },
      { id: 't3', title: l[2].title, group: l[2].group, colorId: 'violet', type: 'milestone', startDate: '2026-04-23', duration: 0, progress: 100, owner: l[2].owner, dependsOn: 't2' },
      { id: 't4', title: l[3].title, group: l[3].group, colorId: 'cobalt', type: 'task', startDate: '2026-04-23', duration: 10, progress: 45, owner: l[3].owner, dependsOn: 't3' },
      { id: 't5', title: l[4].title, group: l[4].group, colorId: 'amber', type: 'task', startDate: '2026-04-23', duration: 7, progress: 60, owner: l[4].owner, dependsOn: 't3' },
      { id: 't6', title: l[5].title, group: l[5].group, colorId: 'emerald', type: 'task', startDate: '2026-05-07', duration: 5, progress: 10, owner: l[5].owner, dependsOn: 't4' },
      { id: 't7', title: l[6].title, group: l[6].group, colorId: 'emerald', type: 'task', startDate: '2026-05-14', duration: 2, progress: 0, owner: l[6].owner, dependsOn: 't6' },
      { id: 't8', title: l[7].title, group: l[7].group, colorId: 'rose', type: 'milestone', startDate: '2026-05-18', duration: 0, progress: 0, owner: l[7].owner, dependsOn: 't7' },
    ],
  }
}

/* ============================================================================
   SHARED SVG GANTT GEOMETRY & ROUTING ENGINE
   ============================================================================ */

function computeChartLayout(
  summary: ScheduleSummary,
  zoom: ZoomLevel,
  locale: LocaleId,
  todayDay: number | null,
  showTodayLine: boolean,
): ChartLayout {
  const labelWidth = 238
  const headerHeight = 52
  const rowHeight = 42
  const barHeight = 22
  const barRadius = 6

  // Compute padded chart date window aligned to zoom granularity
  let chartStartDay = summary.minDay
  let chartEndDay = summary.maxDay

  if (zoom === 'day') {
    chartStartDay = summary.minDay - 2
    chartEndDay = summary.maxDay + 5
  } else if (zoom === 'week') {
    chartStartDay = getMondayOnOrBefore(summary.minDay - 3)
    chartEndDay = summary.maxDay + 10
    // Align end to Sunday
    const endDow = getDayOfWeek(chartEndDay)
    if (endDow !== 0) {
      chartEndDay += 7 - endDow
    }
  } else {
    const sp = epochDayToParts(summary.minDay - 4)
    chartStartDay = getMonthStartDay(sp.year, sp.month)
    const ep = epochDayToParts(summary.maxDay + 16)
    // End at last day of month
    const nextMonthYear = ep.month === 12 ? ep.year + 1 : ep.year
    const nextMonth = ep.month === 12 ? 1 : ep.month + 1
    chartEndDay = getMonthStartDay(nextMonthYear, nextMonth) - 1
  }

  // Ensure a clean minimum span so short schedules still fill the canvas handsomely
  const minDays = zoom === 'day' ? 21 : zoom === 'week' ? 42 : 90
  if (chartEndDay - chartStartDay + 1 < minDays) {
    chartEndDay = chartStartDay + minDays - 1
  }

  const totalDays = Math.max(1, chartEndDay - chartStartDay + 1)

  // Automatically coarsen granularity on wide spans so SVG DOM node count and width stay bounded
  type EffectiveZoom = ZoomLevel | 'year'
  let effectiveZoom: EffectiveZoom = zoom
  if (totalDays > 7300) {
    effectiveZoom = 'year'
  } else if (totalDays > 2200 && effectiveZoom !== 'month') {
    effectiveZoom = 'month'
  } else if (totalDays > 730 && effectiveZoom === 'day') {
    effectiveZoom = 'week'
  }

  const MAX_TIMELINE_WIDTH = effectiveZoom === 'year' ? 6000 : 25000
  const baseDayWidth =
    effectiveZoom === 'day'
      ? 34
      : effectiveZoom === 'week'
        ? 16
        : effectiveZoom === 'month'
          ? 7.5
          : 1.2
  const dayWidth = Math.min(baseDayWidth, MAX_TIMELINE_WIDTH / totalDays)
  const timelineWidth = Math.ceil(totalDays * dayWidth)
  const width = labelWidth + timelineWidth + 16
  const bodyHeight = Math.max(1, summary.items.length) * rowHeight + 16
  const height = headerHeight + bodyHeight

  const dayToX = (day: number) => labelWidth + (day - chartStartDay) * dayWidth

  // Build Major & Minor ticks + Weekend spans
  const majorTicks: ChartMajorTick[] = []
  const minorTicks: ChartMinorTick[] = []
  const weekendSpans: Array<{ key: string; x: number; width: number }> = []

  // Collect weekend columns only in fine zooms with reasonable spans
  if (
    effectiveZoom !== 'month' &&
    effectiveZoom !== 'year' &&
    totalDays <= 365
  ) {
    for (let d = chartStartDay; d <= chartEndDay; d++) {
      if (isWeekendDay(d)) {
        weekendSpans.push({
          key: `wknd-${d}`,
          x: dayToX(d),
          width: dayWidth,
        })
      }
    }
  }

  const pushMonthMajorTicks = () => {
    let { year, month } = epochDayToParts(chartStartDay)
    let segStart = chartStartDay
    while (segStart <= chartEndDay) {
      const nextYear = month === 12 ? year + 1 : year
      const nextMonth = month === 12 ? 1 : month + 1
      const nextMonthStart = getMonthStartDay(nextYear, nextMonth)
      const segEndExclusive = Math.min(nextMonthStart, chartEndDay + 1)
      majorTicks.push({
        key: `maj-${year}-${month}`,
        label: formatMonthYear(year, month, locale),
        x: dayToX(segStart),
        width: (segEndExclusive - segStart) * dayWidth,
      })
      segStart = nextMonthStart
      year = nextYear
      month = nextMonth
    }
  }

  if (effectiveZoom === 'day') {
    // Major = Month + Year, Minor = Individual days
    pushMonthMajorTicks()
    for (let d = chartStartDay; d <= chartEndDay; d++) {
      const p = epochDayToParts(d)
      const dow = getDayOfWeek(d)
      minorTicks.push({
        key: `min-${d}`,
        label: String(p.date),
        subLabel: WEEKDAY_SHORT[locale][dow],
        x: dayToX(d),
        width: dayWidth,
        isWeekend: dow === 0 || dow === 6,
      })
    }
  } else if (effectiveZoom === 'week') {
    // Major = Month + Year, Minor = Weeks starting Monday
    pushMonthMajorTicks()
    let wStart = getMondayOnOrBefore(chartStartDay)
    while (wStart <= chartEndDay) {
      const visStart = Math.max(wStart, chartStartDay)
      const visEnd = Math.min(wStart + 6, chartEndDay)
      if (visEnd >= visStart) {
        minorTicks.push({
          key: `wk-${wStart}`,
          label: formatShortDate(visStart, locale),
          x: dayToX(visStart),
          width: (visEnd - visStart + 1) * dayWidth,
          isWeekend: false,
        })
      }
      wStart += 7
    }
  } else if (effectiveZoom === 'month') {
    // Month zoom: Major = Year, Minor = Months (O(months), no day-by-day loop)
    const startParts = epochDayToParts(chartStartDay)
    const endParts = epochDayToParts(chartEndDay)

    for (let y = startParts.year; y <= endParts.year; y++) {
      const segStart = Math.max(chartStartDay, getMonthStartDay(y, 1))
      const segEndExclusive = Math.min(
        chartEndDay + 1,
        getMonthStartDay(y + 1, 1),
      )
      if (segEndExclusive > segStart) {
        majorTicks.push({
          key: `yr-${y}`,
          label: String(y),
          x: dayToX(segStart),
          width: (segEndExclusive - segStart) * dayWidth,
        })
      }
    }

    let { year, month } = startParts
    let segStart = chartStartDay
    while (segStart <= chartEndDay) {
      const nextYear = month === 12 ? year + 1 : year
      const nextMonth = month === 12 ? 1 : month + 1
      const nextMonthStart = getMonthStartDay(nextYear, nextMonth)
      const segEndExclusive = Math.min(nextMonthStart, chartEndDay + 1)
      minorTicks.push({
        key: `mo-${year}-${month}`,
        label: MONTH_ABBR[locale][month - 1],
        x: dayToX(segStart),
        width: (segEndExclusive - segStart) * dayWidth,
        isWeekend: false,
      })
      segStart = nextMonthStart
      year = nextYear
      month = nextMonth
    }
  } else {
    // Year zoom for multi-decade spans: Major = Decades/20y, Minor = Stepped years
    const startYear = epochDayToParts(chartStartDay).year
    const endYear = epochDayToParts(chartEndDay).year
    const yearSpan = Math.max(1, endYear - startYear + 1)
    const majorStep = yearSpan > 150 ? 20 : 10
    const minorStep =
      yearSpan <= 40 ? 1 : yearSpan <= 100 ? 2 : yearSpan <= 200 ? 5 : 10

    for (
      let y = Math.floor(startYear / majorStep) * majorStep;
      y <= endYear;
      y += majorStep
    ) {
      const segStart = Math.max(chartStartDay, getMonthStartDay(y, 1))
      const segEndExclusive = Math.min(
        chartEndDay + 1,
        getMonthStartDay(y + majorStep, 1),
      )
      if (segEndExclusive > segStart) {
        majorTicks.push({
          key: `dec-${y}`,
          label: majorStep === 10 ? `${y}s` : `${y}–${y + majorStep - 1}`,
          x: dayToX(segStart),
          width: (segEndExclusive - segStart) * dayWidth,
        })
      }
    }

    for (
      let y = Math.floor(startYear / minorStep) * minorStep;
      y <= endYear;
      y += minorStep
    ) {
      const segStart = Math.max(chartStartDay, getMonthStartDay(y, 1))
      const segEndExclusive = Math.min(
        chartEndDay + 1,
        getMonthStartDay(y + minorStep, 1),
      )
      if (segEndExclusive > segStart) {
        minorTicks.push({
          key: `yr-min-${y}`,
          label: String(y),
          x: dayToX(segStart),
          width: (segEndExclusive - segStart) * dayWidth,
          isWeekend: false,
        })
      }
    }
  }

  // Build row geometries
  const rows: ChartRowGeom[] = []
  const rowById = new Map<string, ChartRowGeom>()
  const diamondHalf = 8.5

  summary.items.forEach((item, rowIndex) => {
    const y = headerHeight + rowIndex * rowHeight
    const centerY = y + rowHeight / 2
    const isMilestone = item.task.type === 'milestone'

    const rawStartX = dayToX(item.effectiveStartDay)
    const rawEndX = dayToX(item.effectiveEndDay + 1)
    const barX = rawStartX + 1.5
    const barW = Math.max(isMilestone ? 0 : 12, rawEndX - rawStartX - 3)
    const progressW = isMilestone
      ? 0
      : (barW * clampInt(item.task.progress, 0, 100)) / 100

    const diamondCx = rawStartX + Math.min(dayWidth * 0.5, 14)
    const anchorLeftX = isMilestone ? diamondCx - diamondHalf : barX
    const anchorRightX = isMilestone ? diamondCx + diamondHalf : barX + barW

    const geom: ChartRowGeom = {
      item,
      rowIndex,
      y,
      centerY,
      barX,
      barW,
      progressW,
      diamondCx,
      diamondHalf,
      anchorLeftX,
      anchorRightX,
    }
    rows.push(geom)
    rowById.set(item.task.id, geom)
  })

  // Build orthogonal dependency connectors
  const connectors: ChartConnector[] = []
  for (const row of rows) {
    const predId = row.item.validDependsOn
    if (!predId) continue
    const predRow = rowById.get(predId)
    if (!predRow) continue

    const x1 = predRow.anchorRightX
    const y1 = predRow.centerY
    const x2 = row.anchorLeftX - 3 // room for crisp arrowhead tip
    const y2 = row.centerY
    const stub = 10
    const goingDown = y2 >= y1
    const midY = goingDown
      ? predRow.y + rowHeight
      : predRow.y

    let pathD: string
    if (x2 >= x1 + stub + 4) {
      const elbowX = x1 + Math.min(stub, (x2 - x1) / 2)
      pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${elbowX.toFixed(1)} ${y1.toFixed(1)} L ${elbowX.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
    } else {
      const rightX = x1 + stub
      const leftX = x2 - stub
      pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${rightX.toFixed(1)} ${y1.toFixed(1)} L ${rightX.toFixed(1)} ${midY.toFixed(1)} L ${leftX.toFixed(1)} ${midY.toFixed(1)} L ${leftX.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
    }

    connectors.push({
      key: `dep-${predId}-${row.item.task.id}`,
      fromId: predId,
      toId: row.item.task.id,
      pathD,
      isCritical: predRow.item.isCritical && row.item.isCritical,
      hasConflict: row.item.hasConflict,
    })
  }

  let todayX: number | null = null
  if (
    showTodayLine &&
    todayDay !== null &&
    todayDay >= chartStartDay &&
    todayDay <= chartEndDay
  ) {
    todayX = dayToX(todayDay) + dayWidth * 0.5
  }

  return {
    width,
    height,
    labelWidth,
    headerHeight,
    rowHeight,
    barHeight,
    barRadius,
    dayWidth,
    chartStartDay,
    chartEndDay,
    totalDays,
    majorTicks,
    minorTicks,
    weekendSpans,
    rows,
    connectors,
    todayX,
  }
}

/* ============================================================================
   EXPORTERS: STANDALONE SVG, 2× PNG, MARKDOWN, MERMAID, ICS, JSON
   ============================================================================ */

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  return `${text.slice(0, Math.max(1, maxChars - 1))}…`
}

function slugifyFileName(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff\u3040-\u30ff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return clean || 'gantt-schedule'
}

function buildStandaloneGanttSvg(params: {
  projectTitle: string
  summary: ScheduleSummary
  layout: ChartLayout
  theme: ExportCardTheme
  highlightCritical: boolean
  workdayMode: boolean
  locale: LocaleId
  todayLabel: string
  metaLine: string
  taskColumnHeader: string
  criticalLegend: string
  milestoneLegend: string
}): string {
  const {
    projectTitle,
    layout,
    theme,
    highlightCritical,
    locale,
    todayLabel,
    metaLine,
    taskColumnHeader,
    criticalLegend,
    milestoneLegend,
  } = params

  const isDark = theme === 'dark'
  const palette = isDark
    ? {
        bg: '#0f172a',
        cardBorder: '#334155',
        headerBg: '#1e293b',
        zebra: '#131d33',
        weekend: '#1e293b',
        gridLine: '#263449',
        gridStrong: '#3b4c66',
        ink: '#f1f5f9',
        inkSoft: '#cbd5e1',
        inkMuted: '#94a3b8',
        arrow: '#64748b',
        critical: '#f43f5e',
        conflict: '#f59e0b',
        today: '#38bdf8',
      }
    : {
        bg: '#ffffff',
        cardBorder: '#cbd5e1',
        headerBg: '#f8fafc',
        zebra: '#f8fafc',
        weekend: '#f1f5f9',
        gridLine: '#e2e8f0',
        gridStrong: '#cbd5e1',
        ink: '#0f172a',
        inkSoft: '#334155',
        inkMuted: '#64748b',
        arrow: '#94a3b8',
        critical: '#e11d48',
        conflict: '#d97706',
        today: '#0284c7',
      }

  const bannerHeight = 68
  const footerHeight = 34
  const totalW = layout.width
  const totalH = bannerHeight + layout.height + footerHeight
  const fontSans = "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  const fontMono = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

  const lines: string[] = []
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
  )
  lines.push(`<defs>`)
  lines.push(
    `<marker id="exp-arr-norm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="${palette.arrow}"/></marker>`,
  )
  lines.push(
    `<marker id="exp-arr-crit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="${palette.critical}"/></marker>`,
  )
  lines.push(
    `<marker id="exp-arr-conf" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="${palette.conflict}"/></marker>`,
  )
  lines.push(`</defs>`)

  // Outer card background
  lines.push(
    `<rect x="0.5" y="0.5" width="${totalW - 1}" height="${totalH - 1}" rx="12" fill="${palette.bg}" stroke="${palette.cardBorder}" stroke-width="1"/>`,
  )

  // Title banner
  lines.push(
    `<text x="20" y="30" fill="${palette.ink}" font-family="${fontSans}" font-size="18" font-weight="700">${escapeXml(projectTitle)}</text>`,
  )
  lines.push(
    `<text x="20" y="50" fill="${palette.inkMuted}" font-family="${fontMono}" font-size="11">${escapeXml(metaLine)}</text>`,
  )
  lines.push(
    `<line x1="0" y1="${bannerHeight}" x2="${totalW}" y2="${bannerHeight}" stroke="${palette.gridStrong}" stroke-width="1"/>`,
  )

  // Chart body translated down by bannerHeight
  lines.push(`<g transform="translate(0, ${bannerHeight})">`)

  // Header background
  lines.push(
    `<rect x="1" y="0" width="${totalW - 2}" height="${layout.headerHeight}" fill="${palette.headerBg}"/>`,
  )

  // Weekend shading columns
  for (const wk of layout.weekendSpans) {
    lines.push(
      `<rect x="${wk.x.toFixed(1)}" y="${layout.headerHeight}" width="${wk.width.toFixed(1)}" height="${layout.height - layout.headerHeight}" fill="${palette.weekend}" opacity="0.72"/>`,
    )
  }

  // Alternating zebra rows + horizontal gridlines
  for (const row of layout.rows) {
    if (row.rowIndex % 2 === 1) {
      lines.push(
        `<rect x="1" y="${row.y}" width="${totalW - 2}" height="${layout.rowHeight}" fill="${palette.zebra}" opacity="0.55"/>`,
      )
    }
    lines.push(
      `<line x1="1" y1="${row.y + layout.rowHeight}" x2="${totalW - 1}" y2="${row.y + layout.rowHeight}" stroke="${palette.gridLine}" stroke-width="1"/>`,
    )
  }

  // Vertical gridlines for minor ticks
  for (const tick of layout.minorTicks) {
    lines.push(
      `<line x1="${tick.x.toFixed(1)}" y1="26" x2="${tick.x.toFixed(1)}" y2="${layout.height}" stroke="${palette.gridLine}" stroke-width="1"/>`,
    )
  }

  // Header horizontal split & column separator
  lines.push(
    `<line x1="${layout.labelWidth}" y1="26" x2="${totalW - 1}" y2="26" stroke="${palette.gridLine}" stroke-width="1"/>`,
  )
  lines.push(
    `<line x1="1" y1="${layout.headerHeight}" x2="${totalW - 1}" y2="${layout.headerHeight}" stroke="${palette.gridStrong}" stroke-width="1"/>`,
  )
  lines.push(
    `<line x1="${layout.labelWidth}" y1="0" x2="${layout.labelWidth}" y2="${layout.height}" stroke="${palette.gridStrong}" stroke-width="1"/>`,
  )

  // Left column header title
  lines.push(
    `<text x="16" y="31" fill="${palette.inkMuted}" font-family="${fontMono}" font-size="11" font-weight="700" letter-spacing="0.06em">${escapeXml(taskColumnHeader.toUpperCase())}</text>`,
  )

  // Major ticks
  for (const tick of layout.majorTicks) {
    lines.push(
      `<line x1="${tick.x.toFixed(1)}" y1="0" x2="${tick.x.toFixed(1)}" y2="26" stroke="${palette.gridStrong}" stroke-width="1"/>`,
    )
    if (tick.width >= 36) {
      lines.push(
        `<text x="${(tick.x + 8).toFixed(1)}" y="17" fill="${palette.ink}" font-family="${fontSans}" font-size="11" font-weight="700">${escapeXml(tick.label)}</text>`,
      )
    }
  }

  // Minor ticks
  for (const tick of layout.minorTicks) {
    const cx = tick.x + tick.width / 2
    if (tick.subLabel) {
      lines.push(
        `<text x="${cx.toFixed(1)}" y="39" text-anchor="middle" fill="${tick.isWeekend ? palette.inkMuted : palette.inkSoft}" font-family="${fontMono}" font-size="9.5" font-weight="600">${escapeXml(tick.label)}</text>`,
      )
      lines.push(
        `<text x="${cx.toFixed(1)}" y="49" text-anchor="middle" fill="${palette.inkMuted}" font-family="${fontSans}" font-size="8.5">${escapeXml(tick.subLabel)}</text>`,
      )
    } else if (tick.width >= 26) {
      lines.push(
        `<text x="${cx.toFixed(1)}" y="43" text-anchor="middle" fill="${palette.inkSoft}" font-family="${fontMono}" font-size="10">${escapeXml(tick.label)}</text>`,
      )
    }
  }

  // Today indicator line
  if (layout.todayX !== null) {
    lines.push(
      `<line x1="${layout.todayX.toFixed(1)}" y1="${layout.headerHeight}" x2="${layout.todayX.toFixed(1)}" y2="${layout.height}" stroke="${palette.today}" stroke-width="1.6" stroke-dasharray="4 3"/>`,
    )
    const pillW = Math.max(42, todayLabel.length * 7 + 12)
    lines.push(
      `<rect x="${(layout.todayX - pillW / 2).toFixed(1)}" y="${layout.headerHeight + 2}" width="${pillW}" height="15" rx="4" fill="${palette.today}"/>`,
    )
    lines.push(
      `<text x="${layout.todayX.toFixed(1)}" y="${layout.headerHeight + 12.5}" text-anchor="middle" fill="#ffffff" font-family="${fontMono}" font-size="8.5" font-weight="700">${escapeXml(todayLabel)}</text>`,
    )
  }

  // Dependency connectors
  for (const conn of layout.connectors) {
    const isCrit = highlightCritical && conn.isCritical
    const stroke = conn.hasConflict
      ? palette.conflict
      : isCrit
        ? palette.critical
        : palette.arrow
    const strokeW = isCrit || conn.hasConflict ? 2 : 1.35
    const marker = conn.hasConflict
      ? 'url(#exp-arr-conf)'
      : isCrit
        ? 'url(#exp-arr-crit)'
        : 'url(#exp-arr-norm)'
    const opacity = highlightCritical && !isCrit && !conn.hasConflict ? 0.45 : 0.95
    lines.push(
      `<path d="${conn.pathD}" fill="none" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round" opacity="${opacity}" marker-end="${marker}"/>`,
    )
  }

  // Task labels & bars / diamonds
  for (const row of layout.rows) {
    const { item, centerY, barX, barW, progressW, diamondCx, diamondHalf } = row
    const color = TRACK_COLORS[item.task.colorId]
    const baseFill = isDark ? color.barDark : color.barLight
    const progFill = isDark ? color.progressDark : color.progressLight
    const isCrit = highlightCritical && item.isCritical
    const barOpacity = highlightCritical && !item.isCritical ? 0.62 : 1

    // Left task label cell
    lines.push(
      `<circle cx="16" cy="${centerY.toFixed(1)}" r="4" fill="${color.dot}"/>`,
    )
    lines.push(
      `<text x="27" y="${(centerY - 2).toFixed(1)}" fill="${palette.ink}" font-family="${fontSans}" font-size="11.5" font-weight="600">${escapeXml(truncateText(item.task.title, 22))}</text>`,
    )
    const subMeta = [
      item.task.group,
      item.task.owner,
      item.task.type === 'milestone'
        ? formatShortDate(item.effectiveStartDay, locale)
        : `${formatShortDate(item.effectiveStartDay, locale)} – ${formatShortDate(item.effectiveEndDay, locale)}`,
    ]
      .filter(Boolean)
      .join(' · ')
    lines.push(
      `<text x="27" y="${(centerY + 11).toFixed(1)}" fill="${palette.inkMuted}" font-family="${fontMono}" font-size="9">${escapeXml(truncateText(subMeta, 30))}</text>`,
    )

    if (isCrit) {
      lines.push(
        `<circle cx="${layout.labelWidth - 12}" cy="${centerY.toFixed(1)}" r="3.2" fill="${palette.critical}"/>`,
      )
    }

    // Bar or Milestone diamond
    if (item.task.type === 'milestone') {
      const pts = [
        `${diamondCx.toFixed(1)},${(centerY - diamondHalf).toFixed(1)}`,
        `${(diamondCx + diamondHalf).toFixed(1)},${centerY.toFixed(1)}`,
        `${diamondCx.toFixed(1)},${(centerY + diamondHalf).toFixed(1)}`,
        `${(diamondCx - diamondHalf).toFixed(1)},${centerY.toFixed(1)}`,
      ].join(' ')
      lines.push(
        `<polygon points="${pts}" fill="${progFill}" stroke="${isCrit ? palette.critical : palette.bg}" stroke-width="${isCrit ? 2.2 : 1.5}" opacity="${barOpacity}"/>`,
      )
      lines.push(
        `<text x="${(diamondCx + diamondHalf + 7).toFixed(1)}" y="${(centerY + 3.5).toFixed(1)}" fill="${palette.inkSoft}" font-family="${fontSans}" font-size="10.5" font-weight="600">${escapeXml(truncateText(item.task.title, 26))}</text>`,
      )
    } else {
      const barY = centerY - layout.barHeight / 2
      const clipId = `exp-clip-${row.rowIndex}`
      lines.push(
        `<clipPath id="${clipId}"><rect x="${barX.toFixed(1)}" y="${barY.toFixed(1)}" width="${barW.toFixed(1)}" height="${layout.barHeight}" rx="${layout.barRadius}"/></clipPath>`,
      )
      lines.push(`<g opacity="${barOpacity}">`)
      lines.push(
        `<rect x="${barX.toFixed(1)}" y="${barY.toFixed(1)}" width="${barW.toFixed(1)}" height="${layout.barHeight}" rx="${layout.barRadius}" fill="${baseFill}"/>`,
      )
      if (progressW > 0.5) {
        lines.push(
          `<rect x="${barX.toFixed(1)}" y="${barY.toFixed(1)}" width="${progressW.toFixed(1)}" height="${layout.barHeight}" fill="${progFill}" clip-path="url(#${clipId})"/>`,
        )
      }
      if (isCrit) {
        lines.push(
          `<rect x="${(barX - 0.5).toFixed(1)}" y="${(barY - 0.5).toFixed(1)}" width="${(barW + 1).toFixed(1)}" height="${layout.barHeight + 1}" rx="${layout.barRadius}" fill="none" stroke="${palette.critical}" stroke-width="2"/>`,
        )
      }
      const pctText = `${clampInt(item.task.progress, 0, 100)}%`
      if (barW >= 40) {
        lines.push(
          `<text x="${(barX + barW / 2).toFixed(1)}" y="${(centerY + 3.5).toFixed(1)}" text-anchor="middle" fill="${isDark || item.task.progress >= 45 ? '#ffffff' : '#0f172a'}" font-family="${fontMono}" font-size="10" font-weight="700">${pctText}</text>`,
        )
      }
      const rightLabel = barW < 40
        ? `${pctText}${item.task.owner ? ` · ${item.task.owner}` : ''}`
        : item.task.owner
      if (rightLabel) {
        lines.push(
          `<text x="${(barX + barW + 7).toFixed(1)}" y="${(centerY + 3.5).toFixed(1)}" fill="${palette.inkMuted}" font-family="${fontSans}" font-size="10">${escapeXml(rightLabel)}</text>`,
        )
      }
      lines.push(`</g>`)
    }
  }

  lines.push(`</g>`)

  // Footer legend
  const footY = bannerHeight + layout.height + 21
  lines.push(
    `<line x1="0" y1="${bannerHeight + layout.height}" x2="${totalW}" y2="${bannerHeight + layout.height}" stroke="${palette.gridLine}" stroke-width="1"/>`,
  )
  lines.push(
    `<rect x="20" y="${footY - 9}" width="10" height="10" rx="2.5" fill="none" stroke="${palette.critical}" stroke-width="2"/>`,
  )
  lines.push(
    `<text x="36" y="${footY}" fill="${palette.inkMuted}" font-family="${fontSans}" font-size="10.5">${escapeXml(criticalLegend)}</text>`,
  )
  const msX = 180
  lines.push(
    `<polygon points="${msX},${footY - 10} ${msX + 5.5},${footY - 4.5} ${msX},${footY + 1} ${msX - 5.5},${footY - 4.5}" fill="${palette.inkSoft}"/>`,
  )
  lines.push(
    `<text x="${msX + 12}" y="${footY}" fill="${palette.inkMuted}" font-family="${fontSans}" font-size="10.5">${escapeXml(milestoneLegend)}</text>`,
  )
  lines.push(
    `<text x="${totalW - 20}" y="${footY}" text-anchor="end" fill="${palette.inkMuted}" font-family="${fontMono}" font-size="10">PaneTool · Timeline &amp; Gantt Planner</text>`,
  )

  lines.push(`</svg>`)
  return lines.join('\n')
}

function escapeMdCell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim()
}

function buildMarkdownSchedule(
  projectTitle: string,
  summary: ScheduleSummary,
  workdayMode: boolean,
): string {
  const headerLines = [
    `# ${projectTitle}`,
    '',
    `- **Span**: ${epochDayToIso(summary.minDay)} → ${epochDayToIso(summary.maxDay)} (${summary.totalCalendarDays} cal days / ${summary.totalWorkDays} workdays)`,
    `- **Mode**: ${workdayMode ? 'Workdays (Mon–Fri)' : 'Calendar Days'}`,
    `- **Weighted Progress**: ${summary.weightedProgress}%`,
    `- **Critical Path**: ${summary.criticalPathUnits} ${workdayMode ? 'workdays' : 'days'} (${summary.criticalCount} items)`,
    '',
    '| # | Task | Group | Type | Start | End | Duration | Progress | Owner | Depends On | Critical |',
    '| :-: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: |',
  ]

  const rows = summary.items.map((item, idx) => {
    const depTitle = item.validDependsOn
      ? summary.byId.get(item.validDependsOn)?.task.title ?? item.validDependsOn
      : '—'
    const durLabel =
      item.task.type === 'milestone'
        ? '0d'
        : `${item.task.duration}${workdayMode ? 'wd' : 'd'}`
    return `| ${idx + 1} | ${escapeMdCell(item.task.title)} | ${escapeMdCell(item.task.group || '—')} | ${item.task.type === 'milestone' ? 'Milestone' : 'Task'} | ${item.effectiveStartIso} | ${item.effectiveEndIso} | ${durLabel} | ${item.task.progress}% | ${escapeMdCell(item.task.owner || '—')} | ${escapeMdCell(depTitle)} | ${item.isCritical ? 'Yes' : '—'} |`
  })

  return [...headerLines, ...rows].join('\n')
}

function sanitizeMermaidLabel(s: string): string {
  return s.replace(/[:;\r\n]/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled'
}

function buildMermaidGantt(
  projectTitle: string,
  summary: ScheduleSummary,
  workdayMode: boolean,
  autoSchedule: boolean,
): string {
  const lines: string[] = [
    'gantt',
    `  title ${sanitizeMermaidLabel(projectTitle)}`,
    '  dateFormat YYYY-MM-DD',
    '  axisFormat %b %d',
  ]
  if (workdayMode) {
    lines.push('  excludes weekends')
  }

  // Group items preserving first-seen group order
  const groupOrder: string[] = []
  const byGroup = new Map<string, ScheduledTask[]>()
  for (const item of summary.items) {
    const grp = sanitizeMermaidLabel(item.task.group || 'General')
    if (!byGroup.has(grp)) {
      byGroup.set(grp, [])
      groupOrder.push(grp)
    }
    byGroup.get(grp)!.push(item)
  }

  // Assign safe Mermaid alphanumeric IDs
  const mIdMap = new Map<string, string>()
  summary.items.forEach((item, idx) => {
    mIdMap.set(item.task.id, `task${idx + 1}`)
  })

  for (const grp of groupOrder) {
    lines.push('')
    lines.push(`  section ${grp}`)
    const groupItems = byGroup.get(grp) ?? []
    for (const item of groupItems) {
      const mId = mIdMap.get(item.task.id) ?? 'task'
      const tags: string[] = []
      if (item.task.type === 'milestone') {
        tags.push('milestone')
      } else {
        if (item.isCritical) tags.push('crit')
        if (item.task.progress >= 100) tags.push('done')
        else if (item.task.progress > 0) tags.push('active')
      }
      const depMId = item.validDependsOn ? mIdMap.get(item.validDependsOn) : null
      const pred = item.validDependsOn ? summary.byId.get(item.validDependsOn) : null
      const useAfterDep = Boolean(depMId && autoSchedule && pred && item.es === pred.ef)
      const startToken = useAfterDep ? `after ${depMId}` : item.effectiveStartIso
      const durToken =
        item.task.type === 'milestone' ? '0d' : `${item.task.duration}d`
      const parts = [...tags, mId, startToken, durToken].join(', ')
      lines.push(`  ${sanitizeMermaidLabel(item.task.title)} :${parts}`)
    }
  }

  return lines.join('\n')
}

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function formatIcsDate(day: number): string {
  const { year, month, date } = epochDayToParts(day)
  return `${String(year).padStart(4, '0')}${String(month).padStart(2, '0')}${String(date).padStart(2, '0')}`
}

function buildIcsCalendar(
  projectTitle: string,
  summary: ScheduleSummary,
  dtStampUtc: string,
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PaneTool//Timeline Gantt Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(projectTitle)}`,
  ]

  for (const item of summary.items) {
    const startIcs = formatIcsDate(item.effectiveStartDay)
    // RFC 5545 VALUE=DATE DTEND is exclusive
    const endIcs = formatIcsDate(item.effectiveEndDay + 1)
    const prefix = item.task.type === 'milestone' ? '[Milestone] ' : ''
    const depName = item.validDependsOn
      ? summary.byId.get(item.validDependsOn)?.task.title ?? item.validDependsOn
      : 'None'
    const desc = [
      `Project: ${projectTitle}`,
      `Group: ${item.task.group || 'General'}`,
      `Owner: ${item.task.owner || 'Unassigned'}`,
      `Progress: ${item.task.progress}%`,
      `Depends On: ${depName}`,
      `Critical Path: ${item.isCritical ? 'Yes (0 slack)' : `No (+${item.slack}d slack)`}`,
    ].join('\n')

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:panetool-gantt-${item.task.id}-${startIcs}@local`)
    lines.push(`DTSTAMP:${dtStampUtc}`)
    lines.push(`DTSTART;VALUE=DATE:${startIcs}`)
    lines.push(`DTEND;VALUE=DATE:${endIcs}`)
    lines.push(`SUMMARY:${escapeIcsText(`${prefix}${item.task.title}`)}`)
    lines.push(`DESCRIPTION:${escapeIcsText(desc)}`)
    if (item.task.group.trim()) {
      lines.push(`CATEGORIES:${escapeIcsText(item.task.group.trim())}`)
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

function makeNextTaskId(tasks: readonly GanttTask[]): string {
  let maxNum = tasks.length
  for (const t of tasks) {
    const m = /^t(\d+)$/.exec(t.id)
    if (m) {
      const n = Number(m[1])
      if (n > maxNum) maxNum = n
    }
  }
  return `t${maxNum + 1}`
}

/* ============================================================================
   TRILINGUAL COPY (en / zh-CN / ja)
   ============================================================================ */

interface PlannerCopy {
  templatesLabel: string
  templates: Record<TemplateId, string>
  projectTitleLabel: string
  projectTitlePlaceholder: string
  shiftToToday: string
  zoomLabel: string
  zoomDay: string
  zoomWeek: string
  zoomMonth: string
  workdayMode: string
  autoSchedule: string
  criticalPathToggle: string
  todayLineToggle: string
  statSpan: string
  statTasksMilestones: string
  statProgress: string
  statCritical: string
  calDaysUnit: string
  workDaysUnit: string
  daysUnit: string
  groupsSub: (n: number) => string
  weightedSub: string
  criticalItemsSub: (n: number) => string
  chartPanelEyebrow: string
  chartPanelTitle: string
  taskColumnHeader: string
  todayPill: string
  clickToInspectHint: string
  inspectorTitle: string
  inspectorEmpty: string
  criticalBadge: string
  floatBadge: (slack: number, wd: boolean) => string
  conflictBadge: string
  autoLinkedHint: string
  nudgeStart: string
  nudgeDuration: string
  nudgeProgress: string
  switchType: string
  editorEyebrow: string
  editorTitle: string
  addTask: string
  addMilestone: string
  snapConflicts: string
  colOrder: string
  colTask: string
  colGroup: string
  colType: string
  colStart: string
  colDuration: string
  colProgress: string
  colOwner: string
  colDepends: string
  colActions: string
  typeTask: string
  typeMilestone: string
  depNone: string
  dupTitle: string
  delTitle: string
  moveUp: string
  moveDown: string
  emptyTasksTitle: string
  emptyTasksHint: string
  exportEyebrow: string
  exportTitle: string
  cardThemeLight: string
  cardThemeDark: string
  downloadSvg: string
  downloadPng: string
  exportingPng: string
  downloadIcs: string
  saveJson: string
  importJson: string
  tabMarkdown: string
  tabMermaid: string
  downloadMd: string
  downloadMermaid: string
  criticalLegend: string
  milestoneLegend: string
  conflictWarning: (n: number) => string
  cycleWarning: (n: number) => string
  importSuccess: (count: number) => string
  importError: string
  pngError: string
  newTaskDefaultTitle: string
  newMilestoneDefaultTitle: string
  newGroupDefault: string
  newOwnerDefault: string
  colorNames: Record<TrackColorId, string>
}

const PLANNER_COPY: Record<LocaleId, PlannerCopy> = {
  en: {
    templatesLabel: 'Project Templates',
    templates: {
      'product-launch': 'Product Launch (9)',
      'website-redesign': 'Website Redesign (8)',
      'engineering-sprint': '2-Week Sprint (7)',
      'conference-event': 'Conference Plan (8)',
    },
    projectTitleLabel: 'Project Title',
    projectTitlePlaceholder: 'Enter project roadmap title...',
    shiftToToday: 'Shift to Today',
    zoomLabel: 'Scale',
    zoomDay: 'Day',
    zoomWeek: 'Week',
    zoomMonth: 'Month',
    workdayMode: 'Workdays (Mon–Fri)',
    autoSchedule: 'Auto-Schedule Dependencies',
    criticalPathToggle: 'Critical Path',
    todayLineToggle: 'Today Line',
    statSpan: 'Total Span',
    statTasksMilestones: 'Tasks / Milestones',
    statProgress: 'Weighted Progress',
    statCritical: 'Critical Path',
    calDaysUnit: 'cal d',
    workDaysUnit: 'workdays',
    daysUnit: 'days',
    groupsSub: (n) => `${n} track${n === 1 ? '' : 's'}`,
    weightedSub: 'Duration-weighted avg',
    criticalItemsSub: (n) => `${n} zero-slack item${n === 1 ? '' : 's'}`,
    chartPanelEyebrow: 'INTERACTIVE SVG GANTT',
    chartPanelTitle: 'Timeline & Dependency Chart',
    taskColumnHeader: 'Task / Track',
    todayPill: 'TODAY',
    clickToInspectHint: 'Click any bar or diamond to inspect and nudge dates',
    inspectorTitle: 'Selected Bar Inspector',
    inspectorEmpty: 'Click any task bar or milestone in the chart above to nudge dates, duration, or progress.',
    criticalBadge: 'Critical · 0 slack',
    floatBadge: (s, wd) => `+${s}${wd ? 'wd' : 'd'} float`,
    conflictBadge: 'Overlap conflict',
    autoLinkedHint: 'Auto-scheduled after predecessor',
    nudgeStart: 'Start',
    nudgeDuration: 'Duration',
    nudgeProgress: 'Progress',
    switchType: 'Type',
    editorEyebrow: 'SCHEDULE DATA',
    editorTitle: 'Tasks & Milestones Editor',
    addTask: 'Add Task',
    addMilestone: 'Add Milestone',
    snapConflicts: 'Cascade Dates Now',
    colOrder: '#',
    colTask: 'Title',
    colGroup: 'Group & Color',
    colType: 'Type',
    colStart: 'Start Date',
    colDuration: 'Days',
    colProgress: 'Done %',
    colOwner: 'Owner',
    colDepends: 'Predecessor',
    colActions: 'Actions',
    typeTask: 'Task',
    typeMilestone: 'Milestone',
    depNone: 'None',
    dupTitle: 'Duplicate item',
    delTitle: 'Delete item',
    moveUp: 'Move up',
    moveDown: 'Move down',
    emptyTasksTitle: 'No tasks in this schedule yet',
    emptyTasksHint: 'Add a task or milestone, or pick a starter template above.',
    exportEyebrow: 'LOCAL EXPORTS & SNAPSHOTS',
    exportTitle: 'Export SVG, 2× PNG, Markdown, Mermaid, .ics & JSON',
    cardThemeLight: 'Light Card',
    cardThemeDark: 'Dark Card',
    downloadSvg: 'Export SVG',
    downloadPng: 'Export 2× PNG',
    exportingPng: 'Rendering PNG...',
    downloadIcs: 'Export .ics',
    saveJson: 'Save JSON',
    importJson: 'Import JSON',
    tabMarkdown: 'Markdown Table',
    tabMermaid: 'Mermaid gantt',
    downloadMd: 'Download .md',
    downloadMermaid: 'Download .mmd',
    criticalLegend: 'Critical Path (0 slack)',
    milestoneLegend: 'Milestone (0d)',
    conflictWarning: (n) =>
      `${n} task${n === 1 ? '' : 's'} start before predecessor ends. Turn on Auto-Schedule or click Cascade Dates Now.`,
    cycleWarning: (n) =>
      `Cycle guard broke ${n} circular dependency link${n === 1 ? '' : 's'} to preserve a valid DAG.`,
    importSuccess: (count) => `Imported ${count} items from JSON snapshot.`,
    importError: 'Could not import JSON: invalid format or missing task array.',
    pngError: 'Unable to render PNG in this browser environment.',
    newTaskDefaultTitle: 'New Deliverable',
    newMilestoneDefaultTitle: 'New Milestone',
    newGroupDefault: 'General',
    newOwnerDefault: 'Owner',
    colorNames: {
      cobalt: 'Cobalt',
      emerald: 'Emerald',
      amber: 'Amber',
      rose: 'Rose',
      violet: 'Violet',
      slate: 'Slate',
    },
  },
  'zh-CN': {
    templatesLabel: '项目模板',
    templates: {
      'product-launch': '产品发布路线图 (9)',
      'website-redesign': '官网改版计划 (8)',
      'engineering-sprint': '双周研发冲刺 (7)',
      'conference-event': '大会活动策划 (8)',
    },
    projectTitleLabel: '项目名称',
    projectTitlePlaceholder: '输入项目或排期名称...',
    shiftToToday: '平移至今日',
    zoomLabel: '缩放',
    zoomDay: '日',
    zoomWeek: '周',
    zoomMonth: '月',
    workdayMode: '工作日模式 (周一至周五)',
    autoSchedule: '依赖自动顺延',
    criticalPathToggle: '高亮关键路径',
    todayLineToggle: '今日标线',
    statSpan: '项目总跨度',
    statTasksMilestones: '任务 / 里程碑',
    statProgress: '加权总进度',
    statCritical: '关键路径长度',
    calDaysUnit: '自然天',
    workDaysUnit: '工作日',
    daysUnit: '天',
    groupsSub: (n) => `${n} 个分组轨道`,
    weightedSub: '按工期加权平均',
    criticalItemsSub: (n) => `${n} 项零浮动关键节点`,
    chartPanelEyebrow: '交互式 SVG 甘特图',
    chartPanelTitle: '时间轴与依赖视图',
    taskColumnHeader: '任务 / 分组',
    todayPill: '今日',
    clickToInspectHint: '点击任意任务条或里程碑菱形即可快速微调日期与工期',
    inspectorTitle: '当前选中项检视条',
    inspectorEmpty: '点击上方甘特图中的任意任务条或里程碑，即可直接微调开始日期、工期和完成进度。',
    criticalBadge: '关键路径 · 0 浮动',
    floatBadge: (s, wd) => `+${s}${wd ? '工作日' : '天'} 浮动`,
    conflictBadge: '依赖时间冲突',
    autoLinkedHint: '已按前序依赖自动顺延',
    nudgeStart: '开始日期',
    nudgeDuration: '工期',
    nudgeProgress: '进度',
    switchType: '类型',
    editorEyebrow: '排期明细',
    editorTitle: '任务与里程碑编辑器',
    addTask: '新增任务',
    addMilestone: '新增里程碑',
    snapConflicts: '立即按依赖对齐',
    colOrder: '序',
    colTask: '任务标题',
    colGroup: '分组与配色',
    colType: '类型',
    colStart: '开始日期',
    colDuration: '天数',
    colProgress: '进度 %',
    colOwner: '负责人',
    colDepends: '前序依赖',
    colActions: '操作',
    typeTask: '任务',
    typeMilestone: '里程碑',
    depNone: '无',
    dupTitle: '复制该项',
    delTitle: '删除该项',
    moveUp: '上移',
    moveDown: '下移',
    emptyTasksTitle: '当前排期还没有任务',
    emptyTasksHint: '点击上方新增任务、新增里程碑，或加载预设项目模板。',
    exportEyebrow: '本地导出与快照存档',
    exportTitle: '导出 SVG、2× PNG、Markdown、Mermaid、.ics 与 JSON',
    cardThemeLight: '浅色卡片',
    cardThemeDark: '深色卡片',
    downloadSvg: '导出 SVG',
    downloadPng: '导出 2× PNG',
    exportingPng: '正在渲染 PNG...',
    downloadIcs: '导出 .ics 日历',
    saveJson: '保存 JSON',
    importJson: '导入 JSON',
    tabMarkdown: 'Markdown 表格',
    tabMermaid: 'Mermaid 甘特图',
    downloadMd: '下载 .md',
    downloadMermaid: '下载 .mmd',
    criticalLegend: '关键路径（0 浮动）',
    milestoneLegend: '里程碑（0 天）',
    conflictWarning: (n) =>
      `有 ${n} 项任务早于其前序任务结束时间。可开启「依赖自动顺延」或点击「立即按依赖对齐」。`,
    cycleWarning: (n) => `循环依赖防护已自动断开 ${n} 处环路以保持有向无环图。`,
    importSuccess: (count) => `已成功导入 ${count} 条排期记录。`,
    importError: 'JSON 导入失败：格式无效或缺少 tasks 数组。',
    pngError: '当前浏览器环境无法渲染 PNG 图片。',
    newTaskDefaultTitle: '新建任务',
    newMilestoneDefaultTitle: '新建里程碑',
    newGroupDefault: '常规',
    newOwnerDefault: '负责人',
    colorNames: {
      cobalt: '钴蓝',
      emerald: '翠绿',
      amber: '琥珀',
      rose: '玫红',
      violet: '紫罗兰',
      slate: '石板灰',
    },
  },
  ja: {
    templatesLabel: 'プロジェクトテンプレート',
    templates: {
      'product-launch': '製品ローンチ (9)',
      'website-redesign': 'Webサイト刷新 (8)',
      'engineering-sprint': '2週間スプリント (7)',
      'conference-event': 'カンファレンス (8)',
    },
    projectTitleLabel: 'プロジェクト名',
    projectTitlePlaceholder: 'プロジェクト名を入力...',
    shiftToToday: '今日基準へシフト',
    zoomLabel: '表示単位',
    zoomDay: '日',
    zoomWeek: '週',
    zoomMonth: '月',
    workdayMode: '営業日モード (月〜金)',
    autoSchedule: '依存を自動スケジュール',
    criticalPathToggle: 'クリティカルパス',
    todayLineToggle: '今日ライン',
    statSpan: '総期間',
    statTasksMilestones: 'タスク / マイルストーン',
    statProgress: '加重平均進捗',
    statCritical: 'クリティカルパス長',
    calDaysUnit: '暦日',
    workDaysUnit: '営業日',
    daysUnit: '日',
    groupsSub: (n) => `${n} トラック`,
    weightedSub: '期間による加重平均',
    criticalItemsSub: (n) => `ゼロスラック ${n} 件`,
    chartPanelEyebrow: 'インタラクティブ SVG ガント',
    chartPanelTitle: 'タイムライン＆依存関係チャート',
    taskColumnHeader: 'タスク / トラック',
    todayPill: '今日',
    clickToInspectHint: 'バーまたは菱形をクリックして開始日・期間を微調整',
    inspectorTitle: '選択中バー インスペクタ',
    inspectorEmpty: '上のチャートでタスクバーやマイルストーンをクリックすると、開始日・期間・進捗を素早く調整できます。',
    criticalBadge: 'クリティカル · 余裕 0',
    floatBadge: (s, wd) => `+${s}${wd ? '営業日' : '日'} 余裕`,
    conflictBadge: '先行タスクと重複',
    autoLinkedHint: '先行タスク終了後に自動配置',
    nudgeStart: '開始日',
    nudgeDuration: '期間',
    nudgeProgress: '進捗',
    switchType: '種別',
    editorEyebrow: 'スケジュールデータ',
    editorTitle: 'タスク＆マイルストーン編集',
    addTask: 'タスク追加',
    addMilestone: 'マイルストーン追加',
    snapConflicts: '依存どおり整列',
    colOrder: '#',
    colTask: 'タイトル',
    colGroup: 'グループ・色',
    colType: '種別',
    colStart: '開始日',
    colDuration: '日数',
    colProgress: '進捗 %',
    colOwner: '担当',
    colDepends: '先行タスク',
    colActions: '操作',
    typeTask: 'タスク',
    typeMilestone: 'マイルストーン',
    depNone: 'なし',
    dupTitle: '複製',
    delTitle: '削除',
    moveUp: '上へ',
    moveDown: '下へ',
    emptyTasksTitle: 'タスクがまだありません',
    emptyTasksHint: 'タスク・マイルストーンを追加するか、上のテンプレートを選択してください。',
    exportEyebrow: 'ローカル書き出し＆保存',
    exportTitle: 'SVG・2× PNG・Markdown・Mermaid・.ics・JSON 出力',
    cardThemeLight: 'ライトカード',
    cardThemeDark: 'ダークカード',
    downloadSvg: 'SVG 出力',
    downloadPng: '2× PNG 出力',
    exportingPng: 'PNG レンダリング中...',
    downloadIcs: '.ics 出力',
    saveJson: 'JSON 保存',
    importJson: 'JSON 読込',
    tabMarkdown: 'Markdown 表',
    tabMermaid: 'Mermaid gantt',
    downloadMd: '.md 保存',
    downloadMermaid: '.mmd 保存',
    criticalLegend: 'クリティカルパス（余裕 0）',
    milestoneLegend: 'マイルストーン（0日）',
    conflictWarning: (n) =>
      `${n} 件のタスクが先行タスク終了前に開始しています。「依存を自動スケジュール」を有効にするか「依存どおり整列」を押してください。`,
    cycleWarning: (n) => `循環依存ガードにより ${n} 件のループ参照を解除しました。`,
    importSuccess: (count) => `JSON から ${count} 件の項目を読み込みました。`,
    importError: 'JSON の読み込みに失敗しました（形式不正または tasks 不足）。',
    pngError: 'このブラウザ環境では PNG を生成できませんでした。',
    newTaskDefaultTitle: '新規タスク',
    newMilestoneDefaultTitle: '新規マイルストーン',
    newGroupDefault: '一般',
    newOwnerDefault: '担当',
    colorNames: {
      cobalt: 'コバルト',
      emerald: 'エメラルド',
      amber: 'アンバー',
      rose: 'ローズ',
      violet: 'バイオレット',
      slate: 'スレート',
    },
  },
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

export function TimelineGanttPlannerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(PLANNER_COPY)

  // Deterministic SSR-safe initial state (always starts with EN default template)
  const initialTemplate = useMemo(
    () => buildTemplate('product-launch', 'en'),
    [],
  )

  const [activeTemplate, setActiveTemplate] = useState<TemplateId>('product-launch')
  const [hasUserEdited, setHasUserEdited] = useState(false)
  const [projectTitle, setProjectTitle] = useState(initialTemplate.projectTitle)
  const [tasks, setTasks] = useState<GanttTask[]>(initialTemplate.tasks)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>('t1')
  const [durationDrafts, setDurationDrafts] = useState<Record<string, string>>({})

  // Scheduling & Display Controls
  const [zoom, setZoom] = useState<ZoomLevel>('day')
  const [workdayMode, setWorkdayMode] = useState(true)
  const [autoSchedule, setAutoSchedule] = useState(true)
  const [highlightCritical, setHighlightCritical] = useState(true)
  const [showTodayLine, setShowTodayLine] = useState(true)

  // Client-only today ISO (populated in useEffect for 100% SSR match)
  const [todayIso, setTodayIso] = useState<string | null>(null)

  // Export & status feedback
  const [exportTheme, setExportTheme] = useState<ExportCardTheme>('light')
  const [exportTextTab, setExportTextTab] = useState<ExportTextTab>('markdown')
  const [isExportingPng, setIsExportingPng] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'danger'
    text: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Populate client-local "today" only after hydration
  useEffect(() => {
    setTodayIso(getClientTodayIso())
  }, [])

  // Sync untouched starter template copy when locale changes after mount
  useEffect(() => {
    if (hasUserEdited) return
    const localized = buildTemplate(activeTemplate, locale)
    setProjectTitle(localized.projectTitle)
    setTasks(localized.tasks)
  }, [locale, activeTemplate, hasUserEdited])

  const todayDay = useMemo(
    () => (todayIso ? parseIsoToEpochDay(todayIso) : null),
    [todayIso],
  )

  // Core CPM + Workday Schedule computation
  const summary = useMemo(
    () => computeSchedule(tasks, workdayMode, autoSchedule),
    [tasks, workdayMode, autoSchedule],
  )

  // Shared Chart Layout
  const layout = useMemo(
    () => computeChartLayout(summary, zoom, locale, todayDay, showTodayLine),
    [summary, zoom, locale, todayDay, showTodayLine],
  )

  const selectedScheduled = useMemo(() => {
    if (!selectedTaskId) return null
    return summary.byId.get(selectedTaskId) ?? null
  }, [selectedTaskId, summary.byId])

  // Export text previews
  const markdownOutput = useMemo(
    () => buildMarkdownSchedule(projectTitle, summary, workdayMode),
    [projectTitle, summary, workdayMode],
  )

  const mermaidOutput = useMemo(
    () => buildMermaidGantt(projectTitle, summary, workdayMode, autoSchedule),
    [projectTitle, summary, workdayMode, autoSchedule],
  )

  const exportMetaLine = useMemo(() => {
    const startIso = epochDayToIso(summary.minDay)
    const endIso = epochDayToIso(summary.maxDay)
    const unit = workdayMode ? copy.workDaysUnit : copy.daysUnit
    return `${startIso} → ${endIso}  |  ${summary.totalCalendarDays} ${copy.calDaysUnit} (${summary.totalWorkDays} ${copy.workDaysUnit})  |  ${copy.statProgress}: ${summary.weightedProgress}%  |  ${copy.statCritical}: ${summary.criticalPathUnits} ${unit}`
  }, [summary, workdayMode, copy])

  // Actions
  const handleSelectTemplate = useCallback(
    (tplId: TemplateId) => {
      const tpl = buildTemplate(tplId, locale)
      setActiveTemplate(tplId)
      setHasUserEdited(false)
      setProjectTitle(tpl.projectTitle)
      setTasks(tpl.tasks)
      setDurationDrafts({})
      setSelectedTaskId(tpl.tasks[0]?.id ?? null)
      setStatusMessage(null)
    },
    [locale],
  )

  const handleShiftToToday = useCallback(() => {
    const currentTodayIso = todayIso ?? getClientTodayIso()
    setTodayIso(currentTodayIso)
    if (tasks.length === 0) return

    const targetStartDay = parseIsoToEpochDay(currentTodayIso)
    const earliestDay = summary.minDay

    if (workdayMode) {
      const deltaWorkUnits =
        dayToWorkIndex(targetStartDay) - dayToWorkIndex(earliestDay)
      setHasUserEdited(true)
      setTasks((prev) =>
        prev.map((t) => ({
          ...t,
          startDate: shiftIsoDate(t.startDate, deltaWorkUnits, true),
        })),
      )
    } else {
      const deltaDays = targetStartDay - earliestDay
      setHasUserEdited(true)
      setTasks((prev) =>
        prev.map((t) => ({
          ...t,
          startDate: shiftIsoDate(t.startDate, deltaDays, false),
        })),
      )
    }
    setStatusMessage(null)
  }, [todayIso, tasks.length, summary.minDay, workdayMode])

  const handleCascadeNow = useCallback(() => {
    const cascaded = computeSchedule(tasks, workdayMode, true)
    setHasUserEdited(true)
    setTasks((prev) =>
      prev.map((t) => {
        const sc = cascaded.byId.get(t.id)
        return sc ? { ...t, startDate: sc.effectiveStartIso } : t
      }),
    )
  }, [tasks, workdayMode])

  const updateTask = useCallback(
    (id: string, patch: Partial<GanttTask>) => {
      setHasUserEdited(true)
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          const next: GanttTask = { ...t, ...patch }
          if (patch.type === 'milestone') {
            next.duration = 0
          } else if (patch.type === 'task' && next.duration < 1) {
            next.duration = 3
          }
          if (patch.duration !== undefined && next.type === 'task') {
            next.duration = clampInt(patch.duration, 1, 180)
          }
          if (patch.progress !== undefined) {
            next.progress = clampInt(patch.progress, 0, 100)
          }
          return next
        }),
      )
    },
    [],
  )

  const commitDurationDraft = useCallback(
    (taskId: string) => {
      const raw = durationDrafts[taskId]
      if (raw === undefined) return
      setDurationDrafts((prev) => {
        if (!(taskId in prev)) return prev
        const next = { ...prev }
        delete next[taskId]
        return next
      })
      if (raw.trim() !== '') {
        const parsed = Number(raw)
        if (Number.isFinite(parsed)) {
          updateTask(taskId, { duration: clampInt(parsed, 1, 180) })
        }
      }
    },
    [durationDrafts, updateTask],
  )

  const handleAddItem = useCallback(
    (type: TaskType) => {
      setHasUserEdited(true)
      setTasks((prev) => {
        const nextId = makeNextTaskId(prev)
        const lastScheduled =
          prev.length > 0 ? summary.byId.get(prev[prev.length - 1].id) : null
        const lastTask = prev[prev.length - 1]
        const startIso = lastScheduled
          ? epochDayToIso(
              workdayMode
                ? workIndexToDay(lastScheduled.ef)
                : lastScheduled.ef,
            )
          : DEFAULT_BASE_ISO
        const colorId =
          lastTask?.colorId ??
          TRACK_COLOR_ORDER[prev.length % TRACK_COLOR_ORDER.length]
        const nextItem: GanttTask = {
          id: nextId,
          title:
            type === 'milestone'
              ? copy.newMilestoneDefaultTitle
              : copy.newTaskDefaultTitle,
          group: lastTask?.group || copy.newGroupDefault,
          colorId,
          type,
          startDate: startIso,
          duration: type === 'milestone' ? 0 : 4,
          progress: 0,
          owner: lastTask?.owner || copy.newOwnerDefault,
          dependsOn: lastTask?.id ?? null,
        }
        setSelectedTaskId(nextId)
        return [...prev, nextItem]
      })
    },
    [summary.byId, workdayMode, copy],
  )

  const handleDuplicateTask = useCallback((id: string) => {
    setHasUserEdited(true)
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const source = prev[idx]
      const nextId = makeNextTaskId(prev)
      const cloned: GanttTask = {
        ...source,
        id: nextId,
        title: `${source.title} (2)`,
      }
      const next = [...prev]
      next.splice(idx + 1, 0, cloned)
      setSelectedTaskId(nextId)
      return next
    })
  }, [])

  const handleDeleteTask = useCallback((id: string) => {
    setHasUserEdited(true)
    setDurationDrafts((prev) => {
      if (!(id in prev)) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
    setTasks((prev) => {
      const filtered = prev
        .filter((t) => t.id !== id)
        .map((t) => (t.dependsOn === id ? { ...t, dependsOn: null } : t))
      setSelectedTaskId((cur) =>
        cur === id ? (filtered[0]?.id ?? null) : cur,
      )
      return filtered
    })
  }, [])

  const handleReorderTask = useCallback((id: string, direction: -1 | 1) => {
    setHasUserEdited(true)
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const targetIdx = idx + direction
      if (targetIdx < 0 || targetIdx >= prev.length) return prev
      const next = [...prev]
      const temp = next[idx]
      next[idx] = next[targetIdx]
      next[targetIdx] = temp
      return next
    })
  }, [])

  // Export handlers
  const handleExportSvg = useCallback(() => {
    const svgString = buildStandaloneGanttSvg({
      projectTitle,
      summary,
      layout,
      theme: exportTheme,
      highlightCritical,
      workdayMode,
      locale,
      todayLabel: copy.todayPill,
      metaLine: exportMetaLine,
      taskColumnHeader: copy.taskColumnHeader,
      criticalLegend: copy.criticalLegend,
      milestoneLegend: copy.milestoneLegend,
    })
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    triggerFileDownload(blob, `${slugifyFileName(projectTitle)}-gantt.svg`)
  }, [
    projectTitle,
    summary,
    layout,
    exportTheme,
    highlightCritical,
    workdayMode,
    locale,
    copy,
    exportMetaLine,
  ])

  const handleExportPng = useCallback(() => {
    setIsExportingPng(true)
    setStatusMessage(null)
    const svgString = buildStandaloneGanttSvg({
      projectTitle,
      summary,
      layout,
      theme: exportTheme,
      highlightCritical,
      workdayMode,
      locale,
      todayLabel: copy.todayPill,
      metaLine: exportMetaLine,
      taskColumnHeader: copy.taskColumnHeader,
      criticalLegend: copy.criticalLegend,
      milestoneLegend: copy.milestoneLegend,
    })

    const svgBlob = new Blob([svgString], {
      type: 'image/svg+xml;charset=utf-8',
    })
    const url = window.URL.createObjectURL(svgBlob)
    const img = new window.Image()

    img.onload = () => {
      try {
        const MAX_CANVAS_DIM = 16_384
        const MAX_CANVAS_AREA = 16_777_216
        const bannerHeight = 68
        const footerHeight = 34
        const w = Math.max(1, layout.width)
        const h = Math.max(1, bannerHeight + layout.height + footerHeight)
        const maxScaleByDim = Math.min(MAX_CANVAS_DIM / w, MAX_CANVAS_DIM / h)
        const maxScaleByArea = Math.sqrt(MAX_CANVAS_AREA / (w * h))
        const scale = Math.min(2, maxScaleByDim, maxScaleByArea)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.floor(w * scale))
        canvas.height = Math.max(1, Math.floor(h * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          throw new Error('Canvas 2D unavailable')
        }
        ctx.fillStyle = exportTheme === 'dark' ? '#0f172a' : '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (pngBlob) => {
            window.URL.revokeObjectURL(url)
            setIsExportingPng(false)
            if (!pngBlob) {
              setStatusMessage({ tone: 'danger', text: copy.pngError })
              return
            }
            triggerFileDownload(
              pngBlob,
              `${slugifyFileName(projectTitle)}-gantt${scale >= 1.99 ? '-2x' : ''}.png`,
            )
          },
          'image/png',
          1,
        )
      } catch {
        window.URL.revokeObjectURL(url)
        setIsExportingPng(false)
        setStatusMessage({ tone: 'danger', text: copy.pngError })
      }
    }

    img.onerror = () => {
      window.URL.revokeObjectURL(url)
      setIsExportingPng(false)
      setStatusMessage({ tone: 'danger', text: copy.pngError })
    }

    img.src = url
  }, [
    projectTitle,
    summary,
    layout,
    exportTheme,
    highlightCritical,
    workdayMode,
    locale,
    copy,
    exportMetaLine,
  ])

  const handleExportIcs = useCallback(() => {
    const now = new Date()
    const dtStamp = now
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z')
    const ics = buildIcsCalendar(projectTitle, summary, dtStamp)
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    triggerFileDownload(blob, `${slugifyFileName(projectTitle)}.ics`)
  }, [projectTitle, summary])

  const handleSaveJson = useCallback(() => {
    const payload = {
      version: 1,
      tool: 'timeline-gantt-planner',
      projectTitle,
      workdayMode,
      autoSchedule,
      highlightCritical,
      zoom,
      tasks,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    triggerFileDownload(blob, `${slugifyFileName(projectTitle)}.json`)
  }, [
    projectTitle,
    workdayMode,
    autoSchedule,
    highlightCritical,
    zoom,
    tasks,
  ])

  const handleImportJsonFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return

      const reader = new FileReader()
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result ?? '')) as Record<
            string,
            unknown
          >
          if (!parsed || !Array.isArray(parsed.tasks)) {
            throw new Error('Missing tasks array')
          }

          const seenIds = new Set<string>()
          const sanitized: GanttTask[] = []

          parsed.tasks.forEach((raw, idx) => {
            if (!raw || typeof raw !== 'object') return
            const obj = raw as Record<string, unknown>
            let id =
              typeof obj.id === 'string' && obj.id.trim()
                ? obj.id.trim()
                : `t${idx + 1}`
            while (seenIds.has(id)) {
              id = `${id}_${idx + 1}`
            }
            seenIds.add(id)

            const type: TaskType =
              obj.type === 'milestone' ? 'milestone' : 'task'
            const startDate =
              typeof obj.startDate === 'string' && isValidIsoDate(obj.startDate)
                ? obj.startDate
                : DEFAULT_BASE_ISO
            const duration =
              type === 'milestone'
                ? 0
                : clampInt(Number(obj.duration ?? 3), 1, 180)
            const progress = clampInt(Number(obj.progress ?? 0), 0, 100)
            const colorId: TrackColorId = isTrackColorId(obj.colorId)
              ? obj.colorId
              : TRACK_COLOR_ORDER[idx % TRACK_COLOR_ORDER.length]

            sanitized.push({
              id,
              title:
                typeof obj.title === 'string' && obj.title.trim()
                  ? obj.title.trim()
                  : `Task ${idx + 1}`,
              group: typeof obj.group === 'string' ? obj.group.trim() : '',
              colorId,
              type,
              startDate,
              duration,
              progress,
              owner: typeof obj.owner === 'string' ? obj.owner.trim() : '',
              dependsOn:
                typeof obj.dependsOn === 'string' && obj.dependsOn.trim()
                  ? obj.dependsOn.trim()
                  : null,
            })
          })

          if (sanitized.length === 0) {
            throw new Error('Empty tasks')
          }

          setHasUserEdited(true)
          if (typeof parsed.projectTitle === 'string' && parsed.projectTitle.trim()) {
            setProjectTitle(parsed.projectTitle.trim())
          }
          if (typeof parsed.workdayMode === 'boolean') {
            setWorkdayMode(parsed.workdayMode)
          }
          if (typeof parsed.autoSchedule === 'boolean') {
            setAutoSchedule(parsed.autoSchedule)
          }
          if (typeof parsed.highlightCritical === 'boolean') {
            setHighlightCritical(parsed.highlightCritical)
          }
          if (
            parsed.zoom === 'day' ||
            parsed.zoom === 'week' ||
            parsed.zoom === 'month'
          ) {
            setZoom(parsed.zoom)
          }
          setTasks(sanitized)
          setDurationDrafts({})
          setSelectedTaskId(sanitized[0].id)
          setStatusMessage({
            tone: 'success',
            text: copy.importSuccess(sanitized.length),
          })
        } catch {
          setStatusMessage({ tone: 'danger', text: copy.importError })
        }
      }
      reader.readAsText(file)
    },
    [copy],
  )

  const handleDownloadTextExport = useCallback(() => {
    const isMd = exportTextTab === 'markdown'
    const content = isMd ? markdownOutput : mermaidOutput
    const ext = isMd ? 'md' : 'mmd'
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    triggerFileDownload(blob, `${slugifyFileName(projectTitle)}-gantt.${ext}`)
  }, [exportTextTab, markdownOutput, mermaidOutput, projectTitle])

  const spanSub = useMemo(() => {
    if (summary.items.length === 0) return '—'
    return `${summary.totalWorkDays} ${copy.workDaysUnit} · ${formatShortDate(summary.minDay, locale)} → ${formatShortDate(summary.maxDay, locale)}`
  }, [summary, copy.workDaysUnit, locale])

  return (
    <div className="space-y-4">
      {/* Top Control Bar: Project Title + Templates + Shift to Today */}
      <ToolPanel>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-5">
              <ToolField label={copy.projectTitleLabel}>
                <ToolInput
                  value={projectTitle}
                  onChange={(e) => {
                    setHasUserEdited(true)
                    setProjectTitle(e.target.value)
                  }}
                  placeholder={copy.projectTitlePlaceholder}
                  className="w-full font-semibold"
                />
              </ToolField>
            </div>

            <div className="lg:col-span-7">
              <ToolField
                label={copy.templatesLabel}
                actions={
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleShiftToToday}
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>{copy.shiftToToday}</span>
                  </ToolButton>
                }
              >
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'product-launch',
                      'website-redesign',
                      'engineering-sprint',
                      'conference-event',
                    ] as const
                  ).map((tplId) => (
                    <ToolButton
                      key={tplId}
                      variant={
                        !hasUserEdited && activeTemplate === tplId
                          ? 'primary'
                          : 'ghost'
                      }
                      size="sm"
                      onClick={() => handleSelectTemplate(tplId)}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{copy.templates[tplId]}</span>
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>
          </div>

          {/* Scheduling & Chart Toggles Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <ToolToggle
                checked={workdayMode}
                onChange={setWorkdayMode}
                label={copy.workdayMode}
              />
              <ToolToggle
                checked={autoSchedule}
                onChange={setAutoSchedule}
                label={copy.autoSchedule}
              />
              <ToolToggle
                checked={highlightCritical}
                onChange={setHighlightCritical}
                label={copy.criticalPathToggle}
              />
              <ToolToggle
                checked={showTodayLine}
                onChange={setShowTodayLine}
                label={copy.todayLineToggle}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="pt-label mr-1">{copy.zoomLabel}</span>
              {(
                [
                  ['day', copy.zoomDay],
                  ['week', copy.zoomWeek],
                  ['month', copy.zoomMonth],
                ] as const
              ).map(([z, label]) => (
                <ToolButton
                  key={z}
                  variant={zoom === z ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setZoom(z)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Summary StatTiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={copy.statSpan}
          value={`${summary.totalCalendarDays} ${copy.calDaysUnit}`}
          sub={spanSub}
        />
        <StatTile
          label={copy.statTasksMilestones}
          value={`${summary.taskCount} / ${summary.milestoneCount}`}
          sub={copy.groupsSub(summary.groupCount)}
        />
        <StatTile
          label={copy.statProgress}
          value={`${summary.weightedProgress}%`}
          sub={copy.weightedSub}
        />
        <StatTile
          label={copy.statCritical}
          value={`${summary.criticalPathUnits} ${workdayMode ? copy.workDaysUnit : copy.daysUnit}`}
          sub={copy.criticalItemsSub(summary.criticalCount)}
        />
      </div>

      {/* Warnings (Conflict or Cycle Guard) */}
      {(summary.conflictCount > 0 || summary.brokenCycleCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] px-4 py-2.5 text-xs text-[var(--pt-ink)]">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
            {summary.conflictCount > 0 && (
              <span>{copy.conflictWarning(summary.conflictCount)}</span>
            )}
            {summary.brokenCycleCount > 0 && (
              <span>{copy.cycleWarning(summary.brokenCycleCount)}</span>
            )}
          </div>
          {summary.conflictCount > 0 && (
            <ToolButton variant="secondary" size="sm" onClick={handleCascadeNow}>
              <Link2 className="h-3.5 w-3.5" />
              <span>{copy.snapConflicts}</span>
            </ToolButton>
          )}
        </div>
      )}

      {/* Interactive SVG Gantt Chart Panel */}
      <ToolPanel
        eyebrow={copy.chartPanelEyebrow}
        title={copy.chartPanelTitle}
        actions={
          <span className="text-xs text-[var(--pt-ink-muted)]">
            {copy.clickToInspectHint}
          </span>
        }
      >
        <div className="overflow-x-auto rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface)]">
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="block select-none"
            role="img"
            aria-label={projectTitle}
          >
            <defs>
              <marker
                id="pt-gantt-arrow-norm"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="var(--pt-ink-muted)" />
              </marker>
              <marker
                id="pt-gantt-arrow-crit"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="var(--pt-danger)" />
              </marker>
              <marker
                id="pt-gantt-arrow-conf"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#d97706" />
              </marker>
            </defs>

            {/* Header Background */}
            <rect
              x={0}
              y={0}
              width={layout.width}
              height={layout.headerHeight}
              fill="var(--pt-surface-alt)"
            />

            {/* Weekend Columns Shading */}
            {layout.weekendSpans.map((wk) => (
              <rect
                key={wk.key}
                x={wk.x}
                y={layout.headerHeight}
                width={wk.width}
                height={layout.height - layout.headerHeight}
                fill="var(--pt-surface-alt)"
                opacity={0.75}
              />
            ))}

            {/* Zebra Rows + Selection Highlight + Row Borders */}
            {layout.rows.map((row) => {
              const isSelected = row.item.task.id === selectedTaskId
              return (
                <g
                  key={`row-bg-${row.item.task.id}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedTaskId(row.item.task.id)}
                >
                  <rect
                    x={0}
                    y={row.y}
                    width={layout.width}
                    height={layout.rowHeight}
                    fill={
                      isSelected
                        ? 'var(--pt-accent-soft)'
                        : row.rowIndex % 2 === 1
                          ? 'var(--pt-surface-alt)'
                          : 'transparent'
                    }
                    opacity={isSelected ? 0.55 : 0.35}
                  />
                  <line
                    x1={0}
                    y1={row.y + layout.rowHeight}
                    x2={layout.width}
                    y2={row.y + layout.rowHeight}
                    stroke="var(--pt-border-subtle)"
                    strokeWidth={1}
                  />
                </g>
              )
            })}

            {/* Vertical Minor Gridlines */}
            {layout.minorTicks.map((tick) => (
              <line
                key={`grid-${tick.key}`}
                x1={tick.x}
                y1={26}
                x2={tick.x}
                y2={layout.height}
                stroke="var(--pt-border-subtle)"
                strokeWidth={1}
              />
            ))}

            {/* Header Dividers */}
            <line
              x1={layout.labelWidth}
              y1={26}
              x2={layout.width}
              y2={26}
              stroke="var(--pt-border-subtle)"
              strokeWidth={1}
            />
            <line
              x1={0}
              y1={layout.headerHeight}
              x2={layout.width}
              y2={layout.headerHeight}
              stroke="var(--pt-border)"
              strokeWidth={1}
            />
            <line
              x1={layout.labelWidth}
              y1={0}
              x2={layout.labelWidth}
              y2={layout.height}
              stroke="var(--pt-border)"
              strokeWidth={1}
            />

            {/* Left Column Header */}
            <text
              x={16}
              y={31}
              fill="var(--pt-ink-muted)"
              fontFamily="var(--pt-font-mono)"
              fontSize={10.5}
              fontWeight={700}
              letterSpacing="0.06em"
            >
              {copy.taskColumnHeader.toUpperCase()}
            </text>

            {/* Major Header Ticks */}
            {layout.majorTicks.map((tick) => (
              <g key={tick.key}>
                <line
                  x1={tick.x}
                  y1={0}
                  x2={tick.x}
                  y2={26}
                  stroke="var(--pt-border)"
                  strokeWidth={1}
                />
                {tick.width >= 36 && (
                  <text
                    x={tick.x + 8}
                    y={17}
                    fill="var(--pt-ink)"
                    fontFamily="var(--pt-font-sans)"
                    fontSize={11}
                    fontWeight={700}
                  >
                    {tick.label}
                  </text>
                )}
              </g>
            ))}

            {/* Minor Header Ticks */}
            {layout.minorTicks.map((tick) => {
              const cx = tick.x + tick.width / 2
              return (
                <g key={tick.key}>
                  {tick.subLabel ? (
                    <>
                      <text
                        x={cx}
                        y={38.5}
                        textAnchor="middle"
                        fill={
                          tick.isWeekend
                            ? 'var(--pt-ink-muted)'
                            : 'var(--pt-ink-soft)'
                        }
                        fontFamily="var(--pt-font-mono)"
                        fontSize={9.5}
                        fontWeight={600}
                      >
                        {tick.label}
                      </text>
                      <text
                        x={cx}
                        y={48.5}
                        textAnchor="middle"
                        fill="var(--pt-ink-muted)"
                        fontFamily="var(--pt-font-sans)"
                        fontSize={8.5}
                      >
                        {tick.subLabel}
                      </text>
                    </>
                  ) : (
                    tick.width >= 24 && (
                      <text
                        x={cx}
                        y={43}
                        textAnchor="middle"
                        fill="var(--pt-ink-soft)"
                        fontFamily="var(--pt-font-mono)"
                        fontSize={10}
                      >
                        {tick.label}
                      </text>
                    )
                  )}
                </g>
              )
            })}

            {/* Optional Today Vertical Dashed Indicator */}
            {layout.todayX !== null && (
              <g pointerEvents="none">
                <line
                  x1={layout.todayX}
                  y1={layout.headerHeight}
                  x2={layout.todayX}
                  y2={layout.height}
                  stroke="var(--pt-accent)"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                />
                <rect
                  x={layout.todayX - 24}
                  y={layout.headerHeight + 2}
                  width={48}
                  height={15}
                  rx={4}
                  fill="var(--pt-accent)"
                />
                <text
                  x={layout.todayX}
                  y={layout.headerHeight + 12.5}
                  textAnchor="middle"
                  fill="var(--pt-accent-ink)"
                  fontFamily="var(--pt-font-mono)"
                  fontSize={8.5}
                  fontWeight={700}
                >
                  {copy.todayPill}
                </text>
              </g>
            )}

            {/* Orthogonal Dependency Connectors */}
            {layout.connectors.map((conn) => {
              const isCrit = highlightCritical && conn.isCritical
              const stroke = conn.hasConflict
                ? '#d97706'
                : isCrit
                  ? 'var(--pt-danger)'
                  : 'var(--pt-ink-muted)'
              const markerEnd = conn.hasConflict
                ? 'url(#pt-gantt-arrow-conf)'
                : isCrit
                  ? 'url(#pt-gantt-arrow-crit)'
                  : 'url(#pt-gantt-arrow-norm)'
              const opacity =
                highlightCritical && !isCrit && !conn.hasConflict ? 0.42 : 0.92

              return (
                <path
                  key={conn.key}
                  d={conn.pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isCrit || conn.hasConflict ? 2 : 1.35}
                  strokeLinejoin="round"
                  opacity={opacity}
                  markerEnd={markerEnd}
                  pointerEvents="none"
                />
              )
            })}

            {/* Task Labels, Bars & Milestone Diamonds */}
            {layout.rows.map((row) => {
              const {
                item,
                centerY,
                barX,
                barW,
                progressW,
                diamondCx,
                diamondHalf,
              } = row
              const color = TRACK_COLORS[item.task.colorId]
              const isSelected = item.task.id === selectedTaskId
              const isCrit = highlightCritical && item.isCritical
              const dimNonCrit = highlightCritical && !item.isCritical
              const barOpacity = dimNonCrit && !isSelected ? 0.64 : 1
              const clipId = `pt-bar-clip-${item.task.id}`

              const subLine = [
                item.task.group,
                item.task.owner,
                item.task.type === 'milestone'
                  ? formatShortDate(item.effectiveStartDay, locale)
                  : `${formatShortDate(item.effectiveStartDay, locale)} – ${formatShortDate(item.effectiveEndDay, locale)}`,
              ]
                .filter(Boolean)
                .join(' · ')

              return (
                <g
                  key={item.task.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedTaskId(item.task.id)}
                >
                  {/* Left Label Cell */}
                  <circle cx={16} cy={centerY} r={4} fill={color.dot} />
                  <text
                    x={27}
                    y={centerY - 2}
                    fill="var(--pt-ink)"
                    fontFamily="var(--pt-font-sans)"
                    fontSize={11.5}
                    fontWeight={isSelected ? 700 : 600}
                  >
                    {truncateText(item.task.title, 22)}
                  </text>
                  <text
                    x={27}
                    y={centerY + 11}
                    fill="var(--pt-ink-muted)"
                    fontFamily="var(--pt-font-mono)"
                    fontSize={9}
                  >
                    {truncateText(subLine, 30)}
                  </text>
                  {isCrit && (
                    <circle
                      cx={layout.labelWidth - 12}
                      cy={centerY}
                      r={3.2}
                      fill="var(--pt-danger)"
                    />
                  )}

                  {/* Task Bar or Milestone Diamond */}
                  {item.task.type === 'milestone' ? (
                    <g opacity={barOpacity}>
                      <polygon
                        points={`${diamondCx},${centerY - diamondHalf} ${diamondCx + diamondHalf},${centerY} ${diamondCx},${centerY + diamondHalf} ${diamondCx - diamondHalf},${centerY}`}
                        fill={color.progressLight}
                        stroke={
                          isCrit
                            ? 'var(--pt-danger)'
                            : isSelected
                              ? 'var(--pt-ink)'
                              : 'var(--pt-surface)'
                        }
                        strokeWidth={isCrit || isSelected ? 2.2 : 1.5}
                      />
                      <text
                        x={diamondCx + diamondHalf + 8}
                        y={centerY + 3.5}
                        fill="var(--pt-ink-soft)"
                        fontFamily="var(--pt-font-sans)"
                        fontSize={10.5}
                        fontWeight={600}
                      >
                        {truncateText(item.task.title, 28)}
                      </text>
                    </g>
                  ) : (
                    <g opacity={barOpacity}>
                      <clipPath id={clipId}>
                        <rect
                          x={barX}
                          y={centerY - layout.barHeight / 2}
                          width={barW}
                          height={layout.barHeight}
                          rx={layout.barRadius}
                        />
                      </clipPath>
                      {/* Base bar */}
                      <rect
                        x={barX}
                        y={centerY - layout.barHeight / 2}
                        width={barW}
                        height={layout.barHeight}
                        rx={layout.barRadius}
                        fill={color.barLight}
                      />
                      {/* Progress fill */}
                      {progressW > 0.5 && (
                        <rect
                          x={barX}
                          y={centerY - layout.barHeight / 2}
                          width={progressW}
                          height={layout.barHeight}
                          fill={color.progressLight}
                          clipPath={`url(#${clipId})`}
                        />
                      )}
                      {/* Critical or Selected Stroke Ring */}
                      {(isCrit || isSelected || item.hasConflict) && (
                        <rect
                          x={barX - 0.5}
                          y={centerY - layout.barHeight / 2 - 0.5}
                          width={barW + 1}
                          height={layout.barHeight + 1}
                          rx={layout.barRadius}
                          fill="none"
                          stroke={
                            item.hasConflict
                              ? '#d97706'
                              : isCrit
                                ? 'var(--pt-danger)'
                                : 'var(--pt-ink)'
                          }
                          strokeWidth={isSelected ? 2.2 : 1.8}
                        />
                      )}
                      {/* Progress % label inside wide bar */}
                      {barW >= 40 && (
                        <text
                          x={barX + barW / 2}
                          y={centerY + 3.5}
                          textAnchor="middle"
                          fill={item.task.progress >= 45 ? '#ffffff' : '#0f172a'}
                          fontFamily="var(--pt-font-mono)"
                          fontSize={10}
                          fontWeight={700}
                          pointerEvents="none"
                        >
                          {item.task.progress}%
                        </text>
                      )}
                      {/* Right-side compact tag */}
                      {(barW < 40 || item.task.owner) && (
                        <text
                          x={barX + barW + 7}
                          y={centerY + 3.5}
                          fill="var(--pt-ink-muted)"
                          fontFamily="var(--pt-font-sans)"
                          fontSize={10}
                        >
                          {barW < 40
                            ? `${item.task.progress}%${item.task.owner ? ` · ${item.task.owner}` : ''}`
                            : item.task.owner}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              )
            })}
          </svg>
        </div>

        {/* Selected Bar Quick Inspector */}
        <div className="mt-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-3">
          {selectedScheduled ? (
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-block h-3 w-3 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      TRACK_COLORS[selectedScheduled.task.colorId].dot,
                  }}
                />
                <span className="text-sm font-bold text-[var(--pt-ink)]">
                  {selectedScheduled.task.title}
                </span>
                {selectedScheduled.task.group && (
                  <ToolBadge tone="neutral">
                    {selectedScheduled.task.group}
                  </ToolBadge>
                )}
                {selectedScheduled.isCritical ? (
                  <ToolBadge tone="danger">
                    <Flame className="h-3 w-3" />
                    {copy.criticalBadge}
                  </ToolBadge>
                ) : (
                  <ToolBadge tone="success">
                    {copy.floatBadge(selectedScheduled.slack, workdayMode)}
                  </ToolBadge>
                )}
                {selectedScheduled.hasConflict && (
                  <ToolBadge tone="danger">{copy.conflictBadge}</ToolBadge>
                )}
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {selectedScheduled.effectiveStartIso}
                  {selectedScheduled.task.type === 'task'
                    ? ` → ${selectedScheduled.effectiveEndIso}`
                    : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Nudge Start Date */}
                <div className="flex items-center gap-1">
                  <span className="pt-label mr-1">{copy.nudgeStart}</span>
                  {autoSchedule && selectedScheduled.validDependsOn ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-1 text-xs text-[var(--pt-ink-muted)]">
                      <Link2 className="h-3 w-3" />
                      {copy.autoLinkedHint}
                    </span>
                  ) : (
                    <>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          updateTask(selectedScheduled.task.id, {
                            startDate: shiftIsoDate(
                              selectedScheduled.task.startDate,
                              -1,
                              workdayMode,
                            ),
                          })
                        }
                      >
                        <Minus className="h-3 w-3" />
                        <span>1d</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          updateTask(selectedScheduled.task.id, {
                            startDate: shiftIsoDate(
                              selectedScheduled.task.startDate,
                              1,
                              workdayMode,
                            ),
                          })
                        }
                      >
                        <Plus className="h-3 w-3" />
                        <span>1d</span>
                      </ToolButton>
                    </>
                  )}
                </div>

                {/* Nudge Duration (tasks only) */}
                {selectedScheduled.task.type === 'task' && (
                  <div className="flex items-center gap-1">
                    <span className="pt-label mr-1">{copy.nudgeDuration}</span>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={selectedScheduled.task.duration <= 1}
                      onClick={() =>
                        updateTask(selectedScheduled.task.id, {
                          duration: Math.max(
                            1,
                            selectedScheduled.task.duration - 1,
                          ),
                        })
                      }
                    >
                      <Minus className="h-3 w-3" />
                      <span>1d</span>
                    </ToolButton>
                    <span className="pt-mono min-w-[36px] text-center text-xs font-semibold text-[var(--pt-ink)]">
                      {selectedScheduled.task.duration}d
                    </span>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={selectedScheduled.task.duration >= 180}
                      onClick={() =>
                        updateTask(selectedScheduled.task.id, {
                          duration: Math.min(
                            180,
                            selectedScheduled.task.duration + 1,
                          ),
                        })
                      }
                    >
                      <Plus className="h-3 w-3" />
                      <span>1d</span>
                    </ToolButton>
                  </div>
                )}

                {/* Nudge Progress */}
                <div className="flex items-center gap-1.5">
                  <span className="pt-label">{copy.nudgeProgress}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={selectedScheduled.task.progress}
                    onChange={(e) =>
                      updateTask(selectedScheduled.task.id, {
                        progress: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-20 accent-[var(--pt-accent)]"
                    aria-label={copy.nudgeProgress}
                  />
                  <span className="pt-mono w-9 text-right text-xs font-semibold text-[var(--pt-ink)]">
                    {selectedScheduled.task.progress}%
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[var(--pt-ink-muted)]">
              {copy.inspectorEmpty}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Inline Task & Milestone Editor Panel */}
      <ToolPanel
        eyebrow={copy.editorEyebrow}
        title={copy.editorTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => handleAddItem('task')}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addTask}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => handleAddItem('milestone')}
            >
              <Diamond className="h-3.5 w-3.5" />
              <span>{copy.addMilestone}</span>
            </ToolButton>
          </div>
        }
      >
        {tasks.length === 0 ? (
          <div className="rounded-[var(--pt-radius-card)] border border-dashed border-[var(--pt-border)] py-10 text-center">
            <p className="text-sm font-semibold text-[var(--pt-ink)]">
              {copy.emptyTasksTitle}
            </p>
            <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">
              {copy.emptyTasksHint}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colOrder}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colTask}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colGroup}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colType}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colStart}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colDuration}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colProgress}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colOwner}</th>
                  <th className="pt-label py-2 pr-2 font-semibold">{copy.colDepends}</th>
                  <th className="pt-label py-2 text-right font-semibold">{copy.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task, idx) => {
                  const scheduled = summary.byId.get(task.id)
                  const isSelected = task.id === selectedTaskId
                  const isAutoDateLocked =
                    autoSchedule && Boolean(scheduled?.validDependsOn)

                  return (
                    <tr
                      key={task.id}
                      onClick={() => setSelectedTaskId(task.id)}
                      className={cn(
                        'border-b border-[var(--pt-border-subtle)] transition-colors',
                        isSelected
                          ? 'bg-[var(--pt-accent-soft)]/35'
                          : 'hover:bg-[var(--pt-surface-alt)]/55',
                      )}
                    >
                      {/* Order + Reorder */}
                      <td className="py-2 pr-2 align-middle">
                        <div className="flex items-center gap-0.5">
                          <span className="pt-mono w-4 text-xs text-[var(--pt-ink-muted)]">
                            {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleReorderTask(task.id, -1)
                            }}
                            disabled={idx === 0}
                            title={copy.moveUp}
                            className="rounded p-0.5 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleReorderTask(task.id, 1)
                            }}
                            disabled={idx === tasks.length - 1}
                            title={copy.moveDown}
                            className="rounded p-0.5 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Title */}
                      <td className="py-2 pr-2 align-middle">
                        <div className="flex items-center gap-1.5">
                          {highlightCritical && scheduled?.isCritical && (
                            <span
                              title={copy.criticalBadge}
                              className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--pt-danger)]"
                            />
                          )}
                          <ToolInput
                            value={task.title}
                            onChange={(e) =>
                              updateTask(task.id, { title: e.target.value })
                            }
                            className="w-full min-w-[165px] py-1.5 text-xs"
                          />
                        </div>
                      </td>

                      {/* Group + Color */}
                      <td className="py-2 pr-2 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-full"
                            style={{
                              backgroundColor: TRACK_COLORS[task.colorId].dot,
                            }}
                          />
                          <ToolInput
                            value={task.group}
                            onChange={(e) =>
                              updateTask(task.id, { group: e.target.value })
                            }
                            className="w-24 py-1.5 text-xs"
                          />
                          <ToolSelect
                            size="sm"
                            value={task.colorId}
                            onChange={(e) => {
                              if (isTrackColorId(e.target.value)) {
                                updateTask(task.id, { colorId: e.target.value })
                              }
                            }}
                            aria-label={copy.colGroup}
                            className="w-auto min-w-[88px] px-2"
                          >
                            {TRACK_COLOR_ORDER.map((cid) => (
                              <option key={cid} value={cid}>
                                {copy.colorNames[cid]}
                              </option>
                            ))}
                          </ToolSelect>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolSelect
                          size="sm"
                          value={task.type}
                          onChange={(e) =>
                            updateTask(task.id, {
                              type:
                                e.target.value === 'milestone'
                                  ? 'milestone'
                                  : 'task',
                            })
                          }
                          className="w-auto min-w-[96px] px-2"
                        >
                          <option value="task">{copy.typeTask}</option>
                          <option value="milestone">{copy.typeMilestone}</option>
                        </ToolSelect>
                      </td>

                      {/* Start Date */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolInput
                          type="date"
                          value={
                            isAutoDateLocked && scheduled
                              ? scheduled.effectiveStartIso
                              : task.startDate
                          }
                          disabled={isAutoDateLocked}
                          title={
                            isAutoDateLocked ? copy.autoLinkedHint : undefined
                          }
                          onChange={(e) => {
                            if (isValidIsoDate(e.target.value)) {
                              updateTask(task.id, { startDate: e.target.value })
                            }
                          }}
                          className="pt-mono w-[132px] px-2 py-1.5 text-xs disabled:opacity-65"
                        />
                      </td>

                      {/* Duration */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolInput
                          type="number"
                          min={task.type === 'milestone' ? 0 : 1}
                          max={180}
                          disabled={task.type === 'milestone'}
                          value={
                            task.type === 'milestone'
                              ? 0
                              : (durationDrafts[task.id] ?? String(task.duration))
                          }
                          onChange={(e) => {
                            const raw = e.target.value
                            setDurationDrafts((prev) => ({
                              ...prev,
                              [task.id]: raw,
                            }))
                            if (raw.trim() === '') return
                            const parsed = Number(raw)
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              updateTask(task.id, { duration: parsed })
                            }
                          }}
                          onBlur={() => commitDurationDraft(task.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              commitDurationDraft(task.id)
                            }
                          }}
                          className="pt-mono w-16 px-2 py-1.5 text-right text-xs disabled:opacity-50"
                        />
                      </td>

                      {/* Progress */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolInput
                          type="number"
                          min={0}
                          max={100}
                          step={5}
                          value={task.progress}
                          onChange={(e) =>
                            updateTask(task.id, {
                              progress: Number(e.target.value),
                            })
                          }
                          className="pt-mono w-16 px-2 py-1.5 text-right text-xs"
                        />
                      </td>

                      {/* Owner */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolInput
                          value={task.owner}
                          onChange={(e) =>
                            updateTask(task.id, { owner: e.target.value })
                          }
                          className="w-24 px-2 py-1.5 text-xs"
                        />
                      </td>

                      {/* Predecessor (Cycle-safe options) */}
                      <td className="py-2 pr-2 align-middle">
                        <ToolSelect
                          value={task.dependsOn ?? ''}
                          onChange={(e) =>
                            updateTask(task.id, {
                              dependsOn: e.target.value || null,
                            })
                          }
                          className="w-36 px-2 py-1.5 text-xs"
                        >
                          <option value="">{copy.depNone}</option>
                          {tasks.map((cand) => {
                            if (cand.id === task.id) return null
                            if (wouldCreateCycle(tasks, task.id, cand.id)) {
                              return null
                            }
                            return (
                              <option key={cand.id} value={cand.id}>
                                {truncateText(cand.title, 24)}
                              </option>
                            )
                          })}
                        </ToolSelect>
                      </td>

                      {/* Duplicate / Delete */}
                      <td className="py-2 text-right align-middle">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDuplicateTask(task.id)
                            }}
                            title={copy.dupTitle}
                            className="rounded p-1.5 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteTask(task.id)
                            }}
                            title={copy.delTitle}
                            className="rounded p-1.5 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>

      {/* Multi-Format Local Exports & JSON Snapshot Panel */}
      <ToolPanel
        eyebrow={copy.exportEyebrow}
        title={copy.exportTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton
              variant={exportTheme === 'light' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setExportTheme('light')}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{copy.cardThemeLight}</span>
            </ToolButton>
            <ToolButton
              variant={exportTheme === 'dark' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setExportTheme('dark')}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{copy.cardThemeDark}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" size="sm" onClick={handleExportSvg}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadSvg}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              disabled={isExportingPng}
              onClick={handleExportPng}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{isExportingPng ? copy.exportingPng : copy.downloadPng}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={handleExportIcs}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{copy.downloadIcs}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleSaveJson}>
              <FileJson className="h-3.5 w-3.5" />
              <span>{copy.saveJson}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.importJson}</span>
            </ToolButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
          </div>

          {statusMessage && (
            <div
              className={cn(
                'flex items-center gap-2 rounded-[var(--pt-radius-card)] border px-3 py-2 text-xs',
                statusMessage.tone === 'success'
                  ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                  : 'border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] text-[var(--pt-danger)]',
              )}
            >
              {statusMessage.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Markdown Table + Mermaid Gantt Preview */}
          <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant={exportTextTab === 'markdown' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setExportTextTab('markdown')}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{copy.tabMarkdown}</span>
                </ToolButton>
                <ToolButton
                  variant={exportTextTab === 'mermaid' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setExportTextTab('mermaid')}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{copy.tabMermaid}</span>
                </ToolButton>
              </div>

              <ToolButton
                variant="secondary"
                size="sm"
                onClick={handleDownloadTextExport}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {exportTextTab === 'markdown'
                    ? copy.downloadMd
                    : copy.downloadMermaid}
                </span>
              </ToolButton>
            </div>

            <CodeOutput
              value={exportTextTab === 'markdown' ? markdownOutput : mermaidOutput}
              className="max-h-72 overflow-y-auto break-normal whitespace-pre"
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
