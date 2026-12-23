import { Smile, Sparkles, Type } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { pickSample } from '#/tools/random/randomEngine'

type GeneratorMode = 'words-en' | 'words-zh' | 'letters' | 'emoji'
type EmojiGroup = 'all' | 'faces' | 'animals' | 'food' | 'objects' | 'nature'

const EN_WORDS = [
  'lantern', 'compass', 'horizon', 'ember', 'velvet', 'quartz', 'monsoon', 'cascade',
  'origami', 'solstice', 'cipher', 'harbor', 'meadow', 'prism', 'cobalt', 'zephyr',
  'banyan', 'aurora', 'mosaic', 'canyon', 'citadel', 'driftwood', 'echo', 'falcon',
  'glacier', 'hazel', 'indigo', 'juniper', 'kestrel', 'labyrinth', 'mariner', 'nebula',
  'obsidian', 'papyrus', 'quiver', 'riviera', 'saffron', 'tempest', 'umbra', 'vortex',
  'willow', 'zenith', 'albatross', 'basalt', 'celestial', 'dynamo', 'equinox', 'fjord',
  'garnet', 'halcyon', 'ivory', 'jasmine', 'kinetic', 'lagoon', 'mirage', 'nomad',
  'opal', 'paradox', 'quasar', 'resonance', 'sequoia', 'talisman', 'utopia', 'verdant',
  'wanderer', 'archive', 'beacon', 'catalyst', 'daybreak', 'eclipse', 'folio', 'galleon',
  'harmony', 'impulse', 'journey', 'keystone', 'luminous', 'meridian', 'nocturne', 'odyssey',
  'pioneer', 'radiance', 'sanctuary', 'tapestry', 'unison', 'voyager', 'whisper', 'amber',
  'breeze', 'clover', 'dusk', 'fable', 'grove', 'hearth', 'island', 'jewel', 'kernel',
  'lotus', 'maple', 'nectar', 'orchard', 'pebble', 'ripple', 'summit', 'timber',
] as const

const ZH_WORDS = [
  '清风', '明月', '山海', '星河', '浮世', '青岚', '流云', '白露', '霜降', '惊蛰',
  '竹影', '松声', '琥珀', '琉璃', '青瓷', '水墨', '烟雨', '微光', '远航', '归途',
  '灯塔', '罗盘', '折纸', '木刻', '书签', '回声', '潮汐', '极光', '珊瑚', '翡翠',
  '知秋', '沐春', '云舒', '听雪', '观澜', '拾光', '初霁', '长风', '沧海', '南山',
  '素笺', '雅韵', '清欢', '闲庭', '漫步', '栖霞', '映雪', '松烟', '墨香', '竹简',
  '晨曦', '暮色', '流萤', '飞鸿', '孤帆', '青松', '寒梅', '幽兰', '碧水', '丹枫',
  '锦瑟', '疏影', '暗香', '霁月', '晴空', '灵犀', '奇点', '棱镜', '像素', '火花',
  '脉冲', '回响', '轨迹', '维度', '光年', '星尘', '深蓝', '赤霞', '玄墨', '苍穹',
] as const

const EMOJI_SETS: Record<Exclude<EmojiGroup, 'all'>, readonly string[]> = {
  faces: ['😀', '😎', '🤩', '🥳', '🤯', '🧐', '🤠', '🫠', '🤖', '👻', '👾', '😺', '🦊', '🫶', '🙌', '🔥'],
  animals: ['🐱', '🐶', '🦊', '🐼', '🦁', '🦉', '🐙', '🐳', '🦋', '🐢', '🦩', '🐝', '🦄', '🦖', '🐧', '🦝'],
  food: ['🍜', '🍣', '🍕', '🌮', '🥐', '🍩', '🧋', '🍵', '🍓', '🥑', '🍔', '🥟', '🍡', '🧁', '🍉', '☕'],
  objects: ['🎲', '🎯', '🎨', '🎸', '🧭', '🚀', '💡', '🔑', '📚', '🕹️', '🧩', '📷', '⚡', '💎', '🪄', '🪁'],
  nature: ['🌸', '🌿', '🌊', '🌙', '⭐', '🌈', '⛰️', '🌋', '🍁', '🌻', '🌵', '❄️', '☁️', '🔥', '🍀', '🪐'],
}

const ALL_EMOJI = Array.from(new Set(Object.values(EMOJI_SETS).flat()))

const COPY: Record<
  LocaleId,
  {
    configEyebrow: string
    configTitle: string
    outputEyebrow: string
    outputTitle: string
    modeWordsEn: string
    modeWordsZh: string
    modeLetters: string
    modeEmoji: string
    countLabel: string
    allowDup: string
    uppercase: string
    includeDigits: string
    excludeAmbiguous: string
    emojiGroupLabel: string
    emojiGroups: Record<EmojiGroup, string>
    generateBtn: string
    copyAll: string
    emptyPrompt: string
  }
> = {
  en: {
    configEyebrow: 'Creative Seeds',
    configTitle: 'Random Word, Letter & Emoji',
    outputEyebrow: 'Generated Picks',
    outputTitle: 'Result',
    modeWordsEn: 'English Words',
    modeWordsZh: 'Chinese Prompts',
    modeLetters: 'Letters / Chars',
    modeEmoji: 'Emoji',
    countLabel: 'Count (1–100)',
    allowDup: 'Allow duplicates',
    uppercase: 'UPPERCASE letters',
    includeDigits: 'Include digits (0–9)',
    excludeAmbiguous: 'Exclude ambiguous (I, l, 1, O, 0)',
    emojiGroupLabel: 'Emoji Category',
    emojiGroups: {
      all: 'All Categories',
      faces: 'Faces & Vibes',
      animals: 'Animals',
      food: 'Food & Drink',
      objects: 'Objects & Games',
      nature: 'Nature & Space',
    },
    generateBtn: 'Generate Now',
    copyAll: 'Copy All',
    emptyPrompt: 'Pick a mode and press Generate Now.',
  },
  'zh-CN': {
    configEyebrow: '灵感与破冰素材',
    configTitle: '随机单词、字符与 Emoji',
    outputEyebrow: '生成结果',
    outputTitle: '随机条目',
    modeWordsEn: '英文灵感词',
    modeWordsZh: '中文词汇',
    modeLetters: '随机字母 / 字符',
    modeEmoji: '随机 Emoji',
    countLabel: '生成数量 (1–100)',
    allowDup: '允许重复',
    uppercase: '使用大写字母',
    includeDigits: '包含数字 (0–9)',
    excludeAmbiguous: '排除易混字符 (I, l, 1, O, 0)',
    emojiGroupLabel: 'Emoji 主题',
    emojiGroups: {
      all: '全部分类',
      faces: '表情与氛围',
      animals: '动物',
      food: '美食与饮品',
      objects: '物品与游戏',
      nature: '自然与星空',
    },
    generateBtn: '立即生成',
    copyAll: '复制全部',
    emptyPrompt: '选择类型并点击「立即生成」。',
  },
  ja: {
    configEyebrow: 'アイデア・ブレインストーミング',
    configTitle: 'ランダム単語・文字・絵文字',
    outputEyebrow: '生成アイテム',
    outputTitle: '結果',
    modeWordsEn: '英単語',
    modeWordsZh: '漢字・語彙',
    modeLetters: '英字・文字',
    modeEmoji: '絵文字',
    countLabel: '生成数 (1–100)',
    allowDup: '重複を許可',
    uppercase: '大文字を使う',
    includeDigits: '数字を含める (0–9)',
    excludeAmbiguous: '紛らわしい文字を除外 (I, l, 1, O, 0)',
    emojiGroupLabel: '絵文字カテゴリ',
    emojiGroups: {
      all: 'すべて',
      faces: '顔・リアクション',
      animals: '動物',
      food: '食べ物・飲み物',
      objects: 'アイテム・ゲーム',
      nature: '自然・宇宙',
    },
    generateBtn: '生成する',
    copyAll: 'すべてコピー',
    emptyPrompt: 'モードを選んで「生成する」を押してください。',
  },
}

export function RandomWordEmojiTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<GeneratorMode>('words-en')
  const [count, setCount] = useState(12)
  const [allowDup, setAllowDup] = useState(false)
  const [uppercase, setUppercase] = useState(true)
  const [includeDigits, setIncludeDigits] = useState(false)
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true)
  const [emojiGroup, setEmojiGroup] = useState<EmojiGroup>('all')
  const [items, setItems] = useState<string[]>([])

  const generate = useCallback(
    (overrideMode?: GeneratorMode) => {
      const active = overrideMode ?? mode
      const qty = Math.max(1, Math.min(100, Math.floor(count) || 1))
      let pool: readonly string[] = EN_WORDS

      if (active === 'words-en') {
        pool = EN_WORDS
      } else if (active === 'words-zh') {
        pool = ZH_WORDS
      } else if (active === 'emoji') {
        pool = emojiGroup === 'all' ? ALL_EMOJI : EMOJI_SETS[emojiGroup]
      } else {
        const base = uppercase ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'abcdefghijklmnopqrstuvwxyz'
        const digits = includeDigits ? '0123456789' : ''
        const ambiguous = new Set(['I', 'l', '1', 'O', '0'])
        pool = `${base}${digits}`
          .split('')
          .filter((ch) => !excludeAmbiguous || !ambiguous.has(ch))
      }

      setItems(pickSample(pool, qty, allowDup))
    },
    [allowDup, count, emojiGroup, excludeAmbiguous, includeDigits, mode, uppercase],
  )

  const copyPayload = useMemo(
    () => (mode === 'emoji' || mode === 'letters' ? items.join(' ') : items.join(', ')),
    [items, mode],
  )

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['words-en', copy.modeWordsEn, Type],
                ['words-zh', copy.modeWordsZh, Type],
                ['letters', copy.modeLetters, Type],
                ['emoji', copy.modeEmoji, Smile],
              ] as const
            ).map(([id, label, Icon]) => (
              <ToolButton
                key={id}
                variant={mode === id ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setMode(id)
                  generate(id)
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </ToolButton>
            ))}
          </div>

          <ToolField label={copy.countLabel}>
            <ToolInput
              type="number"
              min={1}
              max={100}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </ToolField>

          {mode === 'letters' && (
            <div className="space-y-2">
              <ToolToggle checked={uppercase} onChange={setUppercase} label={copy.uppercase} />
              <ToolToggle
                checked={includeDigits}
                onChange={setIncludeDigits}
                label={copy.includeDigits}
              />
              <ToolToggle
                checked={excludeAmbiguous}
                onChange={setExcludeAmbiguous}
                label={copy.excludeAmbiguous}
              />
            </div>
          )}

          {mode === 'emoji' && (
            <ToolField label={copy.emojiGroupLabel}>
              <ToolSelect
                value={emojiGroup}
                onChange={(e) => setEmojiGroup(e.target.value as EmojiGroup)}
              >
                {(Object.keys(copy.emojiGroups) as EmojiGroup[]).map((g) => (
                  <option key={g} value={g}>
                    {copy.emojiGroups[g]}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          )}

          <ToolToggle checked={allowDup} onChange={setAllowDup} label={copy.allowDup} />

          <ToolButton variant="primary" className="w-full" onClick={() => generate()}>
            <Sparkles className="h-4 w-4" />
            <span>{copy.generateBtn}</span>
          </ToolButton>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={copyPayload && <CopyButton value={copyPayload} label={copy.copyAll} />}
      >
        {items.length === 0 ? (
          <div className="flex min-h-[240px] items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyPrompt}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
            {items.map((item, idx) => (
              <span
                key={idx}
                className={
                  mode === 'emoji'
                    ? 'inline-flex h-12 w-12 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-2xl'
                    : mode === 'letters'
                      ? 'pt-mono inline-flex h-10 w-10 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-lg font-bold text-[var(--pt-ink)]'
                      : 'border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--pt-ink)]'
                }
              >
                {item}
              </span>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
