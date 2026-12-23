import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SPECIAL_NAMES: Record<number, string> = {
  0x0009: 'TAB',
  0x000a: 'LF (Line Feed)',
  0x000d: 'CR (Carriage Return)',
  0x0020: 'SPACE',
  0x00a0: 'NBSP (Non-Breaking Space)',
  0x200b: 'ZWSP (Zero-Width Space)',
  0x200c: 'ZWNJ (Zero-Width Non-Joiner)',
  0x200d: 'ZWJ (Zero-Width Joiner)',
  0x200e: 'LRM (Left-To-Right Mark)',
  0x200f: 'RLM (Right-To-Left Mark)',
  0x2028: 'LINE SEPARATOR',
  0x2029: 'PARAGRAPH SEPARATOR',
  0xfe0f: 'VS16 (Emoji Variation Selector)',
  0xfeff: 'BOM / ZWNBSP',
  0x3000: 'IDEOGRAPHIC SPACE (Full-width)',
}

const INVISIBLE_CPS = new Set([
  0x00a0, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2028, 0x2029, 0x202a, 0x202b, 0x202c, 0x202d,
  0x202e, 0x2060, 0xfeff, 0x00ad,
])

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    sampleBtn: string
    stripInvisible: string
    clearBtn: string
    inputLabel: string
    graphemes: string
    codePoints: string
    utf8Bytes: string
    utf16Units: string
    invisiblesFound: string
    tableEyebrow: string
    tableTitle: string
    colChar: string
    colCodePoint: string
    colUtf8: string
    colUtf16: string
    colEscape: string
    colNote: string
    utf8HexEyebrow: string
    utf8HexTitle: string
    jsEscapeTitle: string
    truncatedNote: (shown: number, total: number) => string
  }
> = {
  en: {
    eyebrow: 'Character Forensics',
    title: 'Unicode Code Point & UTF-8 Inspector',
    sampleBtn: 'Sample (Emoji + CJK + ZWSP)',
    stripInvisible: 'Strip Invisible Chars',
    clearBtn: 'Clear',
    inputLabel: 'Text to Inspect',
    graphemes: 'Graphemes',
    codePoints: 'Code Points',
    utf8Bytes: 'UTF-8 Bytes',
    utf16Units: 'UTF-16 Units',
    invisiblesFound: 'Invisible Chars',
    tableEyebrow: 'Breakdown',
    tableTitle: 'Per-Code-Point Details',
    colChar: 'Char',
    colCodePoint: 'Code Point',
    colUtf8: 'UTF-8 (Hex)',
    colUtf16: 'UTF-16 (Hex)',
    colEscape: 'JS Escape',
    colNote: 'Category / Note',
    utf8HexEyebrow: 'Byte Stream',
    utf8HexTitle: 'UTF-8 Hex Bytes',
    jsEscapeTitle: 'ASCII-Safe JS / JSON Escape',
    truncatedNote: (shown, total) => `Showing first ${shown} of ${total} code points.`,
  },
  'zh-CN': {
    eyebrow: '字符编码剖析',
    title: 'Unicode 码点与 UTF-8 字节剖析器',
    sampleBtn: '加载示例（含 Emoji / 零宽字符）',
    stripInvisible: '一键清除隐形/零宽字符',
    clearBtn: '清空',
    inputLabel: '待剖析文本',
    graphemes: '视觉字素数',
    codePoints: 'Unicode 码点数',
    utf8Bytes: 'UTF-8 字节数',
    utf16Units: 'UTF-16 码元 (JS length)',
    invisiblesFound: '隐藏/零宽字符',
    tableEyebrow: '逐字拆解',
    tableTitle: '码点与字节明细',
    colChar: '字符',
    colCodePoint: '码点',
    colUtf8: 'UTF-8 字节',
    colUtf16: 'UTF-16 码元',
    colEscape: 'JS 转义',
    colNote: '特征说明',
    utf8HexEyebrow: '字节流',
    utf8HexTitle: '完整 UTF-8 十六进制序列',
    jsEscapeTitle: 'ASCII 安全 JS / JSON 转义串',
    truncatedNote: (shown, total) => `仅展示前 ${shown} 个码点（共 ${total} 个）。`,
  },
  ja: {
    eyebrow: '文字コード解析',
    title: 'Unicode コードポイント・UTF-8 インスペクタ',
    sampleBtn: 'サンプル（絵文字・ZWSP含む）',
    stripInvisible: '不可視文字を除去',
    clearBtn: 'クリア',
    inputLabel: '解析するテキスト',
    graphemes: '書記素数',
    codePoints: 'コードポイント',
    utf8Bytes: 'UTF-8 バイト数',
    utf16Units: 'UTF-16 コード単位',
    invisiblesFound: '不可視文字',
    tableEyebrow: '詳細一覧',
    tableTitle: 'コードポイント別内訳',
    colChar: '文字',
    colCodePoint: 'コードポイント',
    colUtf8: 'UTF-8 (16進)',
    colUtf16: 'UTF-16 (16進)',
    colEscape: 'JS エスケープ',
    colNote: '備考',
    utf8HexEyebrow: 'バイト列',
    utf8HexTitle: 'UTF-8 16進バイト列',
    jsEscapeTitle: 'ASCII セーフ JS エスケープ',
    truncatedNote: (shown, total) => `先頭 ${shown} / ${total} コードポイントを表示中。`,
  },
}

function getBlockLabel(cp: number): string {
  if (SPECIAL_NAMES[cp]) return SPECIAL_NAMES[cp]
  if (cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f)) return 'Control Character'
  if (cp <= 0x7f) return 'Basic Latin (ASCII)'
  if (cp >= 0x3040 && cp <= 0x309f) return 'Hiragana'
  if (cp >= 0x30a0 && cp <= 0x30ff) return 'Katakana'
  if (cp >= 0x4e00 && cp <= 0x9fff) return 'CJK Unified Ideograph'
  if (cp >= 0xac00 && cp <= 0xd7af) return 'Hangul Syllable'
  if (cp >= 0x1f300 && cp <= 0x1faff) return 'Emoji / Pictograph'
  if (cp >= 0xff00 && cp <= 0xffef) return 'Fullwidth / Halfwidth Form'
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

const SAMPLE_UNICODE_TEXT = 'Hello\u200B世界 👋🏽\u00A0日本語'

export function UnicodeInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [text, setText] = useState('')

  const data = useMemo(() => {
    const encoder = new TextEncoder()
    const utf8All = encoder.encode(text)
    const points = Array.from(text)
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    const graphemeCount = Array.from(seg.segment(text)).length

    let invisibleCount = 0
    const rows = points.slice(0, 200).map((ch, idx) => {
      const cp = ch.codePointAt(0) ?? 0
      const isInvisible = INVISIBLE_CPS.has(cp) || cp < 0x20 || cp === 0x7f
      const utf8 = Array.from(encoder.encode(ch))
        .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
        .join(' ')
      const utf16Units: string[] = []
      for (let i = 0; i < ch.length; i++) {
        utf16Units.push(ch.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'))
      }
      const jsEscape =
        cp > 0xffff
          ? `\\u{${cp.toString(16).toUpperCase()}}`
          : `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`
      return {
        idx,
        ch,
        cp,
        cpHex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
        utf8,
        utf16: utf16Units.join(' '),
        jsEscape,
        isInvisible,
        note: getBlockLabel(cp),
      }
    })

    for (const ch of points) {
      const cp = ch.codePointAt(0) ?? 0
      if (INVISIBLE_CPS.has(cp)) invisibleCount++
    }

    const utf8HexAll = Array.from(utf8All)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join(' ')

    const asciiEscaped = points
      .map((ch) => {
        const cp = ch.codePointAt(0) ?? 0
        if (ch === '"') return '\\"'
        if (ch === '\\') return '\\\\'
        if (cp >= 0x20 && cp <= 0x7e) return ch
        if (cp > 0xffff) {
          const hi = ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')
          const lo = ch.charCodeAt(1).toString(16).toUpperCase().padStart(4, '0')
          return `\\u${hi}\\u${lo}`
        }
        return `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`
      })
      .join('')

    return {
      graphemeCount,
      codePointCount: points.length,
      utf8ByteCount: utf8All.length,
      utf16UnitCount: text.length,
      invisibleCount,
      rows,
      utf8HexAll,
      asciiEscaped,
    }
  }, [text])

  const handleStripInvisible = () => {
    setText((prev) =>
      Array.from(prev)
        .filter((ch) => !INVISIBLE_CPS.has(ch.codePointAt(0) ?? 0))
        .join(''),
    )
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
              variant="secondary"
              onClick={() => setText('Pane\u200BTool\uFEFF — 漢字 & かな 👨‍💻')}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="primary"
              onClick={handleStripInvisible}
              disabled={data.invisibleCount === 0}
            >
              {copy.stripInvisible}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setText('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <ToolField label={copy.inputLabel}>
          <ToolTextarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SAMPLE_UNICODE_TEXT}
          />
        </ToolField>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <StatTile label={copy.graphemes} value={String(data.graphemeCount)} />
          <StatTile label={copy.codePoints} value={String(data.codePointCount)} />
          <StatTile label={copy.utf8Bytes} value={String(data.utf8ByteCount)} />
          <StatTile label={copy.utf16Units} value={String(data.utf16UnitCount)} />
          <StatTile
            label={copy.invisiblesFound}
            value={String(data.invisibleCount)}
          />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.tableEyebrow} title={copy.tableTitle}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] pt-mono text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">{copy.colChar}</th>
                <th className="py-2 pr-3">{copy.colCodePoint}</th>
                <th className="py-2 pr-3">{copy.colUtf8}</th>
                <th className="py-2 pr-3">{copy.colUtf16}</th>
                <th className="py-2 pr-3">{copy.colEscape}</th>
                <th className="py-2">{copy.colNote}</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr
                  key={r.idx}
                  className={`border-b border-[var(--pt-border-subtle)] ${
                    r.isInvisible ? 'bg-amber-500/10' : ''
                  }`}
                >
                  <td className="py-1.5 pr-3 pt-mono text-[var(--pt-ink-muted)]">{r.idx}</td>
                  <td className="py-1.5 pr-3 text-base font-bold text-[var(--pt-ink)]">
                    {r.isInvisible ? (
                      <span className="pt-mono rounded bg-amber-500/20 px-1.5 py-0.5 text-[0.75rem] text-amber-700 dark:text-amber-300">
                        INV
                      </span>
                    ) : (
                      r.ch
                    )}
                  </td>
                  <td className="py-1.5 pr-3 pt-mono font-semibold text-[var(--pt-accent)]">
                    {r.cpHex}
                  </td>
                  <td className="py-1.5 pr-3 pt-mono">{r.utf8}</td>
                  <td className="py-1.5 pr-3 pt-mono">{r.utf16}</td>
                  <td className="py-1.5 pr-3 pt-mono">{r.jsEscape}</td>
                  <td className="py-1.5 text-[var(--pt-ink-muted)]">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.codePointCount > 200 && (
          <p className="mt-2 text-xs text-[var(--pt-ink-muted)]">
            {copy.truncatedNote(200, data.codePointCount)}
          </p>
        )}
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow={copy.utf8HexEyebrow} title={copy.utf8HexTitle}>
          <CodeOutput value={data.utf8HexAll} />
        </ToolPanel>
        <ToolPanel eyebrow="Escape" title={copy.jsEscapeTitle}>
          <CodeOutput value={data.asciiEscaped} />
        </ToolPanel>
      </div>
    </div>
  )
}
