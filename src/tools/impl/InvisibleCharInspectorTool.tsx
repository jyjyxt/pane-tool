import { AlertTriangle, CheckCircle2, Eye, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type CharCategory = 'zero-width' | 'bidi' | 'whitespace' | 'control' | 'homoglyph'

interface SpecialCharInfo {
  short: string
  name: string
  category: CharCategory
  replacement?: string
}

const ZERO_WIDTH_MAP: Record<number, { short: string; name: string }> = {
  0x200b: { short: 'ZWSP', name: 'Zero Width Space' },
  0x200c: { short: 'ZWNJ', name: 'Zero Width Non-Joiner' },
  0x200d: { short: 'ZWJ', name: 'Zero Width Joiner' },
  0x2060: { short: 'WJ', name: 'Word Joiner' },
  0xfeff: { short: 'BOM', name: 'Byte Order Mark / ZWNBSP' },
  0x00ad: { short: 'SHY', name: 'Soft Hyphen' },
  0x034f: { short: 'CGJ', name: 'Combining Grapheme Joiner' },
  0x180e: { short: 'MVS', name: 'Mongolian Vowel Separator' },
  0x2061: { short: 'FA', name: 'Function Application' },
  0x2062: { short: 'IT', name: 'Invisible Times' },
  0x2063: { short: 'IS', name: 'Invisible Separator' },
  0x2064: { short: 'IP', name: 'Invisible Plus' },
  0xfe0e: { short: 'VS15', name: 'Variation Selector-15' },
  0xfe0f: { short: 'VS16', name: 'Variation Selector-16' },
}

const BIDI_MAP: Record<number, { short: string; name: string }> = {
  0x061c: { short: 'ALM', name: 'Arabic Letter Mark' },
  0x200e: { short: 'LRM', name: 'Left-to-Right Mark' },
  0x200f: { short: 'RLM', name: 'Right-to-Left Mark' },
  0x202a: { short: 'LRE', name: 'Left-to-Right Embedding' },
  0x202b: { short: 'RLE', name: 'Right-to-Left Embedding' },
  0x202c: { short: 'PDF', name: 'Pop Directional Formatting' },
  0x202d: { short: 'LRO', name: 'Left-to-Right Override' },
  0x202e: { short: 'RLO', name: 'Right-to-Left Override (Trojan Source)' },
  0x2066: { short: 'LRI', name: 'Left-to-Right Isolate' },
  0x2067: { short: 'RLI', name: 'Right-to-Left Isolate' },
  0x2068: { short: 'FSI', name: 'First Strong Isolate' },
  0x2069: { short: 'PDI', name: 'Pop Directional Isolate' },
}

const WHITESPACE_MAP: Record<number, { short: string; name: string }> = {
  0x00a0: { short: 'NBSP', name: 'No-Break Space' },
  0x1680: { short: 'OGSP', name: 'Ogham Space Mark' },
  0x2000: { short: 'NQSP', name: 'En Quad' },
  0x2001: { short: 'MQSP', name: 'Em Quad' },
  0x2002: { short: 'ENSP', name: 'En Space' },
  0x2003: { short: 'EMSP', name: 'Em Space' },
  0x2004: { short: '3/MSP', name: 'Three-Per-Em Space' },
  0x2005: { short: '4/MSP', name: 'Four-Per-Em Space' },
  0x2006: { short: '6/MSP', name: 'Six-Per-Em Space' },
  0x2007: { short: 'FSP', name: 'Figure Space' },
  0x2008: { short: 'PSP', name: 'Punctuation Space' },
  0x2009: { short: 'THSP', name: 'Thin Space' },
  0x200a: { short: 'HSP', name: 'Hair Space' },
  0x202f: { short: 'NNBSP', name: 'Narrow No-Break Space' },
  0x205f: { short: 'MMSP', name: 'Medium Mathematical Space' },
  0x3000: { short: 'IDSP', name: 'Ideographic Full-Width Space' },
}

// Common Cyrillic & Greek confusable homoglyphs that visually mimic Latin ASCII
const HOMOGLYPH_MAP: Record<number, { latin: string; script: string }> = {
  0x0410: { latin: 'A', script: 'Cyrillic' },
  0x0412: { latin: 'B', script: 'Cyrillic' },
  0x0421: { latin: 'C', script: 'Cyrillic' },
  0x0415: { latin: 'E', script: 'Cyrillic' },
  0x041d: { latin: 'H', script: 'Cyrillic' },
  0x0406: { latin: 'I', script: 'Cyrillic' },
  0x041a: { latin: 'K', script: 'Cyrillic' },
  0x041c: { latin: 'M', script: 'Cyrillic' },
  0x041e: { latin: 'O', script: 'Cyrillic' },
  0x0420: { latin: 'P', script: 'Cyrillic' },
  0x0422: { latin: 'T', script: 'Cyrillic' },
  0x0425: { latin: 'X', script: 'Cyrillic' },
  0x0430: { latin: 'a', script: 'Cyrillic' },
  0x0441: { latin: 'c', script: 'Cyrillic' },
  0x0435: { latin: 'e', script: 'Cyrillic' },
  0x0456: { latin: 'i', script: 'Cyrillic' },
  0x0458: { latin: 'j', script: 'Cyrillic' },
  0x043e: { latin: 'o', script: 'Cyrillic' },
  0x0440: { latin: 'p', script: 'Cyrillic' },
  0x0455: { latin: 's', script: 'Cyrillic' },
  0x0445: { latin: 'x', script: 'Cyrillic' },
  0x0443: { latin: 'y', script: 'Cyrillic' },
  0x0391: { latin: 'A', script: 'Greek' },
  0x0392: { latin: 'B', script: 'Greek' },
  0x0395: { latin: 'E', script: 'Greek' },
  0x0397: { latin: 'H', script: 'Greek' },
  0x0399: { latin: 'I', script: 'Greek' },
  0x039a: { latin: 'K', script: 'Greek' },
  0x039c: { latin: 'M', script: 'Greek' },
  0x039d: { latin: 'N', script: 'Greek' },
  0x039f: { latin: 'O', script: 'Greek' },
  0x03a1: { latin: 'P', script: 'Greek' },
  0x03a4: { latin: 'T', script: 'Greek' },
  0x03a7: { latin: 'X', script: 'Greek' },
  0x03bf: { latin: 'o', script: 'Greek' },
}

function classifyCodePoint(cp: number): SpecialCharInfo | null {
  if (ZERO_WIDTH_MAP[cp]) {
    return { ...ZERO_WIDTH_MAP[cp], category: 'zero-width', replacement: '' }
  }
  if (BIDI_MAP[cp]) {
    return { ...BIDI_MAP[cp], category: 'bidi', replacement: '' }
  }
  if (WHITESPACE_MAP[cp]) {
    return { ...WHITESPACE_MAP[cp], category: 'whitespace', replacement: ' ' }
  }
  if (HOMOGLYPH_MAP[cp]) {
    const h = HOMOGLYPH_MAP[cp]
    return {
      short: `${h.script.slice(0, 3).toUpperCase()}:${h.latin}`,
      name: `${h.script} lookalike for Latin "${h.latin}"`,
      category: 'homoglyph',
      replacement: h.latin,
    }
  }
  if (cp === 0x0d) {
    return { short: 'CR', name: 'Carriage Return (\\r)', category: 'control', replacement: '' }
  }
  if ((cp < 0x20 && cp !== 0x09 && cp !== 0x0a) || (cp >= 0x7f && cp <= 0x9f)) {
    return {
      short: `C0:${cp.toString(16).toUpperCase().padStart(2, '0')}`,
      name: 'ASCII / C1 Control Character',
      category: 'control',
      replacement: '',
    }
  }
  return null
}

function formatCodePoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

interface TokenChunk {
  kind: 'text' | 'special'
  raw: string
  cp?: number
  info?: SpecialCharInfo
  index: number
}

interface SummaryRow {
  cp: number
  codeHex: string
  short: string
  name: string
  category: CharCategory
  count: number
}

const SAMPLES: Array<{ id: string; label: string; text: string }> = [
  {
    id: 'mixed',
    label: 'Mixed Hidden & Spoof',
    text:
      '\uFEFFconst apiKey = "sk\u200B_live_9842\u200C";\r\n// Visit https://p\u0430ypal.com\u00A0(Cyrillic a + NBSP)\r\nif (accessLevel != "user\u202E \u2066// Check if admin\u2069 \u2066") {\n  allow();\n}',
  },
  {
    id: 'watermark',
    label: 'Zero-Width Watermark',
    text:
      'Thi\u200Bs te\u200Cxt cont\u200Dains in\u2060visible zero-width char\u00ADacters often left by copy-paste or watermarks.',
  },
  {
    id: 'homoglyph',
    label: 'Homoglyph Domain',
    text: 'https://\u0430pple.com/login  vs  https://g\u043e\u043egle.com  (mixed Cyrillic/Latin)',
  },
]

const CATEGORY_STYLE: Record<CharCategory, string> = {
  'zero-width': 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  bidi: 'border-rose-600 bg-rose-600/20 text-rose-700 dark:text-rose-300 font-bold',
  whitespace: 'border-sky-500/60 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  control: 'border-purple-500/60 bg-purple-500/15 text-purple-700 dark:text-purple-300',
  homoglyph: 'border-red-500/70 bg-red-500/15 text-red-700 dark:text-red-300 font-bold',
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    samples: string
    inputLabel: string
    visualTitle: string
    visualEyebrow: string
    cleanTitle: string
    cleanEyebrow: string
    tableTitle: string
    optZeroWidth: string
    optBidi: string
    optWhitespace: string
    optControl: string
    optHomoglyph: string
    applyCleaned: string
    statTotalFound: string
    statZeroWidth: string
    statBidi: string
    statHomoglyph: string
    securityAlert: string
    cleanStatus: string
    colCode: string
    colBadge: string
    colName: string
    colCategory: string
    colCount: string
    removedBadge: string
  }
> = {
  en: {
    eyebrow: 'Unicode Hygiene & Security',
    title: 'Invisible, Zero-Width & Homoglyph Inspector',
    samples: 'Test Payloads',
    inputLabel: 'Paste Text or Code to Inspect',
    visualEyebrow: 'X-Ray View',
    visualTitle: 'Highlighted Hidden & Confusable Characters',
    cleanEyebrow: 'Sanitized Output',
    cleanTitle: 'Cleaned Text',
    tableTitle: 'Detected Character Breakdown',
    optZeroWidth: 'Strip Zero-Width & BOM',
    optBidi: 'Strip BiDi Overrides (Trojan Source)',
    optWhitespace: 'Normalize Special Spaces → ASCII Space',
    optControl: 'Strip CR (\\r) & Control Chars',
    optHomoglyph: 'Replace Cyrillic/Greek Homoglyphs → Latin',
    applyCleaned: 'Replace Input with Cleaned',
    statTotalFound: 'Total Anomalies',
    statZeroWidth: 'Zero-Width / BOM',
    statBidi: 'BiDi Controls',
    statHomoglyph: 'Homoglyphs',
    securityAlert:
      'Security Warning: BiDi override or confusable homoglyph characters detected (potential Trojan Source or domain spoofing).',
    cleanStatus: 'Clean — no invisible, control, or homoglyph characters detected.',
    colCode: 'Code Point',
    colBadge: 'Token',
    colName: 'Unicode Name',
    colCategory: 'Category',
    colCount: 'Count',
    removedBadge: 'cleaned',
  },
  'zh-CN': {
    eyebrow: 'Unicode 文本净化与安全检测',
    title: '隐藏字符、零宽空格与同形字检测清除器',
    samples: '测试样例',
    inputLabel: '粘贴待检测的文本、代码或链接',
    visualEyebrow: '透视高亮视图',
    visualTitle: '隐藏字符与混淆字符可视化标记',
    cleanEyebrow: '一键净化输出',
    cleanTitle: '清洗后的纯净文本',
    tableTitle: '检出异常字符明细表',
    optZeroWidth: '清除零宽字符与 BOM (ZWSP/ZWJ/FEFF)',
    optBidi: '清除双向控制符 (防 Trojan Source 注入)',
    optWhitespace: '异常空白统一转为普通空格 (NBSP/全角空格)',
    optControl: '清除 CR (\\r) 与不可见控制字符',
    optHomoglyph: '将西里尔/希腊同形混淆字还原为拉丁字母',
    applyCleaned: '用净化结果覆盖输入框',
    statTotalFound: '检出异常总数',
    statZeroWidth: '零宽 / BOM',
    statBidi: 'BiDi 双向控制',
    statHomoglyph: '同形混淆字',
    securityAlert:
      '安全告警：检测到 BiDi 双向覆盖控制符或跨语种同形混淆字，可能存在代码视觉欺骗（Trojan Source）或钓鱼域名风险。',
    cleanStatus: '文本干净 — 未检测到任何零宽字符、控制符、异常空格或同形字。',
    colCode: '码位',
    colBadge: '标记',
    colName: '字符说明',
    colCategory: '分类',
    colCount: '出现次数',
    removedBadge: '处已处理',
  },
  ja: {
    eyebrow: 'Unicode サニタイズ & セキュリティ検査',
    title: '不可視文字・ゼロ幅スペース・ホモグリフ検査',
    samples: 'テストサンプル',
    inputLabel: '検査するテキスト・コードを入力',
    visualEyebrow: 'X-Ray プレビュー',
    visualTitle: '不可視・紛らわしい文字のハイライト',
    cleanEyebrow: 'クレンジング出力',
    cleanTitle: '浄化済みテキスト',
    tableTitle: '検出文字の一覧',
    optZeroWidth: 'ゼロ幅文字・BOM を削除',
    optBidi: 'BiDi 制御文字を削除 (Trojan Source 対策)',
    optWhitespace: '特殊空白（NBSP / 全角空白）を半角空白へ正規化',
    optControl: 'CR (\\r) と制御文字を削除',
    optHomoglyph: 'キリル/ギリシャ類似文字をラテン文字へ置換',
    applyCleaned: '浄化テキストを入力欄へ反映',
    statTotalFound: '検出合計',
    statZeroWidth: 'ゼロ幅 / BOM',
    statBidi: 'BiDi 制御',
    statHomoglyph: 'ホモグリフ',
    securityAlert:
      'セキュリティ警告: BiDi 上書き制御文字または紛らわしい同形文字を検出しました（Trojan Source・なりすまし注意）。',
    cleanStatus: 'クリーン — 不可視文字・制御文字・ホモグリフは見つかりませんでした。',
    colCode: 'コードポイント',
    colBadge: 'タグ',
    colName: 'Unicode 名',
    colCategory: 'カテゴリ',
    colCount: '回数',
    removedBadge: '件処理',
  },
}

export function InvisibleCharInspectorTool() {
  const c = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [stripZeroWidth, setStripZeroWidth] = useState(true)
  const [stripBidi, setStripBidi] = useState(true)
  const [normalizeSpaces, setNormalizeSpaces] = useState(true)
  const [stripControl, setStripControl] = useState(true)
  const [replaceHomoglyphs, setReplaceHomoglyphs] = useState(true)

  const analysis = useMemo(() => {
    const tokens: TokenChunk[] = []
    const counts = new Map<number, SummaryRow>()
    let zeroWidthCount = 0
    let bidiCount = 0
    let whitespaceCount = 0
    let controlCount = 0
    let homoglyphCount = 0
    let buffer = ''
    let idx = 0

    for (const ch of input) {
      const cp = ch.codePointAt(0) ?? 0
      const info = classifyCodePoint(cp)
      if (!info) {
        buffer += ch
      } else {
        if (buffer) {
          tokens.push({ kind: 'text', raw: buffer, index: idx++ })
          buffer = ''
        }
        tokens.push({ kind: 'special', raw: ch, cp, info, index: idx++ })
        if (info.category === 'zero-width') zeroWidthCount++
        else if (info.category === 'bidi') bidiCount++
        else if (info.category === 'whitespace') whitespaceCount++
        else if (info.category === 'control') controlCount++
        else if (info.category === 'homoglyph') homoglyphCount++

        const existing = counts.get(cp)
        if (existing) {
          existing.count++
        } else {
          counts.set(cp, {
            cp,
            codeHex: formatCodePoint(cp),
            short: info.short,
            name: info.name,
            category: info.category,
            count: 1,
          })
        }
      }
    }
    if (buffer) {
      tokens.push({ kind: 'text', raw: buffer, index: idx++ })
    }

    const total = zeroWidthCount + bidiCount + whitespaceCount + controlCount + homoglyphCount
    const summary = Array.from(counts.values()).sort((a, b) => b.count - a.count)

    return {
      tokens,
      summary,
      total,
      zeroWidthCount,
      bidiCount,
      whitespaceCount,
      controlCount,
      homoglyphCount,
    }
  }, [input])

  const { cleanedText, modifiedCount } = useMemo(() => {
    let out = ''
    let modified = 0
    for (const ch of input) {
      const cp = ch.codePointAt(0) ?? 0
      const info = classifyCodePoint(cp)
      if (!info) {
        out += ch
        continue
      }
      const shouldClean =
        (info.category === 'zero-width' && stripZeroWidth) ||
        (info.category === 'bidi' && stripBidi) ||
        (info.category === 'whitespace' && normalizeSpaces) ||
        (info.category === 'control' && stripControl) ||
        (info.category === 'homoglyph' && replaceHomoglyphs)
      if (shouldClean) {
        out += info.replacement ?? ''
        modified++
      } else {
        out += ch
      }
    }
    return { cleanedText: out, modifiedCount: modified }
  }, [input, stripZeroWidth, stripBidi, normalizeSpaces, stripControl, replaceHomoglyphs])

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {SAMPLES.map((s) => (
              <ToolButton
                key={s.id}
                size="sm"
                variant="secondary"
                onClick={() => setInput(s.text)}
              >
                {s.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <ToolField label={c.inputLabel}>
          <ToolTextarea
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLES[0].text}
            spellCheck={false}
            className="pt-mono text-xs leading-relaxed"
          />
        </ToolField>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.statTotalFound} value={analysis.total} />
          <StatTile label={c.statZeroWidth} value={analysis.zeroWidthCount} />
          <StatTile label={c.statBidi} value={analysis.bidiCount} />
          <StatTile label={c.statHomoglyph} value={analysis.homoglyphCount} />
        </div>

        {(analysis.bidiCount > 0 || analysis.homoglyphCount > 0) && (
          <div className="mt-3 flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3 text-xs font-medium text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{c.securityAlert}</span>
          </div>
        )}

        {input.length > 0 && analysis.total === 0 && (
          <div className="mt-3 flex items-center gap-2 border border-[var(--pt-success)] bg-[var(--pt-success)]/10 p-3 text-xs font-medium text-[var(--pt-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{c.cleanStatus}</span>
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        eyebrow={c.visualEyebrow}
        title={c.visualTitle}
        actions={
          <span className="inline-flex items-center gap-1 text-xs text-[var(--pt-ink-muted)]">
            <Eye className="h-3.5 w-3.5" />
            {analysis.total}
          </span>
        }
      >
        <div className="min-h-[60px] max-h-72 overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3.5 pt-mono text-xs leading-7 whitespace-pre-wrap break-all text-[var(--pt-ink)]">
          {analysis.tokens.map((tok) => {
            if (tok.kind === 'text') {
              return <span key={tok.index}>{tok.raw}</span>
            }
            const info = tok.info!
            const hex = formatCodePoint(tok.cp!)
            return (
              <span
                key={tok.index}
                title={`${hex} — ${info.name}`}
                className={`mx-0.5 inline-flex items-center rounded border px-1 py-0 text-[0.75rem] leading-5 ${CATEGORY_STYLE[info.category]}`}
              >
                {info.short}
                <span className="ml-1 opacity-75">{hex}</span>
              </span>
            )
          })}
        </div>

        {analysis.summary.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-3 font-semibold">{c.colCode}</th>
                  <th className="py-1.5 pr-3 font-semibold">{c.colBadge}</th>
                  <th className="py-1.5 pr-3 font-semibold">{c.colName}</th>
                  <th className="py-1.5 pr-3 font-semibold">{c.colCategory}</th>
                  <th className="py-1.5 text-right font-semibold">{c.colCount}</th>
                </tr>
              </thead>
              <tbody>
                {analysis.summary.map((row) => (
                  <tr key={row.cp} className="border-b border-[var(--pt-border)]/60">
                    <td className="py-1.5 pr-3 pt-mono font-bold text-[var(--pt-ink)]">
                      {row.codeHex}
                    </td>
                    <td className="py-1.5 pr-3">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 pt-mono text-[0.75rem] ${CATEGORY_STYLE[row.category]}`}
                      >
                        {row.short}
                      </span>
                    </td>
                    <td className="py-1.5 pr-3 text-[var(--pt-ink)]">{row.name}</td>
                    <td className="py-1.5 pr-3 pt-mono text-xs uppercase text-[var(--pt-ink-muted)]">
                      {row.category}
                    </td>
                    <td className="py-1.5 text-right pt-mono font-bold text-[var(--pt-ink)]">
                      {row.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        eyebrow={c.cleanEyebrow}
        title={c.cleanTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={modifiedCount > 0 ? 'accent' : 'neutral'}>
              {modifiedCount} {c.removedBadge}
            </ToolBadge>
            <ToolButton
              size="sm"
              variant="secondary"
              disabled={modifiedCount === 0}
              onClick={() => setInput(cleanedText)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.applyCleaned}
            </ToolButton>
            <CopyButton value={cleanedText} />
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap gap-4">
          <ToolToggle checked={stripZeroWidth} onChange={setStripZeroWidth} label={c.optZeroWidth} />
          <ToolToggle checked={stripBidi} onChange={setStripBidi} label={c.optBidi} />
          <ToolToggle checked={normalizeSpaces} onChange={setNormalizeSpaces} label={c.optWhitespace} />
          <ToolToggle checked={stripControl} onChange={setStripControl} label={c.optControl} />
          <ToolToggle checked={replaceHomoglyphs} onChange={setReplaceHomoglyphs} label={c.optHomoglyph} />
        </div>
        <CodeOutput value={cleanedText} copyable={false} className="max-h-64 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
