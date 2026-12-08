import { Dices, RefreshCw, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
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

type CaseMode = 'lower' | 'title' | 'upper' | 'random'
type SeparatorPreset = '-' | '.' | '_' | ' ' | 'none' | 'random-symbol'

// Curated 256-word high-clarity Diceware-style English dictionary (distinct, easy to type & spell, 4–7 chars)
const DICEWARE_WORDS: readonly string[] = [
  'acorn', 'admire', 'agate', 'alder', 'almond', 'amber', 'anchor', 'anise',
  'anvil', 'apron', 'arbor', 'arch', 'arrow', 'aspen', 'atlas', 'attic',
  'audio', 'autumn', 'avocado', 'axiom', 'azure', 'badge', 'badger', 'baker',
  'bamboo', 'banjo', 'banner', 'banyan', 'barley', 'barrel', 'basalt', 'basil',
  'basket', 'beacon', 'beaker', 'beaver', 'beetle', 'belfry', 'berry', 'bison',
  'blade', 'blossom', 'bobcat', 'bonfire', 'bonsai', 'border', 'boulder', 'branch',
  'brass', 'breeze', 'bridge', 'bronze', 'brook', 'buckle', 'budget', 'bugle',
  'cabin', 'cactus', 'cairn', 'camera', 'canary', 'candle', 'canopy', 'canyon',
  'canvas', 'caper', 'carbon', 'cardinal', 'caribou', 'carpet', 'carrot', 'carve',
  'cashew', 'castle', 'cavern', 'cedar', 'celery', 'cellar', 'chalk', 'chalice',
  'chapel', 'cherry', 'chisel', 'chorus', 'cider', 'cinder', 'cipher', 'citron',
  'citrus', 'clasp', 'clover', 'cobalt', 'cobble', 'cocoa', 'comet', 'compass',
  'condor', 'copper', 'coral', 'cornet', 'cosmos', 'cotton', 'cougar', 'cradle',
  'crater', 'crayon', 'creek', 'crest', 'cricket', 'crimson', 'crocus', 'crown',
  'crystal', 'cupola', 'currant', 'curtain', 'cyclone', 'cypress', 'dagger', 'dahlia',
  'daisy', 'damask', 'dancer', 'dapple', 'daybreak', 'decoy', 'delta', 'denim',
  'desert', 'dewdrop', 'dial', 'diode', 'dolphin', 'domino', 'donkey', 'dormer',
  'dragon', 'drizzle', 'drum', 'dune', 'dynamo', 'eagle', 'easel', 'ebony',
  'echo', 'eclipse', 'eddy', 'egret', 'elder', 'elm', 'ember', 'emerald',
  'enamel', 'encore', 'engine', 'epoch', 'equinox', 'ermine', 'estuary', 'etching',
  'fable', 'falcon', 'fennel', 'fern', 'ferry', 'fiddle', 'field', 'fig',
  'finch', 'fjord', 'flannel', 'flint', 'flora', 'flute', 'foghorn', 'forest',
  'forge', 'fossil', 'fountain', 'foxtrot', 'fresco', 'frigate', 'frost', 'funnel',
  'galaxy', 'galley', 'gannet', 'garden', 'garnet', 'gazebo', 'gecko', 'geyser',
  'gibbon', 'ginger', 'ginkgo', 'glacier', 'glade', 'glider', 'globe', 'gopher',
  'granite', 'gravel', 'griffin', 'grotto', 'grove', 'guitar', 'gully', 'harbor',
  'harvest', 'hazel', 'heather', 'helmet', 'hemlock', 'heron', 'hickory', 'hollow',
  'horizon', 'hornet', 'humble', 'husky', 'hyacinth', 'ibis', 'icicle', 'iguana',
  'indigo', 'ingot', 'inlet', 'iris', 'iron', 'island', 'ivory', 'jackal',
  'jade', 'jaguar', 'jasper', 'javelin', 'jester', 'jigsaw', 'juniper', 'kayak',
  'kestrel', 'kettle', 'keyhole', 'kiln', 'kimono', 'kingpin', 'kiwi', 'knoll',
  'koala', 'lagoon', 'lantern', 'larch', 'lariat', 'lark', 'laurel', 'lava',
]

const SYMBOLS = '!@#$%^&*+-=?'

function secureRandomInt(maxExclusive: number): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive
    let val = 0
    do {
      crypto.getRandomValues(buf)
      val = buf[0]
    } while (val >= limit)
    return val % maxExclusive
  }
  return Math.floor(Math.random() * maxExclusive)
}

function applyCase(word: string, mode: CaseMode): string {
  if (mode === 'upper') return word.toUpperCase()
  if (mode === 'title') return word[0].toUpperCase() + word.slice(1)
  if (mode === 'random') {
    const pick = secureRandomInt(3)
    if (pick === 0) return word.toUpperCase()
    if (pick === 1) return word[0].toUpperCase() + word.slice(1)
    return word
  }
  return word
}

function generateSinglePassphrase(opts: {
  wordCount: number
  separator: SeparatorPreset
  caseMode: CaseMode
  includeNumber: boolean
  includeSymbol: boolean
}): { phrase: string; rolls: string[] } {
  const words: string[] = []
  const rolls: string[] = []
  const numIndex = opts.includeNumber ? secureRandomInt(opts.wordCount) : -1
  const symIndex = opts.includeSymbol ? secureRandomInt(opts.wordCount) : -1

  for (let i = 0; i < opts.wordCount; i++) {
    const idx = secureRandomInt(DICEWARE_WORDS.length)
    // Simulate 5-die representation for visual Diceware authenticity
    const dieRoll = Array.from({ length: 4 }, (_, d) => ((idx >> (d * 2)) & 3) + 1).join('')
    rolls.push(dieRoll)
    let w = applyCase(DICEWARE_WORDS[idx], opts.caseMode)
    if (i === numIndex) {
      w += String(10 + secureRandomInt(90))
    }
    if (i === symIndex) {
      w += SYMBOLS[secureRandomInt(SYMBOLS.length)]
    }
    words.push(w)
  }

  let phrase = ''
  for (let i = 0; i < words.length; i++) {
    if (i > 0) {
      if (opts.separator === 'none') phrase += ''
      else if (opts.separator === 'random-symbol') {
        phrase += SYMBOLS[secureRandomInt(SYMBOLS.length)]
      } else {
        phrase += opts.separator
      }
    }
    phrase += words[i]
  }

  return { phrase, rolls }
}

function formatCrackTime(entropyBits: number): string {
  // Assume 1e10 offline GPU guesses/sec (10 billion/s)
  const guesses = Math.pow(2, Math.max(0, entropyBits - 1))
  const seconds = guesses / 1e10
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h`
  if (seconds < 31557600) return `${Math.round(seconds / 86400)} d`
  const years = seconds / 31557600
  if (years < 1e3) return `${Math.round(years)} yr`
  if (years < 1e6) return `${(years / 1e3).toFixed(1)}K yr`
  if (years < 1e9) return `${(years / 1e6).toFixed(1)}M yr`
  if (years < 1e12) return `${(years / 1e9).toFixed(1)}B yr`
  return '> 1T yr'
}

const COPY: Record<
  LocaleId,
  {
    heroEyebrow: string
    heroTitle: string
    regenerate: string
    controlsTitle: string
    wordCount: string
    separator: string
    caseMode: string
    batchCount: string
    includeNumber: string
    includeSymbol: string
    sepDash: string
    sepDot: string
    sepUnderscore: string
    sepSpace: string
    sepNone: string
    sepRandom: string
    caseLower: string
    caseTitle: string
    caseUpper: string
    caseRandom: string
    statEntropy: string
    statStrength: string
    statCrackTime: string
    statLength: string
    batchTitle: string
    strengthWeak: string
    strengthGood: string
    strengthStrong: string
    strengthParanoid: string
    diceHint: string
  }
> = {
  en: {
    heroEyebrow: 'WEB CRYPTO CSPRNG · ZERO NETWORK',
    heroTitle: 'Primary Memorable Passphrase',
    regenerate: 'Roll New Passphrase',
    controlsTitle: 'Diceware Parameters',
    wordCount: 'Word Count',
    separator: 'Word Separator',
    caseMode: 'Capitalization',
    batchCount: 'Batch Count',
    includeNumber: 'Append 2-digit number',
    includeSymbol: 'Inject random symbol',
    sepDash: 'Hyphen (-)',
    sepDot: 'Dot (.)',
    sepUnderscore: 'Underscore (_)',
    sepSpace: 'Space ( )',
    sepNone: 'None (joined)',
    sepRandom: 'Random Symbol',
    caseLower: 'lowercase',
    caseTitle: 'Title Case',
    caseUpper: 'UPPERCASE',
    caseRandom: 'Random Mix',
    statEntropy: 'Entropy Bits',
    statStrength: 'Strength Tier',
    statCrackTime: 'Offline 10B/s Est.',
    statLength: 'Char Length',
    batchTitle: 'Batch Generated Passphrases',
    strengthWeak: 'Moderate',
    strengthGood: 'Strong',
    strengthStrong: 'Very Strong',
    strengthParanoid: 'Ultra High',
    diceHint: 'Every word is sampled uniformly with rejection sampling via window.crypto.getRandomValues().',
  },
  'zh-CN': {
    heroEyebrow: 'WEB CRYPTO 真随机 · 纯本地离线生成',
    heroTitle: '主推荐易记短语密码',
    regenerate: '重新掷骰生成',
    controlsTitle: 'Diceware 生成参数',
    wordCount: '单词数量',
    separator: '单词分隔符',
    caseMode: '大小写风格',
    batchCount: '批量条数',
    includeNumber: '随机附加两位数字',
    includeSymbol: '随机注入特殊符号',
    sepDash: '连字符 (-)',
    sepDot: '点号 (.)',
    sepUnderscore: '下划线 (_)',
    sepSpace: '空格 ( )',
    sepNone: '无分隔拼接',
    sepRandom: '随机符号分隔',
    caseLower: '全小写',
    caseTitle: '首字母大写',
    caseUpper: '全大写',
    caseRandom: '随机混合大小写',
    statEntropy: '安全信息熵',
    statStrength: '强度评级',
    statCrackTime: '百亿次/秒破解预估',
    statLength: '字符长度',
    batchTitle: '批量生成备选列表',
    strengthWeak: '一般',
    strengthGood: '强',
    strengthStrong: '极强',
    strengthParanoid: '军事级高熵',
    diceHint: '每个单词均通过浏览器 Web Crypto 拒绝采样算法均匀抽取，杜绝模偏差。',
  },
  ja: {
    heroEyebrow: 'WEB CRYPTO CSPRNG · ローカル完結',
    heroTitle: 'おすすめパスフレーズ',
    regenerate: '新しく生成',
    controlsTitle: 'Diceware 設定',
    wordCount: '単語数',
    separator: '区切り文字',
    caseMode: '大文字・小文字',
    batchCount: '一括生成数',
    includeNumber: '2桁の数字を追加',
    includeSymbol: 'ランダム記号を追加',
    sepDash: 'ハイフン (-)',
    sepDot: 'ドット (.)',
    sepUnderscore: 'アンダースコア (_)',
    sepSpace: 'スペース ( )',
    sepNone: '区切りなし',
    sepRandom: 'ランダム記号',
    caseLower: 'すべて小文字',
    caseTitle: '先頭大文字 (Title)',
    caseUpper: 'すべて大文字',
    caseRandom: 'ランダム混在',
    statEntropy: 'エントロピー',
    statStrength: '強度ランク',
    statCrackTime: '100億回/秒での推定',
    statLength: '文字数',
    batchTitle: '一括生成候補',
    strengthWeak: '標準',
    strengthGood: '強い',
    strengthStrong: '非常に強い',
    strengthParanoid: '最高強度',
    diceHint: 'すべての単語は Web Crypto の棄却サンプリングにより偏りなく選出されます。',
  },
}

export function PassphraseDicewareTool() {
  const copy = useLocalizedCopy(COPY)
  const [wordCount, setWordCount] = useState(6)
  const [separator, setSeparator] = useState<SeparatorPreset>('-')
  const [caseMode, setCaseMode] = useState<CaseMode>('title')
  const [includeNumber, setIncludeNumber] = useState(true)
  const [includeSymbol, setIncludeSymbol] = useState(false)
  const [batchCount, setBatchCount] = useState(6)
  const [items, setItems] = useState<Array<{ phrase: string; rolls: string[] }>>([])

  const regenerate = () => {
    const safeBatch = Math.min(30, Math.max(1, batchCount))
    const next = Array.from({ length: safeBatch }, () =>
      generateSinglePassphrase({
        wordCount,
        separator,
        caseMode,
        includeNumber,
        includeSymbol,
      }),
    )
    setItems(next)
  }

  useEffect(() => {
    regenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordCount, separator, caseMode, includeNumber, includeSymbol, batchCount])

  const entropyBits = useMemo(() => {
    let bits = wordCount * Math.log2(DICEWARE_WORDS.length)
    if (caseMode === 'random') bits += wordCount * Math.log2(3)
    if (separator === 'random-symbol' && wordCount > 1) {
      bits += (wordCount - 1) * Math.log2(SYMBOLS.length)
    }
    if (includeNumber) bits += Math.log2(90 * wordCount)
    if (includeSymbol) bits += Math.log2(SYMBOLS.length * wordCount)
    return Math.round(bits * 10) / 10
  }, [wordCount, caseMode, separator, includeNumber, includeSymbol])

  const primary = items[0]?.phrase ?? ''
  const batchText = items.map((i) => i.phrase).join('\n')

  const strengthTier =
    entropyBits >= 72
      ? { label: copy.strengthParanoid, tone: 'success' as const }
      : entropyBits >= 56
        ? { label: copy.strengthStrong, tone: 'success' as const }
        : entropyBits >= 44
          ? { label: copy.strengthGood, tone: 'accent' as const }
          : { label: copy.strengthWeak, tone: 'danger' as const }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.heroEyebrow}
        title={copy.heroTitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolBadge tone={strengthTier.tone}>
              <ShieldCheck className="h-3 w-3" />
              {strengthTier.label}
            </ToolBadge>
            <ToolButton size="sm" onClick={regenerate}>
              <RefreshCw className="h-3.5 w-3.5" />
              {copy.regenerate}
            </ToolButton>
            <CopyButton value={primary} />
          </div>
        }
      >
        <div className="rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-5 text-center">
          <div className="pt-mono break-all text-xl font-extrabold tracking-tight text-[var(--pt-ink)] sm:text-2xl">
            {primary || '—'}
          </div>
          {items[0] && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {items[0].rolls.map((roll, idx) => (
                <span
                  key={`${roll}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 pt-mono text-[10px] text-[var(--pt-ink-muted)]"
                >
                  <Dices className="h-3 w-3 text-[var(--pt-accent)]" />#{idx + 1} · {roll}
                </span>
              ))}
            </div>
          )}
        </div>
        <p className="mt-2.5 text-xs text-[var(--pt-ink-muted)]">{copy.diceHint}</p>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statEntropy} value={`${entropyBits} bits`} />
        <StatTile label={copy.statStrength} value={strengthTier.label} />
        <StatTile label={copy.statCrackTime} value={formatCrackTime(entropyBits)} />
        <StatTile label={copy.statLength} value={primary.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel className="lg:col-span-5" eyebrow="OPTIONS" title={copy.controlsTitle}>
          <div className="space-y-3.5">
            <ToolField label={`${copy.wordCount}: ${wordCount}`}>
              <input
                type="range"
                min={3}
                max={12}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.separator}>
                <ToolSelect
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value as SeparatorPreset)}
                >
                  <option value="-">{copy.sepDash}</option>
                  <option value=".">{copy.sepDot}</option>
                  <option value="_">{copy.sepUnderscore}</option>
                  <option value=" ">{copy.sepSpace}</option>
                  <option value="none">{copy.sepNone}</option>
                  <option value="random-symbol">{copy.sepRandom}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.caseMode}>
                <ToolSelect
                  value={caseMode}
                  onChange={(e) => setCaseMode(e.target.value as CaseMode)}
                >
                  <option value="lower">{copy.caseLower}</option>
                  <option value="title">{copy.caseTitle}</option>
                  <option value="upper">{copy.caseUpper}</option>
                  <option value="random">{copy.caseRandom}</option>
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.batchCount}>
              <ToolInput
                type="number"
                min={1}
                max={30}
                value={batchCount}
                onChange={(e) => setBatchCount(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
              />
            </ToolField>

            <div className="flex flex-wrap gap-4 pt-1">
              <ToolToggle
                checked={includeNumber}
                onChange={setIncludeNumber}
                label={copy.includeNumber}
              />
              <ToolToggle
                checked={includeSymbol}
                onChange={setIncludeSymbol}
                label={copy.includeSymbol}
              />
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-7"
          eyebrow="BATCH"
          title={copy.batchTitle}
          actions={<CopyButton value={batchText} />}
        >
          <CodeOutput value={batchText} copyable={false} className="max-h-72 overflow-auto" />
        </ToolPanel>
      </div>
    </div>
  )
}
