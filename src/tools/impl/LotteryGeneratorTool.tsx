import { AlertTriangle, Sparkles, Ticket } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pickSample } from '#/tools/random/randomEngine'

interface LotteryPreset {
  id: string
  name: Record<LocaleId, string>
  mainMax: number
  mainPick: number
  bonusMax: number
  bonusPick: number
}

interface GeneratedTicket {
  main: number[]
  bonus: number[]
}

const PRESETS: readonly LotteryPreset[] = [
  {
    id: 'ssq',
    name: { en: 'Double Color Ball (6+1)', 'zh-CN': '双色球 (6+1)', ja: '双色球 (6+1)' },
    mainMax: 33,
    mainPick: 6,
    bonusMax: 16,
    bonusPick: 1,
  },
  {
    id: 'dlt',
    name: { en: 'Super Lotto (5+2)', 'zh-CN': '大乐透 (5+2)', ja: '大楽透 (5+2)' },
    mainMax: 35,
    mainPick: 5,
    bonusMax: 12,
    bonusPick: 2,
  },
  {
    id: 'powerball',
    name: { en: 'Powerball (5+1)', 'zh-CN': '美国强力球 (5+1)', ja: 'Powerball (5+1)' },
    mainMax: 69,
    mainPick: 5,
    bonusMax: 26,
    bonusPick: 1,
  },
  {
    id: 'megamillions',
    name: { en: 'Mega Millions (5+1)', 'zh-CN': '百万大抽奖 (5+1)', ja: 'Mega Millions (5+1)' },
    mainMax: 70,
    mainPick: 5,
    bonusMax: 25,
    bonusPick: 1,
  },
  {
    id: 'euromillions',
    name: { en: 'EuroMillions (5+2)', 'zh-CN': '欧洲百万 (5+2)', ja: 'EuroMillions (5+2)' },
    mainMax: 50,
    mainPick: 5,
    bonusMax: 12,
    bonusPick: 2,
  },
  {
    id: 'loto6',
    name: { en: 'Japan Loto 6 (6/43)', 'zh-CN': '日本 Loto 6 (43选6)', ja: 'ロト6 (6/43)' },
    mainMax: 43,
    mainPick: 6,
    bonusMax: 0,
    bonusPick: 0,
  },
  {
    id: 'loto7',
    name: { en: 'Japan Loto 7 (7/37)', 'zh-CN': '日本 Loto 7 (37选7)', ja: 'ロト7 (7/37)' },
    mainMax: 37,
    mainPick: 7,
    bonusMax: 0,
    bonusPick: 0,
  },
]

const COPY: Record<
  LocaleId,
  {
    rulesEyebrow: string
    rulesTitle: string
    ticketsEyebrow: string
    ticketsTitle: string
    presetsLabel: string
    mainMaxLabel: string
    mainPickLabel: string
    bonusMaxLabel: string
    bonusPickLabel: string
    ticketCountLabel: string
    excludeLabel: string
    excludePlaceholder: string
    generateBtn: string
    copyAll: string
    ticketPrefix: (n: number) => string
    emptyPrompt: string
    disclaimer: string
    emptyPoolError: string
    shortPoolWarning: (available: number, requested: number) => string
  }
> = {
  en: {
    rulesEyebrow: 'Draw Matrix',
    rulesTitle: 'Lottery Rules & Presets',
    ticketsEyebrow: 'Quick-Pick Tickets',
    ticketsTitle: 'Generated Combinations',
    presetsLabel: 'Popular Formats',
    mainMaxLabel: 'Main Pool (1 to M)',
    mainPickLabel: 'Main Picks',
    bonusMaxLabel: 'Bonus Pool (0 = none)',
    bonusPickLabel: 'Bonus Picks',
    ticketCountLabel: 'Number of Tickets (1–20)',
    excludeLabel: 'Exclude Main Numbers (optional)',
    excludePlaceholder: 'e.g. 4, 13, 27',
    generateBtn: 'Generate Tickets',
    copyAll: 'Copy Tickets',
    ticketPrefix: (n) => `Line ${String(n).padStart(2, '0')}`,
    emptyPrompt: 'Pick a preset or customize your rules, then press Generate Tickets.',
    disclaimer: 'Generated with Web Crypto CSPRNG for entertainment and quick-pick convenience.',
    emptyPoolError: 'All main pool numbers are excluded. Remove some exclusions or increase the main pool size.',
    shortPoolWarning: (available, requested) =>
      `Only ${available} main number(s) available after exclusions (requested ${requested}); generated tickets pick ${available}.`,
  },
  'zh-CN': {
    rulesEyebrow: '玩法规则设置',
    rulesTitle: '彩票选号器',
    ticketsEyebrow: '机选号码组',
    ticketsTitle: '生成结果',
    presetsLabel: '常见玩法预设',
    mainMaxLabel: '前区最大号 (1–M)',
    mainPickLabel: '前区选号个数',
    bonusMaxLabel: '后区最大号 (0 为无后区)',
    bonusPickLabel: '后区选号个数',
    ticketCountLabel: '机选注数 (1–20)',
    excludeLabel: '排除前区号码（可选，逗号分隔）',
    excludePlaceholder: '例如：4, 13, 27',
    generateBtn: '立即机选',
    copyAll: '复制全部号码',
    ticketPrefix: (n) => `第 ${String(n).padStart(2, '0')} 注`,
    emptyPrompt: '选择预设玩法或自定义规则，点击「立即机选」生成真随机号码。',
    disclaimer: '采用密码学真随机（Web Crypto CSPRNG）生成，仅供娱乐与机选参考，请理性购彩。',
    emptyPoolError: '前区所有备选号码均已被排除，请减少排除号码或增大前区最大号。',
    shortPoolWarning: (available, requested) =>
      `排除后前区仅剩 ${available} 个可用号码（少于设定的 ${requested} 个），已按 ${available} 个生成。`,
  },
  ja: {
    rulesEyebrow: 'ルール設定',
    rulesTitle: 'ロト・宝くじ番号ジェネレーター',
    ticketsEyebrow: 'クイックピック',
    ticketsTitle: '生成された組み合わせ',
    presetsLabel: '定番プリセット',
    mainMaxLabel: 'メイン最大番号 (1〜M)',
    mainPickLabel: 'メイン選択数',
    bonusMaxLabel: 'ボーナス最大 (0 でなし)',
    bonusPickLabel: 'ボーナス選択数',
    ticketCountLabel: '生成口数 (1–20)',
    excludeLabel: '除外するメイン番号（任意）',
    excludePlaceholder: '例: 4, 13, 27',
    generateBtn: '番号を生成',
    copyAll: 'すべてコピー',
    ticketPrefix: (n) => `#${String(n).padStart(2, '0')}`,
    emptyPrompt: 'プリセットを選ぶかルールを設定して「番号を生成」を押してください。',
    disclaimer: 'Web Crypto CSPRNG による暗号学的乱数で生成しています。娯楽・参考用としてご利用ください。',
    emptyPoolError: 'メイン番号がすべて除外されています。除外設定を減らすか最大番号を増やしてください。',
    shortPoolWarning: (available, requested) =>
      `除外後のメイン候補が ${available} 個のみのため（指定 ${requested} 個）、${available} 個で生成しました。`,
  },
}

export function LotteryGeneratorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [activePreset, setActivePreset] = useState<string>('ssq')
  const [mainMax, setMainMax] = useState(33)
  const [mainPick, setMainPick] = useState(6)
  const [bonusMax, setBonusMax] = useState(16)
  const [bonusPick, setBonusPick] = useState(1)
  const [ticketCount, setTicketCount] = useState(5)
  const [excludeRaw, setExcludeRaw] = useState('')
  const [tickets, setTickets] = useState<GeneratedTicket[]>([])
  const [poolNotice, setPoolNotice] = useState<{ tone: 'error' | 'warning'; message: string } | null>(
    null,
  )

  const generateWithParams = useCallback(
    (params: {
      mainMax: number
      mainPick: number
      bonusMax: number
      bonusPick: number
      ticketCount: number
      excludeRaw: string
    }) => {
      const excluded = new Set(
        params.excludeRaw
          .split(/[\s,，]+/)
          .map((s) => Number.parseInt(s, 10))
          .filter((n) => Number.isFinite(n)),
      )

      const safeMainMax = Math.max(2, Math.min(200, Math.floor(params.mainMax) || 33))
      const mainPool: number[] = []
      for (let i = 1; i <= safeMainMax; i++) {
        if (!excluded.has(i)) mainPool.push(i)
      }

      if (mainPool.length === 0) {
        setTickets([])
        setPoolNotice({ tone: 'error', message: copy.emptyPoolError })
        return
      }

      const requestedMainPick = Math.max(1, Math.floor(params.mainPick) || 1)
      const safeMainPick = Math.min(mainPool.length, requestedMainPick)
      if (mainPool.length < requestedMainPick) {
        setPoolNotice({
          tone: 'warning',
          message: copy.shortPoolWarning(mainPool.length, requestedMainPick),
        })
      } else {
        setPoolNotice(null)
      }

      const safeBonusMax = Math.max(0, Math.min(100, Math.floor(params.bonusMax) || 0))
      const bonusPool: number[] = []
      for (let i = 1; i <= safeBonusMax; i++) bonusPool.push(i)
      const safeBonusPick =
        safeBonusMax > 0
          ? Math.max(0, Math.min(bonusPool.length, Math.floor(params.bonusPick) || 0))
          : 0

      const qty = Math.max(1, Math.min(20, Math.floor(params.ticketCount) || 1))
      const generated: GeneratedTicket[] = []
      for (let t = 0; t < qty; t++) {
        const main = pickSample(mainPool, safeMainPick, false).sort((a, b) => a - b)
        const bonus =
          safeBonusPick > 0
            ? pickSample(bonusPool, safeBonusPick, false).sort((a, b) => a - b)
            : []
        generated.push({ main, bonus })
      }
      setTickets(generated)
    },
    [copy],
  )

  const generate = useCallback(() => {
    generateWithParams({
      mainMax,
      mainPick,
      bonusMax,
      bonusPick,
      ticketCount,
      excludeRaw,
    })
  }, [bonusMax, bonusPick, excludeRaw, generateWithParams, mainMax, mainPick, ticketCount])

  // Auto-generate initial quick-pick tickets on client mount so stage opens alive (hydration-safe)
  useEffect(() => {
    generateWithParams({
      mainMax: 33,
      mainPick: 6,
      bonusMax: 16,
      bonusPick: 1,
      ticketCount: 5,
      excludeRaw: '',
    })
  }, [generateWithParams])

  const applyPreset = (preset: LotteryPreset) => {
    setActivePreset(preset.id)
    setMainMax(preset.mainMax)
    setMainPick(preset.mainPick)
    setBonusMax(preset.bonusMax)
    setBonusPick(preset.bonusPick)
    setPoolNotice(null)
    generateWithParams({
      mainMax: preset.mainMax,
      mainPick: preset.mainPick,
      bonusMax: preset.bonusMax,
      bonusPick: preset.bonusPick,
      ticketCount,
      excludeRaw,
    })
  }

  const copyPayload = useMemo(
    () =>
      tickets
        .map((t, idx) => {
          const m = t.main.map((n) => String(n).padStart(2, '0')).join(' ')
          const b =
            t.bonus.length > 0
              ? ` + ${t.bonus.map((n) => String(n).padStart(2, '0')).join(' ')}`
              : ''
          return `${copy.ticketPrefix(idx + 1)}: ${m}${b}`
        })
        .join('\n'),
    [copy, tickets],
  )

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="grid gap-5 lg:my-auto lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <ToolPanel eyebrow={copy.rulesEyebrow} title={copy.rulesTitle}>
          <div className="space-y-3.5">
            <ToolField label={copy.presetsLabel}>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <ToolButton
                    key={preset.id}
                    variant={activePreset === preset.id ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.name[locale]}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.mainMaxLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={2}
                  max={200}
                  value={mainMax}
                  onChange={(e) => {
                    setActivePreset('custom')
                    setMainMax(Number(e.target.value))
                  }}
                />
              </ToolField>
              <ToolField label={copy.mainPickLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={1}
                  max={30}
                  value={mainPick}
                  onChange={(e) => {
                    setActivePreset('custom')
                    setMainPick(Number(e.target.value))
                  }}
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.bonusMaxLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={0}
                  max={100}
                  value={bonusMax}
                  onChange={(e) => {
                    setActivePreset('custom')
                    setBonusMax(Number(e.target.value))
                  }}
                />
              </ToolField>
              <ToolField label={copy.bonusPickLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={0}
                  max={10}
                  value={bonusPick}
                  onChange={(e) => {
                    setActivePreset('custom')
                    setBonusPick(Number(e.target.value))
                  }}
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.ticketCountLabel}>
                <ToolInput
                  size="sm"
                  type="number"
                  min={1}
                  max={20}
                  value={ticketCount}
                  onChange={(e) => setTicketCount(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={copy.excludeLabel}>
                <ToolInput
                  size="sm"
                  value={excludeRaw}
                  onChange={(e) => setExcludeRaw(e.target.value)}
                  placeholder={copy.excludePlaceholder}
                />
              </ToolField>
            </div>

            <ToolButton variant="primary" className="w-full" onClick={generate}>
              <Sparkles className="h-4 w-4" />
              <span>{copy.generateBtn}</span>
            </ToolButton>

            {poolNotice && (
              <div
                role="alert"
                className={cn(
                  'flex items-start gap-2 rounded-[var(--pt-radius-input)] border bg-[var(--pt-surface-alt)] p-3 text-xs leading-relaxed',
                  poolNotice.tone === 'error'
                    ? 'border-[var(--pt-danger)] text-[var(--pt-danger)]'
                    : 'border-[var(--pt-accent)] text-[var(--pt-ink)]',
                )}
              >
                <AlertTriangle
                  className={cn(
                    'mt-0.5 h-4 w-4 shrink-0',
                    poolNotice.tone === 'error' ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-accent)]',
                  )}
                />
                <span>{poolNotice.message}</span>
              </div>
            )}

            <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.disclaimer}
            </p>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.ticketsEyebrow}
          title={copy.ticketsTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="secondary" onClick={generate}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.generateBtn}</span>
              </ToolButton>
              {copyPayload && <CopyButton value={copyPayload} label={copy.copyAll} />}
            </div>
          }
        >
          {tickets.length === 0 ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-6 text-center">
              <Ticket className="h-10 w-10 text-[var(--pt-ink-muted)] opacity-60" />
              <p className="max-w-sm text-xs text-[var(--pt-ink-muted)]">{copy.emptyPrompt}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((ticket, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <ToolBadge>{copy.ticketPrefix(idx + 1)}</ToolBadge>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ticket.main.map((num) => (
                      <span
                        key={`m-${num}`}
                        className="pt-mono inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-sm font-bold text-[var(--pt-accent-ink)] tabular-nums shadow-sm"
                      >
                        {String(num).padStart(2, '0')}
                      </span>
                    ))}
                    {ticket.bonus.length > 0 && (
                      <>
                        <span className="px-1 pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                          +
                        </span>
                        {ticket.bonus.map((num) => (
                          <span
                            key={`b-${num}`}
                            className="pt-mono inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-sm font-bold text-[var(--pt-accent-2-ink)] tabular-nums shadow-sm"
                          >
                            {String(num).padStart(2, '0')}
                          </span>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
