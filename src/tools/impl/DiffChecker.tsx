import { diffLines, diffWords } from 'diff'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'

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
  const [left, setLeft] = useState(ORIGINAL_SAMPLE)
  const [right, setRight] = useState(MODIFIED_SAMPLE)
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
      <ToolPanel eyebrow="Comparison" title="Original vs Modified">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-44">
              <ToolField label="Diff Mode">
                <ToolSelect
                  value={granularity}
                  onChange={(e) =>
                    setGranularity(e.target.value as 'lines' | 'words')
                  }
                >
                  <option value="lines">Line-by-line</option>
                  <option value="words">Inline words</option>
                </ToolSelect>
              </ToolField>
            </div>
            {granularity === 'lines' && (
              <div className="pt-4">
                <ToolToggle
                  checked={ignoreWhitespace}
                  onChange={setIgnoreWhitespace}
                  label="Ignore leading/trailing whitespace"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label="Original (A)">
              <ToolTextarea
                rows={8}
                value={left}
                onChange={(e) => setLeft(e.target.value)}
              />
            </ToolField>
            <ToolField label="Modified (B)">
              <ToolTextarea
                rows={8}
                value={right}
                onChange={(e) => setRight(e.target.value)}
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <StatTile label="Added" value={`+${stats.added}`} />
            <StatTile label="Removed" value={`-${stats.removed}`} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Unified Result" title="Highlighted Diff">
        <div
          className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs leading-relaxed"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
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
