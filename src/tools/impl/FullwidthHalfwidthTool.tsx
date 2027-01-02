import { ArrowLeftRight, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ConvertDirection = 'to-half' | 'to-full'

interface ConvertOptions {
  digits: boolean
  letters: boolean
  symbols: boolean
  spaces: boolean
  katakana: boolean
  cjkPunctuation: boolean
}

const SAMPLE_TEXT =
  'ＰａｎｅＴｏｏｌ　２０２６年版：价格￥１９９．００（含税），支持　ＡＢＣ　与　ｱｲｳｴｵ・ｶﾞｷﾞｸﾞｹﾞｺﾞ　半角カタカナ変換！'

// Full-width CJK punctuation <-> ASCII punctuation pairs
const CJK_PUNCT_PAIRS: Array<[string, string]> = [
  ['，', ','],
  ['。', '.'],
  ['、', ','],
  ['；', ';'],
  ['：', ':'],
  ['？', '?'],
  ['！', '!'],
  ['（', '('],
  ['）', ')'],
  ['【', '['],
  ['】', ']'],
  ['「', '"'],
  ['」', '"'],
  ['『', "'"],
  ['』', "'"],
  ['“', '"'],
  ['”', '"'],
  ['‘', "'"],
  ['’', "'"],
  ['￥', '¥'],
  ['～', '~'],
  ['－', '-'],
]

// Half-width Katakana -> Full-width Katakana (including dakuten/handakuten combinations)
const HALF_KANA_MAP: Record<string, string> = {
  '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・',
  'ｦ': 'ヲ', 'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ',
  'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ', 'ｯ': 'ッ', 'ｰ': 'ー',
  'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ',
  'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
  'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ',
  'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
  'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ',
  'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
  'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ',
  'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ',
  'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ',
  'ﾜ': 'ワ', 'ﾝ': 'ン', 'ﾞ': '゛', 'ﾟ': '゜',
}

const HALF_KANA_DAKUTEN: Record<string, string> = {
  'ｳ': 'ヴ', 'ｶ': 'ガ', 'ｷ': 'ギ', 'ｸ': 'グ', 'ｹ': 'ゲ', 'ｺ': 'ゴ',
  'ｻ': 'ザ', 'ｼ': 'ジ', 'ｽ': 'ズ', 'ｾ': 'ゼ', 'ｿ': 'ゾ',
  'ﾀ': 'ダ', 'ﾁ': 'ヂ', 'ﾂ': 'ヅ', 'ﾃ': 'デ', 'ﾄ': 'ド',
  'ﾊ': 'バ', 'ﾋ': 'ビ', 'ﾌ': 'ブ', 'ﾍ': 'ベ', 'ﾎ': 'ボ',
}

const HALF_KANA_HANDAKUTEN: Record<string, string> = {
  'ﾊ': 'パ', 'ﾋ': 'ピ', 'ﾌ': 'プ', 'ﾍ': 'ペ', 'ﾎ': 'ポ',
}

const FULL_TO_HALF_KANA: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const [half, full] of Object.entries(HALF_KANA_MAP)) map[full] = half
  for (const [half, full] of Object.entries(HALF_KANA_DAKUTEN)) map[full] = `${half}ﾞ`
  for (const [half, full] of Object.entries(HALF_KANA_HANDAKUTEN)) map[full] = `${half}ﾟ`
  return map
})()

function convertText(
  input: string,
  direction: ConvertDirection,
  opts: ConvertOptions,
): { output: string; changedCount: number } {
  let changedCount = 0
  const out: string[] = []
  const chars = Array.from(input)

  const cjkToAscii = new Map<string, string>()
  const asciiToCjk = new Map<string, string>()
  for (const [full, half] of CJK_PUNCT_PAIRS) {
    if (!cjkToAscii.has(full)) cjkToAscii.set(full, half)
    if (!asciiToCjk.has(half)) asciiToCjk.set(half, full)
  }

  let doubleQuoteOpen = true
  let singleQuoteOpen = true

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const cp = ch.codePointAt(0) ?? 0

    if (direction === 'to-half') {
      // Fullwidth space U+3000
      if (opts.spaces && cp === 0x3000) {
        out.push(' ')
        changedCount++
        continue
      }
      // Fullwidth digits ０-９ (U+FF10..U+FF19)
      if (opts.digits && cp >= 0xff10 && cp <= 0xff19) {
        out.push(String.fromCodePoint(cp - 0xfee0))
        changedCount++
        continue
      }
      // Fullwidth Latin letters Ａ-Ｚ / ａ-ｚ
      if (
        opts.letters &&
        ((cp >= 0xff21 && cp <= 0xff3a) || (cp >= 0xff41 && cp <= 0xff5a))
      ) {
        out.push(String.fromCodePoint(cp - 0xfee0))
        changedCount++
        continue
      }
      // Fullwidth ASCII symbols (remaining U+FF01..U+FF5E, excluding CJK punctuation)
      if (
        opts.symbols &&
        cp >= 0xff01 &&
        cp <= 0xff5e &&
        !(cp >= 0xff10 && cp <= 0xff19) &&
        !(cp >= 0xff21 && cp <= 0xff3a) &&
        !(cp >= 0xff41 && cp <= 0xff5a) &&
        !cjkToAscii.has(ch)
      ) {
        out.push(String.fromCodePoint(cp - 0xfee0))
        changedCount++
        continue
      }
      // CJK punctuation -> ASCII punctuation
      if (opts.cjkPunctuation && cjkToAscii.has(ch)) {
        out.push(cjkToAscii.get(ch)!)
        changedCount++
        continue
      }
      // Full-width Katakana -> Half-width Katakana
      if (opts.katakana && FULL_TO_HALF_KANA[ch]) {
        out.push(FULL_TO_HALF_KANA[ch])
        changedCount++
        continue
      }
      out.push(ch)
    } else {
      // Half-width -> Full-width
      if (opts.spaces && ch === ' ') {
        out.push('\u3000')
        changedCount++
        continue
      }
      if (opts.digits && cp >= 0x30 && cp <= 0x39) {
        out.push(String.fromCodePoint(cp + 0xfee0))
        changedCount++
        continue
      }
      if (
        opts.letters &&
        ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a))
      ) {
        out.push(String.fromCodePoint(cp + 0xfee0))
        changedCount++
        continue
      }
      if (opts.cjkPunctuation && ch === '"') {
        out.push(doubleQuoteOpen ? '「' : '」')
        doubleQuoteOpen = !doubleQuoteOpen
        changedCount++
        continue
      }
      if (opts.cjkPunctuation && ch === "'") {
        const prev = i > 0 ? chars[i - 1] : ''
        const next = i + 1 < chars.length ? chars[i + 1] : ''
        if (/[A-Za-z]/.test(prev) && /[A-Za-z]/.test(next)) {
          out.push(ch)
          continue
        }
        out.push(singleQuoteOpen ? '『' : '』')
        singleQuoteOpen = !singleQuoteOpen
        changedCount++
        continue
      }
      if (opts.cjkPunctuation && asciiToCjk.has(ch)) {
        out.push(asciiToCjk.get(ch)!)
        changedCount++
        continue
      }
      if (
        opts.symbols &&
        cp >= 0x21 &&
        cp <= 0x7e &&
        !(cp >= 0x30 && cp <= 0x39) &&
        !(cp >= 0x41 && cp <= 0x5a) &&
        !(cp >= 0x61 && cp <= 0x7a) &&
        !asciiToCjk.has(ch)
      ) {
        out.push(String.fromCodePoint(cp + 0xfee0))
        changedCount++
        continue
      }
      // Half-width Katakana (+ dakuten/handakuten) -> Full-width Katakana
      if (opts.katakana) {
        const next = chars[i + 1]
        if (next === 'ﾞ' && HALF_KANA_DAKUTEN[ch]) {
          out.push(HALF_KANA_DAKUTEN[ch])
          i++
          changedCount++
          continue
        }
        if (next === 'ﾟ' && HALF_KANA_HANDAKUTEN[ch]) {
          out.push(HALF_KANA_HANDAKUTEN[ch])
          i++
          changedCount++
          continue
        }
        if (HALF_KANA_MAP[ch]) {
          out.push(HALF_KANA_MAP[ch])
          changedCount++
          continue
        }
      }
      out.push(ch)
    }
  }

  return { output: out.join(''), changedCount }
}

interface Copy {
  eyebrow: string
  title: string
  toHalf: string
  toFull: string
  swap: string
  loadSample: string
  clear: string
  optionsTitle: string
  optDigits: string
  optLetters: string
  optSymbols: string
  optSpaces: string
  optCjkPunct: string
  optKatakana: string
  presetCleanCn: string
  presetJpKana: string
  inputLabel: string
  outputLabel: string
  statInput: string
  statOutput: string
  statChanged: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    eyebrow: 'F-16 · CJK & ASCII Width Normalization',
    title: 'Full-Width ↔ Half-Width Converter',
    toHalf: 'Full-Width → Half-Width',
    toFull: 'Half-Width → Full-Width',
    swap: 'Swap Output to Input',
    loadSample: 'Sample',
    clear: 'Clear',
    optionsTitle: 'Character Scope',
    optDigits: 'Digits (０–９ ↔ 0–9)',
    optLetters: 'Latin Letters (Ａ–Ｚ ↔ A–Z)',
    optSymbols: 'ASCII Symbols (！＠＃ ↔ !@#)',
    optSpaces: 'Spaces (U+3000 　 ↔ Space)',
    optCjkPunct: 'CJK Punctuation (，。；： ↔ ,.;:)',
    optKatakana: 'Japanese Katakana (アイウ ↔ ｱｲｳ)',
    presetCleanCn: 'Normalize Alphanumerics + Spaces',
    presetJpKana: 'Fix Half-Width Katakana → Full',
    inputLabel: 'Source Text',
    outputLabel: 'Converted Result',
    statInput: 'Input Chars',
    statOutput: 'Output Chars',
    statChanged: 'Converted',
  },
  'zh-CN': {
    eyebrow: 'F-16 · 全角半角字符规整',
    title: '全角 ↔ 半角标点与字符转换器',
    toHalf: '全角 → 半角',
    toFull: '半角 → 全角',
    swap: '结果回填到输入',
    loadSample: '示例',
    clear: '清空',
    optionsTitle: '转换字符范围',
    optDigits: '数字（０–９ ↔ 0–9）',
    optLetters: '英文字母（Ａ–Ｚ ↔ A–Z）',
    optSymbols: '常规符号（！＠＃ ↔ !@#）',
    optSpaces: '空格（全角空格 　 ↔ 半角空格）',
    optCjkPunct: '中文标点（，。；：“” ↔ ,.;:""）',
    optKatakana: '日文片假名（アイウ ↔ ｱｲｳ 含浊音合并）',
    presetCleanCn: '仅规整数字字母与空格',
    presetJpKana: '半角片假名转全角',
    inputLabel: '源文本',
    outputLabel: '转换结果',
    statInput: '输入字数',
    statOutput: '输出字数',
    statChanged: '已转换字符',
  },
  ja: {
    eyebrow: 'F-16 · 全角・半角テキスト正規化',
    title: '全角 ↔ 半角 文字・カナ変換',
    toHalf: '全角 → 半角',
    toFull: '半角 → 全角',
    swap: '出力を入力へ戻す',
    loadSample: 'サンプル',
    clear: 'クリア',
    optionsTitle: '変換対象',
    optDigits: '数字（０–９ ↔ 0–9）',
    optLetters: '英字（Ａ–Ｚ ↔ A–Z）',
    optSymbols: '記号（！＠＃ ↔ !@#）',
    optSpaces: 'スペース（全角　 ↔ 半角）',
    optCjkPunct: '句読点・括弧（，。；： ↔ ,.;:）',
    optKatakana: 'カタカナ（アイウ ↔ ｱｲｳ 濁点結合対応）',
    presetCleanCn: '英数字・スペースのみ半角化',
    presetJpKana: '半角カナのみ全角化',
    inputLabel: '入力テキスト',
    outputLabel: '変換結果',
    statInput: '入力文字数',
    statOutput: '出力文字数',
    statChanged: '変換箇所',
  },
}

export function FullwidthHalfwidthTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [direction, setDirection] = useState<ConvertDirection>('to-half')
  const [opts, setOpts] = useState<ConvertOptions>({
    digits: true,
    letters: true,
    symbols: true,
    spaces: true,
    cjkPunctuation: false,
    katakana: false,
  })

  const { output, changedCount } = useMemo(
    () => convertText(input, direction, opts),
    [input, direction, opts],
  )

  const toggleOpt = (key: keyof ConvertOptions) => {
    setOpts((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="pt-tab cursor-pointer px-3 py-1.5 text-xs"
              data-active={direction === 'to-half'}
              onClick={() => setDirection('to-half')}
            >
              {copy.toHalf}
            </button>
            <button
              type="button"
              className="pt-tab cursor-pointer px-3 py-1.5 text-xs"
              data-active={direction === 'to-full'}
              onClick={() => setDirection('to-full')}
            >
              {copy.toFull}
            </button>
          </div>
        }
      >
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDirection('to-half')
                  setOpts({
                    digits: true,
                    letters: true,
                    symbols: false,
                    spaces: true,
                    cjkPunctuation: false,
                    katakana: false,
                  })
                }}
              >
                {copy.presetCleanCn}
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDirection('to-full')
                  setOpts({
                    digits: false,
                    letters: false,
                    symbols: false,
                    spaces: false,
                    cjkPunctuation: false,
                    katakana: true,
                  })
                }}
              >
                {copy.presetJpKana}
              </ToolButton>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton variant="ghost" size="sm" onClick={() => setInput(SAMPLE_TEXT)}>
                {copy.loadSample}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInput(output)
                  setDirection((d) => (d === 'to-half' ? 'to-full' : 'to-half'))
                }}
                disabled={!output}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{copy.swap}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => setInput('')} disabled={!input}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            </div>
          </div>

          <div
            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="pt-label mb-2">{copy.optionsTitle}</div>
            <div className="grid grid-cols-1 gap-2 text-xs text-[var(--pt-ink-soft)] sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['digits', copy.optDigits],
                  ['letters', copy.optLetters],
                  ['symbols', copy.optSymbols],
                  ['spaces', copy.optSpaces],
                  ['cjkPunctuation', copy.optCjkPunct],
                  ['katakana', copy.optKatakana],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={opts[key]}
                    onChange={() => toggleOpt(key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={copy.inputLabel} className="lg:min-h-0">
              <ToolTextarea
                rows={8}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={SAMPLE_TEXT}
                className="pt-mono text-sm lg:flex-1 lg:min-h-[300px] lg:resize-none"
              />
            </ToolField>

            <ToolField
              label={copy.outputLabel}
              className="lg:min-h-0"
              actions={<CopyButton value={output} />}
            >
              <ToolTextarea
                rows={8}
                readOnly
                value={output}
                className="pt-mono text-sm lg:flex-1 lg:min-h-[300px] lg:resize-none"
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label={copy.statInput} value={Array.from(input).length} />
            <StatTile label={copy.statOutput} value={Array.from(output).length} />
            <StatTile label={copy.statChanged} value={changedCount} />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
