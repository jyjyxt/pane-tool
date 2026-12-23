import {
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface KeyframeStop {
  id: string
  pct: number
  tx: number
  ty: number
  scale: number
  rotate: number
  skewX: number
  opacity: number
  radius: number
}

type PreviewTarget = 'card' | 'button' | 'circle' | 'badge'
type ExportTab = 'css' | 'tailwind4' | 'tailwind3'
type PresetKey =
  | 'bounce'
  | 'float'
  | 'pulse'
  | 'shake'
  | 'rubber'
  | 'flip'
  | 'slideFade'
  | 'heartbeat'
  | 'swing'
  | 'spinPop'

interface AnimationPreset {
  name: string
  duration: number
  easing: string
  iteration: string
  direction: string
  stops: Omit<KeyframeStop, 'id'>[]
}

const ANIMATION_PRESETS: Record<PresetKey, AnimationPreset> = {
  bounce: {
    name: 'bounce-pop',
    duration: 1.1,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 40, tx: 0, ty: -28, scale: 1.06, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 65, tx: 0, ty: 4, scale: 0.96, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  float: {
    name: 'gentle-float',
    duration: 2.6,
    easing: 'ease-in-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: -1, skewX: 0, opacity: 1, radius: 16 },
      { pct: 50, tx: 0, ty: -16, scale: 1.03, rotate: 1.5, skewX: 0, opacity: 1, radius: 20 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: -1, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  pulse: {
    name: 'pulse-breathe',
    duration: 1.6,
    easing: 'ease-in-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 50, tx: 0, ty: 0, scale: 1.12, rotate: 0, skewX: 0, opacity: 0.72, radius: 24 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  shake: {
    name: 'shake-alert',
    duration: 0.65,
    easing: 'ease-in-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 20, tx: -12, ty: 0, scale: 1, rotate: -2, skewX: 0, opacity: 1, radius: 16 },
      { pct: 40, tx: 12, ty: 0, scale: 1, rotate: 2, skewX: 0, opacity: 1, radius: 16 },
      { pct: 60, tx: -8, ty: 0, scale: 1, rotate: -1, skewX: 0, opacity: 1, radius: 16 },
      { pct: 80, tx: 8, ty: 0, scale: 1, rotate: 1, skewX: 0, opacity: 1, radius: 16 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  rubber: {
    name: 'rubber-band',
    duration: 1.1,
    easing: 'ease-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 30, tx: 0, ty: 0, scale: 1.18, rotate: 0, skewX: 12, opacity: 1, radius: 22 },
      { pct: 55, tx: 0, ty: 0, scale: 0.88, rotate: 0, skewX: -8, opacity: 1, radius: 12 },
      { pct: 75, tx: 0, ty: 0, scale: 1.06, rotate: 0, skewX: 4, opacity: 1, radius: 18 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  flip: {
    name: 'twist-flip',
    duration: 1.4,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 50, tx: 0, ty: -14, scale: 1.1, rotate: 180, skewX: 0, opacity: 0.9, radius: 44 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 360, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  slideFade: {
    name: 'slide-fade-up',
    duration: 1.2,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 28, scale: 0.92, rotate: 0, skewX: 0, opacity: 0, radius: 16 },
      { pct: 55, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 85, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 100, tx: 0, ty: -14, scale: 0.97, rotate: 0, skewX: 0, opacity: 0, radius: 16 },
    ],
  },
  heartbeat: {
    name: 'heartbeat',
    duration: 1.4,
    easing: 'ease-in-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 14, tx: 0, ty: 0, scale: 1.2, rotate: 0, skewX: 0, opacity: 1, radius: 22 },
      { pct: 28, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 42, tx: 0, ty: 0, scale: 1.16, rotate: 0, skewX: 0, opacity: 1, radius: 22 },
      { pct: 70, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  swing: {
    name: 'pendulum-swing',
    duration: 1.5,
    easing: 'ease-in-out',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
      { pct: 25, tx: 8, ty: 0, scale: 1, rotate: 14, skewX: 0, opacity: 1, radius: 16 },
      { pct: 50, tx: -8, ty: 0, scale: 1, rotate: -12, skewX: 0, opacity: 1, radius: 16 },
      { pct: 75, tx: 4, ty: 0, scale: 1, rotate: 7, skewX: 0, opacity: 1, radius: 16 },
      { pct: 100, tx: 0, ty: 0, scale: 1, rotate: 0, skewX: 0, opacity: 1, radius: 16 },
    ],
  },
  spinPop: {
    name: 'elastic-spin',
    duration: 1.8,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    iteration: 'infinite',
    direction: 'normal',
    stops: [
      { pct: 0, tx: 0, ty: 0, scale: 0.85, rotate: 0, skewX: 0, opacity: 0.7, radius: 12 },
      { pct: 50, tx: 0, ty: 0, scale: 1.14, rotate: 180, skewX: 0, opacity: 1, radius: 50 },
      { pct: 100, tx: 0, ty: 0, scale: 0.85, rotate: 360, skewX: 0, opacity: 0.7, radius: 12 },
    ],
  },
}

const EASING_OPTIONS = [
  { label: 'ease', value: 'ease' },
  { label: 'ease-in-out', value: 'ease-in-out' },
  { label: 'ease-out', value: 'ease-out' },
  { label: 'linear', value: 'linear' },
  { label: 'Spring (0.34, 1.56, 0.64, 1)', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { label: 'Smooth Out (0.16, 1, 0.3, 1)', value: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  { label: 'Snap In-Out (0.83, 0, 0.17, 1)', value: 'cubic-bezier(0.83, 0, 0.17, 1)' },
]

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presetLabels: Record<PresetKey, string>
  stageTitle: string
  stageEyebrow: string
  play: string
  pause: string
  replay: string
  speedLabel: string
  targetLabel: string
  targets: Record<PreviewTarget, string>
  propsTitle: string
  propsEyebrow: string
  nameLabel: string
  durationLabel: string
  delayLabel: string
  easingLabel: string
  iterLabel: string
  dirLabel: string
  fillLabel: string
  reducedMotionLabel: string
  timelineTitle: string
  timelineEyebrow: string
  addStopBtn: string
  deleteStopBtn: string
  stopPctLabel: string
  codeTitle: string
  codeEyebrow: string
  tabCss: string
  tabTw4: string
  tabTw3: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'Motion Presets',
    presetsEyebrow: '10 PRODUCTION-READY CSS KEYFRAME PATTERNS',
    presetLabels: {
      bounce: 'Bounce Pop',
      float: 'Gentle Float',
      pulse: 'Pulse Breathe',
      shake: 'Shake Alert',
      rubber: 'Rubber Band',
      flip: 'Twist Flip',
      slideFade: 'Slide Fade Up',
      heartbeat: 'Heartbeat',
      swing: 'Pendulum Swing',
      spinPop: 'Elastic Spin',
    },
    stageTitle: 'Live GPU Preview Stage',
    stageEyebrow: 'REAL BROWSER @KEYFRAMES RENDERING',
    play: 'Play',
    pause: 'Pause',
    replay: 'Replay',
    speedLabel: 'Preview Speed',
    targetLabel: 'Element',
    targets: {
      card: 'UI Card',
      button: 'Pill Button',
      circle: 'Icon Badge',
      badge: 'Alert Chip',
    },
    propsTitle: 'Animation Timing & Playback Rules',
    propsEyebrow: 'DURATION · DELAY · EASING · ITERATION · ACCESSIBILITY',
    nameLabel: 'Animation Name',
    durationLabel: 'Duration (s)',
    delayLabel: 'Delay (s)',
    easingLabel: 'Timing Function',
    iterLabel: 'Iteration Count',
    dirLabel: 'Direction',
    fillLabel: 'Fill Mode',
    reducedMotionLabel: 'Include prefers-reduced-motion media guard',
    timelineTitle: 'Keyframe Timeline Stops (0% – 100%)',
    timelineEyebrow: 'CLICK ANY STOP TO EDIT TRANSFORM, OPACITY & RADIUS',
    addStopBtn: 'Add Stop',
    deleteStopBtn: 'Remove Stop',
    stopPctLabel: 'Keyframe %',
    codeTitle: 'Generated CSS & Tailwind Export',
    codeEyebrow: 'READY TO PASTE INTO STYLESHEETS OR TAILWIND CONFIG',
    tabCss: 'Pure CSS',
    tabTw4: 'Tailwind v4 (@theme)',
    tabTw3: 'Tailwind v3 Config',
  },
  'zh-CN': {
    presetsTitle: '精选动效预设',
    presetsEyebrow: '10 套开箱即用的高频 CSS @keyframes 动效模板',
    presetLabels: {
      bounce: '弹性跳动',
      float: '悬浮漂浮',
      pulse: '呼吸脉冲',
      shake: '错误抖动',
      rubber: '橡皮筋拉伸',
      flip: '翻转变形',
      slideFade: '上滑渐入',
      heartbeat: '心跳律动',
      swing: '钟摆摇曳',
      spinPop: '弹性旋转',
    },
    stageTitle: '实时 GPU 动画预览舞台',
    stageEyebrow: '原生浏览器 @KEYFRAMES 实时渲染 · 支持慢放检视',
    play: '播放',
    pause: '暂停',
    replay: '重播',
    speedLabel: '预览倍速',
    targetLabel: '演示组件',
    targets: {
      card: 'UI 卡片',
      button: '胶囊按钮',
      circle: '图标圆徽章',
      badge: '状态提示条',
    },
    propsTitle: '时间曲线与循环规则',
    propsEyebrow: '时长 · 延迟 · 缓动曲线 · 方向 · 无障碍减弱动效',
    nameLabel: '动画名称',
    durationLabel: '时长 (s)',
    delayLabel: '延迟 (s)',
    easingLabel: '缓动曲线 (Timing)',
    iterLabel: '循环次数',
    dirLabel: '播放方向',
    fillLabel: '填充模式 (Fill)',
    reducedMotionLabel: '自动附带 prefers-reduced-motion 无障碍保护',
    timelineTitle: '关键帧时间轴节点（0% – 100%）',
    timelineEyebrow: '选中任意节点精调位移、缩放、旋转、倾斜、透明度与圆角',
    addStopBtn: '新增关键帧',
    deleteStopBtn: '删除节点',
    stopPctLabel: '关键帧百分比 %',
    codeTitle: '生成 CSS 与 Tailwind 动效代码',
    codeEyebrow: '支持原生 CSS、Tailwind v4 @theme 与 v3 配置一键复制',
    tabCss: '原生 CSS',
    tabTw4: 'Tailwind v4 (@theme)',
    tabTw3: 'Tailwind v3 配置',
  },
  ja: {
    presetsTitle: 'モーションプリセット',
    presetsEyebrow: '実務で定番の 10 種 CSS @keyframes テンプレート',
    presetLabels: {
      bounce: 'バウンスポップ',
      float: 'ふんわり浮遊',
      pulse: 'パルス呼吸',
      shake: 'エラーシェイク',
      rubber: 'ラバーバンド',
      flip: 'ツイスト回転',
      slideFade: 'スライドフェード',
      heartbeat: 'ハートビート',
      swing: '振り子スイング',
      spinPop: '弾性スピン',
    },
    stageTitle: 'リアルタイム GPU プレビュー',
    stageEyebrow: 'ブラウザ標準 @KEYFRAMES で即座に再生・スロー確認',
    play: '再生',
    pause: '一時停止',
    replay: 'リプレイ',
    speedLabel: 'プレビュー速度',
    targetLabel: '対象 UI',
    targets: {
      card: 'UI カード',
      button: 'ピルボタン',
      circle: '丸アイコン',
      badge: 'バッジ',
    },
    propsTitle: 'タイミング・繰り返し設定',
    propsEyebrow: '継続時間 · 遅延 · イージング · 方向 · アクセシビリティ',
    nameLabel: 'アニメーション名',
    durationLabel: '時間 (s)',
    delayLabel: '遅延 (s)',
    easingLabel: 'イージング',
    iterLabel: '繰り返し回数',
    dirLabel: '再生方向',
    fillLabel: 'Fill モード',
    reducedMotionLabel: 'prefers-reduced-motion 対応を含める',
    timelineTitle: 'キーフレーム・タイムライン（0% – 100%）',
    timelineEyebrow: '各ストップをクリックして変形・透明度・角丸を調整',
    addStopBtn: 'ストップ追加',
    deleteStopBtn: '削除',
    stopPctLabel: 'キーフレーム %',
    codeTitle: '生成 CSS / Tailwind コード',
    codeEyebrow: 'スタイルシートや Tailwind 設定へそのままコピー',
    tabCss: '標準 CSS',
    tabTw4: 'Tailwind v4 (@theme)',
    tabTw3: 'Tailwind v3 設定',
  },
}

const CSS_RESERVED_ANIMATION_NAMES = new Set([
  'none',
  'auto',
  'default',
  'initial',
  'inherit',
  'unset',
  'revert',
  'revert-layer',
  'infinite',
  'normal',
  'reverse',
  'alternate',
  'alternate-reverse',
  'forwards',
  'backwards',
  'both',
  'running',
  'paused',
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'step-start',
  'step-end',
])

function hydrateStops(raw: Omit<KeyframeStop, 'id'>[]): KeyframeStop[] {
  return raw.map((s, idx) => ({ ...s, id: `stop-${idx}-${s.pct}` }))
}

function buildStopCssDecls(stop: KeyframeStop): string[] {
  const transforms: string[] = []
  if (stop.tx !== 0 || stop.ty !== 0) {
    transforms.push(`translate3d(${stop.tx}px, ${stop.ty}px, 0)`)
  }
  if (stop.scale !== 1) transforms.push(`scale(${stop.scale})`)
  if (stop.rotate !== 0) transforms.push(`rotate(${stop.rotate}deg)`)
  if (stop.skewX !== 0) transforms.push(`skewX(${stop.skewX}deg)`)

  const decls: string[] = []
  decls.push(`transform: ${transforms.length > 0 ? transforms.join(' ') : 'none'};`)
  decls.push(`opacity: ${stop.opacity};`)
  decls.push(`border-radius: ${stop.radius}px;`)
  return decls
}

export function CssAnimationStudioTool() {
  const copy = useLocalizedCopy(COPY)

  const [animName, setAnimName] = useState(ANIMATION_PRESETS.bounce.name)
  const [duration, setDuration] = useState(ANIMATION_PRESETS.bounce.duration)
  const [delay, setDelay] = useState(0)
  const [easing, setEasing] = useState(ANIMATION_PRESETS.bounce.easing)
  const [iteration, setIteration] = useState(ANIMATION_PRESETS.bounce.iteration)
  const [direction, setDirection] = useState(ANIMATION_PRESETS.bounce.direction)
  const [fillMode, setFillMode] = useState('both')
  const [includeReducedMotion, setIncludeReducedMotion] = useState(true)

  const [stops, setStops] = useState<KeyframeStop[]>(() => hydrateStops(ANIMATION_PRESETS.bounce.stops))
  const [selectedStopId, setSelectedStopId] = useState<string>('stop-1-40')
  const [playing, setPlaying] = useState(true)
  const [previewSpeed, setPreviewSpeed] = useState(1)
  const [target, setTarget] = useState<PreviewTarget>('card')
  const [replayEpoch, setReplayEpoch] = useState(1)
  const [exportTab, setExportTab] = useState<ExportTab>('css')

  const sortedStops = useMemo(() => [...stops].sort((a, b) => a.pct - b.pct), [stops])
  const activeStop = useMemo(
    () => sortedStops.find((s) => s.id === selectedStopId) ?? sortedStops[0],
    [sortedStops, selectedStopId],
  )

  const safeName = useMemo(() => {
    const cleaned = animName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!cleaned) return 'custom-motion'
    if (/^[0-9]/.test(cleaned) || CSS_RESERVED_ANIMATION_NAMES.has(cleaned)) {
      return `anim-${cleaned}`
    }
    return cleaned
  }, [animName])

  const applyPreset = (key: PresetKey) => {
    const p = ANIMATION_PRESETS[key]
    const nextStops = hydrateStops(p.stops)
    setAnimName(p.name)
    setDuration(p.duration)
    setDelay(0)
    setEasing(p.easing)
    setIteration(p.iteration)
    setDirection(p.direction)
    setStops(nextStops)
    setSelectedStopId(nextStops[Math.min(1, nextStops.length - 1)].id)
    setPlaying(true)
    setReplayEpoch((e) => e + 1)
  }

  const updateActiveStop = (patch: Partial<KeyframeStop>) => {
    if (!activeStop) return
    setStops((prev) => prev.map((s) => (s.id === activeStop.id ? { ...s, ...patch } : s)))
  }

  const addStop = () => {
    // Pick midpoint of largest gap
    let bestPct = 50
    let maxGap = -1
    for (let i = 0; i < sortedStops.length - 1; i++) {
      const gap = sortedStops[i + 1].pct - sortedStops[i].pct
      if (gap > maxGap) {
        maxGap = gap
        bestPct = Math.round((sortedStops[i].pct + sortedStops[i + 1].pct) / 2)
      }
    }
    const id = `stop-${Date.now()}`
    const next: KeyframeStop = {
      id,
      pct: bestPct,
      tx: activeStop?.tx ?? 0,
      ty: activeStop?.ty ?? -10,
      scale: activeStop?.scale ?? 1.05,
      rotate: activeStop?.rotate ?? 0,
      skewX: activeStop?.skewX ?? 0,
      opacity: activeStop?.opacity ?? 1,
      radius: activeStop?.radius ?? 16,
    }
    setStops((prev) => [...prev, next])
    setSelectedStopId(id)
  }

  const removeActiveStop = () => {
    if (!activeStop || stops.length <= 2) return
    const next = stops.filter((s) => s.id !== activeStop.id)
    setStops(next)
    setSelectedStopId(next[0].id)
  }

  const previewKeyframesName = `pt-preview-${safeName}-${replayEpoch}`

  const previewStyleText = useMemo(() => {
    const body = sortedStops
      .map((s) => `  ${s.pct}% {\n    ${buildStopCssDecls(s).join('\n    ')}\n  }`)
      .join('\n')
    return `@keyframes ${previewKeyframesName} {\n${body}\n}`
  }, [previewKeyframesName, sortedStops])

  const codeOutputs = useMemo(() => {
    const keyframesBlock = `@keyframes ${safeName} {\n${sortedStops
      .map((s) => `  ${s.pct}% {\n    ${buildStopCssDecls(s).join('\n    ')}\n  }`)
      .join('\n')}\n}`

    const delayPart = delay > 0 ? ` ${delay}s` : ''
    const shorthand = `${safeName} ${duration}s ${easing}${delayPart} ${iteration} ${direction} ${fillMode}`

    const reducedBlock = includeReducedMotion
      ? `\n\n@media (prefers-reduced-motion: reduce) {\n  .animate-${safeName} {\n    animation: none;\n  }\n}`
      : ''

    const css = `${keyframesBlock}\n\n.animate-${safeName} {\n  animation: ${shorthand};\n}${reducedBlock}`

    const tailwind4 = `@theme {\n  --animate-${safeName}: ${shorthand};\n}\n\n${keyframesBlock}`

    const tw3Frames = sortedStops
      .map((s) => {
        const transforms: string[] = []
        if (s.tx !== 0 || s.ty !== 0) transforms.push(`translate3d(${s.tx}px, ${s.ty}px, 0)`)
        if (s.scale !== 1) transforms.push(`scale(${s.scale})`)
        if (s.rotate !== 0) transforms.push(`rotate(${s.rotate}deg)`)
        if (s.skewX !== 0) transforms.push(`skewX(${s.skewX}deg)`)
        return `          '${s.pct}%': {\n            transform: '${transforms.length ? transforms.join(' ') : 'none'}',\n            opacity: '${s.opacity}',\n            borderRadius: '${s.radius}px',\n          },`
      })
      .join('\n')

    const tailwind3 = `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      keyframes: {\n        '${safeName}': {\n${tw3Frames}\n        },\n      },\n      animation: {\n        '${safeName}': '${shorthand}',\n      },\n    },\n  },\n}`

    return { css, tailwind4, tailwind3 }
  }, [delay, direction, duration, easing, fillMode, includeReducedMotion, iteration, safeName, sortedStops])

  const activeCode =
    exportTab === 'css'
      ? codeOutputs.css
      : exportTab === 'tailwind4'
        ? codeOutputs.tailwind4
        : codeOutputs.tailwind3

  const previewDuration = Math.max(0.05, duration / previewSpeed)

  return (
    <div className="space-y-4">
      <style>{previewStyleText}</style>

      {/* Presets */}
      <ToolPanel title={copy.presetsTitle} eyebrow={copy.presetsEyebrow}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ANIMATION_PRESETS) as PresetKey[]).map((key) => (
            <ToolButton key={key} variant="secondary" size="sm" onClick={() => applyPreset(key)}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.presetLabels[key]}
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      {/* Live Preview Stage */}
      <ToolPanel
        title={copy.stageTitle}
        eyebrow={copy.stageEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" size="sm" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? copy.pause : copy.play}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setPlaying(true)
                setReplayEpoch((e) => e + 1)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.replay}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1">{copy.targetLabel}</span>
            {(Object.keys(copy.targets) as PreviewTarget[]).map((t) => (
              <ToolButton
                key={t}
                size="sm"
                variant={target === t ? 'primary' : 'ghost'}
                onClick={() => setTarget(t)}
              >
                {copy.targets[t]}
              </ToolButton>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="pt-label mr-1">{copy.speedLabel}</span>
            {[0.25, 0.5, 1, 2].map((sp) => (
              <ToolButton
                key={sp}
                size="sm"
                variant={previewSpeed === sp ? 'primary' : 'ghost'}
                onClick={() => setPreviewSpeed(sp)}
              >
                {sp}×
              </ToolButton>
            ))}
          </div>
        </div>

        {/* Stage Canvas */}
        <div className="flex h-60 items-center justify-center overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] bg-[radial-gradient(var(--pt-border)_1px,transparent_1px)] [background-size:18px_18px]">
          <div
            key={replayEpoch}
            style={{
              animationName: previewKeyframesName,
              animationDuration: `${previewDuration}s`,
              animationTimingFunction: easing,
              animationDelay: `${delay}s`,
              animationIterationCount: iteration === 'infinite' ? 'infinite' : Number(iteration),
              animationDirection: direction as 'normal' | 'reverse' | 'alternate' | 'alternate-reverse',
              animationFillMode: fillMode as 'none' | 'forwards' | 'backwards' | 'both',
              animationPlayState: playing ? 'running' : 'paused',
            }}
            className={
              target === 'card'
                ? 'flex h-28 w-44 flex-col items-center justify-center border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] p-4 text-center shadow-lg'
                : target === 'button'
                  ? 'bg-[var(--pt-accent)] px-7 py-3.5 text-sm font-bold text-[var(--pt-accent-ink)] shadow-lg'
                  : target === 'circle'
                    ? 'flex h-24 w-24 items-center justify-center bg-[var(--pt-accent-2)] text-2xl font-bold text-white shadow-lg'
                    : 'flex items-center gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-2 text-xs font-bold text-[var(--pt-ink)] shadow-md'
            }
          >
            {target === 'card' && (
              <>
                <Sparkles className="mb-1.5 h-6 w-6 text-[var(--pt-accent)]" />
                <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">.{safeName}</span>
                <span className="mt-0.5 text-[0.75rem] text-[var(--pt-ink-muted)]">{duration}s</span>
              </>
            )}
            {target === 'button' && <span>Launch Motion</span>}
            {target === 'circle' && <span>✦</span>}
            {target === 'badge' && (
              <>
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--pt-accent)]" />
                <span>LIVE KEYFRAME</span>
              </>
            )}
          </div>
        </div>
      </ToolPanel>

      {/* Keyframe Timeline Editor */}
      <ToolPanel
        title={copy.timelineTitle}
        eyebrow={copy.timelineEyebrow}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={addStop}>
              <Plus className="h-3.5 w-3.5" />
              {copy.addStopBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={removeActiveStop}
              disabled={stops.length <= 2}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {copy.deleteStopBtn}
            </ToolButton>
          </div>
        }
      >
        {/* Visual Timeline Track */}
        <div className="relative mb-5 h-12 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4">
          <div className="absolute top-1/2 right-4 left-4 h-1 -translate-y-1/2 rounded-full bg-[var(--pt-border-strong)]" />
          <div className="relative h-full w-full">
            {sortedStops.map((s) => {
              const selected = activeStop?.id === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStopId(s.id)}
                  style={{ left: `${s.pct}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 px-2 py-0.5 pt-mono text-[0.75rem] font-bold transition-transform ${
                    selected
                      ? 'z-10 scale-110 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:scale-105'
                  }`}
                >
                  {s.pct}%
                </button>
              )
            })}
          </div>
        </div>

        {/* Active Stop Sliders */}
        {activeStop && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={copy.stopPctLabel} hint={`${activeStop.pct}%`}>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={activeStop.pct}
                onChange={(e) => updateActiveStop({ pct: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label="translateX" hint={`${activeStop.tx}px`}>
              <input
                type="range"
                min={-120}
                max={120}
                step={1}
                value={activeStop.tx}
                onChange={(e) => updateActiveStop({ tx: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label="translateY" hint={`${activeStop.ty}px`}>
              <input
                type="range"
                min={-120}
                max={120}
                step={1}
                value={activeStop.ty}
                onChange={(e) => updateActiveStop({ ty: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label="scale" hint={`${activeStop.scale.toFixed(2)}`}>
              <input
                type="range"
                min={0.2}
                max={1.8}
                step={0.02}
                value={activeStop.scale}
                onChange={(e) => updateActiveStop({ scale: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent-2)]"
              />
            </ToolField>

            <ToolField label="rotate" hint={`${activeStop.rotate}deg`}>
              <input
                type="range"
                min={-360}
                max={360}
                step={1}
                value={activeStop.rotate}
                onChange={(e) => updateActiveStop({ rotate: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent-2)]"
              />
            </ToolField>

            <ToolField label="skewX" hint={`${activeStop.skewX}deg`}>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={activeStop.skewX}
                onChange={(e) => updateActiveStop({ skewX: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent-2)]"
              />
            </ToolField>

            <ToolField label="opacity" hint={`${activeStop.opacity.toFixed(2)}`}>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={activeStop.opacity}
                onChange={(e) => updateActiveStop({ opacity: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label="border-radius" hint={`${activeStop.radius}px`}>
              <input
                type="range"
                min={0}
                max={64}
                step={1}
                value={activeStop.radius}
                onChange={(e) => updateActiveStop({ radius: Number(e.target.value) })}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
          </div>
        )}
      </ToolPanel>

      {/* Timing & Global Animation Properties */}
      <ToolPanel title={copy.propsTitle} eyebrow={copy.propsEyebrow}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ToolField label={copy.nameLabel}>
            <ToolInput
              value={animName}
              onChange={(e) => setAnimName(e.target.value)}
              className="pt-mono"
            />
          </ToolField>

          <ToolField label={copy.durationLabel} hint={`${duration}s`}>
            <input
              type="range"
              min={0.2}
              max={5}
              step={0.05}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={copy.delayLabel} hint={`${delay}s`}>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={delay}
              onChange={(e) => setDelay(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={copy.easingLabel}>
            <ToolSelect value={easing} onChange={(e) => setEasing(e.target.value)}>
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.iterLabel}>
            <ToolSelect value={iteration} onChange={(e) => setIteration(e.target.value)}>
              <option value="infinite">infinite</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </ToolSelect>
          </ToolField>

          <div className="grid grid-cols-2 gap-2">
            <ToolField label={copy.dirLabel}>
              <ToolSelect value={direction} onChange={(e) => setDirection(e.target.value)}>
                <option value="normal">normal</option>
                <option value="alternate">alternate</option>
                <option value="reverse">reverse</option>
                <option value="alternate-reverse">alternate-reverse</option>
              </ToolSelect>
            </ToolField>
            <ToolField label={copy.fillLabel}>
              <ToolSelect value={fillMode} onChange={(e) => setFillMode(e.target.value)}>
                <option value="both">both</option>
                <option value="forwards">forwards</option>
                <option value="backwards">backwards</option>
                <option value="none">none</option>
              </ToolSelect>
            </ToolField>
          </div>
        </div>

        <div className="mt-3 pt-1">
          <ToolToggle
            checked={includeReducedMotion}
            onChange={setIncludeReducedMotion}
            label={copy.reducedMotionLabel}
          />
        </div>
      </ToolPanel>

      {/* Generated Code Export */}
      <ToolPanel
        title={copy.codeTitle}
        eyebrow={copy.codeEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={exportTab === 'css' ? 'primary' : 'secondary'}
              onClick={() => setExportTab('css')}
            >
              {copy.tabCss}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={exportTab === 'tailwind4' ? 'primary' : 'secondary'}
              onClick={() => setExportTab('tailwind4')}
            >
              {copy.tabTw4}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={exportTab === 'tailwind3' ? 'primary' : 'secondary'}
              onClick={() => setExportTab('tailwind3')}
            >
              {copy.tabTw3}
            </ToolButton>
            <CopyButton value={activeCode} />
          </div>
        }
      >
        <div className="mb-2 flex items-center gap-2">
          <ToolBadge tone="accent2">{sortedStops.length} stops</ToolBadge>
          <ToolBadge tone="neutral">{duration}s · {iteration}</ToolBadge>
        </div>
        <CodeOutput value={activeCode} copyable={false} />
      </ToolPanel>
    </div>
  )
}
