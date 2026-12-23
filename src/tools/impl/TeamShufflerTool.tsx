import { Gift, ListOrdered, Shuffle, Users } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { generateCyclePairs, shuffleArray } from '#/tools/random/randomEngine'

type Mode = 'teams' | 'size' | 'shuffle' | 'secret-santa'

const COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    outputEyebrow: string
    outputTitle: string
    listLabel: string
    listHint: string
    modeTeams: string
    modeSize: string
    modeShuffle: string
    modeSecretSanta: string
    teamCountLabel: string
    teamSizeLabel: string
    generateBtn: string
    dedupeBtn: string
    teamPrefix: (n: number) => string
    memberCount: string
    groupCount: string
    copyResult: string
    emptyNotice: string
    secretSantaNeedTwo: string
    givesTo: string
    defaultRoster: string
  }
> = {
  en: {
    inputEyebrow: 'Roster Input',
    inputTitle: 'Participants & Mode',
    outputEyebrow: 'Randomized Allocation',
    outputTitle: 'Generated Result',
    listLabel: 'Names or items (one per line)',
    listHint: 'Blank lines are ignored automatically',
    modeTeams: 'Split into N Teams',
    modeSize: 'Max M per Team',
    modeShuffle: 'Shuffle Order',
    modeSecretSanta: 'Secret Santa Pairs',
    teamCountLabel: 'Number of Teams',
    teamSizeLabel: 'Members per Team',
    generateBtn: 'Generate / Reshuffle',
    dedupeBtn: 'Remove Duplicates',
    teamPrefix: (n) => `Team ${n}`,
    memberCount: 'Participants',
    groupCount: 'Groups / Pairs',
    copyResult: 'Copy Output',
    emptyNotice: 'Enter names and press Generate to build random teams or order.',
    secretSantaNeedTwo: 'Secret Santa pairing requires at least 2 participants.',
    givesTo: '→',
    defaultRoster: 'Alex\nBlake\nCasey\nDevon\nElena\nFrank\nGrace\nHector\nIris\nJude',
  },
  'zh-CN': {
    inputEyebrow: '名单输入',
    inputTitle: '参与成员与模式',
    outputEyebrow: '公平随机分配',
    outputTitle: '分配结果',
    listLabel: '成员或条目（每行一个）',
    listHint: '空行会自动忽略',
    modeTeams: '随机分 N 组',
    modeSize: '按每组 M 人分',
    modeShuffle: '随机打乱顺序',
    modeSecretSanta: '秘密圣诞老人配对',
    teamCountLabel: '分成几组',
    teamSizeLabel: '每组人数',
    generateBtn: '生成 / 重新随机',
    dedupeBtn: '去重名单',
    teamPrefix: (n) => `第 ${n} 组`,
    memberCount: '总人数',
    groupCount: '组数 / 配对数',
    copyResult: '复制结果',
    emptyNotice: '输入名单并点击「生成」即可完成随机分组、排序或交换礼物配对。',
    secretSantaNeedTwo: '循环配对至少需要 2 位参与者。',
    givesTo: '送给 →',
    defaultRoster: '林晓\n陈默\n苏晴\n周宇\n叶知秋\n许念\n陆川\n顾安\n唐宁\n沈舟',
  },
  ja: {
    inputEyebrow: 'メンバー入力',
    inputTitle: '参加者とモード',
    outputEyebrow: 'ランダム割り当て',
    outputTitle: '生成結果',
    listLabel: '参加者または項目（1行に1件）',
    listHint: '空行は自動で除外されます',
    modeTeams: 'N チームに分割',
    modeSize: '1チーム M 人で分割',
    modeShuffle: '順番をシャッフル',
    modeSecretSanta: 'シークレットサンタ',
    teamCountLabel: 'チーム数',
    teamSizeLabel: '1チームの人数',
    generateBtn: '生成 / 再シャッフル',
    dedupeBtn: '重複を除去',
    teamPrefix: (n) => `チーム ${n}`,
    memberCount: '合計人数',
    groupCount: 'グループ / ペア数',
    copyResult: '結果をコピー',
    emptyNotice: 'リストを入力して「生成」を押すとチーム分け・順番決めができます。',
    secretSantaNeedTwo: 'ペア作成には2人以上の参加者が必要です。',
    givesTo: '→',
    defaultRoster: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村\n小林\n加藤',
  },
}

export function TeamShufflerTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawText, setRawText] = useState(copy.defaultRoster)
  const [mode, setMode] = useState<Mode>('teams')
  const [teamCount, setTeamCount] = useState(3)
  const [teamSize, setTeamSize] = useState(3)
  const [teams, setTeams] = useState<string[][]>([])
  const [shuffled, setShuffled] = useState<string[]>([])
  const [pairs, setPairs] = useState<Array<[string, string]>>([])
  const [hasGenerated, setHasGenerated] = useState(false)

  const items = useMemo(
    () =>
      rawText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    [rawText],
  )

  const generate = useCallback(
    (overrideMode?: Mode) => {
      const activeMode = overrideMode ?? mode
      if (items.length === 0) {
        setTeams([])
        setShuffled([])
        setPairs([])
        return
      }

      if (activeMode === 'shuffle') {
        setShuffled(shuffleArray(items))
        setTeams([])
        setPairs([])
      } else if (activeMode === 'secret-santa') {
        setPairs(generateCyclePairs(items))
        setTeams([])
        setShuffled([])
      } else {
        const mixed = shuffleArray(items)
        const safeTeamCount = Math.max(1, Math.floor(teamCount) || 2)
        const safeTeamSize = Math.max(1, Math.floor(teamSize) || 2)
        const numGroups =
          activeMode === 'teams'
            ? Math.max(1, Math.min(safeTeamCount, mixed.length))
            : Math.max(1, Math.ceil(mixed.length / safeTeamSize))
        const buckets: string[][] = Array.from({ length: numGroups }, () => [])
        mixed.forEach((member, idx) => {
          buckets[idx % numGroups].push(member)
        })
        setTeams(buckets)
        setShuffled([])
        setPairs([])
      }
      setHasGenerated(true)
    },
    [items, mode, teamCount, teamSize],
  )

  const copyText = useMemo(() => {
    if (mode === 'shuffle' && shuffled.length > 0) {
      return shuffled.map((item, idx) => `${idx + 1}. ${item}`).join('\n')
    }
    if (mode === 'secret-santa' && pairs.length > 0) {
      return pairs.map(([a, b]) => `${a} ${copy.givesTo} ${b}`).join('\n')
    }
    if ((mode === 'teams' || mode === 'size') && teams.length > 0) {
      return teams
        .map((group, idx) => `${copy.teamPrefix(idx + 1)}: ${group.join(', ')}`)
        .join('\n')
    }
    return ''
  }, [copy, mode, pairs, shuffled, teams])

  const groupMetric =
    mode === 'shuffle'
      ? shuffled.length
      : mode === 'secret-santa'
        ? pairs.length
        : teams.length

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <ToolButton
            variant="ghost"
            size="sm"
            onClick={() => {
              const unique = Array.from(new Set(items))
              setRawText(unique.join('\n'))
            }}
          >
            {copy.dedupeBtn}
          </ToolButton>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['teams', copy.modeTeams, Users],
                ['size', copy.modeSize, Users],
                ['shuffle', copy.modeShuffle, ListOrdered],
                ['secret-santa', copy.modeSecretSanta, Gift],
              ] as const
            ).map(([id, label, Icon]) => (
              <ToolButton
                key={id}
                variant={mode === id ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setMode(id)
                  if (hasGenerated) generate(id)
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{label}</span>
              </ToolButton>
            ))}
          </div>

          {mode === 'teams' && (
            <ToolField label={copy.teamCountLabel}>
              <ToolInput
                type="number"
                min={2}
                max={50}
                value={teamCount}
                onChange={(e) =>
                  setTeamCount(Math.max(2, Math.min(50, Number(e.target.value) || 2)))
                }
              />
            </ToolField>
          )}

          {mode === 'size' && (
            <ToolField label={copy.teamSizeLabel}>
              <ToolInput
                type="number"
                min={1}
                max={100}
                value={teamSize}
                onChange={(e) =>
                  setTeamSize(Math.max(1, Math.min(100, Number(e.target.value) || 2)))
                }
              />
            </ToolField>
          )}

          <ToolField label={copy.listLabel} hint={copy.listHint}>
            <ToolTextarea
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="pt-mono text-xs"
            />
          </ToolField>

          <ToolButton
            variant="primary"
            className="w-full"
            onClick={() => generate()}
            disabled={items.length === 0}
          >
            <Shuffle className="h-4 w-4" />
            <span>{copy.generateBtn}</span>
          </ToolButton>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={copyText && <CopyButton value={copyText} label={copy.copyResult} />}
      >
        <div className="mb-4 grid grid-cols-2 gap-3">
          <StatTile label={copy.memberCount} value={items.length} />
          <StatTile label={copy.groupCount} value={groupMetric} />
        </div>

        {!hasGenerated ? (
          <div className="flex min-h-[260px] items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyNotice}
          </div>
        ) : mode === 'secret-santa' ? (
          pairs.length === 0 ? (
            <p className="text-xs text-[var(--pt-danger)]">{copy.secretSantaNeedTwo}</p>
          ) : (
            <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)]">
              {pairs.map(([giver, receiver], idx) => (
                <div
                  key={`${giver}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-semibold text-[var(--pt-ink)]">{giver}</span>
                  <ToolBadge tone="accent">{copy.givesTo}</ToolBadge>
                  <span className="font-semibold text-[var(--pt-ink)]">{receiver}</span>
                </div>
              ))}
            </div>
          )
        ) : mode === 'shuffle' ? (
          <ol className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)]">
            {shuffled.map((name, idx) => (
              <li
                key={`${name}-${idx}`}
                className="flex items-center gap-3 px-3.5 py-2 text-sm"
              >
                <span className="pt-mono w-7 text-xs font-bold text-[var(--pt-ink-muted)]">
                  #{idx + 1}
                </span>
                <span className="font-medium text-[var(--pt-ink)]">{name}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {teams.map((group, idx) => (
              <div
                key={idx}
                className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
              >
                <div className="mb-2 flex items-center justify-between border-b border-[var(--pt-border-subtle)] pb-1.5">
                  <span className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                    {copy.teamPrefix(idx + 1)}
                  </span>
                  <ToolBadge>{group.length}</ToolBadge>
                </div>
                <ul className="space-y-1 text-xs text-[var(--pt-ink)]">
                  {group.map((member, mIdx) => (
                    <li key={`${member}-${mIdx}`} className="flex items-center gap-2">
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {mIdx + 1}.
                      </span>
                      <span>{member}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
