import { Bell, BellRing, Plus, Trash2, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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
} from '#/tools/time/soundEngine'
import type { SoundPresetId } from '#/tools/time/soundEngine'
import {
  formatDurationMs,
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
}

function getMinuteStamp(d: Date): string {
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${hm}`
}

const STORAGE_KEY = 'panetool:alarms:v1'

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    clockEyebrow: string
    clockTitle: string
    addEyebrow: string
    addTitle: string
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
    weekdays: string[]
    addAlarm: string
    quickPresets: string
    in15m: string
    in30m: string
    nextHour: string
    desktopNotify: string
    keepAwake: string
    emptyAlarms: string
    nextAlarmIn: (str: string) => string
    noActiveAlarm: string
    ringingTitle: string
    snooze5: string
    snooze10: string
    dismiss: string
    defaultLabel: string
    tabHint: string
  }
> = {
  en: {
    dateLocale: 'en-US',
    clockEyebrow: 'Live System Clock',
    clockTitle: 'Online Alarm Clock',
    addEyebrow: 'Create Reminder',
    addTitle: 'New Alarm',
    listEyebrow: 'Scheduled Alarms',
    listTitle: 'Your Alarms',
    timeLabel: 'Alarm Time (24h)',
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
    onceLabel: 'One-time',
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    addAlarm: 'Add Alarm',
    quickPresets: 'Quick Fill',
    in15m: '+15 min',
    in30m: '+30 min',
    nextHour: 'Next Hour',
    desktopNotify: 'Desktop notifications',
    keepAwake: 'Keep screen awake while alarms armed',
    emptyAlarms: 'No alarms set yet. Add a time above to schedule a browser alert.',
    nextAlarmIn: (str) => `Next alarm in ${str}`,
    noActiveAlarm: 'No armed alarms',
    ringingTitle: 'Alarm Ringing!',
    snooze5: 'Snooze 5m',
    snooze10: 'Snooze 10m',
    dismiss: 'Stop Alarm',
    defaultLabel: 'Alarm',
    tabHint: 'Keep this browser tab open so scheduled alarms can sound on time.',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    clockEyebrow: '当前本地时间',
    clockTitle: '在线闹钟',
    addEyebrow: '新建提醒',
    addTitle: '添加定点闹钟',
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
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    addAlarm: '添加闹钟',
    quickPresets: '快捷填入',
    in15m: '15 分钟后',
    in30m: '30 分钟后',
    nextHour: '下一个整点',
    desktopNotify: '开启系统桌面通知',
    keepAwake: '有开启的闹钟时保持屏幕常亮',
    emptyAlarms: '暂无闹钟，请在上方选择响铃时间并添加。',
    nextAlarmIn: (str) => `距下次响铃还有 ${str}`,
    noActiveAlarm: '当前无启用中的闹钟',
    ringingTitle: '闹钟时间到！',
    snooze5: '小睡 5 分钟',
    snooze10: '小睡 10 分钟',
    dismiss: '关闭闹钟',
    defaultLabel: '定时闹钟',
    tabHint: '请保持本网页标签页开启，以便到点准时响铃提醒。',
  },
  ja: {
    dateLocale: 'ja-JP',
    clockEyebrow: '現在のローカル時刻',
    clockTitle: 'オンライン目覚まし時計',
    addEyebrow: 'リマインダー作成',
    addTitle: '新しいアラーム',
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
    weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    addAlarm: 'アラーム追加',
    quickPresets: 'クイック入力',
    in15m: '15分後',
    in30m: '30分後',
    nextHour: '次の正時',
    desktopNotify: 'デスクトップ通知を有効にする',
    keepAwake: 'アラーム待機中はスリープ防止',
    emptyAlarms: 'アラームはまだありません。上のフォームから時刻を登録してください。',
    nextAlarmIn: (str) => `次のアラームまで ${str}`,
    noActiveAlarm: '有効なアラームはありません',
    ringingTitle: 'アラーム鳴動中！',
    snooze5: 'スヌーズ 5分',
    snooze10: 'スヌーズ 10分',
    dismiss: '停止',
    defaultLabel: 'アラーム',
    tabHint: '設定時刻に鳴動させるため、このブラウザタブを開いたままにしてください。',
  },
}

function getNextTriggerMs(alarm: AlarmItem, now: Date): number | null {
  if (!alarm.enabled) return null
  if (typeof alarm.targetMs === 'number' && Number.isFinite(alarm.targetMs)) {
    return Math.max(0, alarm.targetMs - now.getTime())
  }
  const [hStr, mStr] = alarm.time.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return null

  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      h,
      m,
      0,
      0,
    )
    if (candidate.getTime() <= now.getTime()) continue
    if (alarm.days.length === 0 || alarm.days.includes(candidate.getDay())) {
      return candidate.getTime() - now.getTime()
    }
  }
  return null
}

export function AlarmClockTool() {
  const copy = useLocalizedCopy(COPY)
  const firedMinuteKeyRef = useRef<Set<string>>(new Set())
  const alarmsRef = useRef<AlarmItem[]>([])

  const [now, setNow] = useState<Date | null>(null)
  const [alarms, setAlarms] = useState<AlarmItem[]>([])

  const [timeInput, setTimeInput] = useState('09:00')
  const [labelInput, setLabelInput] = useState('')
  const [soundInput, setSoundInput] = useState<SoundPresetId>('bell')
  const [daysInput, setDaysInput] = useState<number[]>([])
  const [volume, setVolume] = useState(0.75)
  const [enableNotify, setEnableNotify] = useState(false)
  const [keepAwake, setKeepAwake] = useState(false)

  const [ringingQueue, setRingingQueue] = useState<AlarmItem[]>([])
  const ringingAlarm = ringingQueue[0] ?? null

  const hasEnabled = useMemo(() => alarms.some((a) => a.enabled), [alarms])
  useWakeLock(keepAwake && (hasEnabled || Boolean(ringingAlarm)))

  // Hydrate persisted alarms & set sensible default time
  useEffect(() => {
    const d = new Date()
    setNow(d)
    const plus15 = new Date(d.getTime() + 15 * 60 * 1000)
    setTimeInput(`${pad2(plus15.getHours())}:${pad2(plus15.getMinutes())}`)
    const loaded = safeLoadStorage<AlarmItem[]>(STORAGE_KEY, [])
    const currentHm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    const minuteStamp = getMinuteStamp(d)
    for (const alarm of loaded) {
      if (alarm.enabled && !alarm.targetMs && alarm.time === currentHm) {
        firedMinuteKeyRef.current.add(`${alarm.id}@${minuteStamp}`)
      }
    }
    alarmsRef.current = loaded
    setAlarms(loaded)
  }, [])

  // Live clock + alarm trigger check
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date()
      setNow(current)

      const nowMs = current.getTime()
      const hm = `${pad2(current.getHours())}:${pad2(current.getMinutes())}`
      const minuteStamp = getMinuteStamp(current)
      const dow = current.getDay()

      let changed = false
      const triggered: AlarmItem[] = []
      const next = alarmsRef.current.map((alarm) => {
        if (!alarm.enabled) return alarm

        if (typeof alarm.targetMs === 'number' && Number.isFinite(alarm.targetMs)) {
          if (nowMs < alarm.targetMs) return alarm
          triggered.push(alarm)
          changed = true
          const nextAlarm: AlarmItem = { ...alarm, enabled: false }
          delete nextAlarm.targetMs
          return nextAlarm
        }

        if (alarm.time !== hm) return alarm
        if (alarm.days.length > 0 && !alarm.days.includes(dow)) return alarm
        const dedupeKey = `${alarm.id}@${minuteStamp}`
        if (firedMinuteKeyRef.current.has(dedupeKey)) return alarm

        firedMinuteKeyRef.current.add(dedupeKey)
        triggered.push(alarm)
        if (alarm.days.length === 0) {
          changed = true
          return { ...alarm, enabled: false }
        }
        return alarm
      })

      if (changed) {
        alarmsRef.current = next
        setAlarms(next)
        safeSaveStorage(STORAGE_KEY, next)
      }

      if (triggered.length > 0) {
        setRingingQueue((prev) => {
          const added = triggered.filter((t) => !prev.some((p) => p.id === t.id))
          return added.length > 0 ? [...prev, ...added] : prev
        })
        playTonePreset(triggered[0].sound, volume)
        if (enableNotify) {
          for (const t of triggered) {
            notifyLocal(
              t.label || copy.ringingTitle,
              `${t.time} — ${copy.ringingTitle}`,
            )
          }
        }
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [volume, enableNotify, copy.ringingTitle])

  // Repeat alarm chime while ringing
  useEffect(() => {
    if (!ringingAlarm) return
    const id = window.setInterval(() => {
      playTonePreset(ringingAlarm.sound, volume)
    }, 2200)
    return () => window.clearInterval(id)
  }, [ringingAlarm, volume])

  const nextAlarmCountdown = useMemo(() => {
    if (!now) return null
    let minMs = Infinity
    for (const alarm of alarms) {
      const ms = getNextTriggerMs(alarm, now)
      if (ms !== null && ms < minMs) minMs = ms
    }
    if (!Number.isFinite(minMs)) return null
    return formatDurationMs(Math.ceil(minMs / 1000) * 1000, { alwaysHours: true })
  }, [alarms, now])

  const saveAlarms = (next: AlarmItem[]) => {
    alarmsRef.current = next
    setAlarms(next)
    safeSaveStorage(STORAGE_KEY, next)
  }

  const handleAddAlarm = () => {
    if (!/^\d{2}:\d{2}$/.test(timeInput)) return
    const current = new Date()
    const currentHm = `${pad2(current.getHours())}:${pad2(current.getMinutes())}`
    const item: AlarmItem = {
      id: `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: timeInput,
      label: labelInput.trim() || copy.defaultLabel,
      sound: soundInput,
      enabled: true,
      days: [...daysInput].sort((a, b) => a - b),
    }
    if (item.time === currentHm) {
      firedMinuteKeyRef.current.add(`${item.id}@${getMinuteStamp(current)}`)
    }
    saveAlarms([...alarmsRef.current, item].sort((a, b) => a.time.localeCompare(b.time)))
    setLabelInput('')
  }

  const toggleDay = (d: number) => {
    setDaysInput((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    )
  }

  const toggleAlarmEnabled = (id: string) => {
    const current = new Date()
    const currentHm = `${pad2(current.getHours())}:${pad2(current.getMinutes())}`
    const minuteStamp = getMinuteStamp(current)
    saveAlarms(
      alarmsRef.current.map((a) => {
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
    setRingingQueue((prev) => prev.filter((a) => a.id !== id))
    saveAlarms(alarmsRef.current.filter((a) => a.id !== id))
  }

  const handleSnooze = (minutes: number) => {
    if (!ringingAlarm) return
    const targetMs = Date.now() + minutes * 60 * 1000
    const target = new Date(targetMs)
    const snoozeItem: AlarmItem = {
      id: `snooze-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: `${pad2(target.getHours())}:${pad2(target.getMinutes())}`,
      label: `${ringingAlarm.label} (+${minutes}m)`,
      sound: ringingAlarm.sound,
      enabled: true,
      days: [],
      targetMs,
    }
    saveAlarms([...alarmsRef.current, snoozeItem].sort((a, b) => a.time.localeCompare(b.time)))
    setRingingQueue((prev) => prev.slice(1))
  }

  const fillQuickOffset = (mode: '15m' | '30m' | 'nextHour') => {
    const base = new Date()
    if (mode === '15m') base.setMinutes(base.getMinutes() + 15)
    else if (mode === '30m') base.setMinutes(base.getMinutes() + 30)
    else {
      base.setHours(base.getHours() + 1, 0, 0, 0)
    }
    setTimeInput(`${pad2(base.getHours())}:${pad2(base.getMinutes())}`)
  }

  const handleToggleNotify = async (next: boolean) => {
    if (next) {
      const perm = await requestNotificationPermission()
      setEnableNotify(perm === 'granted')
    } else {
      setEnableNotify(false)
    }
  }

  const dateLine = now
    ? new Intl.DateTimeFormat(copy.dateLocale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(now)
    : ''

  return (
    <div className="space-y-4">
      {/* Ringing Alert Banner */}
      {ringingAlarm && (
        <div className="pt-panel border-2 border-[var(--pt-danger)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BellRing className="h-7 w-7 animate-bounce text-[var(--pt-danger)]" />
              <div>
                <div className="pt-label text-[var(--pt-danger)]">
                  {copy.ringingTitle}
                </div>
                <div className="pt-mono text-2xl font-bold text-[var(--pt-ink)]">
                  {ringingAlarm.time} · {ringingAlarm.label}
                  {ringingQueue.length > 1 && (
                    <span className="ml-2 text-sm text-[var(--pt-danger)]">
                      (+{ringingQueue.length - 1})
                    </span>
                  )}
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
                onClick={() => setRingingQueue((prev) => prev.slice(1))}
              >
                {copy.dismiss}
              </ToolButton>
            </div>
          </div>
        </div>
      )}

      {/* Live Clock Header */}
      <ToolPanel
        eyebrow={copy.clockEyebrow}
        title={copy.clockTitle}
        actions={
          <ToolBadge tone={nextAlarmCountdown ? 'accent' : 'neutral'}>
            {nextAlarmCountdown
              ? copy.nextAlarmIn(nextAlarmCountdown)
              : copy.noActiveAlarm}
          </ToolBadge>
        }
      >
        <div className="flex flex-col items-center py-4 text-center">
          <div className="pt-mono select-none text-[clamp(3rem,10vw,5.6rem)] font-bold leading-none tabular-nums text-[var(--pt-ink)]">
            {now
              ? `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`
              : '--:--:--'}
          </div>
          {dateLine && (
            <div className="mt-3 text-sm text-[var(--pt-ink-soft)]">{dateLine}</div>
          )}
          <p className="mt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.tabHint}
          </p>
        </div>
      </ToolPanel>

      {/* Add New Alarm */}
      <ToolPanel eyebrow={copy.addEyebrow} title={copy.addTitle}>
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
                onChange={(e) => setTimeInput(e.target.value)}
              />
            </ToolField>
            <ToolField label={copy.labelInput} className="sm:col-span-5">
              <ToolInput
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddAlarm()
                }}
                placeholder={copy.labelPlaceholder}
              />
            </ToolField>
            <ToolField label={copy.soundLabel} className="sm:col-span-4">
              <div className="flex items-center gap-2">
                <ToolSelect
                  value={soundInput}
                  onChange={(e) => setSoundInput(e.target.value as SoundPresetId)}
                >
                  {(Object.keys(copy.soundOptions) as SoundPresetId[]).map((k) => (
                    <option key={k} value={k}>
                      {copy.soundOptions[k]}
                    </option>
                  ))}
                </ToolSelect>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => playTonePreset(soundInput, volume)}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{copy.testSound}</span>
                </ToolButton>
              </div>
            </ToolField>
          </div>

          <ToolField label={copy.repeatLabel}>
            <div className="flex flex-wrap gap-1.5">
              {copy.weekdays.map((wd, idx) => {
                const selected = daysInput.includes(idx)
                return (
                  <button
                    key={idx}
                    type="button"
                    data-active={selected ? 'true' : 'false'}
                    onClick={() => toggleDay(idx)}
                    className="pt-tab px-3 py-1.5 text-xs"
                  >
                    {wd}
                  </button>
                )
              })}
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
              <ToolToggle
                checked={keepAwake}
                onChange={setKeepAwake}
                label={copy.keepAwake}
              />
            </div>
          </div>

          <ToolButton variant="primary" onClick={handleAddAlarm}>
            <Plus className="h-4 w-4" />
            <span>{copy.addAlarm}</span>
          </ToolButton>
        </div>
      </ToolPanel>

      {/* Scheduled Alarms List */}
      <ToolPanel eyebrow={copy.listEyebrow} title={copy.listTitle}>
        {alarms.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyAlarms}
          </p>
        ) : (
          <div className="space-y-2.5">
            {alarms.map((alarm) => (
              <div
                key={alarm.id}
                className={cn(
                  'pt-row-card flex flex-wrap items-center justify-between gap-3 px-4 py-3',
                  !alarm.enabled && 'opacity-65',
                )}
              >
                <div className="flex items-center gap-3.5">
                  <Bell
                    className={cn(
                      'h-4 w-4 shrink-0',
                      alarm.enabled
                        ? 'text-[var(--pt-accent)]'
                        : 'text-[var(--pt-ink-muted)]',
                    )}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pt-mono text-2xl font-bold tabular-nums leading-none text-[var(--pt-ink)]">
                        {alarm.time}
                      </span>
                      <span className="text-sm font-semibold text-[var(--pt-ink-soft)]">
                        {alarm.label}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>{copy.soundOptions[alarm.sound]}</span>
                      <span>·</span>
                      <span>
                        {alarm.days.length === 0
                          ? copy.onceLabel
                          : alarm.days.map((d) => copy.weekdays[d]).join(' / ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <ToolToggle
                    checked={alarm.enabled}
                    onChange={() => toggleAlarmEnabled(alarm.id)}
                    label=""
                  />
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAlarm(alarm.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ToolButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
