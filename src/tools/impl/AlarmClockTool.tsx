import { Bell, BellRing, Check, Pencil, Plus, Trash2, Volume2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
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
import {
  notifyLocal,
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
import { useWakeLock } from '#/tools/time/useFullscreenWakeLock'

interface AlarmItem {
  id: string
  time: string // HH:MM
  label: string
  sound: SoundPresetId
  enabled: boolean
  days: number[] // 0=Sun..6=Sat; empty = one-shot
  targetMs?: number // Exact trigger timestamp (used for snooze)
  isSnooze?: boolean
}

interface AlarmPreferences {
  volume: number
  enableNotify: boolean
  keepAwake: boolean
  use12h: boolean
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
const MAX_LABEL_LENGTH = 80

const VALID_SOUNDS: readonly SoundPresetId[] = [
  'bell',
  'chime',
  'digital',
  'arpeggio',
  'soft',
]

const WEEKDAYS_PRESET = [1, 2, 3, 4, 5]
const WEEKENDS_PRESET = [0, 6]
const EVERYDAY_PRESET = [0, 1, 2, 3, 4, 5, 6]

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

function formatClockDisplay(date: Date, use12h: boolean): string {
  const h24 = date.getHours()
  const m = pad2(date.getMinutes())
  const s = pad2(date.getSeconds())
  if (!use12h) return `${pad2(h24)}:${m}:${s}`
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = pad2(h24 % 12 || 12)
  return `${h12}:${m}:${s} ${period}`
}

function stripSnoozeSuffix(label: string): string {
  return label.replace(/(?:\s*\(\+\d+m\))+$/u, '').trim()
}

function sameDays(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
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
  for (let offset = 0; offset <= 8; offset++) {
    const candidate = new Date(
      after.getFullYear(),
      after.getMonth(),
      after.getDate() + offset,
      parsed.h,
      parsed.m,
      0,
      0,
    )
    if (candidate.getTime() <= afterMs) continue
    if (alarm.days.length === 0 || alarm.days.includes(candidate.getDay())) {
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
    const days = Array.isArray(obj.days)
      ? Array.from(
          new Set(
            obj.days.filter(
              (d): d is number =>
                typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6,
            ),
          ),
        ).sort((a, b) => a - b)
      : []
    const isSnooze = obj.isSnooze === true || id.startsWith('snooze-')
    const alarm: AlarmItem = {
      id,
      time: obj.time,
      label,
      sound,
      enabled,
      days,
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
  }
  if (!raw || typeof raw !== 'object') return defaults
  const obj = raw as Record<string, unknown>
  const vol =
    typeof obj.volume === 'number' && Number.isFinite(obj.volume)
      ? Math.min(1, Math.max(0.1, obj.volume))
      : defaults.volume
  const canNotify =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  return {
    volume: vol,
    enableNotify: Boolean(obj.enableNotify) && canNotify,
    keepAwake: typeof obj.keepAwake === 'boolean' ? obj.keepAwake : defaults.keepAwake,
    use12h: typeof obj.use12h === 'boolean' ? obj.use12h : defaults.use12h,
  }
}

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    clockEyebrow: string
    clockTitle: string
    addEyebrow: string
    addTitle: string
    editEyebrow: string
    editTitle: string
    listEyebrow: string
    listTitle: string
    timeLabel: string
    labelInput: string
    labelPlaceholder: string
    soundLabel: string
    soundOptions: Record<SoundPresetId, string>
    testSound: string
    volumeLabel: string
    repeatLabel: string
    onceLabel: string
    weekdaysPreset: string
    weekendsPreset: string
    everyDayPreset: string
    weekdays: string[]
    addAlarm: string
    saveChanges: string
    cancelEdit: string
    quickPresets: string
    in15m: string
    in30m: string
    nextHour: string
    desktopNotify: string
    notifyDeniedHint: string
    notifyUnsupportedHint: string
    keepAwake: string
    use12hLabel: string
    wakeActive: string
    wakePaused: string
    wakeUnsupported: string
    emptyAlarms: string
    nextAlarmIn: (str: string) => string
    perAlarmIn: (str: string) => string
    noActiveAlarm: string
    ringingTitle: string
    ringingShortcutHint: string
    snooze5: string
    snooze10: string
    dismiss: string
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
  }
> = {
  en: {
    dateLocale: 'en-US',
    clockEyebrow: 'Live System Clock',
    clockTitle: 'Online Alarm Clock',
    addEyebrow: 'Create Reminder',
    addTitle: 'New Alarm',
    editEyebrow: 'Update Reminder',
    editTitle: 'Edit Alarm',
    listEyebrow: 'Scheduled Alarms',
    listTitle: 'Your Alarms',
    timeLabel: 'Alarm Time',
    labelInput: 'Label',
    labelPlaceholder: 'e.g. Standup Meeting, Power Nap, Take Break…',
    soundLabel: 'Ringtone',
    soundOptions: {
      bell: 'Classic Bell',
      chime: 'Warm Chime',
      digital: 'Radar Beep',
      arpeggio: 'Morning Arpeggio',
      soft: 'Soft Tone',
    },
    testSound: 'Preview',
    volumeLabel: 'Volume',
    repeatLabel: 'Repeat Days (leave blank for one-time)',
    onceLabel: 'Once',
    weekdaysPreset: 'Weekdays',
    weekendsPreset: 'Weekends',
    everyDayPreset: 'Every Day',
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    addAlarm: 'Add Alarm',
    saveChanges: 'Save Changes',
    cancelEdit: 'Cancel',
    quickPresets: 'Quick Fill',
    in15m: '+15 min',
    in30m: '+30 min',
    nextHour: 'Next Hour',
    desktopNotify: 'Desktop notifications',
    notifyDeniedHint: 'Browser notifications are blocked in site settings.',
    notifyUnsupportedHint: 'Desktop notifications are not supported in this browser.',
    keepAwake: 'Keep screen awake while alarms armed',
    use12hLabel: '12-hour clock display',
    wakeActive: 'Screen Awake',
    wakePaused: 'Wake Lock Paused',
    wakeUnsupported: 'Wake Lock Unsupported',
    emptyAlarms: 'No alarms set yet. Add a time above to schedule a browser alert.',
    nextAlarmIn: (str) => `Next alarm in ${str}`,
    perAlarmIn: (str) => `in ${str}`,
    noActiveAlarm: 'No armed alarms',
    ringingTitle: 'Alarm Ringing!',
    ringingShortcutHint: 'Esc to stop · Space or S to snooze 5m',
    snooze5: 'Snooze 5m',
    snooze10: 'Snooze 10m',
    dismiss: 'Stop Alarm',
    defaultLabel: 'Alarm',
    tabHint: 'Keep this browser tab open so scheduled alarms can sound on time.',
    sameMinuteHint:
      'That time matches the current minute, so it was scheduled for the next occurrence (tomorrow).',
    missedNoticeTitle: 'Missed / Auto-Stopped Alarms',
    missedReason: 'Missed while tab was inactive',
    autoStoppedReason: 'Auto-stopped after 5 min',
    dismissNotice: 'Dismiss',
    editAlarmAria: (label) => `Edit alarm ${label}`,
    deleteAlarmAria: (label) => `Delete alarm ${label}`,
    toggleAlarmAria: (label) => `Toggle alarm ${label}`,
    snoozeBadge: 'Snooze',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    clockEyebrow: '当前本地时间',
    clockTitle: '在线闹钟',
    addEyebrow: '新建提醒',
    addTitle: '添加定点闹钟',
    editEyebrow: '修改提醒',
    editTitle: '编辑闹钟',
    listEyebrow: '闹钟列表',
    listTitle: '已设置的闹钟',
    timeLabel: '响铃时刻',
    labelInput: '备注标签',
    labelPlaceholder: '例如：下午茶、线上会议、午休起床…',
    soundLabel: '提示铃声',
    soundOptions: {
      bell: '经典铃声',
      chime: '柔和和弦',
      digital: '电子蜂鸣',
      arpeggio: '晨间琶音',
      soft: '轻柔提示',
    },
    testSound: '试听',
    volumeLabel: '音量',
    repeatLabel: '重复周期（不选则默认仅响铃一次）',
    onceLabel: '单次',
    weekdaysPreset: '工作日',
    weekendsPreset: '周末',
    everyDayPreset: '每天',
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    addAlarm: '添加闹钟',
    saveChanges: '保存修改',
    cancelEdit: '取消',
    quickPresets: '快捷填入',
    in15m: '15 分钟后',
    in30m: '30 分钟后',
    nextHour: '下一个整点',
    desktopNotify: '开启系统桌面通知',
    notifyDeniedHint: '浏览器已拒绝通知权限，请在站点设置中手动允许。',
    notifyUnsupportedHint: '当前浏览器不支持系统桌面通知。',
    keepAwake: '有开启的闹钟时保持屏幕常亮',
    use12hLabel: '12 小时制显示',
    wakeActive: '防熄屏生效中',
    wakePaused: '防熄屏待机',
    wakeUnsupported: '不支持防熄屏',
    emptyAlarms: '暂无闹钟，请在上方选择响铃时间并添加。',
    nextAlarmIn: (str) => `距下次响铃还有 ${str}`,
    perAlarmIn: (str) => `还有 ${str}`,
    noActiveAlarm: '当前无启用中的闹钟',
    ringingTitle: '闹钟时间到！',
    ringingShortcutHint: '按 Esc 停止 · 按空格或 S 小睡 5 分钟',
    snooze5: '小睡 5 分钟',
    snooze10: '小睡 10 分钟',
    dismiss: '关闭闹钟',
    defaultLabel: '定时闹钟',
    tabHint: '请保持本网页标签页开启，以便到点准时响铃提醒。',
    sameMinuteHint: '该时刻与当前分钟相同，已自动安排到下一次（明天或下一个重复日）响铃。',
    missedNoticeTitle: '错过的闹钟提醒',
    missedReason: '标签页休眠期间已过时',
    autoStoppedReason: '响铃满 5 分钟后已自动停止',
    dismissNotice: '知道了',
    editAlarmAria: (label) => `编辑闹钟 ${label}`,
    deleteAlarmAria: (label) => `删除闹钟 ${label}`,
    toggleAlarmAria: (label) => `开关闹钟 ${label}`,
    snoozeBadge: '小睡',
  },
  ja: {
    dateLocale: 'ja-JP',
    clockEyebrow: '現在のローカル時刻',
    clockTitle: 'オンライン目覚まし時計',
    addEyebrow: 'リマインダー作成',
    addTitle: '新しいアラーム',
    editEyebrow: 'リマインダー編集',
    editTitle: 'アラームを編集',
    listEyebrow: '登録済みアラーム',
    listTitle: 'アラーム一覧',
    timeLabel: 'アラーム時刻',
    labelInput: 'ラベル',
    labelPlaceholder: '例：オンライン会議、仮眠、休憩…',
    soundLabel: 'アラーム音',
    soundOptions: {
      bell: 'クラシックベル',
      chime: 'チャイム',
      digital: '電子音',
      arpeggio: 'モーニングアルペジオ',
      soft: 'ソフトトーン',
    },
    testSound: '試聴',
    volumeLabel: '音量',
    repeatLabel: '繰り返し曜日（未選択なら1回のみ）',
    onceLabel: '1回のみ',
    weekdaysPreset: '平日',
    weekendsPreset: '週末',
    everyDayPreset: '毎日',
    weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    addAlarm: 'アラーム追加',
    saveChanges: '変更を保存',
    cancelEdit: 'キャンセル',
    quickPresets: 'クイック入力',
    in15m: '15分後',
    in30m: '30分後',
    nextHour: '次の正時',
    desktopNotify: 'デスクトップ通知を有効にする',
    notifyDeniedHint: '通知がブロックされています。ブラウザのサイト設定から許可してください。',
    notifyUnsupportedHint: 'このブラウザはデスクトップ通知に対応していません。',
    keepAwake: 'アラーム待機中はスリープ防止',
    use12hLabel: '12時間表記で表示',
    wakeActive: 'スリープ防止中',
    wakePaused: 'スリープ防止待機',
    wakeUnsupported: 'スリープ防止非対応',
    emptyAlarms: 'アラームはまだありません。上のフォームから時刻を登録してください。',
    nextAlarmIn: (str) => `次のアラームまで ${str}`,
    perAlarmIn: (str) => `あと ${str}`,
    noActiveAlarm: '有効なアラームはありません',
    ringingTitle: 'アラーム鳴動中！',
    ringingShortcutHint: 'Esc で停止 · Space または S で 5分スヌーズ',
    snooze5: 'スヌーズ 5分',
    snooze10: 'スヌーズ 10分',
    dismiss: '停止',
    defaultLabel: 'アラーム',
    tabHint: '設定時刻に鳴動させるため、このブラウザタブを開いたままにしてください。',
    sameMinuteHint: '現在の分と一致するため、次回（明日または次の設定曜日）に予約されました。',
    missedNoticeTitle: '見逃し／自動停止されたアラーム',
    missedReason: 'スリープ・非アクティブ中に時刻を経過',
    autoStoppedReason: '5分経過後に自動停止',
    dismissNotice: '閉じる',
    editAlarmAria: (label) => `アラーム ${label} を編集`,
    deleteAlarmAria: (label) => `アラーム ${label} を削除`,
    toggleAlarmAria: (label) => `アラーム ${label} を切替`,
    snoozeBadge: 'スヌーズ',
  },
}

export function AlarmClockTool() {
  const copy = useLocalizedCopy(COPY)
  const firedMinuteKeyRef = useRef<Set<string>>(new Set())
  const lastMinuteStampRef = useRef<string>('')
  const lastTickMsRef = useRef<number | null>(null)
  const alarmsRef = useRef<AlarmItem[]>([])
  const formPanelRef = useRef<HTMLDivElement>(null)
  const ringingBannerRef = useRef<HTMLDivElement>(null)
  const originalTitleRef = useRef<string | null>(null)

  const [now, setNow] = useState<Date | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [alarms, setAlarms] = useState<AlarmItem[]>([])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [timeInput, setTimeInput] = useState('09:00')
  const [labelInput, setLabelInput] = useState('')
  const [soundInput, setSoundInput] = useState<SoundPresetId>('bell')
  const [daysInput, setDaysInput] = useState<number[]>([])
  const [volume, setVolume] = useState(0.75)
  const [enableNotify, setEnableNotify] = useState(false)
  const [notifyStatus, setNotifyStatus] = useState<
    'idle' | 'denied' | 'unsupported'
  >('idle')
  const [keepAwake, setKeepAwake] = useState(false)
  const [use12h, setUse12h] = useState(false)
  const [sameMinuteNotice, setSameMinuteNotice] = useState(false)
  const [missedNotices, setMissedNotices] = useState<MissedAlarmNotice[]>([])

  const [ringingQueue, setRingingQueue] = useState<AlarmItem[]>([])
  const ringingAlarm = ringingQueue[0] ?? null
  const ringingAlarmRef = useRef<AlarmItem | null>(null)
  ringingAlarmRef.current = ringingAlarm

  // Live refs so changing volume/notify/copy never tears down running intervals
  const volumeRef = useRef(volume)
  volumeRef.current = volume
  const enableNotifyRef = useRef(enableNotify)
  enableNotifyRef.current = enableNotify
  const ringingTitleRef = useRef(copy.ringingTitle)
  ringingTitleRef.current = copy.ringingTitle
  const use12hRef = useRef(use12h)
  use12hRef.current = use12h

  const commitAlarms = useCallback(
    (updater: AlarmItem[] | ((prev: AlarmItem[]) => AlarmItem[])) => {
      const next =
        typeof updater === 'function' ? updater(alarmsRef.current) : updater
      const sorted = [...next].sort((a, b) => a.time.localeCompare(b.time))
      alarmsRef.current = sorted
      setAlarms(sorted)
      safeSaveStorage(STORAGE_KEY, sorted)
    },
    [],
  )

  const hasEnabled = useMemo(() => alarms.some((a) => a.enabled), [alarms])
  const wakeLock = useWakeLock(keepAwake && (hasEnabled || Boolean(ringingAlarm)))

  // Hydrate persisted alarms & preferences and set sensible default time
  useEffect(() => {
    const d = new Date()
    setNow(d)
    lastTickMsRef.current = d.getTime()
    lastMinuteStampRef.current = getMinuteStamp(d)

    const plus15 = new Date(d.getTime() + 15 * 60 * 1000)
    setTimeInput(formatHm(plus15))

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
    }
    safeSaveStorage(PREFS_STORAGE_KEY, prefs)
  }, [hydrated, volume, enableNotify, keepAwake, use12h])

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

        // 2. Scheduled HH:MM alarm (handles normal tick, DST, and background-tab sleep catch-up)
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
            if (alarm.days.length === 0) {
              changed = true
              nextAlarms.push({ ...alarm, enabled: false })
              continue
            }
          }
          nextAlarms.push(alarm)
        } else {
          // Missed by more than 15 minutes (e.g. laptop slept). Check if a newer recurrence fell within 15 min.
          const recentDue = getNextTriggerDate(
            alarm,
            new Date(nowMs - CATCHUP_WINDOW_MS),
          )
          if (recentDue && recentDue.getTime() <= nowMs) {
            const dueStamp = getMinuteStamp(recentDue)
            const dedupeKey = `${alarm.id}@${dueStamp}`
            if (!firedMinuteKeyRef.current.has(dedupeKey)) {
              firedMinuteKeyRef.current.add(dedupeKey)
              triggered.push(alarm)
              if (alarm.days.length === 0) {
                changed = true
                nextAlarms.push({ ...alarm, enabled: false })
                continue
              }
            }
            nextAlarms.push(alarm)
          } else {
            missed.push({
              id: `${alarm.id}-missed-${firstDue.getTime()}`,
              time: alarm.time,
              label: alarm.label,
              reason: 'missed',
            })
            if (alarm.days.length === 0) {
              changed = true
              nextAlarms.push({ ...alarm, enabled: false })
              continue
            }
            nextAlarms.push(alarm)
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
        setRingingQueue((prev) => {
          const added = triggered.filter((t) => !prev.some((p) => p.id === t.id))
          return added.length > 0 ? [...prev, ...added] : prev
        })
        playTonePreset(triggered[0].sound, volumeRef.current)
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

  // Repeat alarm chime while ringing + auto-stop after 5 unattended minutes
  const ringingId = ringingAlarm?.id ?? null
  const ringingSound = ringingAlarm?.sound ?? null
  useEffect(() => {
    if (!ringingId || !ringingSound) return

    ringingBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })

    const chimeId = window.setInterval(() => {
      playTonePreset(ringingSound, volumeRef.current)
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

  // Update browser tab title while an alarm is ringing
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
        days: [],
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

  // Keyboard shortcuts while ringing: Esc = Stop, Space / S = Snooze 5m
  useEffect(() => {
    if (!ringingAlarm) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        e.preventDefault()
        handleDismiss()
      } else if (e.code === 'Space' || e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSnooze(5)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ringingAlarm, handleDismiss, handleSnooze])

  const nextAlarmCountdown = useMemo(() => {
    if (!now) return null
    let minMs = Infinity
    for (const alarm of alarms) {
      const ms = getNextTriggerMs(alarm, now)
      if (ms !== null && ms < minMs) minMs = ms
    }
    if (!Number.isFinite(minMs)) return null
    return formatCountdown(minMs)
  }, [alarms, now])

  const handleSubmitAlarm = () => {
    unlockAudio()
    if (!isValidHm(timeInput)) return
    const current = new Date()
    const currentHm = formatHm(current)
    const cleanLabel = labelInput.trim().slice(0, MAX_LABEL_LENGTH) || copy.defaultLabel
    const sortedDays = [...daysInput].sort((a, b) => a - b)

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
            days: sortedDays,
          }
          delete updated.targetMs
          delete updated.isSnooze
          return updated
        }),
      )
      setEditingId(null)
      setLabelInput('')
      setDaysInput([])
      return
    }

    const item: AlarmItem = {
      id: createAlarmId('alarm'),
      time: timeInput,
      label: cleanLabel,
      sound: soundInput,
      enabled: true,
      days: sortedDays,
    }
    if (item.time === currentHm) {
      firedMinuteKeyRef.current.add(`${item.id}@${getMinuteStamp(current)}`)
      setSameMinuteNotice(true)
    } else {
      setSameMinuteNotice(false)
    }
    commitAlarms((prev) => [...prev, item])
    setLabelInput('')
  }

  const startEditAlarm = (alarm: AlarmItem) => {
    unlockAudio()
    setEditingId(alarm.id)
    setTimeInput(alarm.time)
    setLabelInput(alarm.label)
    setSoundInput(alarm.sound)
    setDaysInput([...alarm.days])
    setSameMinuteNotice(false)
    formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setLabelInput('')
    setDaysInput([])
  }

  const toggleDay = (d: number) => {
    setDaysInput((prev) =>
      prev.includes(d)
        ? prev.filter((x) => x !== d)
        : [...prev, d].sort((a, b) => a - b),
    )
  }

  const toggleAlarmEnabled = (id: string) => {
    unlockAudio()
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
    if (ringingAlarm?.id === id) {
      stopAllAlarmSounds()
    }
    setRingingQueue((prev) => prev.filter((a) => a.id !== id))
    commitAlarms((prev) => prev.filter((a) => a.id !== id))
  }

  const fillQuickOffset = (mode: '15m' | '30m' | 'nextHour') => {
    unlockAudio()
    const base = new Date()
    if (mode === '15m') base.setMinutes(base.getMinutes() + 15)
    else if (mode === '30m') base.setMinutes(base.getMinutes() + 30)
    else {
      base.setHours(base.getHours() + 1, 0, 0, 0)
    }
    setTimeInput(formatHm(base))
    setSameMinuteNotice(false)
  }

  const handleTestSound = () => {
    unlockAudio()
    stopAllAlarmSounds()
    playTonePreset(soundInput, volume)
  }

  const handleToggleNotify = async (next: boolean) => {
    if (next) {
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
    } else {
      setEnableNotify(false)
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

  const wakeBadge = keepAwake ? (
    !wakeLock.supported ? (
      <ToolBadge tone="neutral">{copy.wakeUnsupported}</ToolBadge>
    ) : wakeLock.active ? (
      <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
    ) : (
      <ToolBadge tone="neutral">{copy.wakePaused}</ToolBadge>
    )
  ) : null

  return (
    <div className="space-y-4">
      {/* Ringing Alert Banner */}
      {ringingAlarm && (
        <div
          ref={ringingBannerRef}
          role="alert"
          aria-live="assertive"
          className="pt-panel border-2 border-[var(--pt-danger)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BellRing className="h-7 w-7 shrink-0 animate-bounce text-[var(--pt-danger)]" />
              <div>
                <div className="pt-label text-[var(--pt-danger)]">
                  {copy.ringingTitle}
                </div>
                <div className="pt-mono text-2xl font-bold text-[var(--pt-ink)]">
                  {formatTimeDisplay(ringingAlarm.time, use12h)} · {ringingAlarm.label}
                  {ringingQueue.length > 1 && (
                    <span className="ml-2 text-sm text-[var(--pt-danger)]">
                      (+{ringingQueue.length - 1})
                    </span>
                  )}
                </div>
                <div className="mt-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {copy.ringingShortcutHint}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleSnooze(5)}
              >
                {copy.snooze5}
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleSnooze(10)}
              >
                {copy.snooze10}
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleDismiss}
              >
                {copy.dismiss}
              </ToolButton>
            </div>
          </div>
        </div>
      )}

      {/* Missed / Auto-Stopped Alarms Subtle Notice */}
      {missedNotices.length > 0 && (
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

      {/* Live Clock Header */}
      <ToolPanel
        eyebrow={copy.clockEyebrow}
        title={copy.clockTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {wakeBadge}
            <ToolBadge tone={nextAlarmCountdown ? 'accent' : 'neutral'}>
              {nextAlarmCountdown
                ? copy.nextAlarmIn(nextAlarmCountdown)
                : copy.noActiveAlarm}
            </ToolBadge>
          </div>
        }
      >
        <div className="flex flex-col items-center py-4 text-center">
          <div className="pt-mono select-none text-[clamp(2.4rem,9vw,5.4rem)] font-bold leading-none tabular-nums text-[var(--pt-ink)]">
            {now ? formatClockDisplay(now, use12h) : '--:--:--'}
          </div>
          {dateLine && (
            <div className="mt-3 text-sm text-[var(--pt-ink-soft)]">{dateLine}</div>
          )}
          <p className="mt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.tabHint}
          </p>
        </div>
      </ToolPanel>

      {/* Add / Edit Alarm */}
      <div ref={formPanelRef}>
        <ToolPanel
          eyebrow={editingId ? copy.editEyebrow : copy.addEyebrow}
          title={editingId ? copy.editTitle : copy.addTitle}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pt-label">{copy.quickPresets}:</span>
              <button
                type="button"
                onClick={() => fillQuickOffset('15m')}
                className="pt-chip px-2.5 py-1 font-semibold"
              >
                {copy.in15m}
              </button>
              <button
                type="button"
                onClick={() => fillQuickOffset('30m')}
                className="pt-chip px-2.5 py-1 font-semibold"
              >
                {copy.in30m}
              </button>
              <button
                type="button"
                onClick={() => fillQuickOffset('nextHour')}
                className="pt-chip px-2.5 py-1 font-semibold"
              >
                {copy.nextHour}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <ToolField label={copy.timeLabel} className="sm:col-span-3">
                <ToolInput
                  type="time"
                  value={timeInput}
                  onChange={(e) => {
                    setTimeInput(e.target.value)
                    setSameMinuteNotice(false)
                  }}
                />
              </ToolField>
              <ToolField label={copy.labelInput} className="sm:col-span-4">
                <ToolInput
                  value={labelInput}
                  maxLength={MAX_LABEL_LENGTH}
                  onChange={(e) =>
                    setLabelInput(e.target.value.slice(0, MAX_LABEL_LENGTH))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmitAlarm()
                  }}
                  placeholder={copy.labelPlaceholder}
                />
              </ToolField>
              <ToolField label={copy.soundLabel} className="sm:col-span-5">
                <div className="flex flex-wrap items-center gap-2">
                  <ToolSelect
                    value={soundInput}
                    onChange={(e) => setSoundInput(e.target.value as SoundPresetId)}
                    className="w-auto max-w-full flex-1"
                  >
                    {VALID_SOUNDS.map((k) => (
                      <option key={k} value={k}>
                        {copy.soundOptions[k]}
                      </option>
                    ))}
                  </ToolSelect>
                  <ToolButton
                    variant="secondary"
                    size="md"
                    onClick={handleTestSound}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{copy.testSound}</span>
                  </ToolButton>
                </div>
              </ToolField>
            </div>

            <ToolField label={copy.repeatLabel}>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={daysInput.length === 0}
                    data-active={daysInput.length === 0 ? 'true' : 'false'}
                    onClick={() => setDaysInput([])}
                    className="pt-chip px-2.5 py-1 text-xs font-semibold"
                  >
                    {copy.onceLabel}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sameDays(daysInput, WEEKDAYS_PRESET)}
                    data-active={sameDays(daysInput, WEEKDAYS_PRESET) ? 'true' : 'false'}
                    onClick={() => setDaysInput([...WEEKDAYS_PRESET])}
                    className="pt-chip px-2.5 py-1 text-xs font-semibold"
                  >
                    {copy.weekdaysPreset}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sameDays(daysInput, WEEKENDS_PRESET)}
                    data-active={sameDays(daysInput, WEEKENDS_PRESET) ? 'true' : 'false'}
                    onClick={() => setDaysInput([...WEEKENDS_PRESET])}
                    className="pt-chip px-2.5 py-1 text-xs font-semibold"
                  >
                    {copy.weekendsPreset}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sameDays(daysInput, EVERYDAY_PRESET)}
                    data-active={sameDays(daysInput, EVERYDAY_PRESET) ? 'true' : 'false'}
                    onClick={() => setDaysInput([...EVERYDAY_PRESET])}
                    className="pt-chip px-2.5 py-1 text-xs font-semibold"
                  >
                    {copy.everyDayPreset}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {copy.weekdays.map((wd, idx) => {
                    const selected = daysInput.includes(idx)
                    return (
                      <button
                        key={idx}
                        type="button"
                        aria-pressed={selected}
                        data-active={selected ? 'true' : 'false'}
                        onClick={() => toggleDay(idx)}
                        className="pt-tab px-3 py-1.5 text-xs"
                      >
                        {wd}
                      </button>
                    )
                  })}
                </div>
              </div>
            </ToolField>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2">
              <ToolField
                label={copy.volumeLabel}
                hint={`${Math.round(volume * 100)}%`}
              >
                <input
                  type="range"
                  min={10}
                  max={100}
                  aria-label={copy.volumeLabel}
                  value={Math.round(volume * 100)}
                  onChange={(e) => setVolume(Number(e.target.value) / 100)}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <div className="flex flex-col justify-center gap-2">
                <ToolToggle
                  checked={enableNotify}
                  onChange={(next) => void handleToggleNotify(next)}
                  label={copy.desktopNotify}
                />
                {notifyStatus === 'denied' && (
                  <p className="text-xs text-[var(--pt-danger)]">
                    {copy.notifyDeniedHint}
                  </p>
                )}
                {notifyStatus === 'unsupported' && (
                  <p className="text-xs text-[var(--pt-ink-muted)]">
                    {copy.notifyUnsupportedHint}
                  </p>
                )}
                <ToolToggle
                  checked={keepAwake}
                  onChange={setKeepAwake}
                  label={copy.keepAwake}
                />
                <ToolToggle
                  checked={use12h}
                  onChange={setUse12h}
                  label={copy.use12hLabel}
                />
              </div>
            </div>

            {sameMinuteNotice && (
              <p className="text-xs font-medium text-[var(--pt-accent)]">
                {copy.sameMinuteHint}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="primary"
                onClick={handleSubmitAlarm}
                disabled={!isValidHm(timeInput)}
              >
                {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                <span>{editingId ? copy.saveChanges : copy.addAlarm}</span>
              </ToolButton>
              {editingId && (
                <ToolButton variant="secondary" onClick={cancelEdit}>
                  <X className="h-4 w-4" />
                  <span>{copy.cancelEdit}</span>
                </ToolButton>
              )}
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* Scheduled Alarms List */}
      <ToolPanel eyebrow={copy.listEyebrow} title={copy.listTitle}>
        {alarms.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyAlarms}
          </p>
        ) : (
          <div className="space-y-2.5">
            {alarms.map((alarm) => {
              const nextMs = now ? getNextTriggerMs(alarm, now) : null
              const alarmDesc = `${formatTimeDisplay(alarm.time, use12h)} ${alarm.label}`
              const isEditing = editingId === alarm.id
              return (
                <div
                  key={alarm.id}
                  className={cn(
                    'pt-row-card flex flex-wrap items-center justify-between gap-3 px-4 py-3',
                    !alarm.enabled && 'opacity-65',
                    isEditing && 'border-[var(--pt-accent)]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Bell
                      className={cn(
                        'h-4 w-4 shrink-0',
                        alarm.enabled
                          ? 'text-[var(--pt-accent)]'
                          : 'text-[var(--pt-ink-muted)]',
                      )}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="pt-mono text-2xl font-bold tabular-nums leading-none text-[var(--pt-ink)]">
                          {formatTimeDisplay(alarm.time, use12h)}
                        </span>
                        <span className="break-words text-sm font-semibold text-[var(--pt-ink-soft)]">
                          {alarm.label}
                        </span>
                        {alarm.isSnooze && (
                          <ToolBadge tone="accent2">{copy.snoozeBadge}</ToolBadge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                        <span>{copy.soundOptions[alarm.sound]}</span>
                        <span>·</span>
                        <span>
                          {alarm.days.length === 0
                            ? copy.onceLabel
                            : alarm.days.map((d) => copy.weekdays[d]).join(' / ')}
                        </span>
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

                  <div className="flex items-center gap-2">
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
                          alarm.enabled ? 'translate-x-4' : 'translate-x-0.5',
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
        )}
      </ToolPanel>
    </div>
  )
}
