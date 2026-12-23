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

const SAMPLE_TEXT = 'ukiyoeBlockRegistration_toolCard'

const CASE_COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    textLabel: string
    textPlaceholder: string
    characters: string
    utf8Bytes: string
    words: string
    lines: string
    outputEyebrow: string
    outputTitle: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    inputEyebrow: 'Text Input',
    inputTitle: 'Source & Metrics',
    textLabel: 'Text to Transform',
    textPlaceholder: 'Enter any identifier or sentence…',
    characters: 'Characters',
    utf8Bytes: 'UTF-8 Bytes',
    words: 'Words',
    lines: 'Lines',
    outputEyebrow: 'Identifier Cases',
    outputTitle: 'Converted Formats',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    inputEyebrow: '文本输入',
    inputTitle: '源文本与统计',
    textLabel: '待转换文本',
    textPlaceholder: '输入任意标识符或句子…',
    characters: '字符数',
    utf8Bytes: 'UTF-8 字节',
    words: '词数',
    lines: '行数',
    outputEyebrow: '命名风格',
    outputTitle: '转换结果',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    inputEyebrow: 'テキスト入力',
    inputTitle: '入力テキストと統計',
    textLabel: '変換するテキスト',
    textPlaceholder: '識別子または文章を入力…',
    characters: '文字数',
    utf8Bytes: 'UTF-8 バイト',
    words: '単語数',
    lines: '行数',
    outputEyebrow: 'ケース形式',
    outputTitle: '変換結果',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

function tokenizeWords(input: string): string[] {
  return input
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-./]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function capitalize(w: string): string {
  return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''
}

export function CaseConverter() {
  const copy = useLocalizedCopy(CASE_COPY)
  const [text, setText] = useState('')

  const transforms = useMemo(() => {
    const words = tokenizeWords(text)
    const lower = words.map((w) => w.toLowerCase())
    return [
      {
        label: 'camelCase',
        value: lower.map((w, i) => (i === 0 ? w : capitalize(w))).join(''),
      },
      {
        label: 'PascalCase',
        value: lower.map(capitalize).join(''),
      },
      {
        label: 'snake_case',
        value: lower.join('_'),
      },
      {
        label: 'kebab-case',
        value: lower.join('-'),
      },
      {
        label: 'CONSTANT_CASE',
        value: lower.map((w) => w.toUpperCase()).join('_'),
      },
      {
        label: 'dot.case',
        value: lower.join('.'),
      },
      {
        label: 'Title Case',
        value: lower.map(capitalize).join(' '),
      },
      {
        label: 'UPPERCASE',
        value: text.toUpperCase(),
      },
    ]
  }, [text])

  const stats = useMemo(() => {
    const chars = text.length
    const bytes = new TextEncoder().encode(text).length
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    const lines = text ? text.split('\n').length : 0
    return { chars, bytes, words, lines }
  }, [text])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setText(SAMPLE_TEXT)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setText('')} disabled={!text}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <ToolField label={copy.textLabel}>
            <ToolTextarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={SAMPLE_TEXT}
            />
          </ToolField>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.characters} value={stats.chars} />
            <StatTile label={copy.utf8Bytes} value={stats.bytes} />
            <StatTile label={copy.words} value={stats.words} />
            <StatTile label={copy.lines} value={stats.lines} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.outputEyebrow} title={copy.outputTitle}>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {transforms.map((item) => (
            <div
              key={item.label}
              className="pt-row-card flex items-center justify-between gap-2 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="pt-label">{item.label}</div>
                <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  {item.value || '—'}
                </div>
              </div>
              <CopyButton value={item.value} />
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
