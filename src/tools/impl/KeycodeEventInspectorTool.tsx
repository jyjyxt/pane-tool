import { Keyboard, Pause, Play, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface KeyEventRecord {
  id: number
  type: 'keydown' | 'keyup'
  key: string
  code: string
  keyCode: number
  location: number
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
  repeat: boolean
  isComposing: boolean
  timestamp: string
}

const LOCATION_LABELS: Record<number, Record<LocaleId, string>> = {
  0: { en: '0 · Standard', 'zh-CN': '0 · 标准主区', ja: '0 · 標準キー' },
  1: { en: '1 · Left', 'zh-CN': '1 · 左侧修饰键', ja: '1 · 左側キー' },
  2: { en: '2 · Right', 'zh-CN': '2 · 右侧修饰键', ja: '2 · 右側キー' },
  3: { en: '3 · Numpad', 'zh-CN': '3 · 数字小键盘', ja: '3 · テンキー' },
}

const COMMON_QUICK_KEYS = [
  { label: 'Esc', key: 'Escape', code: 'Escape', keyCode: 27 },
  { label: 'Tab', key: 'Tab', code: 'Tab', keyCode: 9 },
  { label: 'Enter', key: 'Enter', code: 'Enter', keyCode: 13 },
  { label: 'Space', key: ' ', code: 'Space', keyCode: 32 },
  { label: 'Backspace', key: 'Backspace', code: 'Backspace', keyCode: 8 },
  { label: '↑', key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  { label: '↓', key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  { label: '←', key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  { label: '→', key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  { label: '⌘K', key: 'k', code: 'KeyK', keyCode: 75, metaKey: true },
]

interface Copy {
  eyebrow: string
  title: string
  listening: string
  paused: string
  toggleListen: string
  resumeListen: string
  preventDefaultLabel: string
  clearHistory: string
  promptTitle: string
  promptSubtitle: string
  modifiersTitle: string
  snippetTitle: string
  historyTitle: string
  historyEmpty: string
  quickRefTitle: string
  colEvent: string
  colKey: string
  colCode: string
  colKeyCode: string
  colMods: string
  colTime: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    eyebrow: 'E-17 · Live KeyboardEvent Probe',
    title: 'Keycode & Event Inspector',
    listening: 'Listening',
    paused: 'Paused',
    toggleListen: 'Pause Capture',
    resumeListen: 'Resume Capture',
    preventDefaultLabel: 'Prevent default browser shortcuts (Tab / Space / Arrows)',
    clearHistory: 'Clear Log',
    promptTitle: 'Press any key or shortcut combo',
    promptSubtitle: 'Inspect real-time KeyboardEvent properties, physical key codes, and modifier states.',
    modifiersTitle: 'Modifier & State Flags',
    snippetTitle: 'Generated JavaScript / TypeScript Handler',
    historyTitle: 'Recent Event Stream',
    historyEmpty: 'Press any key on your keyboard or click a quick-reference key above.',
    quickRefTitle: 'Quick Reference Keys (Click to Simulate)',
    colEvent: 'Event',
    colKey: 'e.key',
    colCode: 'e.code',
    colKeyCode: 'keyCode',
    colMods: 'Modifiers',
    colTime: 'Time',
  },
  'zh-CN': {
    eyebrow: 'E-17 · 实时按键事件探测',
    title: '键盘 Keycode 与事件分析器',
    listening: '实时监听中',
    paused: '已暂停',
    toggleListen: '暂停捕获',
    resumeListen: '恢复捕获',
    preventDefaultLabel: '拦截浏览器默认行为（Tab / 空格 / 方向键等）',
    clearHistory: '清空记录',
    promptTitle: '请按下任意按键或快捷键组合',
    promptSubtitle: '实时显示 event.key、物理键位 event.code、兼容 keyCode 与修饰键状态。',
    modifiersTitle: '修饰键与状态标志',
    snippetTitle: '可直接复制的 JS / TS 快捷键判断代码',
    historyTitle: '最近按键事件流',
    historyEmpty: '按下键盘任意键，或点击上方常用键进行模拟查看。',
    quickRefTitle: '常用按键速查（点击模拟触发）',
    colEvent: '事件',
    colKey: 'e.key',
    colCode: 'e.code',
    colKeyCode: 'keyCode',
    colMods: '修饰键',
    colTime: '时间',
  },
  ja: {
    eyebrow: 'E-17 · KeyboardEvent リアルタイム解析',
    title: 'キーコード＆イベント解析器',
    listening: '監視中',
    paused: '一時停止',
    toggleListen: '監視を一時停止',
    resumeListen: '監視を再開',
    preventDefaultLabel: 'ブラウザの既定動作を抑止（Tab / Space / 矢印など）',
    clearHistory: '履歴をクリア',
    promptTitle: '任意のキーまたはショートカットを押してください',
    promptSubtitle: 'event.key・物理キーコード event.code・keyCode・修飾キー状態を即座に表示します。',
    modifiersTitle: '修飾キー＆状態フラグ',
    snippetTitle: '生成された JS / TS ショートカット判定コード',
    historyTitle: 'イベント履歴',
    historyEmpty: 'キーボードを押すか、上のクイック参照キーをクリックしてください。',
    quickRefTitle: 'よく使うキー（クリックでシミュレート）',
    colEvent: 'イベント',
    colKey: 'e.key',
    colCode: 'e.code',
    colKeyCode: 'keyCode',
    colMods: '修飾キー',
    colTime: '時刻',
  },
}

function formatKeyDisplay(key: string): string {
  if (key === ' ') return 'Space (" ")'
  return key
}

function formatModList(rec: KeyEventRecord): string {
  const mods: string[] = []
  if (rec.metaKey) mods.push('Meta')
  if (rec.ctrlKey) mods.push('Ctrl')
  if (rec.altKey) mods.push('Alt')
  if (rec.shiftKey) mods.push('Shift')
  return mods.length ? mods.join(' + ') : '—'
}

function buildHandlerSnippet(rec: KeyEventRecord | null): string {
  if (!rec) {
    return `window.addEventListener('keydown', (e) => {\n  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') {\n    e.preventDefault()\n    // Handle shortcut\n  }\n})`
  }
  const checks: string[] = []
  if (rec.metaKey || rec.ctrlKey) {
    if (rec.metaKey && !rec.ctrlKey) checks.push('(e.metaKey || e.ctrlKey)')
    else if (rec.ctrlKey && !rec.metaKey) checks.push('e.ctrlKey')
    else checks.push('e.metaKey && e.ctrlKey')
  }
  if (rec.altKey) checks.push('e.altKey')
  if (rec.shiftKey) checks.push('e.shiftKey')
  checks.push(`e.code === ${JSON.stringify(rec.code)}`)
  return `window.addEventListener('keydown', (e) => {\n  if (${checks.join(' && ')}) {\n    e.preventDefault()\n    // Trigger action for ${formatKeyDisplay(rec.key)}\n  }\n})`
}

export function KeycodeEventInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [listening, setListening] = useState(true)
  const [preventDefault, setPreventDefault] = useState(false)
  const [current, setCurrent] = useState<KeyEventRecord | null>(null)
  const [history, setHistory] = useState<KeyEventRecord[]>([])

  useEffect(() => {
    if (!listening) return
    let seq = 1

    const handleEvent = (e: KeyboardEvent) => {
      // Allow Command Palette shortcut (Cmd/Ctrl+K) to work unless user enabled preventDefault
      const target = e.target as HTMLElement | null
      if (target) {
        if (target.tagName === 'TEXTAREA' || target.isContentEditable) {
          return
        }
        if (target.tagName === 'INPUT') {
          const inputType = ((target as HTMLInputElement).type || 'text').toLowerCase()
          if (
            inputType !== 'checkbox' &&
            inputType !== 'radio' &&
            inputType !== 'button' &&
            inputType !== 'submit' &&
            inputType !== 'reset'
          ) {
            return
          }
        }
      }
      if (preventDefault && !((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'r')) {
        e.preventDefault()
      }

      const now = new Date()
      const record: KeyEventRecord = {
        id: Date.now() * 100 + (seq++ % 100),
        type: e.type as 'keydown' | 'keyup',
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        location: e.location,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        repeat: e.repeat,
        isComposing: e.isComposing,
        timestamp: now.toTimeString().slice(0, 8),
      }

      if (e.type === 'keydown') {
        setCurrent(record)
      }
      setHistory((prev) => [record, ...prev].slice(0, 24))
    }

    window.addEventListener('keydown', handleEvent)
    window.addEventListener('keyup', handleEvent)
    return () => {
      window.removeEventListener('keydown', handleEvent)
      window.removeEventListener('keyup', handleEvent)
    }
  }, [listening, preventDefault])

  const simulateKey = (item: (typeof COMMON_QUICK_KEYS)[number]) => {
    const rec: KeyEventRecord = {
      id: Date.now(),
      type: 'keydown',
      key: item.key,
      code: item.code,
      keyCode: item.keyCode,
      location: 0,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      metaKey: Boolean(item.metaKey),
      repeat: false,
      isComposing: false,
      timestamp: new Date().toTimeString().slice(0, 8),
    }
    setCurrent(rec)
    setHistory((prev) => [rec, ...prev].slice(0, 24))
  }

  const snippet = useMemo(() => buildHandlerSnippet(current), [current])
  const locationText = useLocalizedCopy(LOCATION_LABELS[current?.location ?? 0] ?? LOCATION_LABELS[0])

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={listening ? 'success' : 'neutral'}>
              <Keyboard className="h-3.5 w-3.5" />
              <span>{listening ? copy.listening : copy.paused}</span>
            </ToolBadge>
            <ToolButton variant="secondary" size="sm" onClick={() => setListening((v) => !v)}>
              {listening ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{listening ? copy.toggleListen : copy.resumeListen}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Hero Keycap Display */}
          <div
            className="flex flex-col items-center justify-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-6 py-8 text-center"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            {current ? (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {current.metaKey && (
                    <span className="pt-chip px-2.5 py-1 pt-mono text-xs font-bold">Meta / ⌘</span>
                  )}
                  {current.ctrlKey && (
                    <span className="pt-chip px-2.5 py-1 pt-mono text-xs font-bold">Ctrl</span>
                  )}
                  {current.altKey && (
                    <span className="pt-chip px-2.5 py-1 pt-mono text-xs font-bold">Alt / ⌥</span>
                  )}
                  {current.shiftKey && (
                    <span className="pt-chip px-2.5 py-1 pt-mono text-xs font-bold">Shift</span>
                  )}
                </div>
                <div
                  className="inline-flex min-h-[76px] min-w-[96px] items-center justify-center border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] px-6 py-3 pt-mono text-3xl font-bold text-[var(--pt-ink)] shadow-sm"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {formatKeyDisplay(current.key)}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  event.code = <strong className="text-[var(--pt-accent)]">{current.code}</strong> ·
                  keyCode = <strong className="text-[var(--pt-ink)]">{current.keyCode}</strong>
                </div>
              </>
            ) : (
              <>
                <Keyboard className="h-9 w-9 text-[var(--pt-accent)] opacity-80" />
                <div className="pt-display text-lg font-bold text-[var(--pt-ink)]">
                  {copy.promptTitle}
                </div>
                <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">{copy.promptSubtitle}</p>
              </>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pt-ink-soft)]">
            <input
              type="checkbox"
              checked={preventDefault}
              onChange={(e) => {
                setPreventDefault(e.target.checked)
                e.currentTarget.blur()
              }}
            />
            <span>{copy.preventDefaultLabel}</span>
          </label>

          {/* 4 Main Property Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatTile label="event.key" value={current ? formatKeyDisplay(current.key) : '—'} />
            <StatTile label="event.code" value={current ? current.code : '—'} />
            <StatTile label="event.keyCode" value={current ? String(current.keyCode) : '—'} />
            <StatTile label="event.location" value={current ? locationText : '—'} />
          </div>

          {/* Modifier Flags */}
          <div>
            <div className="pt-label mb-2">{copy.modifiersTitle}</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['ctrlKey', current?.ctrlKey],
                  ['shiftKey', current?.shiftKey],
                  ['altKey', current?.altKey],
                  ['metaKey', current?.metaKey],
                  ['repeat', current?.repeat],
                  ['isComposing', current?.isComposing],
                ] as const
              ).map(([flag, active]) => (
                <ToolBadge key={flag} tone={active ? 'accent' : 'neutral'}>
                  <span className="pt-mono">
                    {flag}: {active ? 'true' : 'false'}
                  </span>
                </ToolBadge>
              ))}
            </div>
          </div>

          {/* Quick Reference Keys */}
          <div>
            <div className="pt-label mb-2">{copy.quickRefTitle}</div>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_QUICK_KEYS.map((item) => (
                <button
                  key={item.code + (item.metaKey ? '-meta' : '')}
                  type="button"
                  onClick={() => simulateKey(item)}
                  className="pt-tab cursor-pointer px-2.5 py-1.5 pt-mono text-xs"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ToolPanel title={copy.snippetTitle} actions={<CopyButton value={snippet} />}>
          <CodeOutput value={snippet} />
        </ToolPanel>

        <ToolPanel
          title={copy.historyTitle}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setHistory([])}
              disabled={history.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          }
        >
          {history.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">{copy.historyEmpty}</p>
          ) : (
            <div className="max-h-[260px] overflow-auto">
              <table className="w-full border-collapse text-left pt-mono text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border-subtle)] text-[0.75rem] text-[var(--pt-ink-muted)] uppercase">
                    <th className="py-1.5 pr-2">{copy.colEvent}</th>
                    <th className="py-1.5 pr-2">{copy.colKey}</th>
                    <th className="py-1.5 pr-2">{copy.colCode}</th>
                    <th className="py-1.5 pr-2">{copy.colKeyCode}</th>
                    <th className="py-1.5 pr-2">{copy.colMods}</th>
                    <th className="py-1.5">{copy.colTime}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setCurrent(item)}
                      className="cursor-pointer border-b border-[var(--pt-border-subtle)] hover:bg-[var(--pt-nav-hover)]"
                    >
                      <td className="py-1.5 pr-2">
                        <span
                          className={
                            item.type === 'keydown'
                              ? 'font-semibold text-[var(--pt-accent)]'
                              : 'text-[var(--pt-ink-muted)]'
                          }
                        >
                          {item.type}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 font-semibold text-[var(--pt-ink)]">
                        {formatKeyDisplay(item.key)}
                      </td>
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-soft)]">{item.code}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{item.keyCode}</td>
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">
                        {formatModList(item)}
                      </td>
                      <td className="py-1.5 text-[var(--pt-ink-muted)] tabular-nums">
                        {item.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
