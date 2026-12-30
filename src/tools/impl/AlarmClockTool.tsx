import {
  BellRing,
  Check,
  Maximize2,
  Minimize2,
  Moon,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  AlarmDialStage,
  type AlarmDialStageCopy,
  type DialAlarmMarker,
} from '#/tools/time/AlarmDialStage'
import {
  notifyLocal,
  playMechanicalClick,
  playTonePreset,
  requestNotificationPermission,
  stopAllAlarmSounds,
  unlockAudio,
} from '#/tools/time/soundEngine'
import type { SoundPresetId } from '#/tools/time/soundEngine'
import {
  formatDurationMs,
  formatHm,
  isTypingTarget,
  pad2,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import {
  useFullscreenStage,
  useWakeLock,
} from '#/tools/time/useFullscreenWakeLock'

interface AlarmItem {
  id: string
  time: string // HH:MM
  label: string
  sound: SoundPresetId
  enabled: boolean
  targetMs?: number // Exact trigger timestamp (used for snooze)
  isSnooze?: boolean
}

interface AlarmPreferences {
  volume: number
  enableNotify: boolean
  keepAwake: boolean
  use12h: boolean
  gentleWake: boolean
}

interface MissedAlarmNotice {
  id: string
  time: string
  label: string
  reason: 'missed' | 'autoStopped'
}

const STORAGE_KEY = 'panetool:alarms:v1'
const PREFS_STORAGE_KEY = 'panetool:alarms:prefs:v1'
const CATCHUP_WINDOW_MS = 15 * 60 * 1000
const AUTO_STOP_MS = 5 * 60 * 1000
const GENTLE_RAMP_MS = 15 * 1000
const MAX_LABEL_LENGTH = 80

const VALID_SOUNDS: readonly SoundPresetId[] = [
  'bell',
  'chime',
  'digital',
  'arpeggio',
  'soft',
]

let idCounter = 0
function createAlarmId(prefix: 'alarm' | 'snooze'): string {
  idCounter += 1
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 6)}`
}

function parseHm(value: string): { h: number; m: number } | null {
  if (!/^\d{2}:\d{2}$/.test(value)) return null
  const h = Number(value.slice(0, 2))
  const m = Number(value.slice(3, 5))
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return { h, m }
}

function isValidHm(value: string): boolean {
  return parseHm(value) !== null
}

function getMinuteStamp(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${formatHm(d)}`
}

function formatTimeDisplay(hm: string, use12h: boolean): string {
  const parsed = parseHm(hm)
  if (!parsed || !use12h) return hm
  const period = parsed.h >= 12 ? 'PM' : 'AM'
  const h12 = parsed.h % 12 || 12
  return `${pad2(h12)}:${pad2(parsed.m)} ${period}`
}

function formatLiveClock(date: Date, use12h: boolean): string {
  const h24 = date.getHours()
  const m = pad2(date.getMinutes())
  const s = pad2(date.getSeconds())
  if (!use12h) return `${pad2(h24)}:${m}:${s}`
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return `${h12}:${m}:${s} ${period}`
}

function stripSnoozeSuffix(label: string): string {
  return label.replace(/(?:\s*\(\+\d+m\))+$/u, '').trim()
}

/**
 * Computes the exact next Date an enabled alarm will trigger strictly after `after`.
 * Shared between countdown display and the trigger loop so DST transitions stay 100% consistent.
 */
function getNextTriggerDate(alarm: AlarmItem, after: Date): Date | null {
  if (!alarm.enabled) return null
  if (typeof alarm.targetMs === 'number' && Number.isFinite(alarm.targetMs)) {
    return new Date(alarm.targetMs)
  }
  const parsed = parseHm(alarm.time)
  if (!parsed) return null

  const afterMs = after.getTime()
  for (let offset = 0; offset <= 2; offset++) {
    const candidate = new Date(
      after.getFullYear(),
      after.getMonth(),
      after.getDate() + offset,
      parsed.h,
      parsed.m,
      0,
      0,
    )
    if (candidate.getTime() > afterMs) {
      return candidate
    }
  }
  return null
}

function getNextTriggerMs(alarm: AlarmItem, now: Date): number | null {
  const nextDate = getNextTriggerDate(alarm, now)
  if (!nextDate) return null
  return Math.max(0, nextDate.getTime() - now.getTime())
}

function formatCountdown(ms: number): string {
  return formatDurationMs(Math.ceil(Math.max(0, ms) / 1000) * 1000, {
    alwaysHours: true,
  })
}

function sanitizeAlarms(raw: unknown): AlarmItem[] {
  if (!Array.isArray(raw)) return []
  const seenIds = new Set<string>()
  const result: AlarmItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    if (typeof obj.time !== 'string' || !isValidHm(obj.time)) continue
    const sound: SoundPresetId = VALID_SOUNDS.includes(obj.sound as SoundPresetId)
      ? (obj.sound as SoundPresetId)
      : 'bell'
    const rawId =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim()
        : createAlarmId('alarm')
    const id = seenIds.has(rawId) ? createAlarmId('alarm') : rawId
    seenIds.add(id)
    const label =
      typeof obj.label === 'string' ? obj.label.slice(0, MAX_LABEL_LENGTH) : ''
    const enabled = Boolean(obj.enabled)
    const isSnooze = obj.isSnooze === true || id.startsWith('snooze-')
    const alarm: AlarmItem = {
      id,
      time: obj.time,
      label,
      sound,
      enabled,
      ...(isSnooze ? { isSnooze: true } : {}),
    }
    if (typeof obj.targetMs === 'number' && Number.isFinite(obj.targetMs)) {
      alarm.targetMs = obj.targetMs
    }
    result.push(alarm)
  }
  return result.sort((a, b) => a.time.localeCompare(b.time))
}

function sanitizePrefs(raw: unknown): AlarmPreferences {
  const defaults: AlarmPreferences = {
    volume: 0.75,
    enableNotify: false,
    keepAwake: false,
    use12h: false,
    gentleWake: true,
  }
  if (!raw || typeof raw !== 'object') return defaults
  const obj = raw as Record<string, unknown>
  const vol =
    typeof obj.volume === 'number' && Number.isFinite(obj.volume)
      ? Math.min(1, Math.max(0.1, obj.volume))
      : defaults.volume
  return {
    volume: vol,
    enableNotify: Boolean(obj.enableNotify),
    keepAwake: Boolean(obj.keepAwake),
    use12h: Boolean(obj.use12h),
    gentleWake:
      typeof obj.gentleWake === 'boolean' ? obj.gentleWake : defaults.gentleWake,
  }
}

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    clockTitle: string
    settingsBtn: string
    presetNap: string
    presetNapLabel: string
    preset1h: string
    presetNextHour: string
    presetMorning: string
    presetMorningLabel: string
    labelPlaceholder: string
    soundOptions: Record<SoundPresetId, string>
    soundHint: string
    volumeAria: string
    addAlarm: (timeStr: string) => string
    saveChanges: (timeStr: string) => string
    cancelEdit: string
    gentleWakeLabel: string
    gentleWakeTitle: string
    keepAwakeLabel: string
    wakeActiveTitle: string
    wakeUnsupportedTitle: string
    notifyLabel: string
    notifyDeniedHint: string
    notifyUnsupportedHint: string
    listTitle: (count: number) => string
    nextAlarmIn: (str: string) => string
    perAlarmIn: (str: string) => string
    noActiveAlarm: string
    ringingTitle: string
    ringingShortcutHint: string
    defaultLabel: string
    tabHint: string
    sameMinuteHint: string
    missedNoticeTitle: string
    missedReason: string
    autoStoppedReason: string
    dismissNotice: string
    editAlarmAria: (label: string) => string
    deleteAlarmAria: (label: string) => string
    toggleAlarmAria: (label: string) => string
    snoozeBadge: string
    fullscreen: string
    exitFullscreen: string
    dialSoundOn: string
    dialSoundOff: string
    dimMode: string
    brightMode: string
    toggle12hLabel: string
    toggle24hLabel: string
    toggleClockFormatTitle: string
    dial: AlarmDialStageCopy
  }
> = {
  en: {
    dateLocale: 'en-US',
    clockTitle: 'Online Alarm Clock',
    settingsBtn: 'Sound & Alerts',
    presetNap: 'Nap 25m',
    presetNapLabel: 'Power Nap',
    preset1h: '+1 hour',
    presetNextHour: 'Next Hour',
    presetMorning: '07:30',
    presetMorningLabel: 'Wake Up',
    labelPlaceholder: 'Optional label (Meeting, Nap, Break…)',
    soundOptions: {
      bell: 'Bell',
      chime: 'Chime',
      digital: 'Radar',
      arpeggio: 'Arpeggio',
      soft: 'Soft',
    },
    soundHint: 'Tap to preview',
    volumeAria: 'Alarm volume',
    addAlarm: (timeStr) => `Set ${timeStr}`,
    saveChanges: (timeStr) => `Save ${timeStr}`,
    cancelEdit: 'Cancel',
    gentleWakeLabel: 'Gentle Fade',
    gentleWakeTitle: 'Smoothly ramps volume over 15 seconds when ringing',
    keepAwakeLabel: 'Keep Awake',
    wakeActiveTitle: 'Screen Wake Lock is active',
    wakeUnsupportedTitle: 'Wake Lock is not supported in this browser',
    notifyLabel: 'Notify',
    notifyDeniedHint: 'Browser notifications are blocked in site settings.',
    notifyUnsupportedHint: 'Desktop notifications are not supported in this browser.',
    listTitle: (count) => (count > 0 ? `Armed & Saved (${count})` : 'Alarms'),
    nextAlarmIn: (str) => `Next in ${str}`,
    perAlarmIn: (str) => `in ${str}`,
    noActiveAlarm: 'No armed alarm',
    ringingTitle: 'Alarm Ringing!',
    ringingShortcutHint: 'Esc to stop · Space or S to snooze 5m',
    defaultLabel: 'Alarm',
    tabHint: 'Keep this tab open · Press F for bedside fullscreen',
    sameMinuteHint:
      'That time matches the current minute, so it was scheduled for tomorrow.',
    missedNoticeTitle: 'Missed / Auto-Stopped Alarms',
    missedReason: 'Missed while tab was inactive',
    autoStoppedReason: 'Auto-stopped after 5 min',
    dismissNotice: 'Dismiss',
    editAlarmAria: (label) => `Edit alarm ${label}`,
    deleteAlarmAria: (label) => `Delete alarm ${label}`,
    toggleAlarmAria: (label) => `Toggle alarm ${label}`,
    snoozeBadge: 'Snooze',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    dialSoundOn: 'Dial Sound',
    dialSoundOff: 'Muted',
    dimMode: 'Dim',
    brightMode: 'Bright',
    toggle12hLabel: '12H',
    toggle24hLabel: '24H',
    toggleClockFormatTitle: 'Click to switch 12H / 24H display',
    dial: {
      dragHint: 'Drag ring (5m snap · Shift for 1m)',
      draftEyebrow: 'Set Alarm',
      ringingEyebrow: 'Alarm Ringing',
      idleEyebrow: '24h Dial',
      cardNow: 'Now',
      cardNext: 'Next Alarm',
      cardLeft: 'Left',
      cardNone: '—',
      countdownPrefix: (text) => `in ${text}`,
      powerNapTag: 'Power Nap',
      sleepCyclesTag: (cycles) => `${cycles} Sleep Cycles`,
      snooze5: 'Snooze 5m',
      snooze10: 'Snooze 10m',
      dismiss: 'Stop Alarm',
      dialAriaLabel: '24-hour alarm dial. Use arrow keys to adjust alarm time.',
      nudgeMinusAria: 'Decrease alarm time by 1 minute',
      nudgePlusAria: 'Increase alarm time by 1 minute',
      alarmPinAria: (timeStr, label) => `Edit alarm at ${timeStr} (${label})`,
    },
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    clockTitle: '在线闹钟',
    settingsBtn: '铃声与提醒',
    presetNap: '午睡 25分',
    presetNapLabel: '午休小憩',
    preset1h: '1 小时后',
    presetNextHour: '下整点',
    presetMorning: '07:30',
    presetMorningLabel: '早起闹钟',
    labelPlaceholder: '备注标签（如：开会、午睡、下班…）',
    soundOptions: {
      bell: '经典铃',
      chime: '柔和弦',
      digital: '电子音',
      arpeggio: '晨琶音',
      soft: '轻柔音',
    },
    soundHint: '点选即试听',
    volumeAria: '闹钟音量',
    addAlarm: (timeStr) => `设为 ${timeStr}`,
    saveChanges: (timeStr) => `保存 ${timeStr}`,
    cancelEdit: '取消',
    gentleWakeLabel: '渐强唤醒',
    gentleWakeTitle: '响铃前 15 秒音量平滑渐强，不突然吓人',
    keepAwakeLabel: '防熄屏',
    wakeActiveTitle: '防熄屏已生效',
    wakeUnsupportedTitle: '当前浏览器不支持防熄屏',
    notifyLabel: '桌面通知',
    notifyDeniedHint: '浏览器已拒绝通知权限，请在站点设置中手动允许。',
    notifyUnsupportedHint: '当前浏览器不支持系统桌面通知。',
    listTitle: (count) => (count > 0 ? `已设闹钟 (${count})` : '闹钟列表'),
    nextAlarmIn: (str) => `${str} 后响铃`,
    perAlarmIn: (str) => `还有 ${str}`,
    noActiveAlarm: '未设闹钟',
    ringingTitle: '闹钟时间到！',
    ringingShortcutHint: 'Esc 关闭 · 空格或 S 小睡 5 分钟',
    defaultLabel: '定时闹钟',
    tabHint: '请保持本标签页开启 · 按 F 进入床头全屏',
    sameMinuteHint: '该时刻与当前分钟相同，已自动安排到明天响铃。',
    missedNoticeTitle: '错过的闹钟提醒',
    missedReason: '标签页休眠期间已过时',
    autoStoppedReason: '响铃满 5 分钟后已自动停止',
    dismissNotice: '知道了',
    editAlarmAria: (label) => `编辑闹钟 ${label}`,
    deleteAlarmAria: (label) => `删除闹钟 ${label}`,
    toggleAlarmAria: (label) => `开关闹钟 ${label}`,
    snoozeBadge: '小睡',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    dialSoundOn: '拨盘音',
    dialSoundOff: '已静音',
    dimMode: '暗夜调光',
    brightMode: '恢复亮度',
    toggle12hLabel: '12H',
    toggle24hLabel: '24H',
    toggleClockFormatTitle: '点击切换 12 / 24 小时制',
    dial: {
      dragHint: '拖动圆环设时（5 分钟吸附 · Shift 微调 1 分钟）',
      draftEyebrow: '设定闹钟',
      ringingEyebrow: '闹钟响铃中',
      idleEyebrow: '24h 表盘',
      cardNow: '当前时间',
      cardNext: '下次响铃',
      cardLeft: '剩余',
      cardNone: '—',
      countdownPrefix: (text) => `${text}后响铃`,
      powerNapTag: '黄金小憩',
      sleepCyclesTag: (cycles) => `${cycles} 个睡眠周期`,
      snooze5: '小睡 5 分钟',
      snooze10: '小睡 10 分钟',
      dismiss: '关闭闹钟',
      dialAriaLabel: '24 小时闹钟表盘，可用方向键调节时间',
      nudgeMinusAria: '闹钟时间减 1 分钟',
      nudgePlusAria: '闹钟时间加 1 分钟',
      alarmPinAria: (timeStr, label) => `编辑 ${timeStr} 闹钟（${label}）`,
    },
  },
  ja: {
    dateLocale: 'ja-JP',
    clockTitle: 'オンライン目覚まし時計',
    settingsBtn: 'サウンドと通知',
    presetNap: '仮眠 25分',
    presetNapLabel: 'パワーナップ',
    preset1h: '1時間後',
    presetNextHour: '次の正時',
    presetMorning: '07:30',
    presetMorningLabel: '起床アラーム',
    labelPlaceholder: 'ラベル（会議、仮眠、休憩…）',
    soundOptions: {
      bell: 'ベル',
      chime: 'チャイム',
      digital: '電子音',
      arpeggio: 'アルペジオ',
      soft: 'ソフト',
    },
    soundHint: 'タップで試聴',
    volumeAria: 'アラーム音量',
    addAlarm: (timeStr) => `${timeStr} にセット`,
    saveChanges: (timeStr) => `${timeStr} を保存`,
    cancelEdit: 'キャンセル',
    gentleWakeLabel: 'フェードイン',
    gentleWakeTitle: '鳴動開始から15秒かけて音量を徐々に上げます',
    keepAwakeLabel: 'スリープ防止',
    wakeActiveTitle: 'スリープ防止が有効です',
    wakeUnsupportedTitle: 'このブラウザはスリープ防止に非対応です',
    notifyLabel: '通知',
    notifyDeniedHint: '通知がブロックされています。サイト設定から許可してください。',
    notifyUnsupportedHint: 'このブラウザはデスクトップ通知に非対応です。',
    listTitle: (count) => (count > 0 ? `登録アラーム (${count})` : 'アラーム'),
    nextAlarmIn: (str) => `あと ${str}`,
    perAlarmIn: (str) => `あと ${str}`,
    noActiveAlarm: 'アラームなし',
    ringingTitle: 'アラーム鳴動中！',
    ringingShortcutHint: 'Esc で停止 · Space / S で5分スヌーズ',
    defaultLabel: 'アラーム',
    tabHint: 'タブを開いたままにしてください · F でベッドサイド全画面',
    sameMinuteHint: '現在の分と一致するため、明日の同時刻に予約されました。',
    missedNoticeTitle: '見逃し／自動停止されたアラーム',
    missedReason: 'スリープ・非アクティブ中に時刻を経過',
    autoStoppedReason: '5分経過後に自動停止',
    dismissNotice: '閉じる',
    editAlarmAria: (label) => `アラーム ${label} を編集`,
    deleteAlarmAria: (label) => `アラーム ${label} を削除`,
    toggleAlarmAria: (label) => `アラーム ${label} を切替`,
    snoozeBadge: 'スヌーズ',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    dialSoundOn: '操作音',
    dialSoundOff: 'ミュート',
    dimMode: '減光',
    brightMode: '明るく',
    toggle12hLabel: '12H',
    toggle24hLabel: '24H',
    toggleClockFormatTitle: 'クリックで 12時間 / 24時間表記を切替',
    dial: {
      dragHint: 'リングをドラッグ（5分刻み・Shiftで1分）',
      draftEyebrow: 'アラーム設定',
      ringingEyebrow: 'アラーム鳴動中',
      idleEyebrow: '24時間ダイヤル',
      cardNow: '現在時刻',
      cardNext: '次回アラーム',
      cardLeft: '残り',
      cardNone: '—',
      countdownPrefix: (text) => `あと ${text}`,
      powerNapTag: 'パワーナップ',
      sleepCyclesTag: (cycles) => `睡眠 ${cycles} サイクル`,
      snooze5: 'スヌーズ 5分',
      snooze10: 'スヌーズ 10分',
      dismiss: '停止',
      dialAriaLabel: '24時間アラームダイヤル。矢印キーで時刻を調整できます。',
      nudgeMinusAria: 'アラーム時刻を1分戻す',
      nudgePlusAria: 'アラーム時刻を1分進める',
      alarmPinAria: (timeStr, label) => `${timeStr} のアラーム（${label}）を編集`,
    },
  },
}

export function AlarmClockTool() {
  const copy = useLocalizedCopy(COPY)
  const firedMinuteKeyRef = useRef<Set<string>>(new Set())
  const lastMinuteStampRef = useRef<string>('')
  const lastTickMsRef = useRef<number | null>(null)
  const alarmsRef = useRef<AlarmItem[]>([])
  const stageRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)
  const originalTitleRef = useRef<string | null>(null)
  const ringStartMsRef = useRef<number>(0)

  const [now, setNow] = useState<Date | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [alarms, setAlarms] = useState<AlarmItem[]>([])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [hoveredAlarmId, setHoveredAlarmId] = useState<string | null>(null)
  const [timeInput, setTimeInput] = useState('09:00')
  const [labelInput, setLabelInput] = useState('')
  const [soundInput, setSoundInput] = useState<SoundPresetId>('bell')
  const [draftDirty, setDraftDirty] = useState(false)

  const [volume, setVolume] = useState(0.75)
  const [dialSoundOn, setDialSoundOn] = useState(true)
  const [gentleWake, setGentleWake] = useState(true)
  const [enableNotify, setEnableNotify] = useState(false)
  const [notifyStatus, setNotifyStatus] = useState<'idle' | 'denied' | 'unsupported'>('idle')
  const [keepAwake, setKeepAwake] = useState(false)
  const [use12h, setUse12h] = useState(false)
  const [bedsideDim, setBedsideDim] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [hudVisible, setHudVisible] = useState(true)
  const [sameMinuteNotice, setSameMinuteNotice] = useState(false)
  const [missedNotices, setMissedNotices] = useState<MissedAlarmNotice[]>([])

  const [ringingQueue, setRingingQueue] = useState<AlarmItem[]>([])
  const ringingAlarm = ringingQueue[0] ?? null
  const ringingAlarmRef = useRef<AlarmItem | null>(null)
  ringingAlarmRef.current = ringingAlarm

  // Live refs so changing preferences never restarts running intervals
  const volumeRef = useRef(volume)
  volumeRef.current = volume
  const gentleWakeRef = useRef(gentleWake)
  gentleWakeRef.current = gentleWake
  const enableNotifyRef = useRef(enableNotify)
  enableNotifyRef.current = enableNotify
  const ringingTitleRef = useRef(copy.ringingTitle)
  ringingTitleRef.current = copy.ringingTitle
  const use12hRef = useRef(use12h)
  use12hRef.current = use12h

  const commitAlarms = useCallback(
    (updater: AlarmItem[] | ((prev: AlarmItem[]) => AlarmItem[])) => {
      const next = typeof updater === 'function' ? updater(alarmsRef.current) : updater
      const sorted = [...next].sort((a, b) => a.time.localeCompare(b.time))
      alarmsRef.current = sorted
      setAlarms(sorted)
      safeSaveStorage(STORAGE_KEY, sorted)
    },
    [],
  )

  const hasEnabled = useMemo(() => alarms.some((a) => a.enabled), [alarms])
  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(
    keepAwake && (hasEnabled || Boolean(ringingAlarm) || fullscreen.isFullscreen),
  )

  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current)
      hudHideTimerRef.current = null
    }
    if (!fullscreen.isFullscreen) return
    hudHideTimerRef.current = window.setTimeout(() => {
      hudHideTimerRef.current = null
      if (!hudHoveredRef.current && !hudFocusedRef.current) {
        setHudVisible(false)
      }
    }, 2400)
  }, [fullscreen.isFullscreen])

  // Auto-hide fullscreen floating HUD after brief idle (identical to CountdownTimerTool)
  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setHudVisible(true)
      setBedsideDim(false)
      return
    }

    const wakeHud = (e: Event) => {
      if (
        e instanceof KeyboardEvent &&
        e.key.toLowerCase() === 'h' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingTarget(e.target)
      ) {
        return
      }
      setHudVisible(true)
      scheduleHudHide()
    }

    setHudVisible(true)
    scheduleHudHide()
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('pointerdown', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    window.addEventListener('keydown', wakeHud)
    return () => {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('pointerdown', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
      window.removeEventListener('keydown', wakeHud)
    }
  }, [fullscreen.isFullscreen, scheduleHudHide])

  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !hudVisible
  }, [fullscreen.isFullscreen, hudVisible])

  // Hydrate persisted alarms & preferences
  useEffect(() => {
    const d = new Date()
    setNow(d)
    lastTickMsRef.current = d.getTime()
    lastMinuteStampRef.current = getMinuteStamp(d)

    const plus25 = new Date(d.getTime() + 25 * 60 * 1000)
    setTimeInput(formatHm(plus25))

    const loadedAlarms = sanitizeAlarms(safeLoadStorage<unknown>(STORAGE_KEY, []))
    const currentHm = formatHm(d)
    const minuteStamp = getMinuteStamp(d)
    for (const alarm of loadedAlarms) {
      if (alarm.enabled && !alarm.targetMs && alarm.time === currentHm) {
        firedMinuteKeyRef.current.add(`${alarm.id}@${minuteStamp}`)
      }
    }
    alarmsRef.current = loadedAlarms
    setAlarms(loadedAlarms)

    const prefs = sanitizePrefs(safeLoadStorage<unknown>(PREFS_STORAGE_KEY, null))
    setVolume(prefs.volume)
    setEnableNotify(prefs.enableNotify)
    setKeepAwake(prefs.keepAwake)
    setUse12h(prefs.use12h)
    setGentleWake(prefs.gentleWake)

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyStatus('unsupported')
    } else if (Notification.permission === 'denied') {
      setNotifyStatus('denied')
    }

    setHydrated(true)

    return () => {
      stopAllAlarmSounds()
    }
  }, [])

  // Persist user preferences
  useEffect(() => {
    if (!hydrated) return
    const prefs: AlarmPreferences = {
      volume,
      enableNotify,
      keepAwake,
      use12h,
      gentleWake,
    }
    safeSaveStorage(PREFS_STORAGE_KEY, prefs)
  }, [hydrated, volume, enableNotify, keepAwake, use12h, gentleWake])

  // Live clock + background-tab catch-up alarm engine
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date()
      const nowMs = current.getTime()
      const prevTickMs = lastTickMsRef.current ?? nowMs - 500
      lastTickMsRef.current = nowMs
      setNow(current)

      const minuteStamp = getMinuteStamp(current)
      if (minuteStamp !== lastMinuteStampRef.current) {
        lastMinuteStampRef.current = minuteStamp
        for (const key of firedMinuteKeyRef.current) {
          if (!key.endsWith(`@${minuteStamp}`)) {
            firedMinuteKeyRef.current.delete(key)
          }
        }
      }

      let changed = false
      const triggered: AlarmItem[] = []
      const missed: MissedAlarmNotice[] = []

      const nextAlarms: AlarmItem[] = []
      for (const alarm of alarmsRef.current) {
        if (!alarm.enabled) {
          nextAlarms.push(alarm)
          continue
        }

        // 1. Exact timestamp (snooze) alarm
        if (typeof alarm.targetMs === 'number' && Number.isFinite(alarm.targetMs)) {
          if (nowMs < alarm.targetMs) {
            nextAlarms.push(alarm)
            continue
          }
          changed = true
          const overdue = nowMs - alarm.targetMs
          if (overdue <= CATCHUP_WINDOW_MS) {
            triggered.push(alarm)
            const nextAlarm: AlarmItem = { ...alarm, enabled: false }
            delete nextAlarm.targetMs
            nextAlarms.push(nextAlarm)
          } else {
            missed.push({
              id: `${alarm.id}-missed-${nowMs}`,
              time: alarm.time,
              label: alarm.label,
              reason: 'missed',
            })
            if (!alarm.isSnooze) {
              const nextAlarm: AlarmItem = { ...alarm, enabled: false }
              delete nextAlarm.targetMs
              nextAlarms.push(nextAlarm)
            }
          }
          continue
        }

        // 2. Scheduled HH:MM one-shot alarm (DST & sleep catch-up safe)
        const firstDue = getNextTriggerDate(alarm, new Date(prevTickMs))
        if (!firstDue || firstDue.getTime() > nowMs) {
          nextAlarms.push(alarm)
          continue
        }

        const overdueMs = nowMs - firstDue.getTime()
        if (overdueMs <= CATCHUP_WINDOW_MS) {
          const dueStamp = getMinuteStamp(firstDue)
          const dedupeKey = `${alarm.id}@${dueStamp}`
          if (!firedMinuteKeyRef.current.has(dedupeKey)) {
            firedMinuteKeyRef.current.add(dedupeKey)
            triggered.push(alarm)
            changed = true
            nextAlarms.push({ ...alarm, enabled: false })
            continue
          }
          nextAlarms.push(alarm)
        } else {
          const recentDue = getNextTriggerDate(alarm, new Date(nowMs - CATCHUP_WINDOW_MS))
          if (recentDue && recentDue.getTime() <= nowMs) {
            const dueStamp = getMinuteStamp(recentDue)
            const dedupeKey = `${alarm.id}@${dueStamp}`
            if (!firedMinuteKeyRef.current.has(dedupeKey)) {
              firedMinuteKeyRef.current.add(dedupeKey)
              triggered.push(alarm)
              changed = true
              nextAlarms.push({ ...alarm, enabled: false })
              continue
            }
            nextAlarms.push(alarm)
          } else {
            missed.push({
              id: `${alarm.id}-missed-${firstDue.getTime()}`,
              time: alarm.time,
              label: alarm.label,
              reason: 'missed',
            })
            changed = true
            nextAlarms.push({ ...alarm, enabled: false })
          }
        }
      }

      if (changed) {
        commitAlarms(nextAlarms)
      }

      if (missed.length > 0) {
        setMissedNotices((prev) => [...missed, ...prev].slice(0, 5))
      }

      if (triggered.length > 0) {
        ringStartMsRef.current = nowMs
        setRingingQueue((prev) => {
          const added = triggered.filter((t) => !prev.some((p) => p.id === t.id))
          return added.length > 0 ? [...prev, ...added] : prev
        })
        const initialVol = gentleWakeRef.current
          ? volumeRef.current * 0.25
          : volumeRef.current
        playTonePreset(triggered[0].sound, initialVol)
        if (enableNotifyRef.current) {
          for (const t of triggered) {
            notifyLocal(
              t.label || ringingTitleRef.current,
              `${formatTimeDisplay(t.time, use12hRef.current)} — ${ringingTitleRef.current}`,
            )
          }
        }
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [commitAlarms])

  // Repeat alarm chime while ringing (with optional 15s Gentle Fade-In) + 5m auto-stop
  const ringingId = ringingAlarm?.id ?? null
  const ringingSound = ringingAlarm?.sound ?? null
  useEffect(() => {
    if (!ringingId || !ringingSound) return

    ringStartMsRef.current = Date.now()

    const chimeId = window.setInterval(() => {
      const elapsed = Date.now() - ringStartMsRef.current
      const ramp = gentleWakeRef.current
        ? 0.25 + 0.75 * Math.min(1, elapsed / GENTLE_RAMP_MS)
        : 1
      playTonePreset(ringingSound, volumeRef.current * ramp)
    }, 2200)

    const autoStopId = window.setTimeout(() => {
      const current = ringingAlarmRef.current
      if (!current || current.id !== ringingId) return
      stopAllAlarmSounds()
      if (current.isSnooze) {
        commitAlarms((list) => list.filter((a) => a.id !== current.id))
      }
      setMissedNotices((notices) =>
        [
          {
            id: `${current.id}-autostop-${Date.now()}`,
            time: current.time,
            label: current.label,
            reason: 'autoStopped' as const,
          },
          ...notices,
        ].slice(0, 5),
      )
      setRingingQueue((prev) => prev.filter((a) => a.id !== current.id))
    }, AUTO_STOP_MS)

    return () => {
      window.clearInterval(chimeId)
      window.clearTimeout(autoStopId)
    }
  }, [ringingId, ringingSound, commitAlarms])

  // Sync browser tab title while ringing
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (ringingAlarm) {
      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title
      }
      document.title = `🔔 ${formatTimeDisplay(ringingAlarm.time, use12h)} · ${ringingAlarm.label}`
    } else if (originalTitleRef.current !== null) {
      document.title = originalTitleRef.current
      originalTitleRef.current = null
    }
  }, [ringingAlarm, use12h])

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined' && originalTitleRef.current !== null) {
        document.title = originalTitleRef.current
        originalTitleRef.current = null
      }
    }
  }, [])

  const handleDismiss = useCallback(() => {
    unlockAudio()
    stopAllAlarmSounds()
    if (!ringingAlarm) return
    const dismissed = ringingAlarm
    if (dismissed.isSnooze) {
      commitAlarms((prev) => prev.filter((a) => a.id !== dismissed.id))
    }
    setRingingQueue((prev) => prev.slice(1))
  }, [ringingAlarm, commitAlarms])

  const handleSnooze = useCallback(
    (minutes: number) => {
      unlockAudio()
      stopAllAlarmSounds()
      if (!ringingAlarm) return
      const targetMs = Date.now() + minutes * 60 * 1000
      const target = new Date(targetMs)
      const baseLabel = stripSnoozeSuffix(ringingAlarm.label) || copy.defaultLabel
      const snoozeItem: AlarmItem = {
        id: createAlarmId('snooze'),
        time: formatHm(target),
        label: `${baseLabel} (+${minutes}m)`,
        sound: ringingAlarm.sound,
        enabled: true,
        targetMs,
        isSnooze: true,
      }
      commitAlarms((prev) => [
        ...prev.filter((a) => !(ringingAlarm.isSnooze && a.id === ringingAlarm.id)),
        snoozeItem,
      ])
      setRingingQueue((prev) => prev.slice(1))
    },
    [ringingAlarm, copy.defaultLabel, commitAlarms],
  )

  // Keyboard shortcuts: F = Fullscreen, H = HUD toggle, D = Bedside Dim, Esc = Stop, Space/S = Snooze 5m
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (ringingAlarm) {
        if (e.key === 'Escape') {
          e.preventDefault()
          handleDismiss()
          return
        }
        if (e.code === 'Space' || e.key.toLowerCase() === 's') {
          e.preventDefault()
          handleSnooze(5)
          return
        }
      }
      const lower = e.key.toLowerCase()
      if (lower === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      } else if (lower === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hudHideTimerRef.current !== null) {
          window.clearTimeout(hudHideTimerRef.current)
          hudHideTimerRef.current = null
        }
        setHudVisible((v) => !v)
      } else if (lower === 'd' && fullscreen.isFullscreen) {
        e.preventDefault()
        setBedsideDim((d) => !d)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ringingAlarm, handleDismiss, handleSnooze, fullscreen])

  const dialMarkers = useMemo<DialAlarmMarker[]>(
    () =>
      alarms.map((a) => ({
        id: a.id,
        time: a.time,
        label: a.label,
        enabled: a.enabled,
        isSnooze: a.isSnooze,
        nextMs: now ? getNextTriggerMs(a, now) : null,
      })),
    [alarms, now],
  )

  const nextAlarmCountdown = useMemo(() => {
    let minMs = Infinity
    for (const marker of dialMarkers) {
      if (marker.enabled && marker.nextMs !== null && marker.nextMs < minMs) {
        minMs = marker.nextMs
      }
    }
    if (!Number.isFinite(minMs)) return null
    return formatCountdown(minMs)
  }, [dialMarkers])

  const handleSubmitAlarm = () => {
    unlockAudio()
    if (!isValidHm(timeInput)) return
    const current = new Date()
    const currentHm = formatHm(current)
    const cleanLabel = labelInput.trim().slice(0, MAX_LABEL_LENGTH) || copy.defaultLabel

    if (dialSoundOn) playMechanicalClick('press', 0.3)

    if (editingId) {
      if (timeInput === currentHm) {
        firedMinuteKeyRef.current.add(`${editingId}@${getMinuteStamp(current)}`)
        setSameMinuteNotice(true)
      } else {
        setSameMinuteNotice(false)
      }
      commitAlarms((prev) =>
        prev.map((a) => {
          if (a.id !== editingId) return a
          const updated: AlarmItem = {
            ...a,
            time: timeInput,
            label: cleanLabel,
            sound: soundInput,
            enabled: true,
          }
          delete updated.targetMs
          delete updated.isSnooze
          return updated
        }),
      )
      setEditingId(null)
      setLabelInput('')
      setDraftDirty(false)
      return
    }

    const item: AlarmItem = {
      id: createAlarmId('alarm'),
      time: timeInput,
      label: cleanLabel,
      sound: soundInput,
      enabled: true,
    }
    if (item.time === currentHm) {
      firedMinuteKeyRef.current.add(`${item.id}@${getMinuteStamp(current)}`)
      setSameMinuteNotice(true)
    } else {
      setSameMinuteNotice(false)
    }
    commitAlarms((prev) => [...prev, item])
    setLabelInput('')
    setDraftDirty(false)
  }

  const startEditAlarm = (alarm: AlarmItem) => {
    unlockAudio()
    setEditingId(alarm.id)
    setTimeInput(alarm.time)
    setLabelInput(alarm.label)
    setSoundInput(alarm.sound)
    setDraftDirty(true)
    setSameMinuteNotice(false)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setLabelInput('')
    setDraftDirty(false)
  }

  const toggleAlarmEnabled = (id: string) => {
    unlockAudio()
    if (dialSoundOn) playMechanicalClick('switch', 0.25)
    const current = new Date()
    const currentHm = formatHm(current)
    const minuteStamp = getMinuteStamp(current)
    commitAlarms((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a
        const nextEnabled = !a.enabled
        if (nextEnabled) {
          if (a.time === currentHm) {
            firedMinuteKeyRef.current.add(`${a.id}@${minuteStamp}`)
          }
          if (typeof a.targetMs === 'number' && a.targetMs <= current.getTime()) {
            const nextAlarm: AlarmItem = { ...a, enabled: true }
            delete nextAlarm.targetMs
            return nextAlarm
          }
        }
        return { ...a, enabled: nextEnabled }
      }),
    )
  }

  const removeAlarm = (id: string) => {
    if (editingId === id) {
      cancelEdit()
    }
    if (hoveredAlarmId === id) {
      setHoveredAlarmId(null)
    }
    if (ringingAlarm?.id === id) {
      stopAllAlarmSounds()
    }
    setRingingQueue((prev) => prev.filter((a) => a.id !== id))
    commitAlarms((prev) => prev.filter((a) => a.id !== id))
  }

  const applySmartPreset = (preset: 'nap' | '1h' | 'nextHour' | 'morning') => {
    unlockAudio()
    if (dialSoundOn) playMechanicalClick('switch', 0.26)
    const base = new Date()
    if (preset === 'nap') {
      base.setMinutes(base.getMinutes() + 25)
      if (!labelInput.trim()) setLabelInput(copy.presetNapLabel)
    } else if (preset === '1h') {
      base.setMinutes(base.getMinutes() + 60)
    } else if (preset === 'nextHour') {
      base.setHours(base.getHours() + 1, 0, 0, 0)
    } else {
      base.setHours(7, 30, 0, 0)
      if (!labelInput.trim()) setLabelInput(copy.presetMorningLabel)
    }
    setEditingId(null)
    setTimeInput(formatHm(base))
    setDraftDirty(true)
    setSameMinuteNotice(false)
  }

  const selectAndPreviewSound = (sound: SoundPresetId) => {
    unlockAudio()
    setSoundInput(sound)
    stopAllAlarmSounds()
    playTonePreset(sound, volume)
  }

  const handleToggleNotify = async () => {
    unlockAudio()
    if (enableNotify) {
      setEnableNotify(false)
      return
    }
    const perm = await requestNotificationPermission()
    if (perm === 'granted') {
      setEnableNotify(true)
      setNotifyStatus('idle')
    } else if (perm === 'unsupported') {
      setEnableNotify(false)
      setNotifyStatus('unsupported')
    } else {
      setEnableNotify(false)
      setNotifyStatus('denied')
    }
  }

  const dateKey = now ? `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}` : ''
  const dateLine = useMemo(() => {
    if (!dateKey || !now) return ''
    try {
      return new Intl.DateTimeFormat(copy.dateLocale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(now)
    } catch {
      return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey, copy.dateLocale])

  const ctaTimeLabel = isValidHm(timeInput)
    ? formatTimeDisplay(timeInput, use12h)
    : timeInput

  const headerActions = (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <ToolButton
        variant="ghost"
        size="sm"
        onClick={() => {
          unlockAudio()
          setDialSoundOn((prev) => !prev)
        }}
        aria-label={dialSoundOn ? copy.dialSoundOn : copy.dialSoundOff}
        title={dialSoundOn ? copy.dialSoundOn : copy.dialSoundOff}
      >
        {dialSoundOn ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" />
        )}
      </ToolButton>
      <ToolButton
        variant={settingsOpen ? 'secondary' : 'ghost'}
        size="sm"
        aria-expanded={settingsOpen}
        aria-label={copy.settingsBtn}
        title={copy.settingsBtn}
        onClick={() => setSettingsOpen((o) => !o)}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
        {fullscreen.isFullscreen ? (
          <Minimize2 className="h-3.5 w-3.5" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" />
        )}
        <span>
          {fullscreen.isFullscreen ? copy.exitFullscreen : copy.fullscreen}
        </span>
      </ToolButton>
    </div>
  )

  const dialStageNode = (
    <AlarmDialStage
      now={now}
      alarms={dialMarkers}
      draftTime={timeInput}
      draftLabel={labelInput}
      editingId={editingId}
      hoveredAlarmId={hoveredAlarmId}
      draftDirty={draftDirty}
      ringingAlarm={
        ringingAlarm
          ? {
              id: ringingAlarm.id,
              time: ringingAlarm.time,
              label: ringingAlarm.label,
              queueCount: ringingQueue.length,
            }
          : null
      }
      use12h={use12h}
      isFullscreen={fullscreen.isFullscreen}
      fitViewport={!fullscreen.isFullscreen}
      dimmed={bedsideDim}
      dialSoundOn={dialSoundOn}
      copy={copy.dial}
      onDraftTimeChange={(hm) => {
        setTimeInput(hm)
        setDraftDirty(true)
        setSameMinuteNotice(false)
      }}
      onQuickCommit={handleSubmitAlarm}
      onSelectAlarm={(id) => {
        const target = alarms.find((a) => a.id === id)
        if (target) startEditAlarm(target)
      }}
      onHoverAlarm={setHoveredAlarmId}
      onSnooze={handleSnooze}
      onDismiss={handleDismiss}
    />
  )

  return (
    <div className="space-y-3.5">
      {/* Missed / Auto-Stopped Alarms Subtle Notice */}
      {missedNotices.length > 0 && !fullscreen.isFullscreen && (
        <div className="pt-panel border border-[var(--pt-border-strong)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="pt-label text-[var(--pt-accent)]">
                {copy.missedNoticeTitle}
              </div>
              <div className="flex flex-wrap gap-2">
                {missedNotices.map((m) => (
                  <ToolBadge key={m.id} tone="neutral">
                    {formatTimeDisplay(m.time, use12h)} · {m.label} (
                    {m.reason === 'autoStopped'
                      ? copy.autoStoppedReason
                      : copy.missedReason}
                    )
                  </ToolBadge>
                ))}
              </div>
            </div>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setMissedNotices([])}
            >
              <X className="h-3.5 w-3.5" />
              <span>{copy.dismissNotice}</span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* Unified Cockpit Stage (Supports Pure Bedside Fullscreen matching CountdownTimerTool) */}
      <div
        ref={stageRef}
        role={ringingAlarm ? 'alert' : undefined}
        aria-live={ringingAlarm ? 'assertive' : undefined}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
          fullscreen.isFullscreen && !hudVisible && !ringingAlarm && 'cursor-none',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {/* Pure Fullscreen Centerpiece — Dial + 3 Serene Pills */}
            <div className="flex w-full flex-col items-center justify-center">
              {dialStageNode}
            </div>

            {/* Minimal Auto-Hiding Bottom HUD (identical pattern to CountdownTimerTool + Bedside Dim) */}
            <div
              ref={hudRef}
              aria-hidden={!hudVisible}
              onMouseEnter={() => {
                hudHoveredRef.current = true
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onMouseLeave={() => {
                hudHoveredRef.current = false
                scheduleHudHide()
              }}
              onFocusCapture={() => {
                hudFocusedRef.current = true
                setHudVisible(true)
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  hudFocusedRef.current = false
                  scheduleHudHide()
                }
              }}
              className={cn(
                'fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3 transition-opacity duration-300',
                hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="pt-panel flex items-center gap-1.5 px-2.5 py-1.5">
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  <button
                    type="button"
                    aria-pressed={!use12h}
                    onClick={() => setUse12h(false)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      !use12h
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.toggle24hLabel}
                  </button>
                  <button
                    type="button"
                    aria-pressed={use12h}
                    onClick={() => setUse12h(true)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      use12h
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.toggle12hLabel}
                  </button>
                </div>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setBedsideDim((d) => !d)}
                >
                  {bedsideDim ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                  <span>{bedsideDim ? copy.brightMode : copy.dimMode}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    unlockAudio()
                    setDialSoundOn((prev) => !prev)
                  }}
                >
                  {dialSoundOn ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{dialSoundOn ? copy.dialSoundOn : copy.dialSoundOff}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            </div>
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  title={copy.toggleClockFormatTitle}
                  onClick={() => {
                    unlockAudio()
                    setUse12h((prev) => !prev)
                  }}
                  className="pt-mono inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-border-strong)]"
                >
                  <span>{now ? formatLiveClock(now, use12h) : '--:--:--'}</span>
                  <span className="text-[10px] font-semibold text-[var(--pt-ink-muted)]">
                    {use12h ? copy.toggle12hLabel : copy.toggle24hLabel}
                  </span>
                </button>
                <ToolBadge
                  tone={ringingAlarm ? 'danger' : nextAlarmCountdown ? 'accent' : 'neutral'}
                >
                  {ringingAlarm
                    ? copy.ringingTitle
                    : nextAlarmCountdown
                      ? copy.nextAlarmIn(nextAlarmCountdown)
                      : copy.noActiveAlarm}
                </ToolBadge>
                {dateLine && (
                  <span className="hidden text-xs text-[var(--pt-ink-muted)] xl:inline">
                    {dateLine}
                  </span>
                )}
              </div>
              {headerActions}
            </div>

            {/* Progressive Sound & Alert Settings Tray (toggled by header ⚙ icon) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.settingsBtn}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="hidden text-[11px] text-[var(--pt-ink-muted)] sm:inline">
                      {copy.soundHint}
                    </span>
                    <button
                      type="button"
                      aria-label={copy.settingsBtn}
                      onClick={() => setSettingsOpen(false)}
                      className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Click-to-Preview Ringtone Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {VALID_SOUNDS.map((sound) => {
                    const active = soundInput === sound
                    return (
                      <button
                        key={sound}
                        type="button"
                        aria-pressed={active}
                        data-active={active ? 'true' : 'false'}
                        onClick={() => selectAndPreviewSound(sound)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {active && <Volume2 className="h-3 w-3 shrink-0" />}
                        <span>{copy.soundOptions[sound]}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Volume + Pre-flight Readiness Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <div className="flex min-w-[130px] flex-1 items-center gap-2">
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                    <input
                      type="range"
                      min={10}
                      max={100}
                      aria-label={copy.volumeAria}
                      value={Math.round(volume * 100)}
                      onChange={(e) => setVolume(Number(e.target.value) / 100)}
                      className="w-full max-w-[160px] accent-[var(--pt-accent)]"
                    />
                    <span className="pt-mono w-8 text-[11px] tabular-nums text-[var(--pt-ink-muted)]">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={gentleWake}
                      title={copy.gentleWakeTitle}
                      onClick={() => setGentleWake((v) => !v)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        gentleWake
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{copy.gentleWakeLabel}</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={keepAwake}
                      title={
                        !wakeLock.supported
                          ? copy.wakeUnsupportedTitle
                          : wakeLock.active
                            ? copy.wakeActiveTitle
                            : copy.keepAwakeLabel
                      }
                      onClick={() => setKeepAwake((v) => !v)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        keepAwake
                          ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          keepAwake && wakeLock.active
                            ? 'bg-[var(--pt-success)]'
                            : keepAwake
                              ? 'bg-[var(--pt-accent)]'
                              : 'bg-[var(--pt-border-strong)]',
                        )}
                      />
                      <span>{copy.keepAwakeLabel}</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={enableNotify}
                      title={
                        notifyStatus === 'denied'
                          ? copy.notifyDeniedHint
                          : notifyStatus === 'unsupported'
                            ? copy.notifyUnsupportedHint
                            : copy.notifyLabel
                      }
                      onClick={() => void handleToggleNotify()}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        enableNotify
                          ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      <BellRing className="h-3 w-3" />
                      <span>{copy.notifyLabel}</span>
                    </button>
                  </div>
                </div>

                {notifyStatus === 'denied' && (
                  <p className="text-xs text-[var(--pt-danger)]">
                    {copy.notifyDeniedHint}
                  </p>
                )}
              </div>
            )}

            {/* Single-Focus Centered 24h Solar Dial Centerpiece */}
            <div className="flex flex-col items-center py-1 lg:my-auto">
              {dialStageNode}

              {/* Streamlined Inline Set Bar directly under the dial */}
              <div className="mt-4 flex w-full max-w-xl flex-wrap items-center justify-center gap-2">
                <ToolInput
                  type="time"
                  size="sm"
                  value={timeInput}
                  aria-label={copy.clockTitle}
                  onChange={(e) => {
                    setTimeInput(e.target.value)
                    setDraftDirty(true)
                    setSameMinuteNotice(false)
                  }}
                  className="w-[116px] shrink-0 pt-mono font-bold tabular-nums"
                />
                <ToolInput
                  size="sm"
                  value={labelInput}
                  maxLength={MAX_LABEL_LENGTH}
                  onChange={(e) => {
                    setLabelInput(e.target.value.slice(0, MAX_LABEL_LENGTH))
                    setDraftDirty(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmitAlarm()
                  }}
                  placeholder={copy.labelPlaceholder}
                  className="min-w-[150px] flex-1"
                />
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={handleSubmitAlarm}
                    disabled={!isValidHm(timeInput)}
                  >
                    {editingId ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {editingId
                        ? copy.saveChanges(ctaTimeLabel)
                        : copy.addAlarm(ctaTimeLabel)}
                    </span>
                  </ToolButton>
                  {editingId && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={cancelEdit}
                      aria-label={copy.cancelEdit}
                    >
                      <X className="h-3.5 w-3.5" />
                    </ToolButton>
                  )}
                </div>
              </div>

              {sameMinuteNotice && (
                <p className="mt-2 text-center text-xs font-medium text-[var(--pt-accent)]">
                  {copy.sameMinuteHint}
                </p>
              )}

              {/* 1-Tap Smart Presets */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applySmartPreset('nap')}
                  className="pt-chip cursor-pointer px-3 py-1 text-xs font-semibold"
                >
                  {copy.presetNap}
                </button>
                <button
                  type="button"
                  onClick={() => applySmartPreset('1h')}
                  className="pt-chip cursor-pointer px-3 py-1 text-xs font-semibold"
                >
                  {copy.preset1h}
                </button>
                <button
                  type="button"
                  onClick={() => applySmartPreset('nextHour')}
                  className="pt-chip cursor-pointer px-3 py-1 text-xs font-semibold"
                >
                  {copy.presetNextHour}
                </button>
                <button
                  type="button"
                  onClick={() => applySmartPreset('morning')}
                  className="pt-chip cursor-pointer px-3 py-1 text-xs font-semibold"
                >
                  {copy.presetMorning}
                </button>
              </div>
            </div>

            {/* Integrated Armed Alarms Dock — only rendered when >= 1 alarm exists (hover-synced with 24h dial arcs) */}
            {alarms.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-[var(--pt-border-subtle)] pt-4">
                <div className="flex items-center justify-between px-0.5">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.listTitle(alarms.length)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {alarms.map((alarm) => {
                    const nextMs = now ? getNextTriggerMs(alarm, now) : null
                    const alarmDesc = `${formatTimeDisplay(alarm.time, use12h)} ${alarm.label}`
                    const isEditing = editingId === alarm.id
                    const isHovered = hoveredAlarmId === alarm.id
                    return (
                      <div
                        key={alarm.id}
                        onMouseEnter={() => setHoveredAlarmId(alarm.id)}
                        onMouseLeave={() =>
                          setHoveredAlarmId((curr) =>
                            curr === alarm.id ? null : curr,
                          )
                        }
                        className={cn(
                          'pt-row-card flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors',
                          !alarm.enabled && 'opacity-60',
                          (isEditing || isHovered) &&
                            'border-[var(--pt-accent)]',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              'h-2.5 w-2.5 shrink-0 rounded-full transition-transform',
                              alarm.enabled
                                ? 'bg-[var(--pt-accent)]'
                                : 'bg-[var(--pt-border-strong)]',
                              isHovered && 'scale-125',
                            )}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="pt-mono text-lg font-bold tabular-nums leading-none text-[var(--pt-ink)]">
                                {formatTimeDisplay(alarm.time, use12h)}
                              </span>
                              <span className="truncate text-xs font-semibold text-[var(--pt-ink-soft)]">
                                {alarm.label}
                              </span>
                              {alarm.isSnooze && (
                                <ToolBadge tone="accent2">
                                  {copy.snoozeBadge}
                                </ToolBadge>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                              <span>{copy.soundOptions[alarm.sound]}</span>
                              {alarm.enabled && nextMs !== null && (
                                <>
                                  <span>·</span>
                                  <span className="text-[var(--pt-accent)]">
                                    {copy.perAlarmIn(formatCountdown(nextMs))}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={alarm.enabled}
                            aria-label={copy.toggleAlarmAria(alarmDesc)}
                            data-checked={alarm.enabled ? 'true' : 'false'}
                            onClick={() => toggleAlarmEnabled(alarm.id)}
                            className={cn(
                              'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center transition-colors',
                              alarm.enabled
                                ? 'bg-[var(--pt-accent)]'
                                : 'bg-[var(--pt-surface-alt)]',
                            )}
                          >
                            <span
                              className={cn(
                                'pt-toggle-thumb inline-block h-3.5 w-3.5 bg-[var(--pt-surface-elevated)] transition-transform',
                                alarm.enabled
                                  ? 'translate-x-4'
                                  : 'translate-x-0.5',
                              )}
                            />
                          </button>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            aria-label={copy.editAlarmAria(alarmDesc)}
                            onClick={() => startEditAlarm(alarm)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            aria-label={copy.deleteAlarmAria(alarmDesc)}
                            onClick={() => removeAlarm(alarm.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </ToolButton>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </ToolPanel>
        )}
      </div>

      {/* Operation Hint & Fullscreen Shortcut (outside the tool panel for a distraction-free first screen) */}
      <p className="flex flex-wrap items-center justify-between gap-2 px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span>{copy.dial.dragHint}</span>
        <span>{ringingAlarm ? copy.ringingShortcutHint : copy.tabHint}</span>
      </p>
    </div>
  )
}
