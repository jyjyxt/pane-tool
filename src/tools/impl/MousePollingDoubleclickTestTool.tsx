import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  observeDevicePixelRatio,
  observeElementVisibility,
} from '#/lib/canvasRuntime'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadText } from '#/lib/download'

type MouseButtonId = 0 | 2 | 1 | 3 | 4
type ButtonHealth = 'idle' | 'pass' | 'suspect' | 'fault'
type ExportFormat = 'markdown' | 'json'
type StationId = 'polling' | 'chatter' | 'scroll'

interface RawButtonStat {
  id: MouseButtonId
  clicks: number
  intervals: number[]
  minIntervalMs: number | null
  lastIntervalMs: number | null
  lastHoldMs: number | null
}

interface ButtonStat {
  id: MouseButtonId
  clicks: number
  faults: number
  minIntervalMs: number | null
  lastIntervalMs: number | null
  lastHoldMs: number | null
}

interface ClickLogEntry {
  id: number
  btn: MouseButtonId
  intervalMs: number | null
  holdMs: number | null
  timeLabel: string
}

interface PollingUiSnapshot {
  currentHz: number
  peakHz: number
  avgHz: number
  avgIntervalMs: number | null
  jitterMs: number | null
  totalSamples: number
  stabilityScore: number | null
  buckets: [number, number, number, number, number, number]
  isMoving: boolean
}

interface ScrollTickEntry {
  id: number
  dir: 'up' | 'down'
  glitch: boolean
  gapMs: number | null
}

interface ScrollUiState {
  upTicks: number
  downTicks: number
  totalTicks: number
  glitches: number
  lastDir: 'up' | 'down' | null
  lastGlitchGapMs: number | null
  wheelOffset: number
  history: ScrollTickEntry[]
}

const BUTTON_ORDER: MouseButtonId[] = [0, 2, 1, 3, 4]

const BUCKET_LABELS = ['≤0.5ms', '0.5–1.5ms', '1.5–3ms', '3–6ms', '6–12ms', '>12ms'] as const

const EMPTY_BUCKETS: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]

function createInitialRawButtonStats(): Record<MouseButtonId, RawButtonStat> {
  return {
    0: { id: 0, clicks: 0, intervals: [], minIntervalMs: null, lastIntervalMs: null, lastHoldMs: null },
    2: { id: 2, clicks: 0, intervals: [], minIntervalMs: null, lastIntervalMs: null, lastHoldMs: null },
    1: { id: 1, clicks: 0, intervals: [], minIntervalMs: null, lastIntervalMs: null, lastHoldMs: null },
    3: { id: 3, clicks: 0, intervals: [], minIntervalMs: null, lastIntervalMs: null, lastHoldMs: null },
    4: { id: 4, clicks: 0, intervals: [], minIntervalMs: null, lastIntervalMs: null, lastHoldMs: null },
  }
}

function createInitialPollingSnapshot(): PollingUiSnapshot {
  return {
    currentHz: 0,
    peakHz: 0,
    avgHz: 0,
    avgIntervalMs: null,
    jitterMs: null,
    totalSamples: 0,
    stabilityScore: null,
    buckets: [...EMPTY_BUCKETS] as [number, number, number, number, number, number],
    isMoving: false,
  }
}

function createInitialScrollState(): ScrollUiState {
  return {
    upTicks: 0,
    downTicks: 0,
    totalTicks: 0,
    glitches: 0,
    lastDir: null,
    lastGlitchGapMs: null,
    wheelOffset: 0,
    history: [],
  }
}

function getButtonHealth(stat: ButtonStat): ButtonHealth {
  if (stat.clicks === 0) return 'idle'
  if (stat.faults === 0) return 'pass'
  if (stat.faults === 1) return 'suspect'
  return 'fault'
}

type PollingTierKey = 'idle' | '125' | '250' | '500' | '1000' | '2000' | '4000' | '8000'

function classifyPollingTier(hz: number): PollingTierKey {
  if (hz <= 0) return 'idle'
  if (hz >= 6000) return '8000'
  if (hz >= 3000) return '4000'
  if (hz >= 1500) return '2000'
  if (hz >= 750) return '1000'
  if (hz >= 375) return '500'
  if (hz >= 180) return '250'
  return '125'
}

function chooseChartCeiling(maxHz: number): number {
  if (maxHz <= 220) return 250
  if (maxHz <= 480) return 500
  if (maxHz <= 1050) return 1000
  if (maxHz <= 2100) return 2000
  if (maxHz <= 4200) return 4000
  return 8000
}

function formatMs(val: number | null, digits = 2): string {
  if (val === null || !Number.isFinite(val)) return '—'
  return `${val.toFixed(digits)} ms`
}

function formatTimeStamp(): string {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const ss = String(now.getSeconds()).padStart(2, '0')
  const ms = String(now.getMilliseconds()).padStart(3, '0')
  return `${hh}:${mm}:${ss}.${ms}`
}

function isSupportedButton(button: number): button is MouseButtonId {
  return button === 0 || button === 1 || button === 2 || button === 3 || button === 4
}

interface CopySchema {
  tabPolling: string
  tabChatter: string
  tabScroll: string
  settingsBtn: string
  settingsTitle: string
  startBtn: string
  pauseBtn: string
  resetBtn: string
  coalescedLabel: string
  coalescedSupported: string
  coalescedFallback: string
  padPromptActive: string
  padPromptPaused: string
  padSubHint: string
  statPeakHz: string
  statAvgHz: string
  statAvgInterval: string
  statJitter: string
  statSamples: string
  oscilloscopeTitle: string
  stabilityTitle: string
  stabilityScoreLabel: string
  tiers: Record<PollingTierKey, string>
  thresholdLabel: string
  arenaPrompt: string
  arenaHint: string
  mouseLegendPressed: string
  mouseLegendFault: string
  mouseLegendPass: string
  btnNames: Record<MouseButtonId, { short: string; full: string }>
  colButton: string
  colClicks: string
  colFaults: string
  colMinGap: string
  colLastGap: string
  colHold: string
  colHealth: string
  healthLabels: Record<ButtonHealth, string>
  logTitle: string
  logColIndex: string
  logColTime: string
  logColBtn: string
  logColGap: string
  logColHold: string
  logColResult: string
  logOk: string
  logFaultPrefix: string
  scrollZonePrompt: string
  scrollZoneHint: string
  statUpTicks: string
  statDownTicks: string
  statTotalTicks: string
  statGlitches: string
  scrollDirIdle: string
  scrollDirUp: string
  scrollDirDown: string
  scrollPass: string
  scrollFault: string
  scrollStripLabel: string
  scrollStripEmpty: string
  formatLabel: string
  formatMd: string
  formatJson: string
  copyReportBtn: string
  downloadReportBtn: string
  resetAllBtn: string
  verdictLabel: string
  verdictPass: string
  verdictSuspect: string
  verdictFault: string
}

const COPY: Record<LocaleId, CopySchema> = {
  en: {
    tabPolling: 'Polling Hz',
    tabChatter: 'Double-Click',
    tabScroll: 'Scroll Wheel',
    settingsBtn: 'Sampling & Report Settings',
    settingsTitle: 'Hardware Sampling & Export Settings',
    startBtn: 'Resume',
    pauseBtn: 'Pause',
    resetBtn: 'Reset',
    coalescedLabel: 'Coalesced Events (Raw Hardware)',
    coalescedSupported: 'getCoalescedEvents Active',
    coalescedFallback: 'Standard Pointer Fallback',
    padPromptActive: 'Move mouse in smooth circles inside this pad',
    padPromptPaused: 'Sampling paused — click Resume to continue',
    padSubHint: 'Fast steady circles reveal true 1000Hz–8000Hz USB/wireless report rates.',
    statPeakHz: 'Peak',
    statAvgHz: 'Avg',
    statAvgInterval: 'Interval',
    statJitter: 'σ',
    statSamples: 'Samples',
    oscilloscopeTitle: 'Live Polling Waveform (Hz)',
    stabilityTitle: 'Interval Stability Distribution',
    stabilityScoreLabel: 'Consistency',
    tiers: {
      idle: 'Waiting',
      '125': '125Hz Office',
      '250': '250Hz Standard',
      '500': '500Hz Performance',
      '1000': '1000Hz Gaming',
      '2000': '2000Hz+ High-Rate',
      '4000': '4000Hz Ultra',
      '8000': '8000Hz Esports',
    },
    thresholdLabel: 'Chatter Threshold',
    arenaPrompt: 'Click any mouse button inside this arena',
    arenaHint: 'Right-click menu & middle-click autoscroll are safely blocked inside the test arena.',
    mouseLegendPressed: 'Pressed',
    mouseLegendFault: 'Chatter Fault',
    mouseLegendPass: 'Tested OK',
    btnNames: {
      0: { short: 'LMB', full: 'Left Click' },
      2: { short: 'RMB', full: 'Right Click' },
      1: { short: 'MMB', full: 'Middle Click' },
      3: { short: 'X1', full: 'Back (Side)' },
      4: { short: 'X2', full: 'Forward (Side)' },
    },
    colButton: 'Button',
    colClicks: 'Clicks',
    colFaults: 'Faults',
    colMinGap: 'Min Gap',
    colLastGap: 'Last Gap',
    colHold: 'Hold',
    colHealth: 'Health',
    healthLabels: {
      idle: 'IDLE',
      pass: 'PASS',
      suspect: 'SUSPECT',
      fault: 'FAULT',
    },
    logTitle: 'Chronological Click Event Log',
    logColIndex: '#',
    logColTime: 'Time',
    logColBtn: 'Button',
    logColGap: 'Interval',
    logColHold: 'Hold',
    logColResult: 'Diagnosis',
    logOk: 'CLEAN',
    logFaultPrefix: 'FAULT <',
    scrollZonePrompt: 'Hover here & scroll steadily in one direction',
    scrollZoneHint: 'Page scroll is locked inside this zone — rapid opposite-tick spikes (<120ms) flag worn encoders.',
    statUpTicks: 'Up Ticks',
    statDownTicks: 'Down Ticks',
    statTotalTicks: 'Total Ticks',
    statGlitches: 'Glitches',
    scrollDirIdle: 'IDLE',
    scrollDirUp: 'SCROLL UP',
    scrollDirDown: 'SCROLL DOWN',
    scrollPass: 'ENCODER CLEAN',
    scrollFault: 'GLITCH DETECTED',
    scrollStripLabel: 'Recent Encoder Pulse Strip (last 36 ticks)',
    scrollStripEmpty: 'Scroll up or down continuously inside the pad to populate pulse strip…',
    formatLabel: 'Report Format',
    formatMd: 'Markdown',
    formatJson: 'JSON',
    copyReportBtn: 'Copy Report',
    downloadReportBtn: 'Export',
    resetAllBtn: 'Reset All',
    verdictLabel: 'Hardware Verdict',
    verdictPass: 'HEALTHY',
    verdictSuspect: 'SUSPECT',
    verdictFault: 'FAULT CAUGHT',
  },
  'zh-CN': {
    tabPolling: '回报率 Hz',
    tabChatter: '微动双击',
    tabScroll: '滚轮编码器',
    settingsBtn: '采样与报告设置',
    settingsTitle: '硬件采样与诊断报告设置',
    startBtn: '继续',
    pauseBtn: '暂停',
    resetBtn: '重置',
    coalescedLabel: '合并事件 (硬件原始回报)',
    coalescedSupported: '已启用 getCoalescedEvents',
    coalescedFallback: '标准指针回退模式',
    padPromptActive: '在此区域内持续匀速画圈移动鼠标',
    padPromptPaused: '采样已暂停 — 点击“继续”恢复检测',
    padSubHint: '匀速连续画圈可准确测出 1000Hz–8000Hz 有线/无线真实回报率。',
    statPeakHz: '峰值',
    statAvgHz: '均值',
    statAvgInterval: '间隔',
    statJitter: 'σ',
    statSamples: '采样',
    oscilloscopeTitle: '实时回报率示波波形 (Hz)',
    stabilityTitle: '采样间隔稳定性分布',
    stabilityScoreLabel: '稳定度',
    tiers: {
      idle: '等待移动',
      '125': '125Hz 办公级',
      '250': '250Hz 标准级',
      '500': '500Hz 性能级',
      '1000': '1000Hz 电竞级',
      '2000': '2000Hz+ 高回报',
      '4000': '4000Hz 超高刷',
      '8000': '8000Hz 旗舰电竞',
    },
    thresholdLabel: '双击阈值',
    arenaPrompt: '在此点击区内正常或快速点击各鼠标按键',
    arenaHint: '测试区内已安全拦截右键菜单与中键自动滚屏；同键连击间隔低于阈值即标记微动故障。',
    mouseLegendPressed: '按下中',
    mouseLegendFault: '双击故障',
    mouseLegendPass: '测试正常',
    btnNames: {
      0: { short: 'LMB', full: '左键' },
      2: { short: 'RMB', full: '右键' },
      1: { short: 'MMB', full: '中键' },
      3: { short: 'X1', full: '后退侧键' },
      4: { short: 'X2', full: '前进侧键' },
    },
    colButton: '按键',
    colClicks: '点击',
    colFaults: '双击',
    colMinGap: '最短',
    colLastGap: '上次',
    colHold: '按住',
    colHealth: '状态',
    healthLabels: {
      idle: '待测',
      pass: '正常',
      suspect: '疑似',
      fault: '故障',
    },
    logTitle: '实时按键时间轴日志',
    logColIndex: '#',
    logColTime: '时间',
    logColBtn: '按键',
    logColGap: '双击间隔',
    logColHold: '按住时长',
    logColResult: '诊断结果',
    logOk: '正常',
    logFaultPrefix: '双击故障 <',
    scrollZonePrompt: '将光标悬停此处并沿同一方向持续滚动',
    scrollZoneHint: '区内已锁定页面滚动 — 单向连续滚动时出现 <120ms 反向尖峰即为滚轮编码器老化回滚。',
    statUpTicks: '向上格数',
    statDownTicks: '向下格数',
    statTotalTicks: '总格数',
    statGlitches: '反向回滚',
    scrollDirIdle: '静止',
    scrollDirUp: '向上滚动',
    scrollDirDown: '向下滚动',
    scrollPass: '编码器正常',
    scrollFault: '检出回滚',
    scrollStripLabel: '近期编码器脉冲序列（最近 36 格）',
    scrollStripEmpty: '在左侧滚轮区单向持续滚动以生成编码器脉冲条…',
    formatLabel: '报告格式',
    formatMd: 'Markdown',
    formatJson: 'JSON',
    copyReportBtn: '复制报告',
    downloadReportBtn: '导出',
    resetAllBtn: '重置全部',
    verdictLabel: '硬件结论',
    verdictPass: '健康无异常',
    verdictSuspect: '疑似异常',
    verdictFault: '检出硬件故障',
  },
  ja: {
    tabPolling: 'ポーリング Hz',
    tabChatter: 'チャタリング',
    tabScroll: 'ホイール',
    settingsBtn: '計測＆レポート設定',
    settingsTitle: 'サンプリング＆レポート出力設定',
    startBtn: '再開',
    pauseBtn: '一時停止',
    resetBtn: 'リセット',
    coalescedLabel: 'Coalesced Events（生ハードウェア入力）',
    coalescedSupported: 'getCoalescedEvents 有効',
    coalescedFallback: '標準ポインター',
    padPromptActive: 'このエリア内でマウスを滑らかに円を描いて動かしてください',
    padPromptPaused: '計測を一時停止中 — 「再開」をクリック',
    padSubHint: '一定速度で円を描くと 1000Hz〜8000Hz の実測レートが安定表示されます。',
    statPeakHz: 'ピーク',
    statAvgHz: '平均',
    statAvgInterval: '間隔',
    statJitter: 'σ',
    statSamples: 'サンプル',
    oscilloscopeTitle: 'リアルタイムポーリング波形 (Hz)',
    stabilityTitle: '入力間隔の安定性分布',
    stabilityScoreLabel: '安定度',
    tiers: {
      idle: '待機中',
      '125': '125Hz オフィス',
      '250': '250Hz スタンダード',
      '500': '500Hz パフォーマンス',
      '1000': '1000Hz ゲーミング',
      '2000': '2000Hz+ ハイレート',
      '4000': '4000Hz ウルトラ',
      '8000': '8000Hz eスポーツ',
    },
    thresholdLabel: '判定閾値',
    arenaPrompt: 'このテストエリア内で各マウスボタンをクリック',
    arenaHint: '右クリックメニューと中クリック自動スクロールは安全に無効化されます。',
    mouseLegendPressed: '押下中',
    mouseLegendFault: 'チャタリング',
    mouseLegendPass: '正常',
    btnNames: {
      0: { short: 'LMB', full: '左クリック' },
      2: { short: 'RMB', full: '右クリック' },
      1: { short: 'MMB', full: '中クリック' },
      3: { short: 'X1', full: '戻る (サイド)' },
      4: { short: 'X2', full: '進む (サイド)' },
    },
    colButton: 'ボタン',
    colClicks: 'クリック',
    colFaults: '異常',
    colMinGap: '最短',
    colLastGap: '直近',
    colHold: '押下',
    colHealth: '状態',
    healthLabels: {
      idle: '未計測',
      pass: '正常',
      suspect: '要注意',
      fault: '異常',
    },
    logTitle: 'クリックイベント時系列ログ',
    logColIndex: '#',
    logColTime: '時刻',
    logColBtn: 'ボタン',
    logColGap: '間隔',
    logColHold: '押下',
    logColResult: '判定',
    logOk: '正常',
    logFaultPrefix: '異常 <',
    scrollZonePrompt: 'カーソルを置き一方向へ連続スクロール',
    scrollZoneHint: 'ページスクロールは無効化 — 連続回転中の逆方向スパイク (<120ms) はエンコーダー劣化の兆候です。',
    statUpTicks: '上ノッチ',
    statDownTicks: '下ノッチ',
    statTotalTicks: '合計',
    statGlitches: '逆戻り',
    scrollDirIdle: '待機中',
    scrollDirUp: '上スクロール',
    scrollDirDown: '下スクロール',
    scrollPass: 'エンコーダー正常',
    scrollFault: '逆戻り検出',
    scrollStripLabel: '直近エンコーダーパルス波形（最新36ノッチ）',
    scrollStripEmpty: '左のゾーンでホイールを連続回転させるとパルスが表示されます…',
    formatLabel: '出力形式',
    formatMd: 'Markdown',
    formatJson: 'JSON',
    copyReportBtn: 'コピー',
    downloadReportBtn: '出力',
    resetAllBtn: '全てリセット',
    verdictLabel: '総合判定',
    verdictPass: '良好',
    verdictSuspect: '要注意',
    verdictFault: '異常検出',
  },
}

interface MouseSilhouetteProps {
  pressed: Record<MouseButtonId, boolean>
  stats: Record<MouseButtonId, ButtonStat>
  scrollDir: 'up' | 'down' | null
  scrollGlitches: number
  btnNames: Record<MouseButtonId, { short: string; full: string }>
}

function MouseSilhouetteSvg({
  pressed,
  stats,
  scrollDir,
  scrollGlitches,
  btnNames,
}: MouseSilhouetteProps) {
  const fillFor = (id: MouseButtonId) => {
    if (pressed[id]) return 'var(--pt-accent)'
    if (stats[id].faults > 0) return 'var(--pt-diff-del-bg)'
    if (stats[id].clicks > 0) return 'var(--pt-diff-add-bg)'
    return 'var(--pt-surface-elevated)'
  }

  const strokeFor = (id: MouseButtonId) => {
    if (pressed[id]) return 'var(--pt-accent)'
    if (stats[id].faults > 0) return 'var(--pt-danger)'
    if (stats[id].clicks > 0) return 'var(--pt-success)'
    return 'var(--pt-border)'
  }

  const textFor = (id: MouseButtonId) => {
    if (pressed[id]) return 'var(--pt-accent-ink)'
    if (stats[id].faults > 0) return 'var(--pt-danger)'
    return 'var(--pt-ink)'
  }

  return (
    <svg
      viewBox="0 0 210 280"
      className="h-[clamp(170px,calc(100svh-29rem),236px)] w-auto select-none"
      role="img"
      aria-label="Interactive mouse button diagram"
    >
      {/* Cable stem */}
      <path
        d="M105 4 C105 16 105 20 105 28"
        fill="none"
        stroke="var(--pt-border)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Mouse palm / lower shell */}
      <path
        d="M46 122 L164 122 L164 188 C164 234 138 264 105 264 C72 264 46 234 46 188 Z"
        fill="var(--pt-surface-alt)"
        stroke="var(--pt-border)"
        strokeWidth="2"
      />

      {/* Left Mouse Button (LMB = 0) */}
      <path
        d="M46 118 L46 82 C46 46 70 28 102 28 L102 60 C95 62 92 68 92 76 L92 104 C92 112 95 116 102 118 Z"
        fill={fillFor(0)}
        stroke={strokeFor(0)}
        strokeWidth={pressed[0] || stats[0].faults > 0 ? 2.5 : 2}
      />
      <text
        x="72"
        y="80"
        textAnchor="middle"
        fill={textFor(0)}
        className="pt-mono text-xs font-bold"
      >
        {btnNames[0].short}
      </text>
      {stats[0].faults > 0 && (
        <circle cx="62" cy="52" r="5" fill="var(--pt-danger)" />
      )}

      {/* Right Mouse Button (RMB = 2) */}
      <path
        d="M164 118 L164 82 C164 46 140 28 108 28 L108 60 C115 62 118 68 118 76 L118 104 C118 112 115 116 108 118 Z"
        fill={fillFor(2)}
        stroke={strokeFor(2)}
        strokeWidth={pressed[2] || stats[2].faults > 0 ? 2.5 : 2}
      />
      <text
        x="138"
        y="80"
        textAnchor="middle"
        fill={textFor(2)}
        className="pt-mono text-xs font-bold"
      >
        {btnNames[2].short}
      </text>
      {stats[2].faults > 0 && (
        <circle cx="148" cy="52" r="5" fill="var(--pt-danger)" />
      )}

      {/* Middle Mouse / Scroll Wheel (MMB = 1) */}
      <rect
        x="96"
        y="62"
        width="18"
        height="48"
        rx="8"
        fill={fillFor(1)}
        stroke={scrollGlitches > 0 ? 'var(--pt-danger)' : strokeFor(1)}
        strokeWidth={pressed[1] || stats[1].faults > 0 || scrollGlitches > 0 ? 2.5 : 2}
      />
      {/* Scroll wheel ridges */}
      <line
        x1="100"
        y1="74"
        x2="110"
        y2="74"
        stroke={pressed[1] ? 'var(--pt-accent-ink)' : 'var(--pt-ink-muted)'}
        strokeWidth="1.5"
      />
      <line
        x1="100"
        y1="86"
        x2="110"
        y2="86"
        stroke={pressed[1] ? 'var(--pt-accent-ink)' : 'var(--pt-ink-muted)'}
        strokeWidth="1.5"
      />
      <line
        x1="100"
        y1="98"
        x2="110"
        y2="98"
        stroke={pressed[1] ? 'var(--pt-accent-ink)' : 'var(--pt-ink-muted)'}
        strokeWidth="1.5"
      />
      {/* Scroll directional chevron hints */}
      <path
        d="M101 55 L105 50 L109 55"
        fill="none"
        stroke={scrollDir === 'up' ? 'var(--pt-accent)' : 'var(--pt-ink-muted)'}
        strokeWidth={scrollDir === 'up' ? '2.5' : '1.4'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M101 116 L105 121 L109 116"
        fill="none"
        stroke={scrollDir === 'down' ? 'var(--pt-accent)' : 'var(--pt-ink-muted)'}
        strokeWidth={scrollDir === 'down' ? '2.5' : '1.4'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Side Forward Button (X2 = 4) */}
      <rect
        x="30"
        y="112"
        width="14"
        height="32"
        rx="4"
        fill={fillFor(4)}
        stroke={strokeFor(4)}
        strokeWidth={pressed[4] || stats[4].faults > 0 ? 2.2 : 1.8}
      />
      <text
        x="15"
        y="132"
        textAnchor="middle"
        fill={stats[4].faults > 0 ? 'var(--pt-danger)' : 'var(--pt-ink-muted)'}
        className="pt-mono text-[0.75rem] font-bold"
      >
        X2
      </text>

      {/* Side Back Button (X1 = 3) */}
      <rect
        x="30"
        y="150"
        width="14"
        height="32"
        rx="4"
        fill={fillFor(3)}
        stroke={strokeFor(3)}
        strokeWidth={pressed[3] || stats[3].faults > 0 ? 2.2 : 1.8}
      />
      <text
        x="15"
        y="170"
        textAnchor="middle"
        fill={stats[3].faults > 0 ? 'var(--pt-danger)' : 'var(--pt-ink-muted)'}
        className="pt-mono text-[0.75rem] font-bold"
      >
        X1
      </text>

      {/* Center telemetry badge on palm */}
      <rect
        x="79"
        y="178"
        width="52"
        height="22"
        rx="4"
        fill="var(--pt-surface)"
        stroke="var(--pt-border-subtle)"
        strokeWidth="1.2"
      />
      <text
        x="105"
        y="193"
        textAnchor="middle"
        fill="var(--pt-ink-muted)"
        className="pt-mono text-[0.75rem] font-semibold tracking-wider"
      >
        MMB · 5B
      </text>
    </svg>
  )
}

export function MousePollingDoubleclickTestTool() {
  const copy = useLocalizedCopy(COPY)

  // --- Active Station & Settings Drawer ---
  const [station, setStation] = useState<StationId>('polling')
  const [settingsOpen, setSettingsOpen] = useState(false)

  // --- Polling Rate State ---
  const [isPaused, setIsPaused] = useState(false)
  const [useCoalesced, setUseCoalesced] = useState(true)
  const [coalescedSupported, setCoalescedSupported] = useState<boolean | null>(null)
  const [polling, setPolling] = useState<PollingUiSnapshot>(createInitialPollingSnapshot)

  // --- Chatter Detector State ---
  const [thresholdMs, setThresholdMs] = useState(80)
  const [thresholdInput, setThresholdInput] = useState('80')
  const [rawButtonStats, setRawButtonStats] = useState<Record<MouseButtonId, RawButtonStat>>(
    createInitialRawButtonStats,
  )
  const [pressedButtons, setPressedButtons] = useState<Record<MouseButtonId, boolean>>({
    0: false,
    2: false,
    1: false,
    3: false,
    4: false,
  })
  const [clickLogs, setClickLogs] = useState<ClickLogEntry[]>([])

  // Dynamically derive per-button fault counts from recorded intervals and live thresholdMs
  const buttonStats = useMemo<Record<MouseButtonId, ButtonStat>>(() => {
    const result = {} as Record<MouseButtonId, ButtonStat>
    for (const id of BUTTON_ORDER) {
      const raw = rawButtonStats[id]
      let faults = 0
      for (let i = 0; i < raw.intervals.length; i += 1) {
        if (raw.intervals[i] < thresholdMs) faults += 1
      }
      result[id] = {
        id: raw.id,
        clicks: raw.clicks,
        faults,
        minIntervalMs: raw.minIntervalMs,
        lastIntervalMs: raw.lastIntervalMs,
        lastHoldMs: raw.lastHoldMs,
      }
    }
    return result
  }, [rawButtonStats, thresholdMs])

  const commitThresholdInput = useCallback(
    (raw: string) => {
      const trimmed = raw.trim()
      if (trimmed === '') {
        setThresholdInput(String(thresholdMs))
        return
      }
      const parsed = Number(trimmed)
      if (!Number.isFinite(parsed)) {
        setThresholdInput(String(thresholdMs))
        return
      }
      const clamped = Math.max(40, Math.min(150, Math.round(parsed)))
      setThresholdMs(clamped)
      setThresholdInput(String(clamped))
    },
    [thresholdMs],
  )

  // --- Scroll Encoder State ---
  const [scrollState, setScrollState] = useState<ScrollUiState>(createInitialScrollState)

  // --- Export State ---
  const [exportFormat, setExportFormat] = useState<ExportFormat>('markdown')

  // --- High-frequency Mutable Refs (Zero React re-renders per pointer/wheel event) ---
  const padRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scrollZoneRef = useRef<HTMLDivElement | null>(null)

  const isPausedRef = useRef(false)
  const useCoalescedRef = useRef(true)

  useEffect(() => {
    isPausedRef.current = isPaused
  }, [isPaused])

  useEffect(() => {
    useCoalescedRef.current = useCoalesced
  }, [useCoalesced])

  // Pointer sampling buffers
  const sampleTsRef = useRef<number[]>([])
  const activeIntervalsRef = useRef<Array<{ ts: number; dt: number }>>([])
  const recentIntervalsRef = useRef<number[]>([])
  const lastSampleTsRef = useRef<number | null>(null)
  const totalSamplesRef = useRef(0)
  const peakHzRef = useRef(0)
  const lastAvgHzRef = useRef(0)
  const lastAvgIntervalRef = useRef<number | null>(null)
  const lastJitterRef = useRef<number | null>(null)
  const lastStabilityRef = useRef<number | null>(null)
  const lastBucketsRef = useRef<[number, number, number, number, number, number]>([
    ...EMPTY_BUCKETS,
  ] as [number, number, number, number, number, number])
  const waveformHistoryRef = useRef<number[]>(new Array<number>(160).fill(0))
  const pointerPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  })
  const reticleRef = useRef<HTMLDivElement | null>(null)
  const coalescedDetectedRef = useRef<boolean | null>(null)

  // Button timing refs
  const lastDownTsRef = useRef<Record<MouseButtonId, number | null>>({
    0: null,
    2: null,
    1: null,
    3: null,
    4: null,
  })
  const activeDownLogIdRef = useRef<Record<MouseButtonId, number | null>>({
    0: null,
    2: null,
    1: null,
    3: null,
    4: null,
  })
  const clickLogIdRef = useRef(1)

  // Scroll encoder state machine refs
  const scrollMachineRef = useRef<{
    dominantDir: 'up' | 'down' | null
    dominantStreak: number
    lastDominantTs: number
    lastTickTs: number
    justBounced: boolean
    tickId: number
  }>({
    dominantDir: null,
    dominantStreak: 0,
    lastDominantTs: 0,
    lastTickTs: 0,
    justBounced: false,
    tickId: 1,
  })

  // Detect getCoalescedEvents feature support on client mount (SSR-safe)
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof PointerEvent !== 'undefined') {
      const supported = typeof PointerEvent.prototype.getCoalescedEvents === 'function'
      coalescedDetectedRef.current = supported
      setCoalescedSupported(supported)
    } else {
      coalescedDetectedRef.current = false
      setCoalescedSupported(false)
    }
  }, [])

  // --- Polling Reset ---
  const resetPolling = useCallback(() => {
    sampleTsRef.current = []
    activeIntervalsRef.current = []
    recentIntervalsRef.current = []
    lastSampleTsRef.current = null
    totalSamplesRef.current = 0
    peakHzRef.current = 0
    lastAvgHzRef.current = 0
    lastAvgIntervalRef.current = null
    lastJitterRef.current = null
    lastStabilityRef.current = null
    lastBucketsRef.current = [...EMPTY_BUCKETS] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ]
    waveformHistoryRef.current = new Array<number>(160).fill(0)
    setPolling(createInitialPollingSnapshot())
  }, [])

  // --- Chatter Reset ---
  const resetChatter = useCallback(() => {
    lastDownTsRef.current = { 0: null, 2: null, 1: null, 3: null, 4: null }
    activeDownLogIdRef.current = { 0: null, 2: null, 1: null, 3: null, 4: null }
    setRawButtonStats(createInitialRawButtonStats())
    setPressedButtons({ 0: false, 2: false, 1: false, 3: false, 4: false })
    setClickLogs([])
  }, [])

  // --- Scroll Reset ---
  const resetScroll = useCallback(() => {
    scrollMachineRef.current = {
      dominantDir: null,
      dominantStreak: 0,
      lastDominantTs: 0,
      lastTickTs: 0,
      justBounced: false,
      tickId: 1,
    }
    setScrollState(createInitialScrollState())
  }, [])

  const resetAll = useCallback(() => {
    resetPolling()
    resetChatter()
    resetScroll()
  }, [resetPolling, resetChatter, resetScroll])

  // --- Native high-frequency PointerEvent listener for Tracking Pad ---
  useEffect(() => {
    if (station !== 'polling') return
    const pad = padRef.current
    if (!pad) return

    const handlePointerMove = (e: PointerEvent) => {
      const rect = pad.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
        pointerPosRef.current = { x: nx, y: ny, active: true }
        if (reticleRef.current) {
          reticleRef.current.style.opacity = '1'
          reticleRef.current.style.transform = `translate3d(${(nx * rect.width).toFixed(1)}px, ${(ny * rect.height).toFixed(1)}px, 0)`
        }
      }

      if (isPausedRef.current) return

      let events: PointerEvent[] = [e]
      if (useCoalescedRef.current && typeof e.getCoalescedEvents === 'function') {
        const coalesced = e.getCoalescedEvents()
        if (coalesced && coalesced.length > 0) {
          events = coalesced
        }
      }

      const tsBuf = sampleTsRef.current
      const intBuf = activeIntervalsRef.current
      const recentBuf = recentIntervalsRef.current
      let prevTs = lastSampleTsRef.current

      const perfNow = performance.now()
      for (let i = 0; i < events.length; i += 1) {
        const rawTs = events[i].timeStamp
        const ts =
          Number.isFinite(rawTs) && Math.abs(rawTs - perfNow) < 60000
            ? rawTs
            : perfNow
        // Guard against out-of-order timestamps
        if (prevTs !== null && ts < prevTs) continue

        tsBuf.push(ts)
        totalSamplesRef.current += 1

        if (prevTs !== null) {
          const dt = ts - prevTs
          // Active motion intervals up to 60ms (covers ~17Hz to 20,000Hz)
          if (dt >= 0 && dt <= 60) {
            intBuf.push({ ts, dt })
            recentBuf.push(dt)
          }
        }
        prevTs = ts
      }

      lastSampleTsRef.current = prevTs

      // Cap recent buffer at 400 intervals for stability histogram
      if (recentBuf.length > 400) {
        recentBuf.splice(0, recentBuf.length - 400)
      }
      // Hard cap timestamp arrays to prevent unbounded memory on 8000Hz mice
      if (tsBuf.length > 12000) {
        tsBuf.splice(0, tsBuf.length - 10000)
      }
      if (intBuf.length > 12000) {
        intBuf.splice(0, intBuf.length - 10000)
      }
    }

    const handlePointerLeave = () => {
      pointerPosRef.current.active = false
      if (reticleRef.current) {
        reticleRef.current.style.opacity = '0'
      }
    }

    pad.addEventListener('pointermove', handlePointerMove, { passive: true })
    pad.addEventListener('pointerleave', handlePointerLeave, { passive: true })

    return () => {
      pad.removeEventListener('pointermove', handlePointerMove)
      pad.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [station])

  // --- 60fps Canvas Oscilloscope + Throttled (~15Hz) UI Telemetry Flush ---
  useEffect(() => {
    if (station !== 'polling') return
    const canvas = canvasRef.current
    if (!canvas) return

    const WAVEFORM_POINTS = 160
    const WAVEFORM_WINDOW_MS = 2600
    const WAVEFORM_STEP_MS = WAVEFORM_WINDOW_MS / (WAVEFORM_POINTS - 1)
    let rafId = 0
    let isDisposed = false
    let isVisible = !document.hidden
    let lastCurrentHz = 0
    let lastUiFlush = 0
    let lastWaveformTick = 0
    let waveformAccumulator = 0
    let canvasWidth = canvas.clientWidth || 600
    let canvasHeight = canvas.clientHeight || 180
    let paintOscilloscope: ((hz: number) => void) | null = null

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvasWidth = Math.max(240, canvas.clientWidth || 600)
      canvasHeight = Math.max(150, canvas.clientHeight || 180)
      const targetW = Math.round(canvasWidth * dpr)
      const targetH = Math.round(canvasHeight * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
        paintOscilloscope?.(lastCurrentHz)
      }
    }

    resizeCanvas()
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeCanvas) : null
    resizeObserver?.observe(canvas)
    const stopDprObserver = observeDevicePixelRatio(resizeCanvas)

    const drawOscilloscope = (currentHz: number) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = canvas.width / Math.max(1, canvasWidth)
      ctx.save()
      ctx.scale(dpr, dpr)

      const styles = getComputedStyle(canvas)
      const bgSurface = styles.getPropertyValue('--pt-surface-elevated').trim() || '#1a1a1a'
      const borderSubtle =
        styles.getPropertyValue('--pt-border-subtle').trim() || 'rgba(128,128,128,0.22)'
      const inkMuted = styles.getPropertyValue('--pt-ink-muted').trim() || '#888888'
      const accent = styles.getPropertyValue('--pt-accent').trim() || '#e0245e'
      const accent2 = styles.getPropertyValue('--pt-accent-2').trim() || '#244078'
      const monoFont = styles.getPropertyValue('--pt-font-mono').trim() || 'monospace'

      const w = canvasWidth
      const h = canvasHeight
      const padLeft = 46
      const padRight = 14
      const padTop = 14
      const padBottom = 22
      const plotW = Math.max(10, w - padLeft - padRight)
      const plotH = Math.max(10, h - padTop - padBottom)

      // Clear background
      ctx.fillStyle = bgSurface
      ctx.fillRect(0, 0, w, h)

      const history = waveformHistoryRef.current
      let maxInView = Math.max(peakHzRef.current, currentHz)
      for (let i = 0; i < history.length; i += 1) {
        if (history[i] > maxInView) maxInView = history[i]
      }
      const ceiling = chooseChartCeiling(maxInView)

      // Grid horizontal reference lines
      const gridSteps =
        ceiling === 250
          ? [0, 125, 250]
          : ceiling === 500
            ? [0, 125, 250, 500]
            : ceiling === 1000
              ? [0, 250, 500, 1000]
              : ceiling === 2000
                ? [0, 500, 1000, 2000]
                : ceiling === 4000
                  ? [0, 1000, 2000, 4000]
                  : [0, 2000, 4000, 8000]

      ctx.font = `600 10px ${monoFont}`
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'

      for (const hzVal of gridSteps) {
        const y = padTop + plotH - (hzVal / ceiling) * plotH
        ctx.strokeStyle = borderSubtle
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(padLeft, y)
        ctx.lineTo(w - padRight, y)
        ctx.stroke()

        ctx.fillStyle = inkMuted
        ctx.fillText(hzVal >= 1000 ? `${hzVal / 1000}k` : String(hzVal), padLeft - 6, y)
      }

      // Vertical time-grid ticks
      const vCols = 4
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      for (let c = 0; c <= vCols; c += 1) {
        const x = padLeft + (c / vCols) * plotW
        ctx.strokeStyle = borderSubtle
        ctx.lineWidth = 0.75
        ctx.beginPath()
        ctx.moveTo(x, padTop)
        ctx.lineTo(x, padTop + plotH)
        ctx.stroke()

        const secsAgo = ((vCols - c) * 0.65).toFixed(1)
        ctx.fillStyle = inkMuted
        ctx.fillText(c === vCols ? 'NOW' : `-${secsAgo}s`, x, padTop + plotH + 6)
      }

      // Peak Hz dashed reference line
      if (peakHzRef.current > 0) {
        const peakY =
          padTop + plotH - (Math.min(peakHzRef.current, ceiling) / ceiling) * plotH
        ctx.save()
        ctx.strokeStyle = accent2
        ctx.lineWidth = 1.2
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(padLeft, peakY)
        ctx.lineTo(w - padRight, peakY)
        ctx.stroke()
        ctx.restore()
      }

      // Live Hz Waveform fill & stroke
      const len = history.length
      if (len >= 2) {
        const stepX = plotW / (len - 1)

        // Area fill
        ctx.beginPath()
        for (let i = 0; i < len; i += 1) {
          const x = padLeft + i * stepX
          const y = padTop + plotH - (Math.min(history[i], ceiling) / ceiling) * plotH
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.lineTo(padLeft + plotW, padTop + plotH)
        ctx.lineTo(padLeft, padTop + plotH)
        ctx.closePath()

        const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH)
        grad.addColorStop(0, accent)
        grad.addColorStop(1, 'transparent')
        ctx.save()
        ctx.globalAlpha = 0.22
        ctx.fillStyle = grad
        ctx.fill()
        ctx.restore()

        // Crisp waveform stroke
        ctx.beginPath()
        for (let i = 0; i < len; i += 1) {
          const x = padLeft + i * stepX
          const y = padTop + plotH - (Math.min(history[i], ceiling) / ceiling) * plotH
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = accent
        ctx.lineWidth = 2
        ctx.lineJoin = 'round'
        ctx.stroke()

        // Live trailing dot
        const lastVal = history[len - 1]
        const dotX = padLeft + plotW
        const dotY = padTop + plotH - (Math.min(lastVal, ceiling) / ceiling) * plotH
        ctx.beginPath()
        ctx.arc(dotX, dotY, 3.5, 0, Math.PI * 2)
        ctx.fillStyle = accent
        ctx.fill()
      }

      ctx.restore()
    }

    paintOscilloscope = drawOscilloscope

    const tick = (rafNow: number) => {
      if (isDisposed || !isVisible) {
        rafId = 0
        return
      }
      // Prune timestamps older than 1100ms
      const tsBuf = sampleTsRef.current
      const intBuf = activeIntervalsRef.current
      const now = performance.now()

      const cutoff1s = now - 1050
      while (tsBuf.length > 0 && tsBuf[0] < cutoff1s) {
        tsBuf.shift()
      }
      while (intBuf.length > 0 && intBuf[0].ts < cutoff1s) {
        intBuf.shift()
      }

      // Compute Current Hz over recent 220ms window
      let currentHz = 0
      let isMoving = false
      const shortCutoff = now - 220
      let firstShortIdx = -1
      for (let i = tsBuf.length - 1; i >= 0; i -= 1) {
        if (tsBuf[i] >= shortCutoff) {
          firstShortIdx = i
        } else {
          break
        }
      }

      if (firstShortIdx !== -1) {
        const countShort = tsBuf.length - firstShortIdx
        const lastTs = tsBuf[tsBuf.length - 1]
        const firstTs = tsBuf[firstShortIdx]
        const span = lastTs - firstTs

        if (now - lastTs <= 260) {
          isMoving = true
          if (countShort >= 3 && span >= 12) {
            currentHz = Math.round(((countShort - 1) / span) * 1000)
          }
          // Update peak only on sustained bursts (>= 6 samples & >= 50ms)
          if (countShort >= 6 && span >= 50 && currentHz > peakHzRef.current) {
            peakHzRef.current = currentHz
          }
        }
      }

      // Compute Rolling 1s Active Average Hz & Jitter
      if (intBuf.length >= 4) {
        let sumDt = 0
        for (let i = 0; i < intBuf.length; i += 1) {
          sumDt += intBuf[i].dt
        }
        if (sumDt >= 25) {
          const meanDt = sumDt / intBuf.length
          const rollingAvgHz = Math.round((intBuf.length / sumDt) * 1000)
          let sumSq = 0
          for (let i = 0; i < intBuf.length; i += 1) {
            const diff = intBuf[i].dt - meanDt
            sumSq += diff * diff
          }
          const stdDev = Math.sqrt(sumSq / intBuf.length)

          lastAvgHzRef.current = rollingAvgHz
          lastAvgIntervalRef.current = meanDt
          lastJitterRef.current = stdDev
        }
      }

      // Compute Stability Distribution Buckets from recent intervals
      const recentBuf = recentIntervalsRef.current
      if (recentBuf.length >= 4) {
        const b: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]
        let sum = 0
        for (let i = 0; i < recentBuf.length; i += 1) {
          const dt = recentBuf[i]
          sum += dt
          if (dt <= 0.5) b[0] += 1
          else if (dt <= 1.5) b[1] += 1
          else if (dt <= 3.0) b[2] += 1
          else if (dt <= 6.0) b[3] += 1
          else if (dt <= 12.0) b[4] += 1
          else b[5] += 1
        }
        const mean = sum / recentBuf.length
        let sq = 0
        for (let i = 0; i < recentBuf.length; i += 1) {
          const d = recentBuf[i] - mean
          sq += d * d
        }
        const sd = Math.sqrt(sq / recentBuf.length)
        const cv = mean > 0.05 ? sd / mean : 0
        const score = Math.max(0, Math.min(100, Math.round((1 - Math.min(cv, 1)) * 100)))
        lastBucketsRef.current = b
        lastStabilityRef.current = score
      }

      // Push waveform sample at a fixed time step so the 160-point buffer always spans 2.6s
      if (isPausedRef.current) {
        lastWaveformTick = rafNow
        waveformAccumulator = 0
      } else if (lastWaveformTick === 0) {
        lastWaveformTick = rafNow
      } else {
        const elapsed = Math.min(Math.max(0, rafNow - lastWaveformTick), WAVEFORM_WINDOW_MS)
        lastWaveformTick = rafNow
        waveformAccumulator += elapsed
        if (waveformAccumulator >= WAVEFORM_STEP_MS) {
          const hist = waveformHistoryRef.current
          const steps = Math.floor(waveformAccumulator / WAVEFORM_STEP_MS)
          waveformAccumulator -= steps * WAVEFORM_STEP_MS
          for (let s = 0; s < steps; s += 1) {
            hist.push(currentHz)
            if (hist.length > WAVEFORM_POINTS) hist.shift()
          }
        }
      }

      lastCurrentHz = currentHz
      drawOscilloscope(currentHz)

      // Flush React UI readouts at ~15fps to avoid excess re-renders
      if (rafNow - lastUiFlush >= 66) {
        lastUiFlush = rafNow
        setPolling({
          currentHz,
          peakHz: peakHzRef.current,
          avgHz: lastAvgHzRef.current,
          avgIntervalMs: lastAvgIntervalRef.current,
          jitterMs: lastJitterRef.current,
          totalSamples: totalSamplesRef.current,
          stabilityScore: lastStabilityRef.current,
          buckets: [...lastBucketsRef.current] as [
            number,
            number,
            number,
            number,
            number,
            number,
          ],
          isMoving,
        })
      }

      if (!isDisposed && isVisible) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const stopVisibilityObserver = observeElementVisibility(
      canvas,
      (visible) => {
        isVisible = visible
        if (!visible) {
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
          lastWaveformTick = 0
          waveformAccumulator = 0
        } else if (!isDisposed && rafId === 0) {
          rafId = window.requestAnimationFrame(tick)
        }
      },
    )

    if (isVisible) {
      rafId = window.requestAnimationFrame(tick)
    }

    return () => {
      isDisposed = true
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      stopVisibilityObserver()
      stopDprObserver()
      resizeObserver?.disconnect()
    }
  }, [station])

  // --- Micro-Switch Double-Click Global Release Listener (handles drag-out release) ---
  useEffect(() => {
    const handleWindowMouseUp = (e: MouseEvent) => {
      if (!isSupportedButton(e.button)) return
      const btn = e.button
      const downTs = lastDownTsRef.current[btn]
      const activeLogId = activeDownLogIdRef.current[btn]

      if (activeLogId === null) return

      const holdMs = downTs !== null ? Math.max(0, performance.now() - downTs) : null
      activeDownLogIdRef.current[btn] = null

      setPressedButtons((prev) => (prev[btn] ? { ...prev, [btn]: false } : prev))

      if (holdMs !== null) {
        setRawButtonStats((prev) => ({
          ...prev,
          [btn]: {
            ...prev[btn],
            lastHoldMs: holdMs,
          },
        }))

        setClickLogs((prev) =>
          prev.map((item) => (item.id === activeLogId ? { ...item, holdMs } : item)),
        )
      }
    }

    window.addEventListener('mouseup', handleWindowMouseUp)
    return () => {
      window.removeEventListener('mouseup', handleWindowMouseUp)
    }
  }, [])

  const handleArenaMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    const rawBtn = e.button
    if (!isSupportedButton(rawBtn)) return
    const btn: MouseButtonId = rawBtn
    const now = performance.now()
    const prevDown = lastDownTsRef.current[btn]
    const intervalMs = prevDown !== null ? now - prevDown : null
    const logId = clickLogIdRef.current++

    lastDownTsRef.current[btn] = now
    activeDownLogIdRef.current[btn] = logId

    setPressedButtons((prev) => ({ ...prev, [btn]: true }))
    setRawButtonStats((prev) => {
      const cur = prev[btn]
      const nextMin =
        intervalMs === null
          ? cur.minIntervalMs
          : cur.minIntervalMs === null
            ? intervalMs
            : Math.min(cur.minIntervalMs, intervalMs)

      return {
        ...prev,
        [btn]: {
          ...cur,
          clicks: cur.clicks + 1,
          intervals: intervalMs !== null ? [...cur.intervals, intervalMs] : cur.intervals,
          minIntervalMs: nextMin,
          lastIntervalMs: intervalMs,
        },
      }
    })

    const entry: ClickLogEntry = {
      id: logId,
      btn,
      intervalMs,
      holdMs: null,
      timeLabel: formatTimeStamp(),
    }
    setClickLogs((prev) => [entry, ...prev].slice(0, 80))
  }, [])

  const handleArenaBlockEvent = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
  }, [])

  // --- Native non-passive wheel listener for Scroll Encoder Glitch Tester ---
  useEffect(() => {
    if (station !== 'scroll') return
    const zone = scrollZoneRef.current
    if (!zone) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.deltaY === 0) return

      const dir: 'up' | 'down' = e.deltaY < 0 ? 'up' : 'down'
      const now = performance.now()
      const m = scrollMachineRef.current
      const gapFromLast = m.lastTickTs > 0 ? now - m.lastTickTs : null

      let isGlitch = false

      if (m.dominantDir === null || now - m.lastTickTs > 350) {
        m.dominantDir = dir
        m.dominantStreak = 1
        m.lastDominantTs = now
        m.justBounced = false
      } else if (dir === m.dominantDir) {
        m.dominantStreak += 1
        m.lastDominantTs = now
        m.justBounced = false
      } else {
        // Opposite direction tick arrived during an active scroll gesture
        if (!m.justBounced && m.dominantStreak >= 2 && now - m.lastDominantTs <= 120) {
          isGlitch = true
          m.justBounced = true
        } else {
          // Legitimate direction change
          m.dominantDir = dir
          m.dominantStreak = 1
          m.lastDominantTs = now
          m.justBounced = false
        }
      }

      m.lastTickTs = now
      const tickId = m.tickId++

      setScrollState((prev) => ({
        upTicks: prev.upTicks + (dir === 'up' ? 1 : 0),
        downTicks: prev.downTicks + (dir === 'down' ? 1 : 0),
        totalTicks: prev.totalTicks + 1,
        glitches: prev.glitches + (isGlitch ? 1 : 0),
        lastDir: dir,
        lastGlitchGapMs: isGlitch && gapFromLast !== null ? gapFromLast : prev.lastGlitchGapMs,
        wheelOffset: prev.wheelOffset + (dir === 'up' ? -14 : 14),
        history: [
          ...prev.history,
          { id: tickId, dir, glitch: isGlitch, gapMs: gapFromLast },
        ].slice(-36),
      }))
    }

    zone.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      zone.removeEventListener('wheel', handleWheel)
    }
  }, [station])

  // --- Derived Diagnostics & Summary Report ---
  const tierKey = classifyPollingTier(Math.max(polling.peakHz, polling.avgHz))
  const tierBadgeTone =
    tierKey === 'idle'
      ? 'neutral'
      : tierKey === '8000' || tierKey === '4000' || tierKey === '2000'
        ? 'accent'
        : tierKey === '1000' || tierKey === '500'
          ? 'success'
          : 'accent2'

  const totalClicks = useMemo(
    () => BUTTON_ORDER.reduce<number>((acc, id) => acc + buttonStats[id].clicks, 0),
    [buttonStats],
  )
  const totalChatterFaults = useMemo(
    () => BUTTON_ORDER.reduce<number>((acc, id) => acc + buttonStats[id].faults, 0),
    [buttonStats],
  )

  const overallVerdict = useMemo(() => {
    const hasAnyData = polling.totalSamples > 0 || totalClicks > 0 || scrollState.totalTicks > 0
    if (!hasAnyData) return 'untested' as const
    const anyFaultBtn = BUTTON_ORDER.some((id) => getButtonHealth(buttonStats[id]) === 'fault')
    if (anyFaultBtn || scrollState.glitches >= 2) return 'fault' as const
    if (totalChatterFaults > 0 || scrollState.glitches === 1) return 'suspect' as const
    return 'pass' as const
  }, [polling.totalSamples, totalClicks, scrollState.totalTicks, scrollState.glitches, buttonStats, totalChatterFaults])

  const reportText = useMemo(() => {
    const reportObj = {
      tool: 'PaneTool Mouse Polling Rate & Double-Click Test (E-31)',
      verdict: overallVerdict.toUpperCase(),
      pollingRate: {
        estimatedTier: copy.tiers[tierKey],
        coalescedEventsEnabled: useCoalesced,
        coalescedEventsSupported: coalescedSupported ?? false,
        peakHz: polling.peakHz,
        rolling1sAvgHz: polling.avgHz,
        avgIntervalMs:
          polling.avgIntervalMs !== null ? Number(polling.avgIntervalMs.toFixed(3)) : null,
        jitterSigmaMs: polling.jitterMs !== null ? Number(polling.jitterMs.toFixed(3)) : null,
        stabilityScorePct: polling.stabilityScore,
        totalSamples: polling.totalSamples,
      },
      microSwitchChatter: {
        thresholdMs,
        totalClicks,
        totalFaults: totalChatterFaults,
        buttons: BUTTON_ORDER.map((id) => {
          const s = buttonStats[id]
          return {
            button: copy.btnNames[id].short,
            label: copy.btnNames[id].full,
            clicks: s.clicks,
            faults: s.faults,
            minIntervalMs: s.minIntervalMs !== null ? Number(s.minIntervalMs.toFixed(2)) : null,
            lastIntervalMs:
              s.lastIntervalMs !== null ? Number(s.lastIntervalMs.toFixed(2)) : null,
            lastHoldMs: s.lastHoldMs !== null ? Number(s.lastHoldMs.toFixed(2)) : null,
            status: getButtonHealth(s).toUpperCase(),
          }
        }),
      },
      scrollWheelEncoder: {
        upTicks: scrollState.upTicks,
        downTicks: scrollState.downTicks,
        totalTicks: scrollState.totalTicks,
        reverseBounceGlitches: scrollState.glitches,
        status:
          scrollState.totalTicks === 0
            ? 'IDLE'
            : scrollState.glitches > 0
              ? 'GLITCH_DETECTED'
              : 'PASS',
      },
    }

    if (exportFormat === 'json') {
      return JSON.stringify(reportObj, null, 2)
    }

    const buttonRows = reportObj.microSwitchChatter.buttons
      .map(
        (b) =>
          `| ${b.button} (${b.label}) | ${b.clicks} | ${b.faults} | ${b.minIntervalMs !== null ? `${b.minIntervalMs} ms` : '—'} | ${b.lastHoldMs !== null ? `${b.lastHoldMs} ms` : '—'} | ${b.status} |`,
      )
      .join('\n')

    return [
      `# Mouse Hardware Diagnostic Report`,
      ``,
      `- **Overall Verdict**: ${reportObj.verdict}`,
      `- **Coalesced Events**: ${useCoalesced ? 'Enabled' : 'Disabled'} (${coalescedSupported ? 'Browser Supported' : 'Fallback Mode'})`,
      ``,
      `## 1. Polling Rate & Stability`,
      `- **Estimated Tier**: ${reportObj.pollingRate.estimatedTier}`,
      `- **Peak Polling Rate**: ${polling.peakHz} Hz`,
      `- **Rolling 1s Average**: ${polling.avgHz} Hz`,
      `- **Avg Frame Interval**: ${formatMs(polling.avgIntervalMs)}`,
      `- **Jitter (σ)**: ${formatMs(polling.jitterMs)}`,
      `- **Consistency Score**: ${polling.stabilityScore !== null ? `${polling.stabilityScore}%` : '—'}`,
      `- **Total Samples Captured**: ${polling.totalSamples}`,
      ``,
      `## 2. Micro-Switch Double-Click (Chatter) Audit`,
      `- **Fault Threshold**: < ${thresholdMs} ms`,
      `- **Total Clicks / Faults**: ${totalClicks} / ${totalChatterFaults}`,
      ``,
      `| Button | Clicks | Faults | Min Gap | Last Hold | Status |`,
      `| --- | ---: | ---: | ---: | ---: | --- |`,
      buttonRows,
      ``,
      `## 3. Scroll Wheel Encoder Integrity`,
      `- **Up / Down / Total Ticks**: ${scrollState.upTicks} / ${scrollState.downTicks} / ${scrollState.totalTicks}`,
      `- **Reverse-Bounce Glitches (<120ms)**: ${scrollState.glitches}`,
      `- **Encoder Status**: ${reportObj.scrollWheelEncoder.status}`,
    ].join('\n')
  }, [
    overallVerdict,
    copy,
    tierKey,
    useCoalesced,
    coalescedSupported,
    polling,
    thresholdMs,
    totalClicks,
    totalChatterFaults,
    buttonStats,
    scrollState,
    exportFormat,
  ])

  const handleDownloadReport = useCallback(() => {
    if (typeof window === 'undefined') return
    const ext = exportFormat === 'json' ? 'json' : 'md'
    const mime = exportFormat === 'json' ? 'application/json' : 'text/markdown;charset=utf-8'
    downloadText(reportText, `mouse-diagnostic-report.${ext}`, mime, { brand: true })
  }, [exportFormat, reportText])

  const totalBucketCount = polling.buckets.reduce((s, n) => s + n, 0)

  const bucketColors = [
    'var(--pt-accent)',
    'var(--pt-success)',
    'var(--pt-accent-2)',
    'var(--pt-warning)',
    'var(--pt-ink-muted)',
    'var(--pt-danger)',
  ]

  const resetActiveStation = () => {
    if (station === 'polling') resetPolling()
    else if (station === 'chatter') resetChatter()
    else resetScroll()
  }

  const activeHint =
    station === 'polling'
      ? copy.padSubHint
      : station === 'chatter'
        ? copy.arenaHint
        : copy.scrollZoneHint

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Unified Primary Mouse Hardware Diagnostic Stage */}
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-13rem)] lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Station Mode Switcher */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  [
                    'polling',
                    copy.tabPolling,
                    polling.peakHz > 0 ? `${polling.peakHz}Hz` : null,
                  ],
                  [
                    'chatter',
                    copy.tabChatter,
                    totalChatterFaults > 0
                      ? `${totalChatterFaults}!`
                      : totalClicks > 0
                        ? `${totalClicks}`
                        : null,
                  ],
                  [
                    'scroll',
                    copy.tabScroll,
                    scrollState.glitches > 0
                      ? `${scrollState.glitches}!`
                      : scrollState.totalTicks > 0
                        ? `${scrollState.totalTicks}`
                        : null,
                  ],
                ] as const
              ).map(([id, label, pill]) => {
                const active = station === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStation(id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <span>{label}</span>
                    {pill && (
                      <span
                        className={cn(
                          'pt-mono text-[11px] tabular-nums',
                          active ? 'opacity-80' : 'text-[var(--pt-accent)]',
                        )}
                      >
                        {pill}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Compact Live Telemetry Strip for Active Station */}
            {station === 'polling' && (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={tierBadgeTone}>
                  <Gauge className="h-3 w-3" />
                  {copy.tiers[tierKey]}
                </ToolBadge>
                <span className="pt-mono hidden items-center gap-2.5 text-xs tabular-nums text-[var(--pt-ink-muted)] xl:inline-flex">
                  <span>
                    {copy.statPeakHz}{' '}
                    <strong className="text-[var(--pt-ink)]">{polling.peakHz}Hz</strong>
                  </span>
                  <span>
                    {copy.statAvgHz}{' '}
                    <strong className="text-[var(--pt-ink)]">{polling.avgHz}Hz</strong>
                  </span>
                  <span>{formatMs(polling.avgIntervalMs)}</span>
                  <span>
                    {copy.statJitter} {formatMs(polling.jitterMs)}
                  </span>
                </span>
              </div>
            )}

            {station === 'chatter' && (
              <div className="flex flex-wrap items-center gap-2">
                {totalChatterFaults > 0 ? (
                  <ToolBadge tone="danger">
                    <AlertTriangle className="h-3 w-3" />
                    {totalChatterFaults} {copy.healthLabels.fault}
                  </ToolBadge>
                ) : totalClicks > 0 ? (
                  <ToolBadge tone="success">
                    <CheckCircle2 className="h-3 w-3" />
                    {copy.healthLabels.pass}
                  </ToolBadge>
                ) : (
                  <ToolBadge tone="neutral">{copy.healthLabels.idle}</ToolBadge>
                )}
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  &lt;{thresholdMs}ms
                </span>
              </div>
            )}

            {station === 'scroll' && (
              <div className="flex flex-wrap items-center gap-2">
                {scrollState.totalTicks === 0 ? (
                  <ToolBadge tone="neutral">{copy.scrollDirIdle}</ToolBadge>
                ) : scrollState.glitches > 0 ? (
                  <ToolBadge tone="danger">
                    <AlertTriangle className="h-3 w-3" />
                    {copy.scrollFault}
                  </ToolBadge>
                ) : (
                  <ToolBadge tone="success">
                    <CheckCircle2 className="h-3 w-3" />
                    {copy.scrollPass}
                  </ToolBadge>
                )}
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  ↑{scrollState.upTicks} ↓{scrollState.downTicks}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {station === 'polling' && (
              <ToolButton
                size="sm"
                variant={isPaused ? 'primary' : 'secondary'}
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{isPaused ? copy.startBtn : copy.pauseBtn}</span>
              </ToolButton>
            )}

            <CopyButton value={reportText} label={copy.copyReportBtn} />

            <ToolButton size="sm" variant="ghost" onClick={handleDownloadReport}>
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.downloadReportBtn}</span>
            </ToolButton>

            <ToolButton
              size="sm"
              variant={settingsOpen ? 'secondary' : 'ghost'}
              aria-expanded={settingsOpen}
              aria-label={copy.settingsBtn}
              title={copy.settingsBtn}
              onClick={() => setSettingsOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>

            <ToolButton size="sm" variant="ghost" onClick={resetActiveStation}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Progressive Settings & Report Options Drawer */}
        {settingsOpen && (
          <div className="mb-3 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.settingsTitle}</span>
              <button
                type="button"
                aria-label={copy.settingsBtn}
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <ToolToggle
                  checked={useCoalesced}
                  onChange={(next) => {
                    setUseCoalesced(next)
                    resetPolling()
                  }}
                  label={copy.coalescedLabel}
                />
                <ToolBadge tone={coalescedSupported && useCoalesced ? 'success' : 'neutral'}>
                  <Activity className="h-3 w-3" />
                  {coalescedSupported && useCoalesced
                    ? copy.coalescedSupported
                    : copy.coalescedFallback}
                </ToolBadge>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="pt-label text-[var(--pt-ink-muted)]">{copy.formatLabel}</span>
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                  {(
                    [
                      ['markdown', copy.formatMd],
                      ['json', copy.formatJson],
                    ] as const
                  ).map(([fmt, lbl]) => (
                    <button
                      key={fmt}
                      type="button"
                      aria-pressed={exportFormat === fmt}
                      onClick={() => setExportFormat(fmt)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-0.5 text-xs font-semibold transition-colors',
                        exportFormat === fmt
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <ToolButton size="sm" variant="ghost" onClick={resetAll}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetAllBtn}</span>
                </ToolButton>
              </div>
            </div>
          </div>
        )}

        {/* Centerpiece: Active Hardware Diagnostic Station */}
        <div className="flex flex-col gap-3 lg:my-auto">
          {/* STATION 1: POLLING RATE (HZ) & FRAME-TIME OSCILLOSCOPE */}
          {station === 'polling' && (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              {/* High-Sensitivity Tracking Pad */}
              <div
                ref={padRef}
                className={cn(
                  'relative flex min-h-[210px] cursor-crosshair select-none flex-col items-center justify-center overflow-hidden border p-4 text-center transition-colors lg:col-span-5',
                  isPaused
                    ? 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] opacity-75'
                    : polling.isMoving
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]',
                )}
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  backgroundImage:
                    'radial-gradient(var(--pt-border-subtle) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              >
                <div
                  ref={reticleRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 -mt-3 -ml-3 h-6 w-6 rounded-full border-2 border-[var(--pt-accent)] opacity-0 transition-opacity duration-150"
                  style={{ willChange: 'transform' }}
                />

                <div className="pointer-events-none relative z-10 flex flex-col items-center gap-1.5">
                  <div className="pt-mono text-5xl font-extrabold tracking-tight tabular-nums text-[var(--pt-ink)]">
                    {polling.currentHz}
                    <span className="ml-1 text-base font-semibold text-[var(--pt-ink-muted)]">
                      Hz
                    </span>
                  </div>
                  <p className="max-w-xs text-xs font-semibold text-[var(--pt-ink)]">
                    {isPaused ? copy.padPromptPaused : copy.padPromptActive}
                  </p>
                  <div className="pt-mono mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                    <span>
                      {copy.statPeakHz} {polling.peakHz}Hz
                    </span>
                    <span>
                      {copy.statAvgHz} {polling.avgHz}Hz
                    </span>
                    <span>
                      {copy.statSamples} {polling.totalSamples.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Real-Time Canvas Oscilloscope & Stability Distribution */}
              <div className="flex flex-col gap-3 lg:col-span-7">
                <div
                  className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between border-b border-[var(--pt-border-subtle)] px-3 py-1.5">
                    <span className="pt-label">{copy.oscilloscopeTitle}</span>
                    <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                      {copy.statAvgInterval} {formatMs(polling.avgIntervalMs)} · {copy.statJitter}{' '}
                      {formatMs(polling.jitterMs)}
                    </span>
                  </div>
                  <canvas
                    ref={canvasRef}
                    className="block h-[clamp(156px,calc(100svh-28rem),232px)] w-full"
                    aria-label={copy.oscilloscopeTitle}
                  />
                </div>

                {/* Interval Stability Distribution Bar */}
                <div
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.stabilityTitle}</span>
                    <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink)]">
                      {copy.stabilityScoreLabel}:{' '}
                      {polling.stabilityScore !== null ? `${polling.stabilityScore}%` : '—'}
                    </span>
                  </div>

                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                    {totalBucketCount > 0 ? (
                      polling.buckets.map((count, idx) => {
                        if (count === 0) return null
                        const pct = (count / totalBucketCount) * 100
                        return (
                          <div
                            key={BUCKET_LABELS[idx]}
                            style={{
                              width: `${pct}%`,
                              backgroundColor: bucketColors[idx],
                            }}
                            title={`${BUCKET_LABELS[idx]}: ${pct.toFixed(1)}% (${count})`}
                          />
                        )
                      })
                    ) : (
                      <div className="h-full w-full bg-[var(--pt-border-subtle)] opacity-40" />
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pt-mono text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                    {BUCKET_LABELS.map((label, idx) => {
                      const pct =
                        totalBucketCount > 0
                          ? ((polling.buckets[idx] / totalBucketCount) * 100).toFixed(0)
                          : '0'
                      return (
                        <span key={label} className="inline-flex items-center gap-1">
                          <span
                            className="inline-block h-2 w-2 shrink-0"
                            style={{ backgroundColor: bucketColors[idx] }}
                          />
                          <span>
                            {label} ({pct}%)
                          </span>
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STATION 2: MICRO-SWITCH DOUBLE-CLICK (CHATTER) FAULT DETECTOR */}
          {station === 'chatter' && (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              {/* Interactive Click Arena + 5-Button SVG Silhouette */}
              <div
                onMouseDown={handleArenaMouseDown}
                onMouseUp={handleArenaBlockEvent}
                onContextMenu={handleArenaBlockEvent}
                onAuxClick={handleArenaBlockEvent}
                role="button"
                tabIndex={0}
                aria-label={copy.arenaPrompt}
                className={cn(
                  'flex cursor-pointer select-none flex-col items-center justify-center gap-2.5 border p-4 text-center transition-colors lg:col-span-5',
                  totalChatterFaults > 0
                    ? 'border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <MouseSilhouetteSvg
                  pressed={pressedButtons}
                  stats={buttonStats}
                  scrollDir={scrollState.lastDir}
                  scrollGlitches={scrollState.glitches}
                  btnNames={copy.btnNames}
                />
                <p className="text-xs font-semibold text-[var(--pt-ink)]">{copy.arenaPrompt}</p>
                <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-[var(--pt-ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-accent)]" />
                    {copy.mouseLegendPressed}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-danger)]" />
                    {copy.mouseLegendFault}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-success)]" />
                    {copy.mouseLegendPass}
                  </span>
                </div>
              </div>

              {/* Right Column: Compact Threshold Bar + Per-Button Audit Table */}
              <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                <div
                  className="flex flex-wrap items-center gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <span className="pt-label shrink-0 text-[var(--pt-ink-muted)]">
                    {copy.thresholdLabel}
                  </span>
                  <input
                    type="range"
                    min={40}
                    max={150}
                    step={5}
                    value={thresholdMs}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setThresholdMs(next)
                      setThresholdInput(String(next))
                    }}
                    className="h-2 min-w-[120px] flex-1 cursor-pointer accent-[var(--pt-accent)]"
                    aria-label={copy.thresholdLabel}
                  />
                  <div className="flex items-center gap-1">
                    <ToolInput
                      size="sm"
                      type="number"
                      min={40}
                      max={150}
                      step={5}
                      value={thresholdInput}
                      onChange={(e) => {
                        const raw = e.target.value
                        setThresholdInput(raw)
                        const trimmed = raw.trim()
                        if (trimmed !== '') {
                          const v = Number(trimmed)
                          if (Number.isFinite(v) && v >= 40 && v <= 150) {
                            setThresholdMs(Math.round(v))
                          }
                        }
                      }}
                      onBlur={(e) => commitThresholdInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitThresholdInput(e.currentTarget.value)
                        }
                      }}
                      className="pt-mono w-16 text-center text-xs"
                      aria-label="Threshold milliseconds"
                    />
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">ms</span>
                  </div>
                </div>

                <div
                  className="flex-1 overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--pt-border)] text-[11px] uppercase text-[var(--pt-ink-muted)]">
                        <th className="py-1.5 pr-2">{copy.colButton}</th>
                        <th className="py-1.5 pr-2 text-right">{copy.colClicks}</th>
                        <th className="py-1.5 pr-2 text-right">{copy.colFaults}</th>
                        <th className="py-1.5 pr-2 text-right">{copy.colMinGap}</th>
                        <th className="py-1.5 pr-2 text-right">{copy.colLastGap}</th>
                        <th className="py-1.5 pr-2 text-right">{copy.colHold}</th>
                        <th className="py-1.5 text-right">{copy.colHealth}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono tabular-nums">
                      {BUTTON_ORDER.map((id) => {
                        const s = buttonStats[id]
                        const health = getButtonHealth(s)
                        const badgeTone =
                          health === 'fault'
                            ? 'danger'
                            : health === 'suspect'
                              ? 'accent'
                              : health === 'pass'
                                ? 'success'
                                : 'neutral'

                        return (
                          <tr
                            key={id}
                            className={cn(
                              'transition-colors',
                              pressedButtons[id] && 'bg-[var(--pt-accent-soft)]',
                              !pressedButtons[id] &&
                                s.faults > 0 &&
                                'bg-[var(--pt-diff-del-bg)]',
                            )}
                          >
                            <td className="py-2 pr-2 font-semibold text-[var(--pt-ink)]">
                              <span>{copy.btnNames[id].short}</span>
                              <span className="ml-1.5 font-sans text-[11px] font-normal text-[var(--pt-ink-muted)]">
                                {copy.btnNames[id].full}
                              </span>
                            </td>
                            <td className="py-2 pr-2 text-right text-[var(--pt-ink)]">
                              {s.clicks}
                            </td>
                            <td
                              className={cn(
                                'py-2 pr-2 text-right font-bold',
                                s.faults > 0
                                  ? 'text-[var(--pt-danger)]'
                                  : 'text-[var(--pt-ink-muted)]',
                              )}
                            >
                              {s.faults}
                            </td>
                            <td
                              className={cn(
                                'py-2 pr-2 text-right',
                                s.minIntervalMs !== null && s.minIntervalMs < thresholdMs
                                  ? 'font-bold text-[var(--pt-danger)]'
                                  : 'text-[var(--pt-ink-soft)]',
                              )}
                            >
                              {formatMs(s.minIntervalMs, 1)}
                            </td>
                            <td className="py-2 pr-2 text-right text-[var(--pt-ink-soft)]">
                              {formatMs(s.lastIntervalMs, 1)}
                            </td>
                            <td className="py-2 pr-2 text-right text-[var(--pt-ink-muted)]">
                              {formatMs(s.lastHoldMs, 1)}
                            </td>
                            <td className="py-2 text-right">
                              <ToolBadge tone={badgeTone}>{copy.healthLabels[health]}</ToolBadge>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STATION 3: SCROLL WHEEL ENCODER GLITCH TESTER */}
          {station === 'scroll' && (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              {/* Dedicated Scroll Test Zone (wheel locked via non-passive listener) */}
              <div
                ref={scrollZoneRef}
                className={cn(
                  'relative flex min-h-[210px] select-none items-center justify-between gap-4 overflow-hidden border p-5 transition-colors lg:col-span-5',
                  scrollState.glitches > 0
                    ? 'border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex flex-col items-center gap-2">
                  <ArrowUp
                    className={cn(
                      'h-5 w-5 transition-transform',
                      scrollState.lastDir === 'up'
                        ? '-translate-y-0.5 text-[var(--pt-accent)]'
                        : 'text-[var(--pt-ink-muted)] opacity-50',
                    )}
                  />
                  <div
                    className="relative h-24 w-11 overflow-hidden border-2 border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                    style={{ borderRadius: '10px' }}
                  >
                    <div
                      className="absolute inset-x-0 -top-24 -bottom-24 transition-transform duration-75"
                      style={{
                        transform: `translateY(${((scrollState.wheelOffset % 24) + 24) % 24}px)`,
                        backgroundImage:
                          'repeating-linear-gradient(to bottom, var(--pt-border) 0px, var(--pt-border) 2px, transparent 2px, transparent 12px)',
                      }}
                    />
                  </div>
                  <ArrowDown
                    className={cn(
                      'h-5 w-5 transition-transform',
                      scrollState.lastDir === 'down'
                        ? 'translate-y-0.5 text-[var(--pt-accent)]'
                        : 'text-[var(--pt-ink-muted)] opacity-50',
                    )}
                  />
                </div>

                <div className="flex-1 space-y-2">
                  <ToolBadge
                    tone={
                      scrollState.lastDir === 'up'
                        ? 'accent'
                        : scrollState.lastDir === 'down'
                          ? 'accent2'
                          : 'neutral'
                    }
                  >
                    {scrollState.lastDir === 'up'
                      ? copy.scrollDirUp
                      : scrollState.lastDir === 'down'
                        ? copy.scrollDirDown
                        : copy.scrollDirIdle}
                  </ToolBadge>
                  <p className="text-sm font-semibold text-[var(--pt-ink)]">
                    {copy.scrollZonePrompt}
                  </p>
                </div>
              </div>

              {/* Right: Compact Scroll Telemetry + Encoder Pulse Strip */}
              <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(
                    [
                      [copy.statUpTicks, scrollState.upTicks, false],
                      [copy.statDownTicks, scrollState.downTicks, false],
                      [copy.statTotalTicks, scrollState.totalTicks, false],
                      [copy.statGlitches, scrollState.glitches, scrollState.glitches > 0],
                    ] as const
                  ).map(([lbl, val, isDanger]) => (
                    <div
                      key={lbl}
                      className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                    >
                      <div className="pt-label text-[var(--pt-ink-muted)]">{lbl}</div>
                      <div
                        className={cn(
                          'pt-mono mt-0.5 text-xl font-bold tabular-nums',
                          isDanger ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink)]',
                        )}
                      >
                        {val}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Encoder Pulse Strip */}
                <div
                  className="flex flex-1 flex-col justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="pt-label">{copy.scrollStripLabel}</span>
                    <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                      ↑ UP · ↓ DOWN · ! BOUNCE
                    </span>
                  </div>

                  {scrollState.history.length === 0 ? (
                    <div className="py-4 text-xs text-[var(--pt-ink-muted)]">
                      {copy.scrollStripEmpty}
                    </div>
                  ) : (
                    <div className="relative flex h-20 items-center gap-1 overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2">
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[var(--pt-border-subtle)]" />
                      {scrollState.history.map((tick) => {
                        const isUp = tick.dir === 'up'
                        const barColor = tick.glitch
                          ? 'var(--pt-danger)'
                          : isUp
                            ? 'var(--pt-accent)'
                            : 'var(--pt-accent-2)'
                        return (
                          <div
                            key={tick.id}
                            className="relative flex h-full flex-1 items-center justify-center"
                            title={`${tick.dir.toUpperCase()}${tick.glitch ? ' (REVERSE-BOUNCE GLITCH)' : ''}${tick.gapMs !== null ? ` · ${tick.gapMs.toFixed(0)}ms` : ''}`}
                          >
                            <div
                              className="w-full max-w-[10px]"
                              style={{
                                height: tick.glitch ? '30px' : '22px',
                                backgroundColor: barColor,
                                transform: isUp ? 'translateY(-13px)' : 'translateY(13px)',
                              }}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Externalized Station Hint & Overall Hardware Verdict */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--pt-ink-muted)]">
        <span>{activeHint}</span>
        {overallVerdict !== 'untested' && (
          <div className="flex items-center gap-1.5">
            <span>{copy.verdictLabel}:</span>
            {overallVerdict === 'pass' && (
              <ToolBadge tone="success">
                <ShieldCheck className="h-3 w-3" />
                {copy.verdictPass}
              </ToolBadge>
            )}
            {overallVerdict === 'suspect' && (
              <ToolBadge tone="accent">
                <AlertTriangle className="h-3 w-3" />
                {copy.verdictSuspect}
              </ToolBadge>
            )}
            {overallVerdict === 'fault' && (
              <ToolBadge tone="danger">
                <ShieldAlert className="h-3 w-3" />
                {copy.verdictFault}
              </ToolBadge>
            )}
          </div>
        )}
      </div>

      {/* Below-the-Fold Click Event Log (revealed only once clicks occur) */}
      {clickLogs.length > 0 && (
        <ToolPanel
          title={copy.logTitle}
          actions={
            <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              {clickLogs.length}/80
            </span>
          }
        >
          <div className="max-h-60 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[11px] uppercase text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-2">{copy.logColIndex}</th>
                  <th className="py-1.5 pr-2">{copy.logColTime}</th>
                  <th className="py-1.5 pr-2">{copy.logColBtn}</th>
                  <th className="py-1.5 pr-2 text-right">{copy.logColGap}</th>
                  <th className="py-1.5 pr-2 text-right">{copy.logColHold}</th>
                  <th className="py-1.5 text-right">{copy.logColResult}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs tabular-nums">
                {clickLogs.map((entry) => {
                  const isFault =
                    entry.intervalMs !== null && entry.intervalMs < thresholdMs
                  return (
                    <tr
                      key={entry.id}
                      className={isFault ? 'bg-[var(--pt-diff-del-bg)]' : ''}
                    >
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">{entry.id}</td>
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">
                        {entry.timeLabel}
                      </td>
                      <td className="py-1.5 pr-2 font-semibold text-[var(--pt-ink)]">
                        {copy.btnNames[entry.btn].short}
                      </td>
                      <td
                        className={cn(
                          'py-1.5 pr-2 text-right',
                          isFault
                            ? 'font-bold text-[var(--pt-danger)]'
                            : 'text-[var(--pt-ink-soft)]',
                        )}
                      >
                        {formatMs(entry.intervalMs, 1)}
                      </td>
                      <td className="py-1.5 pr-2 text-right text-[var(--pt-ink-muted)]">
                        {formatMs(entry.holdMs, 1)}
                      </td>
                      <td className="py-1.5 text-right">
                        {isFault ? (
                          <ToolBadge tone="danger">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {`${copy.logFaultPrefix}${thresholdMs}ms`}
                          </ToolBadge>
                        ) : (
                          <ToolBadge tone="success">{copy.logOk}</ToolBadge>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
