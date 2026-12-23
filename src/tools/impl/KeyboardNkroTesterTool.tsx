import { AlertTriangle, Keyboard, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface KeyDef {
  code: string
  label: string
  w?: number // relative width units (default 1)
}

const KEYBOARD_ROWS: KeyDef[][] = [
  [
    { code: 'Escape', label: 'Esc', w: 1.1 },
    { code: 'F1', label: 'F1' },
    { code: 'F2', label: 'F2' },
    { code: 'F3', label: 'F3' },
    { code: 'F4', label: 'F4' },
    { code: 'F5', label: 'F5' },
    { code: 'F6', label: 'F6' },
    { code: 'F7', label: 'F7' },
    { code: 'F8', label: 'F8' },
    { code: 'F9', label: 'F9' },
    { code: 'F10', label: 'F10' },
    { code: 'F11', label: 'F11' },
    { code: 'F12', label: 'F12' },
    { code: 'Delete', label: 'Del', w: 1.2 },
  ],
  [
    { code: 'Backquote', label: '`' },
    { code: 'Digit1', label: '1' },
    { code: 'Digit2', label: '2' },
    { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' },
    { code: 'Digit5', label: '5' },
    { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' },
    { code: 'Digit8', label: '8' },
    { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' },
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: '⌫', w: 2 },
  ],
  [
    { code: 'Tab', label: 'Tab', w: 1.5 },
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', w: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', w: 1.75 },
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'Enter', w: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', w: 2.25 },
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'Shift', w: 1.75 },
    { code: 'ArrowUp', label: '↑' },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', w: 1.25 },
    { code: 'MetaLeft', label: '⌘/Win', w: 1.25 },
    { code: 'AltLeft', label: 'Alt', w: 1.25 },
    { code: 'Space', label: 'Space', w: 5.5 },
    { code: 'AltRight', label: 'Alt', w: 1.15 },
    { code: 'MetaRight', label: '⌘', w: 1.15 },
    { code: 'ControlRight', label: 'Ctrl', w: 1.15 },
    { code: 'ArrowLeft', label: '←' },
    { code: 'ArrowDown', label: '↓' },
    { code: 'ArrowRight', label: '→' },
  ],
]

const LAYOUT_KEY_CODES = new Set(KEYBOARD_ROWS.flatMap((r) => r.map((k) => k.code)))
const TOTAL_LAYOUT_KEYS = LAYOUT_KEY_CODES.size

interface KeyLogEntry {
  id: number
  code: string
  key: string
  gapMs: number | null
  chatter: boolean
  heldCount: number
}

function playClickBeep(ctxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    if (!ctxRef.current) ctxRef.current = new AudioContext()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(920, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.025)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.032)
  } catch {
    // ignore audio block
  }
}

const COPY: Record<
  LocaleId,
  {
    boardTitle: string
    boardEyebrow: string
    resetBtn: string
    captureToggle: string
    soundOn: string
    soundOff: string
    chatterThresholdLabel: string
    statCurrentHeld: string
    statPeakNkro: string
    statTested: string
    statChatter: string
    legendActive: string
    legendTested: string
    legendChatter: string
    logTitle: string
    logEyebrow: string
    emptyLog: string
    colCode: string
    colKey: string
    colGap: string
    colRollover: string
    colStatus: string
    chatterAlert: string
    okBadge: string
    nkroHint: string
  }
> = {
  en: {
    boardTitle: 'Interactive Keyboard Matrix & NKRO Rollover Deck',
    boardEyebrow: 'PRESS MULTIPLE KEYS TOGETHER TO TEST ANTI-GHOSTING & CHATTER',
    resetBtn: 'Reset Test',
    captureToggle: 'Capture Tab / Space / Arrows / Function Keys',
    soundOn: 'Click Sound On',
    soundOff: 'Click Sound Off',
    chatterThresholdLabel: 'Chatter Alert Threshold (ms)',
    statCurrentHeld: 'Keys Held Now',
    statPeakNkro: 'Peak NKRO',
    statTested: 'Keys Tested',
    statChatter: 'Chatter Alerts',
    legendActive: 'Currently Pressed',
    legendTested: 'Tested OK',
    legendChatter: 'Chatter Detected',
    logTitle: 'Real-Time Keydown & Switch Chatter Log',
    logEyebrow: 'DETECTS DOUBLE-TRIGGERING MECHANICAL SWITCHES (< THRESHOLD MS)',
    emptyLog: 'Press any key on your physical keyboard to start testing…',
    colCode: 'Physical Code',
    colKey: 'Key Value',
    colGap: 'Re-trigger Gap',
    colRollover: 'Simultaneous',
    colStatus: 'Status',
    chatterAlert: 'CHATTER!',
    okBadge: 'Clean',
    nkroHint: 'Tip: Hold down 6–10+ keys simultaneously (e.g. A S D F J K L ;) to check if your keyboard supports 6KRO or full NKRO.',
  },
  'zh-CN': {
    boardTitle: '可视化机械键盘矩阵与全键无冲 (NKRO) 检测仪',
    boardEyebrow: '同时按下多颗按键测试无冲能力 · 自动捕获轴体连击（双击）故障',
    resetBtn: '重置测试',
    captureToggle: '拦截 Tab / 空格 / 方向键与 F1–F12 默认行为',
    soundOn: '按键音效：开',
    soundOff: '按键音效：关',
    chatterThresholdLabel: '连击（双击）判定阈值 (ms)',
    statCurrentHeld: '当前同时按下',
    statPeakNkro: '历史峰值无冲',
    statTested: '已测按键数',
    statChatter: '连击异常次数',
    legendActive: '正在按下',
    legendTested: '已触发正常',
    legendChatter: '检测到连击',
    logTitle: '实时按键事件与轴体防抖检测日志',
    logEyebrow: '自动记录同一物理按键两次触发间隔，排查机械轴双击故障',
    emptyLog: '请直接敲击您的物理键盘开始测试…',
    colCode: '物理键码 (code)',
    colKey: '键值 (key)',
    colGap: '连击间隔',
    colRollover: '同按数量',
    colStatus: '轴体状态',
    chatterAlert: '疑似连击!',
    okBadge: '正常',
    nkroHint: '提示：同时按住 6–10 个以上按键（例如 A S D F J K L ;）即可快速验证键盘是 6 键无冲还是全键无冲（NKRO）。',
  },
  ja: {
    boardTitle: 'キーボード全キー動作確認＆NKRO・チャタリング診断',
    boardEyebrow: '同時押しテスト（6KRO/NKRO）＆メカニカルスイッチのチャタリング検出',
    resetBtn: 'リセット',
    captureToggle: 'Tab / Space / 矢印 / Fn キーの既定動作を抑制',
    soundOn: 'クリック音 ON',
    soundOff: 'クリック音 OFF',
    chatterThresholdLabel: 'チャタリング検出閾値 (ms)',
    statCurrentHeld: '現在押下中',
    statPeakNkro: '最大同時押し',
    statTested: '確認済みキー',
    statChatter: 'チャタリング警告',
    legendActive: '押下中',
    legendTested: '確認済',
    legendChatter: 'チャタリング検出',
    logTitle: 'リアルタイムキー入力＆チャタリングログ',
    logEyebrow: '同一スイッチの極短再入力（二度打ち）を自動監視',
    emptyLog: '物理キーボードの任意のキーを押してテストを開始してください…',
    colCode: '物理コード',
    colKey: 'キー値',
    colGap: '再入力間隔',
    colRollover: '同時押し数',
    colStatus: '状態',
    chatterAlert: 'チャタリング!',
    okBadge: '正常',
    nkroHint: 'ヒント：A S D F J K L ; など6〜10キー以上を同時に押すと、6KRO かフル NKRO かを確認できます。',
  },
}

export function KeyboardNkroTesterTool() {
  const copy = useLocalizedCopy(COPY)
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set())
  const [testedCodes, setTestedCodes] = useState<Set<string>>(() => new Set())
  const [chatterCodes, setChatterCodes] = useState<Set<string>>(() => new Set())
  const [peakNkro, setPeakNkro] = useState<number>(0)
  const [chatterCount, setChatterCount] = useState<number>(0)
  const [chatterThresholdInput, setChatterThresholdInput] = useState<string>('45')
  const [captureKeys, setCaptureKeys] = useState<boolean>(true)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false)
  const [logs, setLogs] = useState<KeyLogEntry[]>([])

  const chatterThresholdMs = (() => {
    const trimmed = chatterThresholdInput.trim()
    if (trimmed === '') return 45
    const n = Number(trimmed)
    if (!Number.isFinite(n)) return 45
    return Math.max(10, Math.min(150, n))
  })()

  const layoutTestedCount = Array.from(testedCodes).filter((code) =>
    LAYOUT_KEY_CODES.has(code),
  ).length
  const extraTestedCount = testedCodes.size - layoutTestedCount

  const lastDownRef = useRef<Map<string, number>>(new Map())
  const pressedRef = useRef<Set<string>>(new Set())
  const audioCtxRef = useRef<AudioContext | null>(null)
  const logIdRef = useRef<number>(1)

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow typing normally in numeric threshold input
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (captureKeys) {
        e.preventDefault()
      }
      if (e.repeat) return

      const now = performance.now()
      const prevDown = lastDownRef.current.get(e.code)
      const gapMs = prevDown !== undefined ? Math.round(now - prevDown) : null
      lastDownRef.current.set(e.code, now)

      const isChatter = gapMs !== null && gapMs < chatterThresholdMs
      if (isChatter) {
        setChatterCount((c) => c + 1)
        setChatterCodes((prev) => new Set(prev).add(e.code))
      }

      if (soundEnabled) playClickBeep(audioCtxRef)

      pressedRef.current.add(e.code)
      const heldNow = pressedRef.current.size
      setPressedCodes(new Set(pressedRef.current))
      setTestedCodes((prev) => new Set(prev).add(e.code))
      setPeakNkro((pk) => Math.max(pk, heldNow))

      setLogs((prev) => [
        {
          id: logIdRef.current++,
          code: e.code,
          key: e.key === ' ' ? 'Space' : e.key,
          gapMs,
          chatter: isChatter,
          heldCount: heldNow,
        },
        ...prev.slice(0, 39),
      ])
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (pressedRef.current.has(e.code)) {
        pressedRef.current.delete(e.code)
        setPressedCodes(new Set(pressedRef.current))
      }
    }

    const onBlur = () => {
      pressedRef.current.clear()
      setPressedCodes(new Set())
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [captureKeys, chatterThresholdMs, soundEnabled])

  const handleReset = () => {
    pressedRef.current.clear()
    lastDownRef.current.clear()
    setPressedCodes(new Set())
    setTestedCodes(new Set())
    setChatterCodes(new Set())
    setPeakNkro(0)
    setChatterCount(0)
    setLogs([])
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCurrentHeld} value={pressedCodes.size} />
        <StatTile label={copy.statPeakNkro} value={`${peakNkro}KRO`} />
        <StatTile
          label={copy.statTested}
          value={`${layoutTestedCount} / ${TOTAL_LAYOUT_KEYS}`}
          sub={extraTestedCount > 0 ? `+${extraTestedCount}` : undefined}
        />
        <StatTile label={copy.statChatter} value={chatterCount} />
      </div>

      {/* Visual Keyboard Deck */}
      <ToolPanel
        eyebrow={copy.boardEyebrow}
        title={copy.boardTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => setSoundEnabled((s) => !s)}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundEnabled ? copy.soundOn : copy.soundOff}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.resetBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToolToggle
              checked={captureKeys}
              onChange={setCaptureKeys}
              label={copy.captureToggle}
            />
            <div className="flex items-center gap-2">
              <ToolField label={copy.chatterThresholdLabel}>
                <ToolInput
                  type="number"
                  min={10}
                  max={150}
                  value={chatterThresholdInput}
                  onChange={(e) => setChatterThresholdInput(e.target.value)}
                  onBlur={() => setChatterThresholdInput(String(chatterThresholdMs))}
                  className="w-24 pt-mono text-xs"
                />
              </ToolField>
            </div>
          </div>

          {/* ANSI Keyboard Matrix */}
          <div className="overflow-x-auto rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[#0c0c0f] p-3 sm:p-4">
            <div className="min-w-[680px] space-y-1.5">
              {KEYBOARD_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex gap-1.5">
                  {row.map((k) => {
                    const isPressed = pressedCodes.has(k.code)
                    const isTested = testedCodes.has(k.code)
                    const isChatter = chatterCodes.has(k.code)
                    return (
                      <div
                        key={k.code}
                        style={{ flex: k.w ?? 1 }}
                        className={`flex h-11 select-none flex-col items-center justify-center rounded-lg border pt-mono text-xs font-bold transition-all ${
                          isPressed
                            ? 'translate-y-[1px] border-[#F5326F] bg-[#F5326F] text-white shadow-[0_0_14px_rgba(245,50,111,0.55)]'
                            : isChatter
                              ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                              : isTested
                                ? 'border-[#10A8CB] bg-[#10A8CB]/22 text-[#e0f7fc]'
                                : 'border-white/12 bg-[#1a1a20] text-white/75'
                        }`}
                      >
                        <span>{k.label}</span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-[var(--pt-ink-soft)]">
                <span className="h-3 w-3 rounded bg-[#F5326F]" />
                {copy.legendActive}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--pt-ink-soft)]">
                <span className="h-3 w-3 rounded border border-[#10A8CB] bg-[#10A8CB]/30" />
                {copy.legendTested}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--pt-ink-soft)]">
                <span className="h-3 w-3 rounded border border-amber-400 bg-amber-500/35" />
                {copy.legendChatter}
              </span>
            </div>
            <span className="text-xs text-[var(--pt-ink-muted)]">{copy.nkroHint}</span>
          </div>
        </div>
      </ToolPanel>

      {/* Event & Chatter Log */}
      <ToolPanel eyebrow={copy.logEyebrow} title={copy.logTitle}>
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-xs text-[var(--pt-ink-muted)]">
            <Keyboard className="h-7 w-7 opacity-55" />
            <span>{copy.emptyLog}</span>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-3">{copy.colCode}</th>
                  <th className="py-1.5 pr-3">{copy.colKey}</th>
                  <th className="py-1.5 pr-3">{copy.colGap}</th>
                  <th className="py-1.5 pr-3">{copy.colRollover}</th>
                  <th className="py-1.5 text-right">{copy.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                {logs.map((entry) => (
                  <tr key={entry.id} className={entry.chatter ? 'bg-amber-500/10' : ''}>
                    <td className="py-1.5 pr-3 font-semibold text-[var(--pt-ink)]">
                      {entry.code}
                    </td>
                    <td className="py-1.5 pr-3 text-[var(--pt-ink-soft)]">{entry.key}</td>
                    <td className="py-1.5 pr-3 text-[var(--pt-ink-muted)]">
                      {entry.gapMs !== null ? `${entry.gapMs} ms` : '—'}
                    </td>
                    <td className="py-1.5 pr-3 text-[var(--pt-accent)]">{entry.heldCount} keys</td>
                    <td className="py-1.5 text-right">
                      {entry.chatter ? (
                        <ToolBadge tone="danger">
                          <AlertTriangle className="h-3 w-3" />
                          {copy.chatterAlert}
                        </ToolBadge>
                      ) : (
                        <ToolBadge tone="success">{copy.okBadge}</ToolBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
