import {
  Check,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type QuoteStyle = 'keep' | 'curly' | 'corner' | 'straight'

interface FixOptions {
  cjkLatinSpacing: boolean
  cjkPunctuation: boolean
  quoteStyle: QuoteStyle
  normalizeEllipsisDash: boolean
  fullwidthAlnumToHalf: boolean
  trimTrailingAndBlank: boolean
  preserveMarkdownCode: boolean
}

interface FixMetrics {
  spacingFixes: number
  quoteFixes: number
  punctFixes: number
  dashEllipsisFixes: number
  fullwidthFixes: number
  whitespaceFixes: number
}

const SAMPLE_TEXT = `在2026年,使用"PaneTool"处理Markdown文档和HTML页面非常方便!
这是一个测试:支持iOS18与macOS系统,兼容UTF-8编码,还支持 \`const x = "keep_code_untouched"\` 行内代码保护。
很多人写作时会写出"直引号",或者使用...三个点,以及--两个短横线,还有全角数字１２３４和全角字母ＡＢＣ。

访问 https://panetool.com/tools/smart-typography-fixer 获取更多信息(不会破坏URL里的标点与字符)!   

\`\`\`js
// 代码块内部不会被修改
const demo = "hello世界" + 123;
\`\`\`
`

const CJK = '\\u4e00-\\u9fff\\u3400-\\u4dbf\\u3040-\\u30ff\\uac00-\\ud7af'

function protectSegments(text: string): { masked: string; tokens: string[] } {
  const tokens: string[] = []
  const store = (m: string) => {
    const idx = tokens.length
    tokens.push(m)
    return `\uE000PTTOK${idx}\uE001`
  }

  let masked = text
  // Protect fenced code blocks
  masked = masked.replace(/```[\s\S]*?```/g, store)
  // Protect inline code
  masked = masked.replace(/`[^`\n]+`/g, store)
  // Protect URLs (ASCII URL chars only; keep trailing sentence punctuation outside token)
  masked = masked.replace(/https?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/g, (m) => {
    const trimmed = m.replace(/[.,!?;:]+$/, '')
    const trailing = m.slice(trimmed.length)
    return `${store(trimmed)}${trailing}`
  })
  return { masked, tokens }
}

function restoreSegments(text: string, tokens: string[]): string {
  return text.replace(/\uE000PTTOK(\d+)\uE001/g, (_, idxStr) => tokens[Number(idxStr)] ?? '')
}

function applyTypographyFixes(input: string, opts: FixOptions): { output: string; metrics: FixMetrics } {
  const metrics: FixMetrics = {
    spacingFixes: 0,
    quoteFixes: 0,
    punctFixes: 0,
    dashEllipsisFixes: 0,
    fullwidthFixes: 0,
    whitespaceFixes: 0,
  }

  if (!input) return { output: '', metrics }

  const { masked, tokens } = opts.preserveMarkdownCode
    ? protectSegments(input)
    : { masked: input, tokens: [] as string[] }

  let text = masked

  // 1. Fullwidth ASCII alphanumeric to halfwidth
  if (opts.fullwidthAlnumToHalf) {
    text = text.replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g, (ch) => {
      metrics.fullwidthFixes++
      return String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    })
  }

  // 2. Ellipsis & dashes
  if (opts.normalizeEllipsisDash) {
    text = text.replace(/\.{3,}/g, (m) => {
      metrics.dashEllipsisFixes++
      return m.length >= 3 ? '……' : m
    })
    text = text.replace(/(?<!-)-{2}(?!-)/g, () => {
      metrics.dashEllipsisFixes++
      return '——'
    })
  }

  // 3. CJK punctuation normalization (only when adjacent to CJK)
  if (opts.cjkPunctuation) {
    const cjkPunctRules: Array<[RegExp, string]> = [
      [new RegExp(`([${CJK}]),`, 'g'), '$1，'],
      [new RegExp(`([${CJK}])!`, 'g'), '$1！'],
      [new RegExp(`([${CJK}])\\?`, 'g'), '$1？'],
      [new RegExp(`([${CJK}]):`, 'g'), '$1：'],
      [new RegExp(`([${CJK}]);`, 'g'), '$1；'],
      [new RegExp(`([${CJK}])\\(([^()\n]*[${CJK}][^()\n]*)\\)`, 'g'), '$1（$2）'],
    ]
    for (const [rx, rep] of cjkPunctRules) {
      text = text.replace(rx, (...args) => {
        metrics.punctFixes++
        const full = args[0] as string
        return full.replace(rx, rep)
      })
    }
    // Remove extra space before CJK fullwidth punctuation
    text = text.replace(/ ([，。！？：；、）】》」』])/g, (_, p) => {
      metrics.punctFixes++
      return p
    })
  }

  // 4. Smart quotes conversion
  if (opts.quoteStyle !== 'keep') {
    const pairMap: Record<Exclude<QuoteStyle, 'keep'>, [string, string, string, string]> = {
      curly: ['“', '”', '‘', '’'],
      corner: ['「', '」', '『', '』'],
      straight: ['"', '"', "'", "'"],
    }
    const [openD, closeD, openS, closeS] = pairMap[opts.quoteStyle]

    // Normalize existing double quotes first
    let dOpen = true
    text = text.replace(/[“”「」"]/g, (ch) => {
      const target = dOpen ? openD : closeD
      dOpen = !dOpen
      if (ch !== target) metrics.quoteFixes++
      return target
    })

    // Normalize paired single quotes (avoid English contractions like don't)
    let sOpen = true
    text = text.replace(/[‘’『』']/g, (ch, offset: number, str: string) => {
      const prev = offset > 0 ? str[offset - 1] : ''
      const next = offset + 1 < str.length ? str[offset + 1] : ''
      if ((ch === "'" || ch === '’') && /[A-Za-z]/.test(prev) && /[A-Za-z]/.test(next)) {
        return ch
      }
      const target = sOpen ? openS : closeS
      sOpen = !sOpen
      if (ch !== target) metrics.quoteFixes++
      return target
    })
  }

  // 5. Pangu CJK-Latin/Digit spacing
  if (opts.cjkLatinSpacing) {
    const r1 = new RegExp(`([${CJK}])([A-Za-z0-9@#\\$%\\^&\\*\\+\\-=\\\\\\|])`, 'g')
    const r2 = new RegExp(`([A-Za-z0-9%])([${CJK}])`, 'g')
    const r3 = new RegExp(`([${CJK}])(\uE000PTTOK\\d+\uE001)`, 'g')
    const r4 = new RegExp(`(\uE000PTTOK\\d+\uE001)([${CJK}])`, 'g')

    for (const rx of [r1, r2, r3, r4]) {
      text = text.replace(rx, (_, a: string, b: string) => {
        metrics.spacingFixes++
        return `${a} ${b}`
      })
    }
  }

  // 6. Trailing spaces & excess blank lines
  if (opts.trimTrailingAndBlank) {
    text = text.replace(/[ \t]+$/gm, (m) => {
      metrics.whitespaceFixes += m.length
      return ''
    })
    text = text.replace(/\n{3,}/g, () => {
      metrics.whitespaceFixes++
      return '\n\n'
    })
  }

  const output = restoreSegments(text, tokens)
  return { output, metrics }
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    outputTitle: string
    optionsTitle: string
    sampleBtn: string
    clearBtn: string
    applyBtn: string
    quoteStyleLabel: string
    quoteKeep: string
    quoteCurly: string
    quoteCorner: string
    quoteStraight: string
    optSpacing: string
    optPunct: string
    optDash: string
    optFullwidth: string
    optWhitespace: string
    optPreserveCode: string
    statTotal: string
    statSpacing: string
    statQuotes: string
    statPunct: string
    placeholder: string
    diffBadge: string
    cleanBadge: string
  }
> = {
  en: {
    inputTitle: 'Raw Text / Markdown Input',
    outputTitle: 'Polished Output',
    optionsTitle: 'Typography & Punctuation Rules',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    applyBtn: 'Apply to Input',
    quoteStyleLabel: 'Quote Style',
    quoteKeep: 'Keep Original',
    quoteCurly: 'Curly Quotes (“ ” / ‘ ’)',
    quoteCorner: 'Corner Brackets (「 」 / 『 』)',
    quoteStraight: 'Straight ASCII (" " / \' \')',
    optSpacing: 'Add CJK ↔ Latin / digit spacing (Pangu)',
    optPunct: 'Fix half-width punctuation next to CJK',
    optDash: 'Normalize ... → …… and -- → ——',
    optFullwidth: 'Convert full-width digits & letters (１２３ → 123)',
    optWhitespace: 'Trim trailing spaces & collapse 3+ blank lines',
    optPreserveCode: 'Protect Markdown code blocks, inline code & URLs',
    statTotal: 'Total Fixes',
    statSpacing: 'CJK Spacing',
    statQuotes: 'Smart Quotes',
    statPunct: 'Punct / Width',
    placeholder: 'Paste Chinese/English/Japanese text or Markdown here...',
    diffBadge: 'Polished',
    cleanBadge: 'Already Clean',
  },
  'zh-CN': {
    inputTitle: '原始文本 / Markdown 输入',
    outputTitle: '规范化排版结果',
    optionsTitle: '排版清洗与标点规则',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    applyBtn: '回填至输入框',
    quoteStyleLabel: '引号规范风格',
    quoteKeep: '保持原样',
    quoteCurly: '中文弯引号（“ ” / ‘ ’）',
    quoteCorner: '直角引号（「 」 / 『 』）',
    quoteStraight: '英文直引号（" " / \' \'）',
    optSpacing: '中西文及数字之间自动加空格（盘古之白）',
    optPunct: '修复中文语境误用的半角标点（, ! ? : ;）',
    optDash: '规范省略号（... → ……）与破折号（-- → ——）',
    optFullwidth: '全角字母与数字转半角（１２３ → 123）',
    optWhitespace: '清理行尾空格与连续 3 行以上多余空行',
    optPreserveCode: '自动保护 Markdown 代码块、行内代码与 URL 链接',
    statTotal: '总修正处',
    statSpacing: '中西文空格',
    statQuotes: '引号转换',
    statPunct: '标点/全角',
    placeholder: '请粘贴需要规范排版的中英文文章、推文或 Markdown 文稿...',
    diffBadge: '已优化',
    cleanBadge: '排版已规范',
  },
  ja: {
    inputTitle: '元のテキスト / Markdown 入力',
    outputTitle: '整形後テキスト',
    optionsTitle: 'タイポグラフィ・約物ルール',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    applyBtn: '入力欄へ反映',
    quoteStyleLabel: '引用符スタイル',
    quoteKeep: '変更しない',
    quoteCurly: 'カーリークォート（“ ” / ‘ ’）',
    quoteCorner: '鉤括弧（「 」 / 『 』）',
    quoteStraight: 'ストレート引用符（" " / \' \'）',
    optSpacing: '和欧文・数字間にスペース挿入（盤古スペース）',
    optPunct: 'CJK 隣接の半角約物を全角へ補正',
    optDash: '三点リーダー（... → ……）とダッシュ（-- → ——）を正規化',
    optFullwidth: '全角英数字を半角へ変換（１２３ → 123）',
    optWhitespace: '行末空白と3行以上の連続空行を整理',
    optPreserveCode: 'Markdown コードブロック・インラインコード・URL を保護',
    statTotal: '総修正数',
    statSpacing: 'スペース挿入',
    statQuotes: '引用符変換',
    statPunct: '約物・全角',
    placeholder: '日本語・中国語・英語混在の文章や Markdown を貼り付けてください...',
    diffBadge: '最適化済み',
    cleanBadge: '修正なし',
  },
}

export function SmartTypographyFixerTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [opts, setOpts] = useState<FixOptions>({
    cjkLatinSpacing: true,
    cjkPunctuation: true,
    quoteStyle: 'corner',
    normalizeEllipsisDash: true,
    fullwidthAlnumToHalf: true,
    trimTrailingAndBlank: true,
    preserveMarkdownCode: true,
  })

  const { output, metrics } = useMemo(() => applyTypographyFixes(input, opts), [input, opts])

  const totalFixes =
    metrics.spacingFixes +
    metrics.quoteFixes +
    metrics.punctFixes +
    metrics.dashEllipsisFixes +
    metrics.fullwidthFixes +
    metrics.whitespaceFixes

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTotal} value={totalFixes} />
        <StatTile label={copy.statSpacing} value={metrics.spacingFixes} />
        <StatTile label={copy.statQuotes} value={metrics.quoteFixes} />
        <StatTile
          label={copy.statPunct}
          value={metrics.punctFixes + metrics.fullwidthFixes + metrics.dashEllipsisFixes}
        />
      </div>

      <ToolPanel title={copy.optionsTitle}>
        <div className="grid gap-4 md:grid-cols-3">
          <ToolField label={copy.quoteStyleLabel}>
            <ToolSelect
              value={opts.quoteStyle}
              onChange={(e) => setOpts((p) => ({ ...p, quoteStyle: e.target.value as QuoteStyle }))}
              className="w-full"
            >
              <option value="corner">{copy.quoteCorner}</option>
              <option value="curly">{copy.quoteCurly}</option>
              <option value="straight">{copy.quoteStraight}</option>
              <option value="keep">{copy.quoteKeep}</option>
            </ToolSelect>
          </ToolField>

          <div className="flex flex-col justify-center gap-2.5 md:col-span-2">
            <div className="flex flex-wrap gap-x-5 gap-y-2.5">
              <ToolToggle
                checked={opts.cjkLatinSpacing}
                onChange={(v) => setOpts((p) => ({ ...p, cjkLatinSpacing: v }))}
                label={copy.optSpacing}
              />
              <ToolToggle
                checked={opts.cjkPunctuation}
                onChange={(v) => setOpts((p) => ({ ...p, cjkPunctuation: v }))}
                label={copy.optPunct}
              />
              <ToolToggle
                checked={opts.normalizeEllipsisDash}
                onChange={(v) => setOpts((p) => ({ ...p, normalizeEllipsisDash: v }))}
                label={copy.optDash}
              />
              <ToolToggle
                checked={opts.fullwidthAlnumToHalf}
                onChange={(v) => setOpts((p) => ({ ...p, fullwidthAlnumToHalf: v }))}
                label={copy.optFullwidth}
              />
              <ToolToggle
                checked={opts.trimTrailingAndBlank}
                onChange={(v) => setOpts((p) => ({ ...p, trimTrailingAndBlank: v }))}
                label={copy.optWhitespace}
              />
              <ToolToggle
                checked={opts.preserveMarkdownCode}
                onChange={(v) => setOpts((p) => ({ ...p, preserveMarkdownCode: v }))}
                label={copy.optPreserveCode}
              />
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_TEXT)}>
                <Sparkles className="h-3.5 w-3.5" />
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={14}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLE_TEXT}
            className="w-full text-sm leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              {input.trim() && (
                <ToolBadge tone={totalFixes > 0 ? 'accent' : 'success'}>
                  <Check className="h-3 w-3" />
                  {totalFixes > 0 ? `${copy.diffBadge} (${totalFixes})` : copy.cleanBadge}
                </ToolBadge>
              )}
              <ToolButton
                size="sm"
                variant="ghost"
                disabled={!output || output === input}
                onClick={() => setInput(output)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {copy.applyBtn}
              </ToolButton>
              <CopyButton value={output} />
            </div>
          }
        >
          <CodeOutput
            value={output}
            placeholder={copy.placeholder}
            copyable={false}
            className="min-h-[310px] max-h-[420px] overflow-auto break-words font-sans text-sm leading-relaxed"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
