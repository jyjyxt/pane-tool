import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_A = `alice@example.com
bob@example.com
charlie@example.com
david@example.com
eve@example.com`

const SAMPLE_B = `bob@example.com
david@example.com
frank@example.com
grace@example.com`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    sampleBtn: string
    swapBtn: string
    clearBtn: string
    ignoreCase: string
    trimItems: string
    sortResult: string
    listA: string
    listB: string
    intersection: string
    onlyA: string
    onlyB: string
    union: string
    symDiff: string
    resultsEyebrow: string
    resultsTitle: string
  }
> = {
  en: {
    eyebrow: 'Set Comparator',
    title: 'List Intersection, Union & Difference',
    sampleBtn: 'Sample Lists',
    swapBtn: 'Swap A ↔ B',
    clearBtn: 'Clear',
    ignoreCase: 'Case-insensitive matching',
    trimItems: 'Trim whitespace',
    sortResult: 'Sort results alphabetically',
    listA: 'List A (One item per line)',
    listB: 'List B (One item per line)',
    intersection: 'Intersection (A ∩ B)',
    onlyA: 'Only in A (A \\ B)',
    onlyB: 'Only in B (B \\ A)',
    union: 'Union (A ∪ B)',
    symDiff: 'Symmetric Diff (A △ B)',
    resultsEyebrow: 'Set Results',
    resultsTitle: 'Computed Lists',
  },
  'zh-CN': {
    eyebrow: '集合比对',
    title: '列表交集 / 并集 / 差集对比器',
    sampleBtn: '加载示例',
    swapBtn: '互换 A ↔ B',
    clearBtn: '清空',
    ignoreCase: '忽略大小写比对',
    trimItems: '自动去除首尾空格',
    sortResult: '结果按字母排序',
    listA: '清单 A（每行一项）',
    listB: '清单 B（每行一项）',
    intersection: '交集 — 共同拥有 (A ∩ B)',
    onlyA: '仅 A 独有 (A \\ B)',
    onlyB: '仅 B 独有 (B \\ A)',
    union: '并集 — 合并去重 (A ∪ B)',
    symDiff: '对称差 — 各自独有 (A △ B)',
    resultsEyebrow: '运算结果',
    resultsTitle: '集合结果明细',
  },
  ja: {
    eyebrow: '集合比較',
    title: 'リスト積集合・和集合・差集合ツール',
    sampleBtn: 'サンプル',
    swapBtn: 'A ↔ B 入替',
    clearBtn: 'クリア',
    ignoreCase: '大文字・小文字を区別しない',
    trimItems: '前後の空白をトリム',
    sortResult: '結果を昇順ソート',
    listA: 'リスト A（1行1項目）',
    listB: 'リスト B（1行1項目）',
    intersection: '共通項目 (A ∩ B)',
    onlyA: 'A のみ (A \\ B)',
    onlyB: 'B のみ (B \\ A)',
    union: '和集合・重複統合 (A ∪ B)',
    symDiff: '対称差 (A △ B)',
    resultsEyebrow: '計算結果',
    resultsTitle: '集合リスト出力',
  },
}

export function ListSetOperationsTool() {
  const copy = useLocalizedCopy(COPY)
  const [listA, setListA] = useState('')
  const [listB, setListB] = useState('')
  const [ignoreCase, setIgnoreCase] = useState(true)
  const [trimItems, setTrimItems] = useState(true)
  const [sortResult, setSortResult] = useState(true)
  const [activeTab, setActiveTab] = useState<'intersection' | 'onlyA' | 'onlyB' | 'union' | 'symDiff'>('intersection')

  const sets = useMemo(() => {
    const parse = (raw: string) => {
      const map = new Map<string, string>()
      for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
        const cleaned = trimItems ? line.trim() : line
        if (!cleaned) continue
        const key = ignoreCase ? cleaned.toLowerCase() : cleaned
        if (!map.has(key)) map.set(key, cleaned)
      }
      return map
    }

    const mapA = parse(listA)
    const mapB = parse(listB)

    const intersection: string[] = []
    const onlyA: string[] = []
    const onlyB: string[] = []
    const unionMap = new Map<string, string>(mapA)

    for (const [k, v] of mapA) {
      if (mapB.has(k)) intersection.push(v)
      else onlyA.push(v)
    }
    for (const [k, v] of mapB) {
      if (!mapA.has(k)) onlyB.push(v)
      if (!unionMap.has(k)) unionMap.set(k, v)
    }

    const union = [...unionMap.values()]
    const symDiff = [...onlyA, ...onlyB]

    if (sortResult) {
      const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
      intersection.sort(cmp)
      onlyA.sort(cmp)
      onlyB.sort(cmp)
      union.sort(cmp)
      symDiff.sort(cmp)
    }

    return { intersection, onlyA, onlyB, union, symDiff }
  }, [listA, listB, ignoreCase, trimItems, sortResult])

  const activeItems = sets[activeTab]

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
              onClick={() => {
                setListA(SAMPLE_A)
                setListB(SAMPLE_B)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setListA(listB)
                setListB(listA)
              }}
            >
              {copy.swapBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setListA('')
                setListB('')
              }}
            >
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap gap-5">
          <ToolToggle checked={ignoreCase} onChange={setIgnoreCase} label={copy.ignoreCase} />
          <ToolToggle checked={trimItems} onChange={setTrimItems} label={copy.trimItems} />
          <ToolToggle checked={sortResult} onChange={setSortResult} label={copy.sortResult} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.listA}>
            <ToolTextarea
              rows={9}
              value={listA}
              onChange={(e) => setListA(e.target.value)}
              placeholder={SAMPLE_A}
            />
          </ToolField>
          <ToolField label={copy.listB}>
            <ToolTextarea
              rows={9}
              value={listB}
              onChange={(e) => setListB(e.target.value)}
              placeholder={SAMPLE_B}
            />
          </ToolField>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <StatTile label={copy.intersection} value={String(sets.intersection.length)} />
          <StatTile label={copy.onlyA} value={String(sets.onlyA.length)} />
          <StatTile label={copy.onlyB} value={String(sets.onlyB.length)} />
          <StatTile label={copy.union} value={String(sets.union.length)} />
          <StatTile label={copy.symDiff} value={String(sets.symDiff.length)} />
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.resultsEyebrow}
        title={copy.resultsTitle}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['intersection', `${copy.intersection} (${sets.intersection.length})`],
                ['onlyA', `${copy.onlyA} (${sets.onlyA.length})`],
                ['onlyB', `${copy.onlyB} (${sets.onlyB.length})`],
                ['union', `${copy.union} (${sets.union.length})`],
                ['symDiff', `${copy.symDiff} (${sets.symDiff.length})`],
              ] as const
            ).map(([key, label]) => (
              <ToolButton
                key={key}
                size="sm"
                variant={activeTab === key ? 'primary' : 'ghost'}
                onClick={() => setActiveTab(key)}
              >
                {label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <CodeOutput value={activeItems.join('\n')} className="min-h-[140px]" />
      </ToolPanel>
    </div>
  )
}
