import { useMemo, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type PresetId = 'booth' | 'emails' | 'hexColors' | 'isoDates'

const SAMPLE_PATTERN = '([A-F])-(\\d{2})'
const SAMPLE_TEXT =
  'Booths A-01 (Hash), B-04 (Color #A83A26), C-01 (JSON), and F-02 (QR) open on 2026-12-04. Contact team@panetool.dev.'
const SAMPLE_REPLACEMENT = '[$1:$2]'

const PRESETS: ReadonlyArray<{ id: PresetId; pattern: string; flags: string }> = [
  { id: 'booth', pattern: '([A-F])-(\\d{2})', flags: 'g' },
  { id: 'emails', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi' },
  { id: 'hexColors', pattern: '#[0-9a-fA-F]{6}\\b', flags: 'g' },
  { id: 'isoDates', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g' },
]

function formatCaptureGroups(groups: Array<string | undefined>): string {
  return groups.map((g) => (g === undefined ? 'undefined' : JSON.stringify(g))).join(', ')
}

const REGEX_COPY: Record<
  LocaleId,
  {
    presets: Record<PresetId, string>
    invalidRegex: string
    patternEyebrow: string
    patternTitle: string
    patternLabel: string
    flagsLabel: string
    testStringLabel: string
    previewEyebrow: string
    previewTitle: string
    matchesCount: (count: number) => string
    replaceEyebrow: string
    replaceTitle: string
    replacementLabel: string
    inspectEyebrow: string
    inspectTitle: string
    atIndex: (index: number) => string
    groupsLabel: (groups: Array<string | undefined>) => string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    presets: {
      booth: 'Booth Codes',
      emails: 'Emails',
      hexColors: 'HEX Colors',
      isoDates: 'ISO Dates',
    },
    invalidRegex: 'Invalid regular expression',
    patternEyebrow: 'Pattern Engine',
    patternTitle: 'Regular Expression',
    patternLabel: 'Pattern',
    flagsLabel: 'Flags',
    testStringLabel: 'Test String',
    previewEyebrow: 'Live Preview',
    previewTitle: 'Highlighted Matches',
    matchesCount: (count) => `${count} ${count === 1 ? 'match' : 'matches'}`,
    replaceEyebrow: 'Substitution',
    replaceTitle: 'Replace Preview',
    replacementLabel: 'Replacement Template ($1, $2…)',
    inspectEyebrow: 'Inspect',
    inspectTitle: 'Match & Capture Groups',
    atIndex: (index) => `@ index ${index}`,
    groupsLabel: (groups) => `groups: [${formatCaptureGroups(groups)}]`,
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    presets: {
      booth: '摊位编号',
      emails: '电子邮箱',
      hexColors: 'HEX 颜色',
      isoDates: 'ISO 日期',
    },
    invalidRegex: '无效的正则表达式',
    patternEyebrow: '匹配引擎',
    patternTitle: '正则表达式',
    patternLabel: '表达式',
    flagsLabel: '标志位',
    testStringLabel: '测试文本',
    previewEyebrow: '实时预览',
    previewTitle: '高亮匹配项',
    matchesCount: (count) => `${count} 处匹配`,
    replaceEyebrow: '替换',
    replaceTitle: '替换预览',
    replacementLabel: '替换模板 ($1, $2…)',
    inspectEyebrow: '详情',
    inspectTitle: '匹配项与捕获组',
    atIndex: (index) => `索引 ${index}`,
    groupsLabel: (groups) => `捕获组：[${formatCaptureGroups(groups)}]`,
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    presets: {
      booth: 'ブース番号',
      emails: 'メールアドレス',
      hexColors: 'HEX カラー',
      isoDates: 'ISO 日付',
    },
    invalidRegex: '無効な正規表現です',
    patternEyebrow: 'パターンエンジン',
    patternTitle: '正規表現',
    patternLabel: 'パターン',
    flagsLabel: 'フラグ',
    testStringLabel: 'テスト文字列',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: 'マッチ結果のハイライト',
    matchesCount: (count) => `${count} 件マッチ`,
    replaceEyebrow: '置換',
    replaceTitle: '置換プレビュー',
    replacementLabel: '置換テンプレート ($1, $2…)',
    inspectEyebrow: '詳細',
    inspectTitle: 'マッチとキャプチャグループ',
    atIndex: (index) => `位置 ${index}`,
    groupsLabel: (groups) => `グループ: [${formatCaptureGroups(groups)}]`,
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

export function RegexTester() {
  const copy = useLocalizedCopy(REGEX_COPY)
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const [sample, setSample] = useState('')
  const [replacement, setReplacement] = useState('')

  useRelayedText('regex-tester', (text) => {
    const m = text.trim().match(/^\/(.+)\/([dgimsuvy]*)$/)
    if (m) {
      setPattern(m[1])
      setFlags(m[2])
    } else {
      setSample(text)
    }
  })

  const evaluation = useMemo(() => {
    if (!pattern) {
      return {
        error: null,
        matches: [] as Array<{ full: string; index: number; groups: Array<string | undefined> }>,
        segments: [{ text: sample, match: false }],
        replaced: sample,
      }
    }
    try {
      const safeFlags = flags.includes('g') ? flags : `${flags}g`
      const regex = new RegExp(pattern, safeFlags)
      const matches: Array<{ full: string; index: number; groups: Array<string | undefined> }> = []
      const segments: Array<{ text: string; match: boolean }> = []

      let lastIndex = 0
      let guard = 0
      let m: RegExpExecArray | null
      while ((m = regex.exec(sample)) !== null && guard < 500) {
        guard++
        const start = m.index
        const full = m[0]
        if (start > lastIndex) {
          segments.push({ text: sample.slice(lastIndex, start), match: false })
        }
        segments.push({ text: full, match: true })
        matches.push({ full, index: start, groups: m.slice(1) })
        lastIndex = start + full.length
        if (full.length === 0) {
          const isUnicode = regex.unicode || regex.flags.includes('v')
          const step =
            isUnicode && (sample.codePointAt(regex.lastIndex) ?? 0) > 0xffff ? 2 : 1
          regex.lastIndex += step
        }
        if (!flags.includes('g')) break
      }
      if (lastIndex < sample.length) {
        segments.push({ text: sample.slice(lastIndex), match: false })
      }
      const userRegex = new RegExp(pattern, flags)
      const replaced = sample.replace(userRegex, replacement)
      return { error: null, matches, segments, replaced }
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : copy.invalidRegex,
        matches: [],
        segments: [{ text: sample, match: false }],
        replaced: '',
      }
    }
  }, [pattern, flags, sample, replacement, copy.invalidRegex])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.patternEyebrow}
        title={copy.patternTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setPattern(SAMPLE_PATTERN)
                setFlags('g')
                setSample(SAMPLE_TEXT)
                setReplacement(SAMPLE_REPLACEMENT)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setPattern('')
                setSample('')
                setReplacement('')
              }}
              disabled={!pattern && !sample && !replacement}
            >
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
            <ToolField label={copy.patternLabel}>
              <ToolInput
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder={SAMPLE_PATTERN}
              />
            </ToolField>
            <ToolField label={copy.flagsLabel}>
              <ToolInput
                value={flags}
                onChange={(e) => setFlags(e.target.value)}
                placeholder="gim"
              />
            </ToolField>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPattern(p.pattern)
                  setFlags(p.flags)
                }}
                className="pt-chip px-2.5 py-1"
              >
                {copy.presets[p.id]}
              </button>
            ))}
          </div>

          {evaluation.error && (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">
              {evaluation.error}
            </p>
          )}

          <ToolField label={copy.testStringLabel}>
            <ToolTextarea
              rows={4}
              value={sample}
              onChange={(e) => setSample(e.target.value)}
              placeholder={SAMPLE_TEXT}
            />
          </ToolField>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={copy.previewEyebrow}
          title={copy.previewTitle}
          actions={
            <ToolBadge tone={evaluation.matches.length > 0 ? 'accent' : 'neutral'}>
              {copy.matchesCount(evaluation.matches.length)}
            </ToolBadge>
          }
        >
          <div className="pt-code-output min-h-[120px] p-3 pt-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
            {evaluation.segments.map((seg, i) =>
              seg.match ? (
                <mark
                  key={i}
                  className="bg-[var(--pt-accent)] px-0.5 text-[var(--pt-accent-ink)]"
                >
                  {seg.text || '∅'}
                </mark>
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )}
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={copy.replaceEyebrow} title={copy.replaceTitle}>
          <div className="space-y-3">
            <ToolField label={copy.replacementLabel}>
              <ToolInput
                value={replacement}
                onChange={(e) => setReplacement(e.target.value)}
                placeholder={SAMPLE_REPLACEMENT}
              />
            </ToolField>
            <div className="pt-code-output p-3 pt-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
              {evaluation.replaced}
            </div>
          </div>
        </ToolPanel>
      </div>

      {evaluation.matches.length > 0 && (
        <ToolPanel eyebrow={copy.inspectEyebrow} title={copy.inspectTitle}>
          <div className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
            {evaluation.matches.map((m, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3 py-2">
                <span className="font-bold text-[var(--pt-accent)]">#{i + 1}</span>
                <span className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-0.5 font-semibold">
                  {m.full}
                </span>
                <span className="text-[var(--pt-ink-muted)]">{copy.atIndex(m.index)}</span>
                {m.groups.length > 0 && (
                  <span className="text-[var(--pt-ink-soft)]">
                    {copy.groupsLabel(m.groups)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
