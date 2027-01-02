import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SortMode = 'none' | 'asc' | 'desc' | 'numeric' | 'length' | 'reverse'

const SAMPLE_LINES = `banana
apple
  cherry  
apple

date
fig
elderberry
Cherry
100
20
3`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    sampleBtn: string
    clearBtn: string
    dedupe: string
    ignoreCase: string
    trimLines: string
    removeBlank: string
    addNumbers: string
    sortLabel: string
    sortNone: string
    sortAsc: string
    sortDesc: string
    sortNumeric: string
    sortLength: string
    sortReverse: string
    filterLabel: string
    filterModeKeep: string
    filterModeDrop: string
    filterPlaceholder: string
    prefixLabel: string
    suffixLabel: string
    joinLabel: string
    inputLabel: string
    outputLabel: string
    inputLines: string
    outputLines: string
    removedLines: string
  }
> = {
  en: {
    eyebrow: 'Line Pipeline',
    title: 'Text Line Deduplicator, Sorter & Filter',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    dedupe: 'Remove duplicate lines',
    ignoreCase: 'Case-insensitive dedupe/filter',
    trimLines: 'Trim leading/trailing spaces',
    removeBlank: 'Remove empty lines',
    addNumbers: 'Prepend line numbers',
    sortLabel: 'Sort Order',
    sortNone: 'Keep Original Order',
    sortAsc: 'A → Z (Lexicographical)',
    sortDesc: 'Z → A (Descending)',
    sortNumeric: 'Numeric Ascending (1, 2, 10)',
    sortLength: 'Shortest → Longest',
    sortReverse: 'Reverse Line Order',
    filterLabel: 'Keyword Filter',
    filterModeKeep: 'Keep matching',
    filterModeDrop: 'Exclude matching',
    filterPlaceholder: 'Optional substring to filter…',
    prefixLabel: 'Line Prefix',
    suffixLabel: 'Line Suffix',
    joinLabel: 'Output Separator',
    inputLabel: 'Raw Lines Input',
    outputLabel: 'Processed Result',
    inputLines: 'Input Lines',
    outputLines: 'Output Lines',
    removedLines: 'Removed / Filtered',
  },
  'zh-CN': {
    eyebrow: '文本行批处理',
    title: '文本行去重、排序、过滤与加前后缀',
    sampleBtn: '示例',
    clearBtn: '清空',
    dedupe: '去除重复行',
    ignoreCase: '去重与筛选忽略大小写',
    trimLines: '去除每行首尾空格',
    removeBlank: '删除空白行',
    addNumbers: '添加行号前缀',
    sortLabel: '排序方式',
    sortNone: '保持原有顺序',
    sortAsc: '字典升序 (A → Z)',
    sortDesc: '字典降序 (Z → A)',
    sortNumeric: '自然数值升序 (3, 20, 100)',
    sortLength: '按行长度从短到长',
    sortReverse: '整篇行序倒置',
    filterLabel: '关键词过滤',
    filterModeKeep: '仅保留包含',
    filterModeDrop: '剔除包含',
    filterPlaceholder: '输入筛选关键词（可选）…',
    prefixLabel: '统一行前缀',
    suffixLabel: '统一行后缀',
    joinLabel: '输出连接符',
    inputLabel: '原始多行文本',
    outputLabel: '处理结果',
    inputLines: '原始行数',
    outputLines: '输出行数',
    removedLines: '已剔除行数',
  },
  ja: {
    eyebrow: '行テキスト処理',
    title: 'テキスト行 重複削除・並び替え・抽出',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    dedupe: '重複行を削除',
    ignoreCase: '大文字・小文字を区別しない',
    trimLines: '前後の空白をトリム',
    removeBlank: '空行を削除',
    addNumbers: '行番号を付与',
    sortLabel: '並び替え',
    sortNone: '元の順序を維持',
    sortAsc: '昇順 (A → Z)',
    sortDesc: '降順 (Z → A)',
    sortNumeric: '数値昇順 (3, 20, 100)',
    sortLength: '文字数順（短い順）',
    sortReverse: '行順を反転',
    filterLabel: 'キーワード絞り込み',
    filterModeKeep: '一致する行を残す',
    filterModeDrop: '一致する行を除外',
    filterPlaceholder: '絞り込みキーワード（任意）…',
    prefixLabel: '行頭プレフィックス',
    suffixLabel: '行末サフィックス',
    joinLabel: '結合区切り文字',
    inputLabel: '入力テキスト',
    outputLabel: '出力結果',
    inputLines: '入力行数',
    outputLines: '出力行数',
    removedLines: '削除・除外数',
  },
}

export function TextLineTools() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [dedupe, setDedupe] = useState(true)
  const [ignoreCase, setIgnoreCase] = useState(false)
  const [trimLines, setTrimLines] = useState(true)
  const [removeBlank, setRemoveBlank] = useState(true)
  const [addNumbers, setAddNumbers] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>('asc')
  const [filterText, setFilterText] = useState('')
  const [filterMode, setFilterMode] = useState<'keep' | 'drop'>('keep')
  const [prefix, setPrefix] = useState('')
  const [suffix, setSuffix] = useState('')
  const [joiner, setJoiner] = useState<'newline' | 'comma' | 'space'>('newline')

  const result = useMemo(() => {
    const rawLines = input ? input.replace(/\r\n/g, '\n').split('\n') : []
    let lines = [...rawLines]

    if (trimLines) lines = lines.map((l) => l.trim())
    if (removeBlank) lines = lines.filter((l) => l.trim().length > 0)

    if (filterText) {
      const needle = ignoreCase ? filterText.toLowerCase() : filterText
      lines = lines.filter((l) => {
        const hay = ignoreCase ? l.toLowerCase() : l
        const hit = hay.includes(needle)
        return filterMode === 'keep' ? hit : !hit
      })
    }

    if (dedupe) {
      const seen = new Set<string>()
      lines = lines.filter((l) => {
        const key = ignoreCase ? l.toLowerCase() : l
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    }

    if (sortMode === 'asc') {
      lines.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: ignoreCase ? 'base' : 'variant' }))
    } else if (sortMode === 'desc') {
      lines.sort((a, b) => b.localeCompare(a, undefined, { sensitivity: ignoreCase ? 'base' : 'variant' }))
    } else if (sortMode === 'numeric') {
      lines.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    } else if (sortMode === 'length') {
      lines.sort((a, b) => a.length - b.length || a.localeCompare(b))
    } else if (sortMode === 'reverse') {
      lines.reverse()
    }

    const formatted = lines.map((l, idx) => {
      const num = addNumbers ? `${idx + 1}. ` : ''
      return `${num}${prefix}${l}${suffix}`
    })

    const sep = joiner === 'comma' ? ', ' : joiner === 'space' ? ' ' : '\n'
    return {
      inputCount: rawLines.length,
      outputCount: formatted.length,
      removedCount: Math.max(0, rawLines.length - formatted.length),
      output: formatted.join(sep),
    }
  }, [input, dedupe, ignoreCase, trimLines, removeBlank, addNumbers, sortMode, filterText, filterMode, prefix, suffix, joiner])

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_LINES)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2.5">
          <ToolToggle checked={dedupe} onChange={setDedupe} label={copy.dedupe} />
          <ToolToggle checked={trimLines} onChange={setTrimLines} label={copy.trimLines} />
          <ToolToggle checked={removeBlank} onChange={setRemoveBlank} label={copy.removeBlank} />
          <ToolToggle checked={ignoreCase} onChange={setIgnoreCase} label={copy.ignoreCase} />
          <ToolToggle checked={addNumbers} onChange={setAddNumbers} label={copy.addNumbers} />
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <ToolField label={copy.sortLabel}>
            <ToolSelect value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)}>
              <option value="none">{copy.sortNone}</option>
              <option value="asc">{copy.sortAsc}</option>
              <option value="desc">{copy.sortDesc}</option>
              <option value="numeric">{copy.sortNumeric}</option>
              <option value="length">{copy.sortLength}</option>
              <option value="reverse">{copy.sortReverse}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.filterLabel} className="lg:col-span-2">
            <div className="flex gap-2">
              <ToolSelect
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as 'keep' | 'drop')}
                className="w-auto shrink-0 max-w-full"
              >
                <option value="keep">{copy.filterModeKeep}</option>
                <option value="drop">{copy.filterModeDrop}</option>
              </ToolSelect>
              <ToolInput
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={copy.filterPlaceholder}
                className="flex-1"
              />
            </div>
          </ToolField>

          <ToolField label={copy.prefixLabel}>
            <ToolInput value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="'" />
          </ToolField>

          <ToolField label={copy.suffixLabel}>
            <ToolInput value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="'," />
          </ToolField>
        </div>

        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div className="grid flex-1 grid-cols-3 gap-3">
            <StatTile label={copy.inputLines} value={String(result.inputCount)} />
            <StatTile label={copy.outputLines} value={String(result.outputCount)} />
            <StatTile label={copy.removedLines} value={String(result.removedCount)} />
          </div>
          <ToolField label={copy.joinLabel} className="w-44">
            <ToolSelect
              value={joiner}
              onChange={(e) => setJoiner(e.target.value as 'newline' | 'comma' | 'space')}
            >
              <option value="newline">New Line (\n)</option>
              <option value="comma">Comma (, )</option>
              <option value="space">Space ( )</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel} className="lg:min-h-0">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_LINES}
              className="lg:flex-1 lg:min-h-[300px] lg:resize-none"
            />
          </ToolField>
          <ToolField label={copy.outputLabel} className="lg:min-h-0">
            <CodeOutput
              value={result.output}
              className="min-h-[260px] overflow-y-auto lg:flex-1 lg:min-h-[300px] lg:max-h-[calc(100svh-26rem)]"
            />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
