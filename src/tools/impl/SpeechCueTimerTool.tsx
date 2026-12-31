import {
  FileText,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cn,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface CueSegment {
  id: string
  title: string
  seconds: number
  note: string
}

type StageZone = 'idle' | 'ok' | 'warn' | 'final' | 'overtime'
type PresetId = 'lightning' | 'pitch' | 'standup' | 'keynote'

function formatClock(totalSeconds: number): string {
  const neg = totalSeconds < 0
  const abs = Math.abs(Math.floor(totalSeconds))
  const h = Math.floor(abs / 3600)
  const m = Math.floor((abs % 3600) / 60)
  const s = abs % 60
  const body =
    h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return neg ? `+${body}` : body
}

function playCueBell(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  kind: 'cue' | 'warn' | 'overtime',
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx()
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime

    const freqs =
      kind === 'cue'
        ? [523.25, 659.25]
        : kind === 'warn'
          ? [440, 440]
          : [783.99, 587.33, 440]

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, now + idx * 0.14)
      gain.gain.setValueAtTime(0.14, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.32)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.34)
    })
  } catch {
    // ignore Web Audio failure
  }
}

function estimateScriptSeconds(text: string, wpm: number): { words: number; cjk: number; seconds: number } {
  const trimmed = text.trim()
  if (!trimmed) return { words: 0, cjk: 0, seconds: 0 }
  const cjkMatches = trimmed.match(/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g)
  const cjk = cjkMatches ? cjkMatches.length : 0
  const nonCjk = trimmed
    .replace(/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g, ' ')
    .trim()
  const wordMatches = nonCjk.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)
  const words = wordMatches ? wordMatches.length : 0
  // Standard speech pace: English wpm (~140 wpm), CJK ~1.55x chars per English word (~215 cpm)
  const effectiveWords = words + cjk / 1.55
  return {
    words,
    cjk,
    seconds: Math.round((effectiveWords / Math.max(60, wpm)) * 60),
  }
}

const COPY: Record<
  LocaleId,
  {
    eyebrowAgenda: string
    titleAgenda: string
    eyebrowScript: string
    titleScript: string
    presetLightning: string
    presetPitch: string
    presetStandup: string
    presetKeynote: string
    start: string
    pause: string
    reset: string
    prevCue: string
    nextCue: string
    minusMin: string
    plusMin: string
    fullscreen: string
    exitFullscreen: string
    soundOn: string
    soundOff: string
    zoneOk: string
    zoneWarn: string
    zoneFinal: string
    zoneOvertime: string
    zoneReady: string
    currentCueLabel: string
    nextCueLabel: string
    noNextCue: string
    totalRemaining: string
    elapsedTotal: string
    totalDuration: string
    warnAtLabel: string
    finalAtLabel: string
    addSegment: string
    colTitle: string
    colMinutes: string
    colSeconds: string
    colNote: string
    copyRunOfShow: string
    scriptInputLabel: string
    scriptPaceLabel: string
    paceSlow: string
    paceNormal: string
    paceBrisk: string
    estTalkTime: string
    scriptUnits: string
    applyToSegment: string
    defaultCues: Array<{ title: string; seconds: number; note: string }>
    lightningCues: Array<{ title: string; seconds: number; note: string }>
    pitchCues: Array<{ title: string; seconds: number; note: string }>
    standupCues: Array<{ title: string; seconds: number; note: string }>
    keynoteCues: Array<{ title: string; seconds: number; note: string }>
    sampleScript: string
  }
> = {
  en: {
    eyebrowAgenda: 'Run-of-Show Cue Sheet',
    titleAgenda: 'Timed Segments & Presets',
    eyebrowScript: 'Speaking Pace Calculator',
    titleScript: 'Estimate Talk Duration from Script Draft',
    presetLightning: '5m Lightning Talk',
    presetPitch: '10m Pitch Deck',
    presetStandup: '15m Standup',
    presetKeynote: '30m Keynote',
    start: 'Start Timer',
    pause: 'Pause',
    reset: 'Reset',
    prevCue: 'Prev Cue',
    nextCue: 'Next Cue',
    minusMin: '-1 min',
    plusMin: '+1 min',
    fullscreen: 'Stage Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundOn: 'Cue Bell On',
    soundOff: 'Muted',
    zoneOk: 'ON TRACK',
    zoneWarn: 'AMBER WARNING',
    zoneFinal: 'WRAP UP NOW',
    zoneOvertime: 'OVERTIME',
    zoneReady: 'READY',
    currentCueLabel: 'Current Segment',
    nextCueLabel: 'Up Next',
    noNextCue: 'Final segment — wrap up cleanly',
    totalRemaining: 'Total Remaining',
    elapsedTotal: 'Elapsed',
    totalDuration: 'Scheduled Total',
    warnAtLabel: 'Amber Warning (sec left)',
    finalAtLabel: 'Red Wrap-Up (sec left)',
    addSegment: 'Add Segment',
    colTitle: 'Segment Title',
    colMinutes: 'Min',
    colSeconds: 'Sec',
    colNote: 'Stage Note / Cue',
    copyRunOfShow: 'Copy Cue Sheet MD',
    scriptInputLabel: 'Paste your speech notes or script',
    scriptPaceLabel: 'Speaking Speed',
    paceSlow: 'Deliberate (115 WPM)',
    paceNormal: 'Standard Keynote (140 WPM)',
    paceBrisk: 'Brisk Pitch (170 WPM)',
    estTalkTime: 'Estimated Speaking Time',
    scriptUnits: 'words / CJK chars',
    applyToSegment: 'Add as New Segment',
    defaultCues: [
      { title: 'Opening Hook & Problem', seconds: 90, note: 'Establish stakes before showing slides' },
      { title: 'Live Product Demo', seconds: 150, note: 'Switch to browser tab 2, walk through flow' },
      { title: 'Architecture & Takeaways', seconds: 60, note: '3 key bullets + QR link' },
    ],
    lightningCues: [
      { title: 'Hook & Context', seconds: 60, note: 'One clear story' },
      { title: 'Core Insight / Demo', seconds: 180, note: 'Keep pace crisp' },
      { title: 'Call to Action', seconds: 60, note: 'Leave link on screen' },
    ],
    pitchCues: [
      { title: 'Problem & Market', seconds: 120, note: 'Why now?' },
      { title: 'Product & Live Demo', seconds: 210, note: 'Show real customer workflow' },
      { title: 'Traction & Business Model', seconds: 150, note: 'Metrics & unit economics' },
      { title: 'Team & Q&A', seconds: 120, note: 'Open floor for investor questions' },
    ],
    standupCues: [
      { title: 'Yesterday & Shipped', seconds: 300, note: 'Quick round-robin highlights' },
      { title: 'Today’s Priorities', seconds: 300, note: 'Owner + deliverable' },
      { title: 'Blockers & Decisions', seconds: 300, note: 'Park deep dives for offline' },
    ],
    keynoteCues: [
      { title: 'Welcome & Vision', seconds: 300, note: 'Set the theme' },
      { title: 'Act I: State of the Craft', seconds: 480, note: 'Key data & milestones' },
      { title: 'Act II: Deep Dive Demo', seconds: 540, note: 'Live walkthrough' },
      { title: 'Act III: Roadmap', seconds: 240, note: 'What comes next' },
      { title: 'Audience Q&A', seconds: 240, note: 'Repeat mic questions clearly' },
    ],
    sampleScript:
      'Good morning everyone. Today I want to share how our team cut release cycles in half over the past quarter. In the next two minutes, we will walk through the main bottleneck we uncovered, look at a live demo of the new workflow, and finish with three practical lessons you can apply right away.',
  },
  'zh-CN': {
    eyebrowAgenda: '分段 Cue 流程表',
    titleAgenda: '演讲议程分段与场景预设',
    eyebrowScript: '语速与讲稿时长估算',
    titleScript: '粘贴讲稿自动测算演讲用时',
    presetLightning: '5 分钟闪电演讲',
    presetPitch: '10 分钟路演 Pitch',
    presetStandup: '15 分钟团队站会',
    presetKeynote: '30 分钟主题分享',
    start: '开始计时',
    pause: '暂停',
    reset: '重置',
    prevCue: '上一段',
    nextCue: '下一段',
    minusMin: '-1 分钟',
    plusMin: '+1 分钟',
    fullscreen: '全屏舞台模式',
    exitFullscreen: '退出全屏',
    soundOn: '提示音开启',
    soundOff: '已静音',
    zoneOk: '节奏正常',
    zoneWarn: '黄色预警',
    zoneFinal: '即将结束',
    zoneOvertime: '已超时',
    zoneReady: '准备就绪',
    currentCueLabel: '当前环节',
    nextCueLabel: '下一环节预告',
    noNextCue: '当前已是最后环节，请注意收尾',
    totalRemaining: '总计剩余',
    elapsedTotal: '已用时长',
    totalDuration: '总计排期',
    warnAtLabel: '黄灯提醒（剩余秒）',
    finalAtLabel: '红灯冲刺（剩余秒）',
    addSegment: '新增环节',
    colTitle: '环节名称',
    colMinutes: '分',
    colSeconds: '秒',
    colNote: '提词备注 / 切换动作',
    copyRunOfShow: '复制 Markdown 流程表',
    scriptInputLabel: '粘贴你的演讲稿或逐字稿（支持中英混排）',
    scriptPaceLabel: '口播语速',
    paceSlow: '稳重舒缓（约 180 字/分）',
    paceNormal: '标准演讲（约 220 字/分）',
    paceBrisk: '紧凑路演（约 265 字/分）',
    estTalkTime: '预估口播时长',
    scriptUnits: '英文词 / 中日韩字',
    applyToSegment: '添加为新环节',
    defaultCues: [
      { title: '开场引入与核心痛点', seconds: 90, note: '抛出现实场景问题，建立共鸣' },
      { title: '核心方案与现场 Demo', seconds: 150, note: '切浏览器演示页，放慢操作节奏' },
      { title: '总结复盘与行动号召', seconds: 60, note: '展示 3 条关键结论与二维码' },
    ],
    lightningCues: [
      { title: '开场破题', seconds: 60, note: '一句话讲清核心观点' },
      { title: '关键演示与案例', seconds: 180, note: '突出前后对比数据' },
      { title: '总结收尾', seconds: 60, note: '停留资料链接页' },
    ],
    pitchCues: [
      { title: '市场痛点与机会', seconds: 120, note: '为什么是现在？' },
      { title: '产品演示与壁垒', seconds: 210, note: '展示核心用户闭环' },
      { title: '增长数据与商业模式', seconds: 150, note: '关键指标与单位经济模型' },
      { title: '团队与评委 Q&A', seconds: 120, note: '简洁回应核心质疑' },
    ],
    standupCues: [
      { title: '昨日进展同步', seconds: 300, note: '每人 45 秒讲重点产出' },
      { title: '今日关键目标', seconds: 300, note: '明确负责人与交付点' },
      { title: '阻塞项与协同决策', seconds: 300, note: '复杂讨论移至会后' },
    ],
    keynoteCues: [
      { title: '开场致辞与年度主题', seconds: 300, note: '定调与核心故事' },
      { title: '第一幕：趋势与洞察', seconds: 480, note: '行业基准数据' },
      { title: '第二幕：深度产品演示', seconds: 540, note: '完整端到端实操' },
      { title: '第三幕：未来路线图', seconds: 240, note: '下一阶段里程碑' },
      { title: '现场互动 Q&A', seconds: 240, note: '复述听众提问再回答' },
    ],
    sampleScript:
      '大家好！今天我想用五分钟分享一个团队实践经验：过去一个季度，我们如何把核心版本的交付周期缩短了一半。接下来我会先拆解最关键的瓶颈，再通过一个现场演示展示新的协作流程，最后总结三条可直接落地的经验。',
  },
  ja: {
    eyebrowAgenda: '進行キューシート',
    titleAgenda: 'セクション構成とテンプレート',
    eyebrowScript: '原稿読み上げ時間計算',
    titleScript: '台本テキストから発表時間を自動試算',
    presetLightning: '5分 LT',
    presetPitch: '10分 ピッチ',
    presetStandup: '15分 朝会',
    presetKeynote: '30分 基調講演',
    start: 'スタート',
    pause: '一時停止',
    reset: 'リセット',
    prevCue: '前の枠',
    nextCue: '次の枠',
    minusMin: '-1 分',
    plusMin: '+1 分',
    fullscreen: '全画面ステージ',
    exitFullscreen: '全画面終了',
    soundOn: '合図音オン',
    soundOff: 'ミュート',
    zoneOk: '順調',
    zoneWarn: '残り注意',
    zoneFinal: '締めくくり',
    zoneOvertime: '時間超過',
    zoneReady: '待機中',
    currentCueLabel: '現在のセクション',
    nextCueLabel: '次の予定',
    noNextCue: '最終セクションです',
    totalRemaining: '全体残り時間',
    elapsedTotal: '経過時間',
    totalDuration: '合計予定時間',
    warnAtLabel: '黄警告（残り秒）',
    finalAtLabel: '赤警告（残り秒）',
    addSegment: 'セクション追加',
    colTitle: 'セクション名',
    colMinutes: '分',
    colSeconds: '秒',
    colNote: '進行メモ / キュー',
    copyRunOfShow: '進行表をコピー (MD)',
    scriptInputLabel: '発表原稿やメモを貼り付け（日英混在対応）',
    scriptPaceLabel: '話し方ペース',
    paceSlow: 'ゆっくり丁寧（約 180 字/分）',
    paceNormal: '標準プレゼン（約 220 字/分）',
    paceBrisk: 'テンポ重視（約 265 字/分）',
    estTalkTime: '推定読み上げ時間',
    scriptUnits: '英単語 / 日本語文字',
    applyToSegment: '新セクションに追加',
    defaultCues: [
      { title: '導入フック＆課題提示', seconds: 90, note: '聴衆の関心を引く一文から開始' },
      { title: 'ライブデモ実演', seconds: 150, note: 'ブラウザ画面へ切替・操作を丁寧に' },
      { title: 'まとめ＆アクション', seconds: 60, note: '要点 3 つと QR コード表示' },
    ],
    lightningCues: [
      { title: 'テーマ導入', seconds: 60, note: '結論を先に提示' },
      { title: '本題・デモ', seconds: 180, note: 'テンポよく進行' },
      { title: 'クロージング', seconds: 60, note: 'リンク提示で終了' },
    ],
    pitchCues: [
      { title: '課題と市場機会', seconds: 120, note: 'なぜ今なのか' },
      { title: 'プロダクトデモ', seconds: 210, note: '実利用フローを見せる' },
      { title: '実績と収益モデル', seconds: 150, note: '主要 KPI を簡潔に' },
      { title: 'チーム＆質疑応答', seconds: 120, note: '想定質問へ即答' },
    ],
    standupCues: [
      { title: '昨日の成果共有', seconds: 300, note: '要点のみテンポよく' },
      { title: '今日の最優先タスク', seconds: 300, note: '担当と完了条件を確認' },
      { title: 'ブロッカー解消', seconds: 300, note: '深い議論は別途設定' },
    ],
    keynoteCues: [
      { title: 'オープニング＆ビジョン', seconds: 300, note: '全体テーマを提示' },
      { title: '第1部：現状とデータ', seconds: 480, note: '主要トレンド解説' },
      { title: '第2部：実践ライブデモ', seconds: 540, note: 'エンドツーエンド実演' },
      { title: '第3部：ロードマップ', seconds: 240, note: '今後の展開' },
      { title: '会場 Q&A', seconds: 240, note: '質問を復唱してから回答' },
    ],
    sampleScript:
      '皆様おはようございます。本日は、直近の四半期で私たちがリリースサイクルを半分に短縮した実践事例をご紹介します。まずは現場で見つけた最大のボトルネックを共有し、新しいワークフローのデモをご覧いただいたあと、すぐ活かせる3つの学びをまとめます。',
  },
}

export function SpeechCueTimerTool() {
  const c = useLocalizedCopy(COPY)

  const [segments, setSegments] = useState<CueSegment[]>(() =>
    c.defaultCues.map((item, idx) => ({ ...item, id: `seg-${idx + 1}` })),
  )
  const [activePreset, setActivePreset] = useState<PresetId | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [segRemaining, setSegRemaining] = useState(c.defaultCues[0]?.seconds ?? 90)
  const [elapsedTotal, setElapsedTotal] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [warnAtSec, setWarnAtSec] = useState(30)
  const [finalAtSec, setFinalAtSec] = useState(10)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [scriptText, setScriptText] = useState(c.sampleScript)
  const [wpm, setWpm] = useState(140)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const segRemainingRef = useRef(segRemaining)
  segRemainingRef.current = segRemaining
  const firedFlagsRef = useRef<{ warn: boolean; overtime: boolean }>({
    warn: false,
    overtime: false,
  })

  const currentSeg = segments[activeIndex] ?? segments[0]
  const nextSeg = segments[activeIndex + 1] ?? null

  const totalScheduled = useMemo(
    () => segments.reduce((sum, s) => sum + Math.max(1, s.seconds), 0),
    [segments],
  )

  const totalRemaining = useMemo(() => {
    const afterCurrent = segments
      .slice(activeIndex + 1)
      .reduce((sum, s) => sum + Math.max(1, s.seconds), 0)
    return segRemaining + afterCurrent
  }, [segments, activeIndex, segRemaining])

  const zone: StageZone = useMemo(() => {
    if (!isRunning && elapsedTotal === 0) return 'idle'
    if (segRemaining < 0) return 'overtime'
    if (segRemaining <= finalAtSec) return 'final'
    if (segRemaining <= warnAtSec) return 'warn'
    return 'ok'
  }, [isRunning, elapsedTotal, segRemaining, finalAtSec, warnAtSec])

  // Track browser fullscreen changes & clean up Web Audio on unmount
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [])

  // 1-second accurate ticker
  useEffect(() => {
    if (!isRunning) return
    const interval = window.setInterval(() => {
      setElapsedTotal((e) => e + 1)
      const next = segRemainingRef.current - 1
      segRemainingRef.current = next
      setSegRemaining(next)
      if (soundEnabled) {
        if (next <= 0 && !firedFlagsRef.current.overtime) {
          firedFlagsRef.current.overtime = true
          firedFlagsRef.current.warn = true
          playCueBell(audioCtxRef, 'overtime')
        } else if (next <= warnAtSec && !firedFlagsRef.current.warn) {
          firedFlagsRef.current.warn = true
          playCueBell(audioCtxRef, 'warn')
        }
      }
    }, 1000)
    return () => window.clearInterval(interval)
  }, [isRunning, soundEnabled, warnAtSec])

  const jumpToSegment = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(segments.length - 1, idx))
      const nextSec = segments[clamped]?.seconds ?? 60
      setActiveIndex(clamped)
      segRemainingRef.current = nextSec
      setSegRemaining(nextSec)
      firedFlagsRef.current = { warn: false, overtime: false }
      if (soundEnabled && isRunning) {
        playCueBell(audioCtxRef, 'cue')
      }
    },
    [segments, soundEnabled, isRunning],
  )

  const handleReset = () => {
    const firstSec = segments[0]?.seconds ?? 60
    setIsRunning(false)
    setActiveIndex(0)
    segRemainingRef.current = firstSec
    setSegRemaining(firstSec)
    setElapsedTotal(0)
    firedFlagsRef.current = { warn: false, overtime: false }
  }

  const loadPreset = (
    items: Array<{ title: string; seconds: number; note: string }>,
    presetId: PresetId,
  ) => {
    setIsRunning(false)
    const next = items.map((item, i) => ({ ...item, id: `seg-${Date.now()}-${i}` }))
    const firstSec = next[0]?.seconds ?? 60
    setSegments(next)
    setActivePreset(presetId)
    setActiveIndex(0)
    segRemainingRef.current = firstSec
    setSegRemaining(firstSec)
    setElapsedTotal(0)
    firedFlagsRef.current = { warn: false, overtime: false }
  }

  const toggleFullscreen = async () => {
    if (!stageRef.current) return
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // fallback if fullscreen unavailable
    }
  }

  const updateSegment = (id: string, patch: Partial<CueSegment>) => {
    const targetIdx = segments.findIndex((seg) => seg.id === id)
    setActivePreset(null)
    setSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, ...patch } : seg)),
    )
    if (targetIdx === activeIndex && !isRunning && patch.seconds !== undefined) {
      segRemainingRef.current = patch.seconds
      setSegRemaining(patch.seconds)
    }
  }

  const addSegment = (title = 'New Segment', seconds = 120, note = '') => {
    setActivePreset(null)
    setSegments((prev) => [
      ...prev,
      { id: `seg-${Date.now()}`, title, seconds, note },
    ])
  }

  const adjustRemaining = (delta: number) => {
    const next = segRemainingRef.current + delta
    segRemainingRef.current = next
    if (next > warnAtSec) {
      firedFlagsRef.current.warn = false
    }
    if (next > 0) {
      firedFlagsRef.current.overtime = false
    }
    setSegRemaining(next)
  }

  const removeSegment = (id: string) => {
    if (segments.length <= 1) return
    const removedIdx = segments.findIndex((s) => s.id === id)
    if (removedIdx === -1) return
    const next = segments.filter((s) => s.id !== id)
    setActivePreset(null)
    setSegments(next)
    if (removedIdx < activeIndex) {
      setActiveIndex(activeIndex - 1)
    } else if (removedIdx === activeIndex) {
      const newIdx = Math.min(activeIndex, next.length - 1)
      setActiveIndex(newIdx)
      segRemainingRef.current = next[newIdx].seconds
      setSegRemaining(next[newIdx].seconds)
      firedFlagsRef.current = { warn: false, overtime: false }
    }
  }

  const scriptEst = useMemo(() => estimateScriptSeconds(scriptText, wpm), [scriptText, wpm])

  const runOfShowMd = useMemo(() => {
    let cursor = 0
    const lines = [
      '| # | Start | Duration | Segment | Cue Note |',
      '| :-: | :-: | :-: | :--- | :--- |',
    ]
    segments.forEach((seg, idx) => {
      lines.push(
        `| ${idx + 1} | ${formatClock(cursor)} | ${formatClock(seg.seconds)} | ${seg.title} | ${seg.note || '—'} |`,
      )
      cursor += seg.seconds
    })
    lines.push(`\n**Total Scheduled:** ${formatClock(totalScheduled)}`)
    return lines.join('\n')
  }, [segments, totalScheduled])

  const stageTheme = {
    idle: {
      bg: 'bg-[var(--pt-surface-dark)] text-[var(--pt-surface-dark-ink)] border-[var(--pt-border)]',
      badge: 'neutral' as const,
      label: c.zoneReady,
      bar: 'bg-[var(--pt-accent)]',
    },
    ok: {
      bg: 'bg-[#072b20] text-[#ecfdf5] border-[#10b981]',
      badge: 'success' as const,
      label: c.zoneOk,
      bar: 'bg-[#10b981]',
    },
    warn: {
      bg: 'bg-[#3b2504] text-[#fef3c7] border-[#f59e0b]',
      badge: 'accent2' as const,
      label: c.zoneWarn,
      bar: 'bg-[#f59e0b]',
    },
    final: {
      bg: 'bg-[#450a0a] text-[#fee2e2] border-[#ef4444]',
      badge: 'danger' as const,
      label: c.zoneFinal,
      bar: 'bg-[#ef4444]',
    },
    overtime: {
      bg: 'bg-[#7f1d1d] text-white border-[#fca5a5] animate-pulse',
      badge: 'danger' as const,
      label: c.zoneOvertime,
      bar: 'bg-[#ffffff]',
    },
  }[zone]

  const presets: Array<{
    id: PresetId
    label: string
    items: Array<{ title: string; seconds: number; note: string }>
  }> = [
    { id: 'lightning', label: c.presetLightning, items: c.lightningCues },
    { id: 'pitch', label: c.presetPitch, items: c.pitchCues },
    { id: 'standup', label: c.presetStandup, items: c.standupCues },
    { id: 'keynote', label: c.presetKeynote, items: c.keynoteCues },
  ]

  const progressPct = currentSeg
    ? Math.max(0, Math.min(100, ((currentSeg.seconds - segRemaining) / Math.max(1, currentSeg.seconds)) * 100))
    : 0

  return (
    <div className="space-y-4">
      {/* Primary PC First-Screen Viewport Stage */}
      <div className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
          {/* Compact Single-Row Control Bar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone={stageTheme.badge}>{stageTheme.label}</ToolBadge>
              <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                {activeIndex + 1} / {segments.length}
              </span>
              <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                · {c.totalRemaining}:{' '}
                <strong className="font-semibold text-[var(--pt-ink)]">
                  {formatClock(totalRemaining)}
                </strong>
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={activePreset === p.id}
                    onClick={() => loadPreset(p.items, p.id)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-medium transition-colors active:scale-95',
                      activePreset === p.id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setSoundEnabled((prev) => !prev)}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {soundEnabled ? c.soundOn : c.soundOff}
              </ToolButton>
              <ToolButton size="sm" variant="secondary" onClick={toggleFullscreen}>
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isFullscreen ? c.exitFullscreen : c.fullscreen}
              </ToolButton>
            </div>
          </div>

          {/* Full-Height Centered Confidence Monitor */}
          <div
            ref={stageRef}
            className={cn(
              'flex flex-1 flex-col justify-between rounded-2xl border-2 p-6 transition-colors duration-300 lg:p-8',
              stageTheme.bg,
              isFullscreen && 'min-h-screen gap-8 p-12',
            )}
          >
            {isFullscreen && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ToolBadge tone={stageTheme.badge}>{stageTheme.label}</ToolBadge>
                  <span className="pt-mono text-xs opacity-80">
                    {activeIndex + 1} / {segments.length}
                  </span>
                </div>
                <div className="pt-mono text-xs opacity-85">
                  {c.totalRemaining}: <strong>{formatClock(totalRemaining)}</strong>
                </div>
              </div>
            )}

            <div className="my-auto py-4 text-center">
              <div className="text-xs font-semibold uppercase tracking-widest opacity-75">
                {c.currentCueLabel}
              </div>
              <div className="mt-1 text-xl font-bold sm:text-2xl lg:text-3xl">
                {currentSeg?.title}
              </div>
              {currentSeg?.note && (
                <div className="mx-auto mt-1.5 max-w-xl text-xs opacity-85 sm:text-sm">
                  {currentSeg.note}
                </div>
              )}

              <div
                className={cn(
                  'pt-mono mt-4 font-extrabold leading-none tracking-tight tabular-nums',
                  isFullscreen
                    ? 'text-8xl sm:text-9xl'
                    : 'text-6xl sm:text-7xl lg:text-[clamp(5rem,13svh,8.5rem)]',
                )}
              >
                {formatClock(segRemaining)}
              </div>

              {/* Segment Progress Bar */}
              <div className="mx-auto mt-5 h-2.5 w-full max-w-xl overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full transition-all duration-500 ${stageTheme.bar}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs">
              <div className="opacity-85">
                <span className="font-semibold">{c.nextCueLabel}:</span>{' '}
                {nextSeg ? `${nextSeg.title} (${formatClock(nextSeg.seconds)})` : c.noNextCue}
              </div>
              {isFullscreen && (
                <ToolButton size="sm" variant="secondary" onClick={toggleFullscreen}>
                  <Minimize2 className="h-3.5 w-3.5" />
                  {c.exitFullscreen}
                </ToolButton>
              )}
            </div>
          </div>

          {/* Centered Transport Bar */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <ToolButton variant="primary" onClick={() => setIsRunning((r) => !r)}>
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isRunning ? c.pause : c.start}
            </ToolButton>
            <ToolButton
              variant="secondary"
              disabled={activeIndex <= 0}
              onClick={() => jumpToSegment(activeIndex - 1)}
            >
              <SkipBack className="h-3.5 w-3.5" />
              {c.prevCue}
            </ToolButton>
            <ToolButton
              variant="secondary"
              disabled={activeIndex >= segments.length - 1}
              onClick={() => jumpToSegment(activeIndex + 1)}
            >
              <SkipForward className="h-3.5 w-3.5" />
              {c.nextCue}
            </ToolButton>
            <ToolButton variant="ghost" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              {c.reset}
            </ToolButton>
            <span
              className="hidden h-4 w-px bg-[var(--pt-border)] sm:inline-block"
              aria-hidden="true"
            />
            <ToolButton size="sm" variant="ghost" onClick={() => adjustRemaining(-60)}>
              {c.minusMin}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => adjustRemaining(60)}>
              {c.plusMin}
            </ToolButton>
          </div>
        </ToolPanel>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={c.totalDuration} value={formatClock(totalScheduled)} />
        <StatTile label={c.elapsedTotal} value={formatClock(elapsedTotal)} />
        <StatTile label={c.totalRemaining} value={formatClock(totalRemaining)} />
        <StatTile label={c.estTalkTime} value={formatClock(scriptEst.seconds)} sub={`${scriptEst.words} / ${scriptEst.cjk} ${c.scriptUnits}`} />
      </div>

      {/* Agenda Cue Sheet Panel */}
      <ToolPanel
        eyebrow={c.eyebrowAgenda}
        title={c.titleAgenda}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyButton value={runOfShowMd} label={c.copyRunOfShow} />
            <ToolButton size="sm" variant="primary" onClick={() => addSegment()}>
              <Plus className="h-3.5 w-3.5" />
              {c.addSegment}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-end gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--pt-ink-muted)]">{c.warnAtLabel}</span>
            <ToolInput
              size="sm"
              type="number"
              min={5}
              max={600}
              value={warnAtSec}
              onChange={(e) => setWarnAtSec(Math.max(5, Number(e.target.value) || 30))}
              className="w-16 text-center pt-mono"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--pt-ink-muted)]">{c.finalAtLabel}</span>
            <ToolInput
              size="sm"
              type="number"
              min={3}
              max={300}
              value={finalAtSec}
              onChange={(e) => setFinalAtSec(Math.max(3, Number(e.target.value) || 10))}
              className="w-16 text-center pt-mono"
            />
          </div>
        </div>

        <div className="space-y-2">
          {segments.map((seg, idx) => {
            const mins = Math.floor(seg.seconds / 60)
            const secs = seg.seconds % 60
            const isActive = idx === activeIndex
            return (
              <div
                key={seg.id}
                className={`grid grid-cols-1 gap-2 rounded-lg border p-2.5 md:grid-cols-12 md:items-center ${
                  isActive
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                }`}
              >
                <div className="flex items-center gap-2 md:col-span-4">
                  <ToolButton
                    size="sm"
                    variant={isActive ? 'primary' : 'ghost'}
                    onClick={() => jumpToSegment(idx)}
                  >
                    #{idx + 1}
                  </ToolButton>
                  <ToolInput
                    value={seg.title}
                    onChange={(e) => updateSegment(seg.id, { title: e.target.value })}
                    aria-label={c.colTitle}
                    className="w-full py-1.5 text-xs font-medium"
                  />
                </div>

                <div className="flex items-center gap-1.5 md:col-span-3">
                  <ToolInput
                    type="number"
                    min={0}
                    max={180}
                    value={mins}
                    onChange={(e) => {
                      const m = Math.max(0, Number(e.target.value) || 0)
                      updateSegment(seg.id, { seconds: Math.max(5, m * 60 + secs) })
                    }}
                    aria-label={c.colMinutes}
                    className="w-16 py-1.5 text-center pt-mono text-xs"
                  />
                  <span className="text-xs text-[var(--pt-ink-muted)]">{c.colMinutes}</span>
                  <ToolInput
                    type="number"
                    min={0}
                    max={59}
                    value={secs}
                    onChange={(e) => {
                      const s = Math.max(0, Math.min(59, Number(e.target.value) || 0))
                      updateSegment(seg.id, { seconds: Math.max(5, mins * 60 + s) })
                    }}
                    aria-label={c.colSeconds}
                    className="w-16 py-1.5 text-center pt-mono text-xs"
                  />
                  <span className="text-xs text-[var(--pt-ink-muted)]">{c.colSeconds}</span>
                </div>

                <div className="flex items-center gap-2 md:col-span-5">
                  <ToolInput
                    value={seg.note}
                    placeholder={c.colNote}
                    onChange={(e) => updateSegment(seg.id, { note: e.target.value })}
                    className="w-full py-1.5 text-xs"
                  />
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={segments.length <= 1}
                    onClick={() => removeSegment(seg.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ToolButton>
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>

      {/* Script Duration Estimator */}
      <ToolPanel
        eyebrow={c.eyebrowScript}
        title={c.titleScript}
        actions={
          <ToolButton
            size="sm"
            variant="secondary"
            disabled={scriptEst.seconds < 5}
            onClick={() =>
              addSegment(
                scriptText.trim().slice(0, 28) || 'Script Segment',
                Math.max(15, scriptEst.seconds),
                `${scriptEst.words}w / ${scriptEst.cjk}c @ ${wpm} WPM`,
              )
            }
          >
            <FileText className="h-3.5 w-3.5" />
            {c.applyToSegment}
          </ToolButton>
        }
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <ToolField label={c.scriptInputLabel}>
              <ToolTextarea
                rows={4}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                className="text-xs leading-relaxed"
              />
            </ToolField>
          </div>
          <div className="flex flex-col justify-between gap-3 md:col-span-4">
            <ToolField label={c.scriptPaceLabel}>
              <ToolSelect value={wpm} onChange={(e) => setWpm(Number(e.target.value))}>
                <option value={115}>{c.paceSlow}</option>
                <option value={140}>{c.paceNormal}</option>
                <option value={170}>{c.paceBrisk}</option>
              </ToolSelect>
            </ToolField>

            <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-center">
              <div className="pt-label">{c.estTalkTime}</div>
              <div className="pt-mono mt-1 text-2xl font-bold text-[var(--pt-accent)]">
                {formatClock(scriptEst.seconds)}
              </div>
              <div className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                {scriptEst.words} + {scriptEst.cjk} {c.scriptUnits}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
