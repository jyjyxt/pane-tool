import { Compass, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pickOne, weightedPickIndex } from '#/tools/random/randomEngine'
import { playOracleChimeSound } from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'

type OracleMode = 'yesno' | 'eightball' | 'omikuji'
type Tone = 'positive' | 'neutral' | 'negative'

interface OracleResult {
  headline: string
  subtext: string
  tone: Tone
  question: string
  mode: OracleMode
  time: string
}

const COPY: Record<
  LocaleId,
  {
    historyTitle: string
    modeYesNo: string
    modeEightBall: string
    modeOmikuji: string
    questionLabel: string
    questionPlaceholder: string
    askBtn: string
    divining: string
    emptyPrompt: string
    readingsCount: string
    clearHistory: string
    soundOn: string
    soundOff: string
    copyAnswer: string
    shortcutHint: string
    yesNoPool: Array<{ headline: string; subtext: string; tone: Tone }>
    eightBallPool: Array<{ headline: string; subtext: string; tone: Tone }>
    omikujiPool: Array<{ headline: string; subtext: string; tone: Tone; weight: number }>
  }
> = {
  en: {
    historyTitle: 'Past Answers',
    modeYesNo: 'Yes / No',
    modeEightBall: 'Magic 8-Ball',
    modeOmikuji: 'Omikuji Slip',
    questionLabel: 'Your Question (optional)',
    questionPlaceholder: 'Ask a question (optional) — e.g. Should I ship this tonight?',
    askBtn: 'Reveal Answer',
    divining: 'Consulting…',
    emptyPrompt: 'Click the oracle or press Space for an unbiased verdict.',
    readingsCount: 'Readings',
    clearHistory: 'Clear Log',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    copyAnswer: 'Copy Answer',
    shortcutHint: 'Space = Reveal Answer · Enter = Ask',
    yesNoPool: [
      { headline: 'YES', subtext: 'Clear green light — move forward with confidence.', tone: 'positive' },
      { headline: 'NO', subtext: 'Step back — skipping this is the wiser play.', tone: 'negative' },
    ],
    eightBallPool: [
      { headline: 'It is certain', subtext: 'All signs line up decisively.', tone: 'positive' },
      { headline: 'Without a doubt', subtext: 'Trust the momentum and act.', tone: 'positive' },
      { headline: 'Most likely', subtext: 'The odds strongly lean in your favor.', tone: 'positive' },
      { headline: 'Outlook good', subtext: 'Conditions are ripe for a positive turn.', tone: 'positive' },
      { headline: 'Signs point to yes', subtext: 'Small signals confirm the direction.', tone: 'positive' },
      { headline: 'Reply hazy, try again', subtext: 'Gather one more piece of context first.', tone: 'neutral' },
      { headline: 'Ask again later', subtext: 'Timing is not settled yet — sleep on it.', tone: 'neutral' },
      { headline: 'Concentrate & ask again', subtext: 'Clarify what you actually want.', tone: 'neutral' },
      { headline: 'Cannot predict now', subtext: 'Too many variables remain in motion.', tone: 'neutral' },
      { headline: "Don't count on it", subtext: 'Prepare an alternative plan.', tone: 'negative' },
      { headline: 'My sources say no', subtext: 'Friction outweighs the upside right now.', tone: 'negative' },
      { headline: 'Very doubtful', subtext: 'Better opportunities wait elsewhere.', tone: 'negative' },
    ],
    omikujiPool: [
      { headline: 'Daikichi · 大吉', subtext: 'Great Blessing — bold moves bear swift fruit.', tone: 'positive', weight: 12 },
      { headline: 'Chūkichi · 中吉', subtext: 'Middle Blessing — steady effort brings welcome news.', tone: 'positive', weight: 22 },
      { headline: 'Shōkichi · 小吉', subtext: 'Small Blessing — modest gains reward patience.', tone: 'positive', weight: 24 },
      { headline: 'Kichi · 吉', subtext: 'Blessing — calm judgment keeps the path smooth.', tone: 'positive', weight: 18 },
      { headline: 'Suekichi · 末吉', subtext: 'Future Blessing — clarity arrives later than expected.', tone: 'neutral', weight: 14 },
      { headline: 'Kyō · 凶', subtext: 'Caution — pause, double-check details, and wait.', tone: 'negative', weight: 10 },
    ],
  },
  'zh-CN': {
    historyTitle: '历史结果',
    modeYesNo: '极简 Yes / No',
    modeEightBall: '答案之球',
    modeOmikuji: '御神签',
    questionLabel: '心中所问（可选）',
    questionPlaceholder: '心中所问（可选）— 例如：今天晚上要不要发这个版本？',
    askBtn: '揭晓答案',
    divining: '求签中…',
    emptyPrompt: '点击签盘或按空格键，立即获得一次无偏见的随机启示。',
    readingsCount: '已求签',
    clearHistory: '清空记录',
    soundOn: '音效开',
    soundOff: '静音',
    copyAnswer: '复制结果',
    shortcutHint: 'Space = 揭晓答案 · Enter = 提问求签',
    yesNoPool: [
      { headline: 'YES · 做！', subtext: '绿灯放行，顺势推进即可。', tone: 'positive' },
      { headline: 'NO · 暂缓', subtext: '先按兵不动，把精力留给更重要的事。', tone: 'negative' },
    ],
    eightBallPool: [
      { headline: '毫无疑问', subtext: '所有信号都指向肯定，大胆去做。', tone: 'positive' },
      { headline: '大概率可行', subtext: '胜算在你这边，迈出第一步吧。', tone: 'positive' },
      { headline: '前景明朗', subtext: '时机成熟，结果会比预期更顺。', tone: 'positive' },
      { headline: '顺其自然即可', subtext: '不用过度纠结，按直觉走就好。', tone: 'positive' },
      { headline: '雾里看花', subtext: '信息还不够完整，先多观察一下。', tone: 'neutral' },
      { headline: '明日再问', subtext: '现在决定为时过早，睡一觉再看。', tone: 'neutral' },
      { headline: '换个角度想想', subtext: '也许还有第三种更好的解法。', tone: 'neutral' },
      { headline: '先别抱太大期望', subtext: '提前准备一个备选方案更稳妥。', tone: 'negative' },
      { headline: '现在不是好时机', subtext: '阻力偏大，暂缓一步反而更好。', tone: 'negative' },
      { headline: '果断放弃吧', subtext: '止损就是赚到，去迎接下一个机会。', tone: 'negative' },
    ],
    omikujiPool: [
      { headline: '大吉', subtext: '云开雾散，所谋皆遂，宜果断出手。', tone: 'positive', weight: 12 },
      { headline: '中吉', subtext: '稳步向前，自有贵人相助，循序渐进。', tone: 'positive', weight: 22 },
      { headline: '小吉', subtext: '微风和煦，小有所得，切忌急躁。', tone: 'positive', weight: 24 },
      { headline: '吉', subtext: '平安顺遂，守正出奇，保持节奏即可。', tone: 'positive', weight: 18 },
      { headline: '末吉', subtext: '先抑后扬，耐心静候转机到来。', tone: 'neutral', weight: 14 },
      { headline: '凶', subtext: '宜静不宜动，多核查细节，暂避锋芒。', tone: 'negative', weight: 10 },
    ],
  },
  ja: {
    historyTitle: '過去の結果',
    modeYesNo: 'Yes / No',
    modeEightBall: 'マジック8ボール',
    modeOmikuji: 'おみくじ',
    questionLabel: '質問・迷っていること（任意）',
    questionPlaceholder: '質問を入力（任意）— 例: 今夜リリースすべき？',
    askBtn: '結果を見る',
    divining: '判定中…',
    emptyPrompt: 'ステージをクリックするか Space キーで公平なランダム回答を表示します。',
    readingsCount: '回数',
    clearHistory: '履歴消去',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    copyAnswer: '結果をコピー',
    shortcutHint: 'Space = 結果を見る · Enter = 質問して判定',
    yesNoPool: [
      { headline: 'YES', subtext: '迷わず進めて大丈夫です。', tone: 'positive' },
      { headline: 'NO', subtext: '今は見送るのが賢明です。', tone: 'negative' },
    ],
    eightBallPool: [
      { headline: '間違いなく Yes', subtext: '追い風が吹いています。', tone: 'positive' },
      { headline: '見通し良好', subtext: '前向きに動くと良い結果につながります。', tone: 'positive' },
      { headline: 'おそらく Yes', subtext: '十分に試す価値があります。', tone: 'positive' },
      { headline: '今は霧の中', subtext: 'もう少し情報を集めてから判断しましょう。', tone: 'neutral' },
      { headline: '後でもう一度', subtext: '一晩置くと答えが見えてきます。', tone: 'neutral' },
      { headline: '期待しすぎ注意', subtext: '代替案を用意しておくと安心です。', tone: 'negative' },
      { headline: '今は見送りが吉', subtext: '別の選択肢に目を向けてみましょう。', tone: 'negative' },
    ],
    omikujiPool: [
      { headline: '大吉', subtext: '万事順調。思い切った一歩が大きな実りに。', tone: 'positive', weight: 12 },
      { headline: '中吉', subtext: '着実な積み重ねが吉報を運びます。', tone: 'positive', weight: 22 },
      { headline: '小吉', subtext: '小さな幸運あり。焦らず丁寧に。', tone: 'positive', weight: 24 },
      { headline: '吉', subtext: '穏やかに整う運気。普段通りを大切に。', tone: 'positive', weight: 18 },
      { headline: '末吉', subtext: '後半に向けて運気上昇。待つ価値あり。', tone: 'neutral', weight: 14 },
      { headline: '凶', subtext: '慎重第一。確認を怠らず静かに好機を待つべし。', tone: 'negative', weight: 10 },
    ],
  },
}

export function YesNoOracleTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<OracleMode>('yesno')
  const [question, setQuestion] = useState('')
  const [muted, setMuted] = useState(false)
  const [divining, setDivining] = useState(false)
  const [current, setCurrent] = useState<OracleResult | null>(null)
  const [history, setHistory] = useState<OracleResult[]>([])
  const timerRef = useRef<number | null>(null)

  const ask = useCallback(() => {
    if (divining) return
    setDivining(true)

    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      let picked: { headline: string; subtext: string; tone: Tone }
      if (mode === 'yesno') {
        picked = pickOne(copy.yesNoPool) ?? copy.yesNoPool[0]
      } else if (mode === 'eightball') {
        picked = pickOne(copy.eightBallPool) ?? copy.eightBallPool[0]
      } else {
        const idx = weightedPickIndex(copy.omikujiPool.map((o) => o.weight))
        picked = copy.omikujiPool[idx >= 0 ? idx : 0]
      }

      const result: OracleResult = {
        ...picked,
        question: question.trim(),
        mode,
        time: new Date().toTimeString().slice(0, 8),
      }
      setCurrent(result)
      setHistory((prev) => [result, ...prev.slice(0, 29)])
      setDivining(false)
    }, 260)

    try {
      playOracleChimeSound(muted)
    } catch {
      // Ignore Web Audio errors when AudioContext is unavailable or blocked
    }
  }, [copy.eightBallPool, copy.omikujiPool, copy.yesNoPool, divining, mode, muted, question])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        ask()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ask])

  const toneBadge = (tone: Tone) => {
    if (tone === 'positive') return 'success' as const
    if (tone === 'negative') return 'danger' as const
    return 'neutral' as const
  }

  const modeLabel = (m: OracleMode) =>
    m === 'yesno' ? copy.modeYesNo : m === 'eightball' ? copy.modeEightBall : copy.modeOmikuji

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Compact Single-Row Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['yesno', copy.modeYesNo],
                  ['eightball', copy.modeEightBall],
                  ['omikuji', copy.modeOmikuji],
                ] as const
              ).map(([m, label]) => {
                const active = mode === m
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(m)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            {history.length > 0 && (
              <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] sm:inline">
                {copy.readingsCount}: <strong className="text-[var(--pt-ink)]">{history.length}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {current && (
              <CopyButton
                value={
                  current.question
                    ? `Q: ${current.question}\nA: ${current.headline} — ${current.subtext}`
                    : `${current.headline} — ${current.subtext}`
                }
                label={copy.copyAnswer}
              />
            )}
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? copy.soundOff : copy.soundOn}
              title={muted ? copy.soundOff : copy.soundOn}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </ToolButton>
          </div>
        </div>

        {/* Centered Oracle Stage */}
        <div className="flex w-full flex-col items-center py-2 lg:my-auto">
          <button
            type="button"
            onClick={ask}
            disabled={divining}
            className={cn(
              'group flex w-full max-w-2xl cursor-pointer flex-col items-center justify-center rounded-[var(--pt-radius-card)] border-2 bg-[var(--pt-surface-alt)] px-6 py-8 text-center transition-all focus:outline-none disabled:cursor-wait',
              'min-h-[clamp(190px,calc(100svh-30rem),270px)]',
              current?.tone === 'positive'
                ? 'border-[var(--pt-success)]'
                : current?.tone === 'negative'
                  ? 'border-[var(--pt-danger)]'
                  : 'border-[var(--pt-border)] hover:border-[var(--pt-border-strong)]',
            )}
          >
            {current ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ToolBadge tone={toneBadge(current.tone)}>
                    {modeLabel(current.mode)}
                  </ToolBadge>
                </div>
                {current.question && (
                  <p className="text-xs text-[var(--pt-ink-muted)]">“{current.question}”</p>
                )}
                <div
                  className={cn(
                    'pt-display text-4xl font-extrabold tracking-wide transition-opacity sm:text-5xl lg:text-6xl',
                    divining && 'opacity-40',
                    current.tone === 'positive'
                      ? 'text-[var(--pt-success)]'
                      : current.tone === 'negative'
                        ? 'text-[var(--pt-danger)]'
                        : 'text-[var(--pt-ink)]',
                  )}
                >
                  {current.headline}
                </div>
                <p className="mx-auto max-w-md text-sm text-[var(--pt-ink-soft)]">
                  {current.subtext}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-4">
                <Compass
                  className={cn(
                    'h-12 w-12 text-[var(--pt-accent)] opacity-75 transition-transform duration-300 group-hover:rotate-12',
                    divining && 'animate-spin',
                  )}
                />
                <p className="max-w-sm text-sm text-[var(--pt-ink-soft)]">
                  {copy.emptyPrompt}
                </p>
              </div>
            )}
          </button>

          {/* Question Input + Primary Reveal Action */}
          <div className="mt-5 flex w-full max-w-2xl flex-col gap-2 sm:flex-row">
            <ToolInput
              aria-label={copy.questionLabel}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') ask()
              }}
              placeholder={copy.questionPlaceholder}
              className="flex-1"
            />
            <ToolButton
              variant="primary"
              onClick={ask}
              disabled={divining}
              className="min-w-[152px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{divining ? copy.divining : copy.askBtn}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Reading History (shown once at least one reading exists) */}
      {history.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={() => setHistory([])}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          }
        >
          <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border-subtle)]">
            {history.map((item, idx) => (
              <div
                key={`${item.time}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge tone={toneBadge(item.tone)}>{item.headline}</ToolBadge>
                  {item.question && (
                    <span className="text-[var(--pt-ink)]">{item.question}</span>
                  )}
                  <span className="text-[var(--pt-ink-muted)]">— {item.subtext}</span>
                </div>
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  {item.time}
                </span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
