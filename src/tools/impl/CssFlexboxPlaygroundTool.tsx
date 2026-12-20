import { Copy, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type FlexDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse'
type FlexWrap = 'nowrap' | 'wrap' | 'wrap-reverse'
type JustifyContent =
  | 'flex-start'
  | 'center'
  | 'flex-end'
  | 'space-between'
  | 'space-around'
  | 'space-evenly'
type AlignItems = 'stretch' | 'flex-start' | 'center' | 'flex-end' | 'baseline'
type AlignContent =
  | 'stretch'
  | 'flex-start'
  | 'center'
  | 'flex-end'
  | 'space-between'
  | 'space-around'
type AlignSelf = 'auto' | 'stretch' | 'flex-start' | 'center' | 'flex-end' | 'baseline'

interface FlexItemConfig {
  id: string
  label: string
  grow: number
  shrink: number
  basis: string
  order: number
  alignSelf: AlignSelf
  minWidth: number
  minHeight: number
}

interface ContainerConfig {
  direction: FlexDirection
  wrap: FlexWrap
  justify: JustifyContent
  alignItems: AlignItems
  alignContent: AlignContent
  gap: number
}

interface LayoutPreset {
  id: string
  label: Record<LocaleId, string>
  container: ContainerConfig
  items: Omit<FlexItemConfig, 'id'>[]
}

const ITEM_ACCENTS = [
  '#2563eb',
  '#0d9488',
  '#ea580c',
  '#7c3aed',
  '#db2777',
  '#ca8a04',
  '#0284c7',
  '#16a34a',
]

const PRESETS: LayoutPreset[] = [
  {
    id: 'navbar',
    label: { en: 'Navigation Bar', 'zh-CN': '顶部导航栏', ja: 'ナビバー' },
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justify: 'space-between',
      alignItems: 'center',
      alignContent: 'stretch',
      gap: 12,
    },
    items: [
      { label: 'Brand', grow: 0, shrink: 0, basis: 'auto', order: 0, alignSelf: 'auto', minWidth: 96, minHeight: 44 },
      { label: 'Links', grow: 1, shrink: 1, basis: 'auto', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 44 },
      { label: 'CTA', grow: 0, shrink: 0, basis: 'auto', order: 0, alignSelf: 'auto', minWidth: 88, minHeight: 44 },
    ],
  },
  {
    id: 'cards',
    label: { en: 'Responsive Wrap Cards', 'zh-CN': '响应式卡片折行', ja: '折り返しカード' },
    container: {
      direction: 'row',
      wrap: 'wrap',
      justify: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'flex-start',
      gap: 12,
    },
    items: [
      { label: 'Card 1', grow: 1, shrink: 1, basis: '160px', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 88 },
      { label: 'Card 2', grow: 1, shrink: 1, basis: '160px', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 88 },
      { label: 'Card 3', grow: 1, shrink: 1, basis: '160px', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 88 },
      { label: 'Card 4', grow: 1, shrink: 1, basis: '160px', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 88 },
    ],
  },
  {
    id: 'sidebar',
    label: { en: 'Sidebar + Fluid Main', 'zh-CN': '侧边栏 + 自适应主区', ja: 'サイドバー＋メイン' },
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justify: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'stretch',
      gap: 14,
    },
    items: [
      { label: 'Sidebar', grow: 0, shrink: 0, basis: '160px', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 160 },
      { label: 'Main Content', grow: 1, shrink: 1, basis: '0%', order: 0, alignSelf: 'auto', minWidth: 160, minHeight: 160 },
    ],
  },
  {
    id: 'center',
    label: { en: 'Perfect Center', 'zh-CN': '水平垂直居中', ja: '中央配置' },
    container: {
      direction: 'column',
      wrap: 'nowrap',
      justify: 'center',
      alignItems: 'center',
      alignContent: 'center',
      gap: 12,
    },
    items: [
      { label: 'Headline', grow: 0, shrink: 1, basis: 'auto', order: 0, alignSelf: 'auto', minWidth: 180, minHeight: 48 },
      { label: 'Action', grow: 0, shrink: 1, basis: 'auto', order: 0, alignSelf: 'auto', minWidth: 120, minHeight: 40 },
    ],
  },
  {
    id: 'equal',
    label: { en: '3 Equal Columns', 'zh-CN': '三栏等宽分布', ja: '3カラム均等' },
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justify: 'space-between',
      alignItems: 'stretch',
      alignContent: 'stretch',
      gap: 12,
    },
    items: [
      { label: 'Col A', grow: 1, shrink: 1, basis: '0%', order: 0, alignSelf: 'auto', minWidth: 72, minHeight: 120 },
      { label: 'Col B', grow: 1, shrink: 1, basis: '0%', order: 0, alignSelf: 'auto', minWidth: 72, minHeight: 120 },
      { label: 'Col C', grow: 1, shrink: 1, basis: '0%', order: 0, alignSelf: 'auto', minWidth: 72, minHeight: 120 },
    ],
  },
]

function buildTailwindContainer(c: ContainerConfig): string {
  const dirMap: Record<FlexDirection, string> = {
    row: 'flex-row',
    'row-reverse': 'flex-row-reverse',
    column: 'flex-col',
    'column-reverse': 'flex-col-reverse',
  }
  const wrapMap: Record<FlexWrap, string> = {
    nowrap: 'flex-nowrap',
    wrap: 'flex-wrap',
    'wrap-reverse': 'flex-wrap-reverse',
  }
  const justifyMap: Record<JustifyContent, string> = {
    'flex-start': 'justify-start',
    center: 'justify-center',
    'flex-end': 'justify-end',
    'space-between': 'justify-between',
    'space-around': 'justify-around',
    'space-evenly': 'justify-evenly',
  }
  const itemsMap: Record<AlignItems, string> = {
    stretch: 'items-stretch',
    'flex-start': 'items-start',
    center: 'items-center',
    'flex-end': 'items-end',
    baseline: 'items-baseline',
  }
  const contentMap: Record<AlignContent, string> = {
    stretch: 'content-stretch',
    'flex-start': 'content-start',
    center: 'content-center',
    'flex-end': 'content-end',
    'space-between': 'content-between',
    'space-around': 'content-around',
  }
  const parts = [
    'flex',
    dirMap[c.direction],
    wrapMap[c.wrap],
    justifyMap[c.justify],
    itemsMap[c.alignItems],
  ]
  if (c.wrap !== 'nowrap') parts.push(contentMap[c.alignContent])
  if (c.gap > 0) parts.push(`gap-[${c.gap}px]`)
  return parts.join(' ')
}

function buildCssCode(c: ContainerConfig, items: FlexItemConfig[]): string {
  const lines = [
    '.flex-container {',
    '  display: flex;',
    `  flex-direction: ${c.direction};`,
    `  flex-wrap: ${c.wrap};`,
    `  justify-content: ${c.justify};`,
    `  align-items: ${c.alignItems};`,
  ]
  if (c.wrap !== 'nowrap') {
    lines.push(`  align-content: ${c.alignContent};`)
  }
  if (c.gap > 0) {
    lines.push(`  gap: ${c.gap}px;`)
  }
  lines.push('}')

  items.forEach((item, idx) => {
    const overrides: string[] = []
    if (item.grow !== 0 || item.shrink !== 1 || item.basis !== 'auto') {
      overrides.push(`  flex: ${item.grow} ${item.shrink} ${item.basis || 'auto'};`)
    }
    if (item.order !== 0) {
      overrides.push(`  order: ${item.order};`)
    }
    if (item.alignSelf !== 'auto') {
      overrides.push(`  align-self: ${item.alignSelf};`)
    }
    if (overrides.length > 0) {
      lines.push('')
      lines.push(`.flex-item-${idx + 1} /* ${item.label} */ {`)
      lines.push(...overrides)
      lines.push('}')
    }
  })

  return lines.join('\n')
}

interface Copy {
  presetsLabel: string
  containerEyebrow: string
  containerTitle: string
  previewEyebrow: string
  previewTitle: string
  previewWidth: string
  clickHint: string
  addItem: string
  reset: string
  itemEyebrow: string
  itemTitle: string
  itemLabel: string
  duplicateItem: string
  removeItem: string
  cssEyebrow: string
  cssTitle: string
  tailwindLabel: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    presetsLabel: 'Layout Presets',
    containerEyebrow: 'FLEX CONTAINER',
    containerTitle: 'Parent Properties',
    previewEyebrow: 'INTERACTIVE STAGE',
    previewTitle: 'Live Flexbox Preview',
    previewWidth: 'Stage Width',
    clickHint: 'Click any flex item in the stage to edit its individual flex-grow, shrink, basis, order, or align-self.',
    addItem: 'Add Item',
    reset: 'Reset',
    itemEyebrow: 'SELECTED ITEM',
    itemTitle: 'Child Overrides',
    itemLabel: 'Label',
    duplicateItem: 'Duplicate',
    removeItem: 'Delete',
    cssEyebrow: 'GENERATED CODE',
    cssTitle: 'CSS & Tailwind Output',
    tailwindLabel: 'Tailwind Container Classes',
  },
  'zh-CN': {
    presetsLabel: '经典布局预设',
    containerEyebrow: '容器属性 (PARENT)',
    containerTitle: 'Flex 容器参数',
    previewEyebrow: '实时可视化舞台',
    previewTitle: 'Flexbox 实时预览',
    previewWidth: '容器宽度模拟',
    clickHint: '点击预览区中的任意子项，即可单独调节它的 flex-grow、flex-shrink、flex-basis、order 与 align-self。',
    addItem: '新增子项',
    reset: '重置',
    itemEyebrow: '选中子项 (CHILD)',
    itemTitle: '单项覆写属性',
    itemLabel: '子项名称',
    duplicateItem: '复制子项',
    removeItem: '删除',
    cssEyebrow: '生成代码',
    cssTitle: 'CSS 与 Tailwind 类名输出',
    tailwindLabel: 'Tailwind 容器类名',
  },
  ja: {
    presetsLabel: 'レイアウトプリセット',
    containerEyebrow: '親コンテナ (FLEX CONTAINER)',
    containerTitle: 'コンテナ設定',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: 'Flexbox インタラクティブ確認',
    previewWidth: 'コンテナ幅',
    clickHint: 'プレビュー内の各アイテムをクリックすると、個別の flex-grow / shrink / basis / order / align-self を調整できます。',
    addItem: 'アイテム追加',
    reset: 'リセット',
    itemEyebrow: '選択中アイテム (CHILD)',
    itemTitle: '子要素オーバーライド',
    itemLabel: 'ラベル',
    duplicateItem: '複製',
    removeItem: '削除',
    cssEyebrow: '生成コード',
    cssTitle: 'CSS & Tailwind 出力',
    tailwindLabel: 'Tailwind コンテナクラス',
  },
}

let nextItemUid = 100
function hydrateItems(raw: Omit<FlexItemConfig, 'id'>[]): FlexItemConfig[] {
  return raw.map((item) => ({ ...item, id: `fi-${++nextItemUid}` }))
}

export function CssFlexboxPlaygroundTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [container, setContainer] = useState<ContainerConfig>(PRESETS[1].container)
  const [items, setItems] = useState<FlexItemConfig[]>(() => hydrateItems(PRESETS[1].items))
  const [selectedId, setSelectedId] = useState<string>(() => items[0]?.id ?? '')
  const [stageWidthPct, setStageWidthPct] = useState<number>(100)

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  )

  const cssCode = useMemo(() => buildCssCode(container, items), [container, items])
  const tailwindClasses = useMemo(() => buildTailwindContainer(container), [container])

  const applyPreset = (preset: LayoutPreset) => {
    const next = hydrateItems(preset.items)
    setContainer({ ...preset.container })
    setItems(next)
    setSelectedId(next[0]?.id ?? '')
  }

  const updateSelected = (patch: Partial<FlexItemConfig>) => {
    if (!selectedItem) return
    setItems((prev) => prev.map((it) => (it.id === selectedItem.id ? { ...it, ...patch } : it)))
  }

  const addItem = () => {
    const id = `fi-${++nextItemUid}`
    const next: FlexItemConfig = {
      id,
      label: `Item ${items.length + 1}`,
      grow: 0,
      shrink: 1,
      basis: 'auto',
      order: 0,
      alignSelf: 'auto',
      minWidth: 96,
      minHeight: 68,
    }
    setItems((prev) => [...prev, next])
    setSelectedId(id)
  }

  const duplicateSelected = () => {
    if (!selectedItem) return
    const id = `fi-${++nextItemUid}`
    const clone: FlexItemConfig = {
      ...selectedItem,
      id,
      label: `${selectedItem.label} Copy`,
    }
    setItems((prev) => [...prev, clone])
    setSelectedId(id)
  }

  const removeSelected = () => {
    if (!selectedItem || items.length <= 1) return
    const next = items.filter((it) => it.id !== selectedItem.id)
    setItems(next)
    setSelectedId(next[0]?.id ?? '')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="pt-label">{copy.presetsLabel}:</span>
        {PRESETS.map((p) => (
          <ToolButton key={p.id} variant="secondary" size="sm" onClick={() => applyPreset(p)}>
            {p.label[locale]}
          </ToolButton>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.containerEyebrow}
          title={copy.containerTitle}
          className="lg:col-span-4"
          actions={
            <ToolButton variant="ghost" size="sm" onClick={() => applyPreset(PRESETS[1])}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.reset}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <ToolField label="flex-direction">
              <ToolSelect
                value={container.direction}
                onChange={(e) =>
                  setContainer((c) => ({ ...c, direction: e.target.value as FlexDirection }))
                }
              >
                {(['row', 'row-reverse', 'column', 'column-reverse'] as const).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label="flex-wrap">
              <ToolSelect
                value={container.wrap}
                onChange={(e) => setContainer((c) => ({ ...c, wrap: e.target.value as FlexWrap }))}
              >
                {(['nowrap', 'wrap', 'wrap-reverse'] as const).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label="justify-content">
              <ToolSelect
                value={container.justify}
                onChange={(e) =>
                  setContainer((c) => ({ ...c, justify: e.target.value as JustifyContent }))
                }
              >
                {(
                  [
                    'flex-start',
                    'center',
                    'flex-end',
                    'space-between',
                    'space-around',
                    'space-evenly',
                  ] as const
                ).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label="align-items">
              <ToolSelect
                value={container.alignItems}
                onChange={(e) =>
                  setContainer((c) => ({ ...c, alignItems: e.target.value as AlignItems }))
                }
              >
                {(['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] as const).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label="align-content">
              <ToolSelect
                value={container.alignContent}
                disabled={container.wrap === 'nowrap'}
                onChange={(e) =>
                  setContainer((c) => ({ ...c, alignContent: e.target.value as AlignContent }))
                }
              >
                {(
                  [
                    'stretch',
                    'flex-start',
                    'center',
                    'flex-end',
                    'space-between',
                    'space-around',
                  ] as const
                ).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label={`gap (${container.gap}px)`}>
              <input
                type="range"
                min={0}
                max={48}
                step={2}
                value={container.gap}
                onChange={(e) => setContainer((c) => ({ ...c, gap: Number(e.target.value) }))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.previewEyebrow}
          title={copy.previewTitle}
          className="lg:col-span-8"
          actions={
            <ToolButton variant="primary" size="sm" onClick={addItem} disabled={items.length >= 12}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addItem}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.clickHint}</p>
              <div className="flex items-center gap-2 text-xs">
                <span className="pt-label">
                  {copy.previewWidth}: {stageWidthPct}%
                </span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={5}
                  value={stageWidthPct}
                  onChange={(e) => setStageWidthPct(Number(e.target.value))}
                  className="w-28 accent-[var(--pt-accent)]"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <div
                style={{
                  width: `${stageWidthPct}%`,
                  minHeight: 260,
                  display: 'flex',
                  flexDirection: container.direction,
                  flexWrap: container.wrap,
                  justifyContent: container.justify,
                  alignItems: container.alignItems,
                  alignContent: container.alignContent,
                  gap: `${container.gap}px`,
                }}
                className="mx-auto border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3 transition-all"
              >
                {items.map((item, idx) => {
                  const isSel = selectedItem?.id === item.id
                  const accent = ITEM_ACCENTS[idx % ITEM_ACCENTS.length]
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      style={{
                        flexGrow: item.grow,
                        flexShrink: item.shrink,
                        flexBasis: item.basis || 'auto',
                        order: item.order,
                        alignSelf: item.alignSelf,
                        minWidth: item.minWidth,
                        minHeight: item.minHeight,
                        borderColor: isSel ? 'var(--pt-ink)' : accent,
                        backgroundColor: `${accent}18`,
                      }}
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1 border-2 px-3 py-2 text-center transition-transform ${
                        isSel ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : ''
                      }`}
                    >
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {idx + 1}. {item.label}
                      </span>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        flex: {item.grow} {item.shrink} {item.basis || 'auto'}
                        {item.order !== 0 ? ` · ord ${item.order}` : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {selectedItem && (
              <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="pt-label">{copy.itemEyebrow}</span>
                    <ToolBadge tone="accent">{selectedItem.label}</ToolBadge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={duplicateSelected}
                      disabled={items.length >= 12}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copy.duplicateItem}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={removeSelected}
                      disabled={items.length <= 1}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{copy.removeItem}</span>
                    </ToolButton>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  <ToolField label={copy.itemLabel}>
                    <ToolInput
                      value={selectedItem.label}
                      onChange={(e) => updateSelected({ label: e.target.value })}
                      className="text-xs"
                    />
                  </ToolField>
                  <ToolField label="flex-grow">
                    <ToolInput
                      type="number"
                      min={0}
                      max={10}
                      value={selectedItem.grow}
                      onChange={(e) => updateSelected({ grow: Math.max(0, Number(e.target.value)) })}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label="flex-shrink">
                    <ToolInput
                      type="number"
                      min={0}
                      max={10}
                      value={selectedItem.shrink}
                      onChange={(e) =>
                        updateSelected({ shrink: Math.max(0, Number(e.target.value)) })
                      }
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label="flex-basis">
                    <ToolInput
                      value={selectedItem.basis}
                      onChange={(e) => updateSelected({ basis: e.target.value })}
                      placeholder="auto / 0% / 160px"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label="order">
                    <ToolInput
                      type="number"
                      min={-10}
                      max={10}
                      value={selectedItem.order}
                      onChange={(e) => updateSelected({ order: Number(e.target.value) })}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label="align-self">
                    <ToolSelect
                      value={selectedItem.alignSelf}
                      onChange={(e) =>
                        updateSelected({ alignSelf: e.target.value as AlignSelf })
                      }
                      className="text-xs"
                    >
                      {(['auto', 'stretch', 'flex-start', 'center', 'flex-end', 'baseline'] as const).map(
                        (v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ),
                      )}
                    </ToolSelect>
                  </ToolField>
                </div>
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel eyebrow={copy.cssEyebrow} title={copy.cssTitle}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <div className="min-w-0">
              <div className="pt-label">{copy.tailwindLabel}</div>
              <code className="pt-mono text-xs text-[var(--pt-ink)]">{tailwindClasses}</code>
            </div>
            <CopyButton value={tailwindClasses} />
          </div>
          <CodeOutput value={cssCode} />
        </div>
      </ToolPanel>
    </div>
  )
}
