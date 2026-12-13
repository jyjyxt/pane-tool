import { Coffee, Pause, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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

interface PourStep {
  labelKey: 'bloom' | 'pour1' | 'pour2' | 'pour3' | 'pour4' | 'drawdown'
  startSec: number
  endSec: number
  targetFraction: number // fraction of hot water at end of step (0..1)
}

interface BrewRecipe {
  id: string
  doseG: number
  ratio: number
  iced: boolean
  icePct: number // percentage of total water as ice in carafe
  tempC: number
  grind: string
  steps: PourStep[]
}

const RECIPES: BrewRecipe[] = [
  {
    id: 'hoffmann-v60',
    doseG: 18,
    ratio: 16.7,
    iced: false,
    icePct: 0,
    tempC: 96,
    grind: 'Medium-Fine',
    steps: [
      { labelKey: 'bloom', startSec: 0, endSec: 45, targetFraction: 0.2 },
      { labelKey: 'pour1', startSec: 45, endSec: 75, targetFraction: 0.6 },
      { labelKey: 'pour2', startSec: 75, endSec: 105, targetFraction: 1.0 },
      { labelKey: 'drawdown', startSec: 105, endSec: 195, targetFraction: 1.0 },
    ],
  },
  {
    id: 'kasuya-46',
    doseG: 20,
    ratio: 15,
    iced: false,
    icePct: 0,
    tempC: 92,
    grind: 'Medium-Coarse',
    steps: [
      { labelKey: 'bloom', startSec: 0, endSec: 45, targetFraction: 0.2 },
      { labelKey: 'pour1', startSec: 45, endSec: 90, targetFraction: 0.4 },
      { labelKey: 'pour2', startSec: 90, endSec: 135, targetFraction: 0.6 },
      { labelKey: 'pour3', startSec: 135, endSec: 180, targetFraction: 0.8 },
      { labelKey: 'pour4', startSec: 180, endSec: 215, targetFraction: 1.0 },
    ],
  },
  {
    id: 'chemex-2cup',
    doseG: 30,
    ratio: 16,
    iced: false,
    icePct: 0,
    tempC: 94,
    grind: 'Medium-Coarse',
    steps: [
      { labelKey: 'bloom', startSec: 0, endSec: 45, targetFraction: 0.15 },
      { labelKey: 'pour1', startSec: 45, endSec: 105, targetFraction: 0.55 },
      { labelKey: 'pour2', startSec: 105, endSec: 165, targetFraction: 1.0 },
      { labelKey: 'drawdown', startSec: 165, endSec: 250, targetFraction: 1.0 },
    ],
  },
  {
    id: 'japanese-iced',
    doseG: 24,
    ratio: 15,
    iced: true,
    icePct: 40,
    tempC: 95,
    grind: 'Fine-Medium',
    steps: [
      { labelKey: 'bloom', startSec: 0, endSec: 40, targetFraction: 0.25 },
      { labelKey: 'pour1', startSec: 40, endSec: 85, targetFraction: 0.65 },
      { labelKey: 'pour2', startSec: 85, endSec: 125, targetFraction: 1.0 },
      { labelKey: 'drawdown', startSec: 125, endSec: 170, targetFraction: 1.0 },
    ],
  },
  {
    id: 'aeropress',
    doseG: 16,
    ratio: 14,
    iced: false,
    icePct: 0,
    tempC: 90,
    grind: 'Medium-Fine',
    steps: [
      { labelKey: 'bloom', startSec: 0, endSec: 30, targetFraction: 0.3 },
      { labelKey: 'pour1', startSec: 30, endSec: 90, targetFraction: 1.0 },
      { labelKey: 'drawdown', startSec: 90, endSec: 125, targetFraction: 1.0 },
    ],
  },
]

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function playStepChime(ctxRef: React.MutableRefObject<AudioContext | null>, final = false) {
  try {
    if (!ctxRef.current) ctxRef.current = new AudioContext()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') void ctx.resume()
    const freqs = final ? [587.33, 880, 1174.66] : [659.25, 880]
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      const t = ctx.currentTime + idx * 0.12
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.42)
    })
  } catch {
    // ignore audio errors
  }
}

const COPY: Record<
  LocaleId,
  {
    presetsTitle: string
    presetsEyebrow: string
    ratioTitle: string
    ratioEyebrow: string
    timerTitle: string
    timerEyebrow: string
    doseLabel: string
    ratioLabel: string
    totalWaterLabel: string
    icedToggle: string
    icePctLabel: string
    statDose: string
    statHotWater: string
    statIce: string
    statYield: string
    startBtn: string
    pauseBtn: string
    resetBtn: string
    chimeOn: string
    chimeOff: string
    targetScaleLabel: string
    stepDone: string
    stepActive: string
    stepUpcoming: string
    completeBanner: string
    recipeNames: Record<string, string>
    stepNames: Record<PourStep['labelKey'], string>
  }
> = {
  en: {
    presetsTitle: 'Iconic Pour-Over & Brew Recipes',
    presetsEyebrow: 'V60 · 4:6 METHOD · CHEMEX · JAPANESE ICED · AEROPRESS',
    ratioTitle: 'Coffee-to-Water Ratio Calculator',
    ratioEyebrow: 'LIVE BIDIRECTIONAL DOSE, RATIO & ICE SPLIT',
    timerTitle: 'Guided Multi-Stage Pour Timer',
    timerEyebrow: 'LIVE SCALE TARGET GRAMS & AUDIO STAGE CHIMES',
    doseLabel: 'Coffee Dose (g)',
    ratioLabel: 'Brew Ratio (1 : X)',
    totalWaterLabel: 'Total Water (g / ml)',
    icedToggle: 'Japanese Iced Flash Brew (Ice in Carafe)',
    icePctLabel: 'Ice Fraction of Total Water',
    statDose: 'Coffee Dose',
    statHotWater: 'Hot Pour Water',
    statIce: 'Carafe Ice',
    statYield: 'Est. Beverage Yield',
    startBtn: 'Start Brew',
    pauseBtn: 'Pause',
    resetBtn: 'Reset',
    chimeOn: 'Chime On',
    chimeOff: 'Muted',
    targetScaleLabel: 'Target Scale Weight',
    stepDone: 'Done',
    stepActive: 'Pour Now',
    stepUpcoming: 'Next',
    completeBanner: 'Brew complete! Swirl gently and enjoy your cup.',
    recipeNames: {
      'hoffmann-v60': 'James Hoffmann V60 (1:16.7)',
      'kasuya-46': 'Tetsu Kasuya 4:6 (1:15)',
      'chemex-2cup': 'Chemex 2-Cup (1:16)',
      'japanese-iced': 'Japanese Iced V60 (40% Ice)',
      aeropress: 'AeroPress Classic (1:14)',
    },
    stepNames: {
      bloom: 'Bloom & Swirl',
      pour1: 'First Pour',
      pour2: 'Second Pour',
      pour3: 'Third Pour',
      pour4: 'Final Pour',
      drawdown: 'Drawdown / Press',
    },
  },
  'zh-CN': {
    presetsTitle: '经典手冲与萃取方案预设',
    presetsEyebrow: 'V60 · 粕谷哲 4:6 法 · CHEMEX · 日式冰手冲 · 爱乐压',
    ratioTitle: '咖啡粉水比与冰水分配计算器',
    ratioEyebrow: '粉重、粉水比与总水量实时双向联动',
    timerTitle: '分段注水实时计时与电子秤目标克重',
    timerEyebrow: '每段自动提示注水量与柔和音频提醒',
    doseLabel: '咖啡粉重 (g)',
    ratioLabel: '粉水比 (1 : X)',
    totalWaterLabel: '总水量 (g / ml)',
    icedToggle: '冰手冲模式（下壶提前放冰块）',
    icePctLabel: '冰块占总水量比例',
    statDose: '咖啡粉重',
    statHotWater: '热注水量',
    statIce: '下壶冰块',
    statYield: '预计出液量',
    startBtn: '开始冲煮计时',
    pauseBtn: '暂停',
    resetBtn: '重置',
    chimeOn: '换段提示音：开',
    chimeOff: '静音',
    targetScaleLabel: '当前目标累计秤重',
    stepDone: '已完成',
    stepActive: '进行中',
    stepUpcoming: '待注水',
    completeBanner: '冲煮完成！轻摇分享壶均匀香气即可享用。',
    recipeNames: {
      'hoffmann-v60': '霍夫曼 V60 经典 (1:16.7)',
      'kasuya-46': '粕谷哲 4:6 冲煮法 (1:15)',
      'chemex-2cup': 'Chemex 双人份 (1:16)',
      'japanese-iced': '日式冰手冲 (40% 冰)',
      aeropress: '爱乐压经典 (1:14)',
    },
    stepNames: {
      bloom: '闷蒸与轻摇',
      pour1: '第一段注水',
      pour2: '第二段注水',
      pour3: '第三段注水',
      pour4: '尾段注水',
      drawdown: '滴滤 / 按压完成',
    },
  },
  ja: {
    presetsTitle: '定番ハンドドリップレシピ',
    presetsEyebrow: 'V60 · 4:6 メソッド · CHEMEX · 急冷アイス · エアロプレス',
    ratioTitle: 'コーヒー粉・湯量比率計算機',
    ratioEyebrow: '豆量・比率・総湯量・氷量を双方向リアルタイム計算',
    timerTitle: 'マルチステージ注湯ガイドタイマー',
    timerEyebrow: 'スケール目標重量＆ステージ切替チャイム付',
    doseLabel: 'コーヒー粉 (g)',
    ratioLabel: '抽出比率 (1 : X)',
    totalWaterLabel: '総湯量 (g / ml)',
    icedToggle: '急冷アイスドリップ（サーバーに氷）',
    icePctLabel: '総湯量に対する氷の割合',
    statDose: '粉量',
    statHotWater: '熱湯注湯量',
    statIce: '氷の重さ',
    statYield: '推定抽出液量',
    startBtn: '抽出スタート',
    pauseBtn: '一時停止',
    resetBtn: 'リセット',
    chimeOn: 'チャイム ON',
    chimeOff: 'ミュート',
    targetScaleLabel: '現在のスケール目標',
    stepDone: '完了',
    stepActive: '注湯中',
    stepUpcoming: '次へ',
    completeBanner: '抽出完了！サーバーを軽く回してからお楽しみください。',
    recipeNames: {
      'hoffmann-v60': 'Hoffmann V60 (1:16.7)',
      'kasuya-46': '粕谷哲 4:6 メソッド (1:15)',
      'chemex-2cup': 'Chemex 2杯分 (1:16)',
      'japanese-iced': '急冷アイス V60 (氷40%)',
      aeropress: 'エアロプレス標準 (1:14)',
    },
    stepNames: {
      bloom: '蒸らし（ブルーム）',
      pour1: '1投目',
      pour2: '2投目',
      pour3: '3投目',
      pour4: '仕上げ注湯',
      drawdown: '落ち切り / プレス',
    },
  },
}

export function CoffeeBrewRatioCalcTool() {
  const copy = useLocalizedCopy(COPY)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const lastStepIdxRef = useRef<number>(-1)

  const [recipeId, setRecipeId] = useState<string>('hoffmann-v60')
  const [doseG, setDoseG] = useState<number>(18)
  const [ratio, setRatio] = useState<number>(16.7)
  const [iced, setIced] = useState<boolean>(false)
  const [icePct, setIcePct] = useState<number>(40)

  const [elapsedSec, setElapsedSec] = useState<number>(0)
  const [running, setRunning] = useState<boolean>(false)
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true)

  const recipe = useMemo(
    () => RECIPES.find((r) => r.id === recipeId) ?? RECIPES[0],
    [recipeId],
  )

  const totalWaterG = Math.round(doseG * ratio)
  const iceG = iced ? Math.round((totalWaterG * icePct) / 100) : 0
  const hotWaterG = Math.max(10, totalWaterG - iceG)
  const estYieldMl = Math.max(0, Math.round(totalWaterG - doseG * 2))
  const totalBrewSec = recipe.steps[recipe.steps.length - 1]?.endSec ?? 180

  const stepPlan = useMemo(() => {
    let prevTarget = 0
    return recipe.steps.map((st, idx) => {
      const targetG = Math.round(hotWaterG * st.targetFraction)
      const deltaG = Math.max(0, targetG - prevTarget)
      prevTarget = targetG
      return {
        idx,
        ...st,
        targetG,
        deltaG,
      }
    })
  }, [recipe.steps, hotWaterG])

  const activeStepIdx = useMemo(() => {
    if (elapsedSec >= totalBrewSec) return stepPlan.length
    const idx = stepPlan.findIndex((s) => elapsedSec >= s.startSec && elapsedSec < s.endSec)
    return idx === -1 ? 0 : idx
  }, [elapsedSec, totalBrewSec, stepPlan])

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.25
        if (next >= totalBrewSec) {
          setRunning(false)
          if (chimeEnabled) playStepChime(audioCtxRef, true)
          return totalBrewSec
        }
        return next
      })
    }, 250)
    return () => window.clearInterval(id)
  }, [running, totalBrewSec, chimeEnabled])

  useEffect(() => {
    if (!running) {
      lastStepIdxRef.current = activeStepIdx
      return
    }
    if (
      lastStepIdxRef.current !== -1 &&
      activeStepIdx !== lastStepIdxRef.current &&
      activeStepIdx < stepPlan.length
    ) {
      if (chimeEnabled) playStepChime(audioCtxRef, false)
    }
    lastStepIdxRef.current = activeStepIdx
  }, [activeStepIdx, running, chimeEnabled, stepPlan.length])

  const applyRecipe = (r: BrewRecipe) => {
    setRecipeId(r.id)
    setDoseG(r.doseG)
    setRatio(r.ratio)
    setIced(r.iced)
    setIcePct(r.icePct || 40)
    setRunning(false)
    setElapsedSec(0)
  }

  const currentTargetG =
    activeStepIdx < stepPlan.length ? stepPlan[activeStepIdx].targetG : hotWaterG
  const progressPct = Math.min(100, (elapsedSec / Math.max(1, totalBrewSec)) * 100)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statDose} value={`${doseG} g`} sub={`1 : ${ratio.toFixed(1)}`} />
        <StatTile label={copy.statHotWater} value={`${hotWaterG} g`} sub={`${recipe.tempC}°C`} />
        <StatTile label={copy.statIce} value={iced ? `${iceG} g` : '0 g'} sub={recipe.grind} />
        <StatTile label={copy.statYield} value={`~${estYieldMl} ml`} />
      </div>

      {/* Presets */}
      <ToolPanel eyebrow={copy.presetsEyebrow} title={copy.presetsTitle}>
        <div className="flex flex-wrap gap-1.5">
          {RECIPES.map((r) => (
            <ToolButton
              key={r.id}
              size="sm"
              variant={recipeId === r.id ? 'primary' : 'secondary'}
              onClick={() => applyRecipe(r)}
            >
              <Sparkles className="h-3 w-3" />
              {copy.recipeNames[r.id]}
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Ratio Calculator */}
        <ToolPanel className="lg:col-span-5" eyebrow={copy.ratioEyebrow} title={copy.ratioTitle}>
          <div className="space-y-4">
            <ToolField label={copy.doseLabel} hint={`${doseG} g`}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={8}
                  max={60}
                  step={1}
                  value={doseG}
                  onChange={(e) => setDoseG(Number(e.target.value))}
                  className="flex-1 accent-[var(--pt-accent)]"
                />
                <ToolInput
                  type="number"
                  min={5}
                  max={200}
                  value={doseG}
                  onChange={(e) => setDoseG(Math.max(5, Number(e.target.value) || 15))}
                  className="w-20 pt-mono text-xs"
                />
              </div>
            </ToolField>

            <ToolField label={copy.ratioLabel} hint={`1 : ${ratio.toFixed(1)}`}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={12}
                  max={20}
                  step={0.1}
                  value={ratio}
                  onChange={(e) => setRatio(Number(e.target.value))}
                  className="flex-1 accent-[var(--pt-accent-2)]"
                />
                <ToolInput
                  type="number"
                  min={8}
                  max={25}
                  step="0.1"
                  value={ratio}
                  onChange={(e) => setRatio(Math.max(8, Number(e.target.value) || 16))}
                  className="w-20 pt-mono text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {[14, 15, 16, 16.7, 17, 18].map((r) => (
                  <ToolButton
                    key={r}
                    size="sm"
                    variant={Math.abs(ratio - r) < 0.05 ? 'primary' : 'ghost'}
                    onClick={() => setRatio(r)}
                  >
                    1:{r}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={copy.totalWaterLabel}>
              <ToolInput
                type="number"
                min={50}
                max={3000}
                value={totalWaterG}
                onChange={(e) => {
                  const w = Math.max(50, Number(e.target.value) || 250)
                  setDoseG(Math.max(5, Math.round(w / ratio)))
                }}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle checked={iced} onChange={setIced} label={copy.icedToggle} />
              {iced && (
                <ToolField label={copy.icePctLabel} hint={`${icePct}% (${iceG} g)`}>
                  <input
                    type="range"
                    min={20}
                    max={55}
                    step={5}
                    value={icePct}
                    onChange={(e) => setIcePct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}
            </div>
          </div>
        </ToolPanel>

        {/* Guided Pour Timer */}
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.timerEyebrow}
          title={copy.timerTitle}
          actions={
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setChimeEnabled((c) => !c)}
            >
              {chimeEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {chimeEnabled ? copy.chimeOn : copy.chimeOff}
            </ToolButton>
          }
        >
          <div className="space-y-4">
            {/* Big Clock & Target Weight */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
              <div>
                <div className="pt-mono text-4xl font-extrabold tracking-tight text-[var(--pt-ink)]">
                  {formatClock(elapsedSec)}
                </div>
                <div className="mt-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  / {formatClock(totalBrewSec)}
                </div>
              </div>

              <div className="text-right">
                <div className="pt-label">{copy.targetScaleLabel}</div>
                <div className="pt-mono text-2xl font-extrabold text-[var(--pt-accent)]">
                  {currentTargetG} g
                </div>
              </div>

              <div className="flex w-full items-center gap-2 pt-1">
                <ToolButton
                  variant="primary"
                  onClick={() => {
                    if (elapsedSec >= totalBrewSec) setElapsedSec(0)
                    setRunning((r) => !r)
                  }}
                >
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {running ? copy.pauseBtn : copy.startBtn}
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  onClick={() => {
                    setRunning(false)
                    setElapsedSec(0)
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  {copy.resetBtn}
                </ToolButton>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                <div
                  className="h-full bg-[var(--pt-accent)] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {elapsedSec >= totalBrewSec && (
              <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/50 bg-[var(--pt-success)]/12 px-3 py-2 text-xs font-semibold text-[var(--pt-ink)]">
                <Coffee className="h-4 w-4 text-[var(--pt-success)]" />
                <span>{copy.completeBanner}</span>
              </div>
            )}

            {/* Pour Stages List */}
            <div className="space-y-2">
              {stepPlan.map((st) => {
                const isDone = elapsedSec >= st.endSec
                const isActive = elapsedSec >= st.startSec && elapsedSec < st.endSec
                return (
                  <div
                    key={st.idx}
                    onClick={() => setElapsedSec(st.startSec)}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border px-3 py-2.5 transition-colors ${
                      isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                        : isDone
                          ? 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] opacity-65'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                        {formatClock(st.startSec)}–{formatClock(st.endSec)}
                      </span>
                      <span className="text-xs font-bold text-[var(--pt-ink)]">
                        {copy.stepNames[st.labelKey]}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {st.deltaG > 0 && (
                        <span className="pt-mono text-xs text-[var(--pt-ink-soft)]">
                          +{st.deltaG}g
                        </span>
                      )}
                      <ToolBadge tone={isActive ? 'accent' : isDone ? 'success' : 'neutral'}>
                        → {st.targetG}g
                      </ToolBadge>
                      <ToolBadge tone={isActive ? 'accent2' : 'neutral'}>
                        {isDone ? copy.stepDone : isActive ? copy.stepActive : copy.stepUpcoming}
                      </ToolBadge>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
