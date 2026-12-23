import { ArrowLeftRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const NAMED_ENCODE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '\u00A0': '&nbsp;',
  '©': '&copy;',
  '®': '&reg;',
  '™': '&trade;',
  '€': '&euro;',
  '£': '&pound;',
  '¥': '&yen;',
  '¢': '&cent;',
  '§': '&sect;',
  '°': '&deg;',
  '±': '&plusmn;',
  '×': '&times;',
  '÷': '&divide;',
  '—': '&mdash;',
  '–': '&ndash;',
  '…': '&hellip;',
  '←': '&larr;',
  '→': '&rarr;',
  '↑': '&uarr;',
  '↓': '&darr;',
  '≤': '&le;',
  '≥': '&ge;',
  '≠': '&ne;',
  '∞': '&infin;',
}

const NAMED_DECODE_MAP: Record<string, string> = {
  ...Object.fromEntries(Object.entries(NAMED_ENCODE_MAP).map(([ch, ent]) => [ent, ch])),
  '&apos;': "'",
  '&laquo;': '«',
  '&raquo;': '»',
  '&bull;': '•',
  '&middot;': '·',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
}

const REFERENCE_ENTITIES: Array<{ char: string; named: string; dec: string; hex: string; desc: string }> = [
  { char: '&', named: '&amp;', dec: '&#38;', hex: '&#x26;', desc: 'Ampersand' },
  { char: '<', named: '&lt;', dec: '&#60;', hex: '&#x3C;', desc: 'Less-than' },
  { char: '>', named: '&gt;', dec: '&#62;', hex: '&#x3E;', desc: 'Greater-than' },
  { char: '"', named: '&quot;', dec: '&#34;', hex: '&#x22;', desc: 'Double quote' },
  { char: "'", named: '&apos;', dec: '&#39;', hex: '&#x27;', desc: 'Single quote' },
  { char: '\u00A0', named: '&nbsp;', dec: '&#160;', hex: '&#xA0;', desc: 'Non-breaking space' },
  { char: '©', named: '&copy;', dec: '&#169;', hex: '&#xA9;', desc: 'Copyright' },
  { char: '®', named: '&reg;', dec: '&#174;', hex: '&#xAE;', desc: 'Registered' },
  { char: '™', named: '&trade;', dec: '&#8482;', hex: '&#x2122;', desc: 'Trademark' },
  { char: '€', named: '&euro;', dec: '&#8364;', hex: '&#x20AC;', desc: 'Euro' },
  { char: '¥', named: '&yen;', dec: '&#165;', hex: '&#xA5;', desc: 'Yen / Yuan' },
  { char: '£', named: '&pound;', dec: '&#163;', hex: '&#xA3;', desc: 'Pound' },
  { char: '—', named: '&mdash;', dec: '&#8212;', hex: '&#x2014;', desc: 'Em dash' },
  { char: '–', named: '&ndash;', dec: '&#8211;', hex: '&#x2013;', desc: 'En dash' },
  { char: '…', named: '&hellip;', dec: '&#8230;', hex: '&#x2026;', desc: 'Ellipsis' },
  { char: '×', named: '&times;', dec: '&#215;', hex: '&#xD7;', desc: 'Multiplication' },
  { char: '÷', named: '&divide;', dec: '&#247;', hex: '&#xF7;', desc: 'Division' },
  { char: '±', named: '&plusmn;', dec: '&#177;', hex: '&#xB1;', desc: 'Plus-minus' },
  { char: '°', named: '&deg;', dec: '&#176;', hex: '&#xB0;', desc: 'Degree' },
  { char: '→', named: '&rarr;', dec: '&#8594;', hex: '&#x2192;', desc: 'Right arrow' },
  { char: '←', named: '&larr;', dec: '&#8592;', hex: '&#x2190;', desc: 'Left arrow' },
  { char: '≤', named: '&le;', dec: '&#8804;', hex: '&#x2264;', desc: 'Less or equal' },
  { char: '≥', named: '&ge;', dec: '&#8805;', hex: '&#x2265;', desc: 'Greater or equal' },
  { char: '≠', named: '&ne;', dec: '&#8800;', hex: '&#x2260;', desc: 'Not equal' },
]

const SAMPLE_HTML = '<div class="card">© 2026 PaneTool — "Local & Fast" → 100%</div>'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    encodeTab: string
    decodeTab: string
    swap: string
    sample: string
    clear: string
    formatLabel: string
    fmtNamed: string
    fmtMinimal: string
    fmtDec: string
    fmtHex: string
    inputLabel: string
    outputLabel: string
    refEyebrow: string
    refTitle: string
    filterPlaceholder: string
  }
> = {
  en: {
    eyebrow: 'HTML Codec',
    title: 'HTML Entities Encoder & Decoder',
    encodeTab: 'Encode',
    decodeTab: 'Decode',
    swap: 'Swap',
    sample: 'Sample',
    clear: 'Clear',
    formatLabel: 'Encoding Mode',
    fmtNamed: 'Named + Non-ASCII (Recommended)',
    fmtMinimal: 'HTML Syntax Minimal (& < > " \')',
    fmtDec: 'Numeric Decimal (&#169;)',
    fmtHex: 'Numeric Hex (&#xA9;)',
    inputLabel: 'Input',
    outputLabel: 'Output',
    refEyebrow: 'Quick Reference',
    refTitle: 'Common HTML Entities (Click to Insert)',
    filterPlaceholder: 'Filter entities by name or symbol…',
  },
  'zh-CN': {
    eyebrow: '网页实体编解码',
    title: 'HTML 实体字符编解码与速查',
    encodeTab: '编码',
    decodeTab: '解码',
    swap: '互换方向',
    sample: '示例',
    clear: '清空',
    formatLabel: '编码格式',
    fmtNamed: '命名实体 + 非 ASCII（推荐）',
    fmtMinimal: '仅转义 HTML 语法符 (& < > " \')',
    fmtDec: '十进制数字实体 (&#169;)',
    fmtHex: '十六进制数字实体 (&#xA9;)',
    inputLabel: '输入文本',
    outputLabel: '转换结果',
    refEyebrow: '速查表',
    refTitle: '常用 HTML 实体（点击插入）',
    filterPlaceholder: '按名称或符号筛选实体…',
  },
  ja: {
    eyebrow: 'HTML エンティティ',
    title: 'HTML 文字実体参照 エンコード / デコード',
    encodeTab: 'エンコード',
    decodeTab: 'デコード',
    swap: '入替',
    sample: 'サンプル',
    clear: 'クリア',
    formatLabel: 'エンコード形式',
    fmtNamed: '名前付き + 非ASCII（推奨）',
    fmtMinimal: 'HTML構文文字のみ (& < > " \')',
    fmtDec: '10進数値参照 (&#169;)',
    fmtHex: '16進数値参照 (&#xA9;)',
    inputLabel: '入力',
    outputLabel: '出力',
    refEyebrow: 'リファレンス',
    refTitle: 'よく使う HTML エンティティ（クリックで挿入）',
    filterPlaceholder: '名前や記号で絞り込み…',
  },
}

type EncodeFormat = 'named' | 'minimal' | 'dec' | 'hex'

function encodeHtml(str: string, format: EncodeFormat): string {
  let out = ''
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0
    if (format === 'minimal') {
      if (ch === '&' || ch === '<' || ch === '>' || ch === '"' || ch === "'") {
        out += NAMED_ENCODE_MAP[ch]
      } else {
        out += ch
      }
    } else if (format === 'named') {
      if (NAMED_ENCODE_MAP[ch]) out += NAMED_ENCODE_MAP[ch]
      else if (cp > 127) out += `&#${cp};`
      else out += ch
    } else if (format === 'dec') {
      if (cp > 127 || '&<>"\''.includes(ch)) out += `&#${cp};`
      else out += ch
    } else {
      if (cp > 127 || '&<>"\''.includes(ch)) out += `&#x${cp.toString(16).toUpperCase()};`
      else out += ch
    }
  }
  return out
}

const HTML5_NUMERIC_REPLACEMENTS: Record<number, number> = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
}

let htmlEntityDecoderEl: HTMLTextAreaElement | null = null

function decodeNumericCodePoint(cp: number): string {
  if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
    return '\uFFFD'
  }
  const mapped = HTML5_NUMERIC_REPLACEMENTS[cp]
  return String.fromCodePoint(mapped ?? cp)
}

function decodeNamedEntity(entity: string): string {
  if (typeof document !== 'undefined') {
    if (!htmlEntityDecoderEl) {
      htmlEntityDecoderEl = document.createElement('textarea')
    }
    htmlEntityDecoderEl.innerHTML = entity
    const decoded = htmlEntityDecoderEl.value
    if (decoded.length > 1 && decoded.endsWith(';')) {
      return entity
    }
    return decoded
  }
  return NAMED_DECODE_MAP[entity] ?? entity
}

function decodeHtml(str: string): string {
  return str.replace(
    /&(?:#[xX]([0-9a-fA-F]+)|#(\d+)|([a-zA-Z][a-zA-Z0-9]+));/g,
    (full, hex, dec, name) => {
      if (hex) {
        return decodeNumericCodePoint(Number.parseInt(hex, 16))
      }
      if (dec) {
        return decodeNumericCodePoint(Number.parseInt(dec, 10))
      }
      if (name) {
        return decodeNamedEntity(full)
      }
      return full
    },
  )
}

export function HtmlEntityTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [format, setFormat] = useState<EncodeFormat>('named')
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')

  useRelayedText('html-entity-codec', (text) => {
    if (/&(?:#\d+|#[xX][0-9a-fA-F]+|lt|gt|amp|quot|apos|nbsp|LT|GT|AMP|QUOT);/.test(text)) {
      setMode('decode')
    }
    setInput(text)
  })

  const output = useMemo(
    () => (mode === 'encode' ? encodeHtml(input, format) : decodeHtml(input)),
    [input, mode, format],
  )

  const filteredRefs = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return REFERENCE_ENTITIES
    return REFERENCE_ENTITIES.filter(
      (r) =>
        r.char.includes(q) ||
        r.named.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q),
    )
  }, [query])

  const handleSwap = () => {
    setInput(output)
    setMode((m) => (m === 'encode' ? 'decode' : 'encode'))
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={mode === 'encode' ? 'primary' : 'ghost'}
              onClick={() => setMode('encode')}
            >
              {copy.encodeTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mode === 'decode' ? 'primary' : 'ghost'}
              onClick={() => setMode('decode')}
            >
              {copy.decodeTab}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.swap}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() =>
                setInput(mode === 'encode' ? SAMPLE_HTML : encodeHtml(SAMPLE_HTML, format))
              }
            >
              {copy.sample}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clear}
            </ToolButton>
          </div>
        }
      >
        {mode === 'encode' && (
          <div className="mb-4 max-w-sm">
            <ToolField label={copy.formatLabel}>
              <ToolSelect
                value={format}
                onChange={(e) => setFormat(e.target.value as EncodeFormat)}
              >
                <option value="named">{copy.fmtNamed}</option>
                <option value="minimal">{copy.fmtMinimal}</option>
                <option value="dec">{copy.fmtDec}</option>
                <option value="hex">{copy.fmtHex}</option>
              </ToolSelect>
            </ToolField>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel}>
            <ToolTextarea
              rows={7}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={mode === 'encode' ? SAMPLE_HTML : encodeHtml(SAMPLE_HTML, format)}
            />
          </ToolField>
          <ToolField label={copy.outputLabel}>
            <CodeOutput value={output} className="min-h-[172px]" />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.refEyebrow}
        title={copy.refTitle}
        actions={
          <ToolInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.filterPlaceholder}
            className="w-52 py-1 text-xs"
          />
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filteredRefs.map((item) => (
            <button
              key={item.named}
              type="button"
              onClick={() =>
                setInput((prev) => prev + (mode === 'encode' ? item.char : item.named))
              }
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5 text-left transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-lg font-bold text-[var(--pt-ink)]">
                  {item.char === '\u00A0' ? 'NBSP' : item.char}
                </span>
                <span className="pt-mono text-[0.75rem] text-[var(--pt-accent)]">{item.named}</span>
              </div>
              <div className="pt-mono mt-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                {item.dec} · {item.hex}
              </div>
              <div className="mt-0.5 truncate text-[0.75rem] text-[var(--pt-ink-muted)]">
                {item.desc}
              </div>
            </button>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
