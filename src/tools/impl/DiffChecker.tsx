import { diffLines, diffWords } from 'diff'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const DIFF_COPY: Record<
  LocaleId,
  {
    comparisonEyebrow: string
    comparisonTitle: string
    diffMode: string
    modeLines: string
    modeWords: string
    ignoreWhitespace: string
    originalLabel: string
    modifiedLabel: string
    added: string
    removed: string
    resultEyebrow: string
    resultTitle: string
    sample: string
    clear: string
  }
> = {
  en: {
    comparisonEyebrow: 'Comparison',
    comparisonTitle: 'Original vs Modified',
    diffMode: 'Diff Mode',
    modeLines: 'Line-by-line',
    modeWords: 'Inline words',
    ignoreWhitespace: 'Ignore leading/trailing whitespace',
    originalLabel: 'Original (A)',
    modifiedLabel: 'Modified (B)',
    added: 'Added',
    removed: 'Removed',
    resultEyebrow: 'Unified Result',
    resultTitle: 'Highlighted Diff',
    sample: 'Sample',
    clear: 'Clear',
  },
  'zh-CN': {
    comparisonEyebrow: '对比',
    comparisonTitle: '原始文本与修改后文本',
    diffMode: '对比模式',
    modeLines: '逐行对比',
    modeWords: '行内词级',
    ignoreWhitespace: '忽略行首尾空白',
    originalLabel: '原始文本 (A)',
    modifiedLabel: '修改后文本 (B)',
    added: '新增',
    removed: '删除',
    resultEyebrow: '合并结果',
    resultTitle: '高亮差异',
    sample: '示例',
    clear: '清空',
  },
  ja: {
    comparisonEyebrow: '比較',
    comparisonTitle: '変更前と変更後',
    diffMode: '差分モード',
    modeLines: '行単位',
    modeWords: '単語単位（インライン）',
    ignoreWhitespace: '前後の空白を無視',
    originalLabel: '変更前 (A)',
    modifiedLabel: '変更後 (B)',
    added: '追加',
    removed: '削除',
    resultEyebrow: '統合結果',
    resultTitle: 'ハイライト差分',
    sample: 'サンプル',
    clear: 'クリア',
  },
}

const ORIGINAL_SAMPLE = `theme: ukiyoe
paper: kozo-washi
accent: vermilion
tools:
  - hash-generator
  - base64-codec
  - json-formatter`

const MODIFIED_SAMPLE = `theme: doujin
paper: newsprint-pulp
accent: crimson
pen: ballpoint-blue
tools:
  - hash-generator
  - base64-codec
  - json-formatter
  - cron-explainer`

export function DiffChecker() {
  const copy = useLocalizedCopy(DIFF_COPY)
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [granularity, setGranularity] = useState<'lines' | 'words'>('lines')
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false)

  const parts = useMemo(() => {
    return granularity === 'lines'
      ? diffLines(left, right, { ignoreWhitespace })
      : diffWords(left, right, { ignoreCase: false })
  }, [left, right, granularity, ignoreWhitespace])

  const stats = useMemo(() => {
    let added = 0
    let removed = 0
    for (const p of parts) {
      const count = p.count ?? 1
      if (p.added) added += count
      if (p.removed) removed += count
    }
    return { added, removed }
  }, [parts])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.comparisonEyebrow}
        title={copy.comparisonTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setLeft(ORIGINAL_SAMPLE)
                setRight(MODIFIED_SAMPLE)
              }}
            >
              {copy.sample}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setLeft('')
                setRight('')
              }}
            >
              {copy.clear}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-44">
              <ToolField label={copy.diffMode}>
                <ToolSelect
                  value={granularity}
                  onChange={(e) =>
                    setGranularity(e.target.value as 'lines' | 'words')
                  }
                >
                  <option value="lines">{copy.modeLines}</option>
                  <option value="words">{copy.modeWords}</option>
                </ToolSelect>
              </ToolField>
            </div>
            {granularity === 'lines' && (
              <div className="pt-4">
                <ToolToggle
                  checked={ignoreWhitespace}
                  onChange={setIgnoreWhitespace}
                  label={copy.ignoreWhitespace}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={copy.originalLabel}>
              <ToolTextarea
                rows={8}
                value={left}
                onChange={(e) => setLeft(e.target.value)}
                placeholder={ORIGINAL_SAMPLE}
              />
            </ToolField>
            <ToolField label={copy.modifiedLabel}>
              <ToolTextarea
                rows={8}
                value={right}
                onChange={(e) => setRight(e.target.value)}
                placeholder={MODIFIED_SAMPLE}
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <StatTile label={copy.added} value={`+${stats.added}`} />
            <StatTile label={copy.removed} value={`-${stats.removed}`} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.resultEyebrow} title={copy.resultTitle}>
        <div className="pt-code-output overflow-x-auto p-3 pt-mono text-xs leading-relaxed">
          {granularity === 'lines' ? (
            <div className="space-y-0.5">
              {parts.map((part, idx) =>
                part.value
                  .replace(/\n$/, '')
                  .split('\n')
                  .map((line, lIdx) => (
                    <div
                      key={`${idx}-${lIdx}`}
                      className={`whitespace-pre px-2 py-0.5 ${
                        part.added
                          ? 'bg-[var(--pt-diff-add-bg)] text-[var(--pt-diff-add-ink)]'
                          : part.removed
                            ? 'bg-[var(--pt-diff-del-bg)] text-[var(--pt-diff-del-ink)] line-through'
                            : 'text-[var(--pt-ink)]'
                      }`}
                    >
                      <span className="mr-2 inline-block w-3 select-none font-bold opacity-70">
                        {part.added ? '+' : part.removed ? '-' : ' '}
                      </span>
                      {line}
                    </div>
                  )),
              )}
            </div>
          ) : (
            <div className="whitespace-pre-wrap">
              {parts.map((part, idx) => (
                <span
                  key={idx}
                  className={
                    part.added
                      ? 'bg-[var(--pt-diff-add-bg)] font-semibold text-[var(--pt-diff-add-ink)]'
                      : part.removed
                        ? 'bg-[var(--pt-diff-del-bg)] text-[var(--pt-diff-del-ink)] line-through'
                        : ''
                  }
                >
                  {part.value}
                </span>
              ))}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
