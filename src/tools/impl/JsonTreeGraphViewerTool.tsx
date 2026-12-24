import {
  ChevronDown,
  ChevronRight,
  Download,
  GitFork,
  ListTree,
  Search,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ViewMode = 'graph' | 'tree'

interface GraphNode {
  id: string
  path: string
  title: string
  kind: 'object' | 'array' | 'primitive'
  entries: Array<{ key: string; raw: unknown; type: string }>
  children: Array<{ edgeLabel: string; node: GraphNode }>
  raw: unknown
  // Layout coordinates
  x: number
  y: number
  w: number
  h: number
}

const SAMPLES: Array<{ id: string; label: Record<LocaleId, string>; json: string }> = [
  {
    id: 'api',
    label: { en: 'API Response', 'zh-CN': 'API 响应示例', ja: 'API レスポンス' },
    json: JSON.stringify(
      {
        status: 'ok',
        requestId: 'req_98f2a1',
        user: {
          id: 1042,
          name: 'Lin Mei',
          role: 'admin',
          verified: true,
          preferences: {
            theme: 'eink',
            locale: 'zh-CN',
            notifications: { email: true, push: false },
          },
        },
        projects: [
          { name: 'PaneTool', stars: 4820, active: true },
          { name: 'LocalPDF', stars: 1930, active: true },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'order',
    label: { en: 'E-Commerce Order', 'zh-CN': '电商订单结构', ja: 'EC 注文データ' },
    json: JSON.stringify(
      {
        orderId: 'ORD-2026-8831',
        currency: 'USD',
        paid: true,
        customer: { name: 'Kenji Sato', tier: 'gold' },
        shipping: { city: 'Tokyo', express: true, fee: 8.5 },
        items: [
          { sku: 'KB-75', title: 'Mechanical Keyboard', qty: 1, price: 129 },
          { sku: 'MP-XL', title: 'Desk Mat', qty: 2, price: 24 },
        ],
      },
      null,
      2,
    ),
  },
]

const MAX_GRAPH_NODES = 120

function valueType(val: unknown): string {
  if (val === null) return 'null'
  if (Array.isArray(val)) return 'array'
  return typeof val
}

function formatScalar(val: unknown): string {
  if (val === null) return 'null'
  if (typeof val === 'string') {
    return val.length > 26 ? `"${val.slice(0, 24)}…"` : `"${val}"`
  }
  return String(val)
}

function formatFullScalar(val: unknown): string {
  if (val === null) return 'null'
  if (typeof val === 'string') return `"${val}"`
  return String(val)
}

function formatChildPath(parentPath: string, key: string): string {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)
    ? `${parentPath}.${key}`
    : `${parentPath}[${JSON.stringify(key)}]`
}

function resolveJsonPath(root: unknown, path: string): { found: boolean; value: unknown } {
  if (path === '$') return { found: true, value: root }
  if (!path.startsWith('$')) return { found: false, value: undefined }
  let curr: unknown = root
  let i = 1
  while (i < path.length) {
    if (curr === null || typeof curr !== 'object') {
      return { found: false, value: undefined }
    }
    const ch = path[i]
    if (ch === '.') {
      i++
      let end = i
      while (end < path.length && path[end] !== '.' && path[end] !== '[') end++
      const key = path.slice(i, end)
      if (!key || Array.isArray(curr) || !Object.prototype.hasOwnProperty.call(curr, key)) {
        return { found: false, value: undefined }
      }
      curr = (curr as Record<string, unknown>)[key]
      i = end
    } else if (ch === '[') {
      i++
      if (path[i] === '"') {
        let end = i + 1
        let escaped = false
        while (end < path.length) {
          const c = path[end]
          if (escaped) {
            escaped = false
          } else if (c === '\\') {
            escaped = true
          } else if (c === '"') {
            break
          }
          end++
        }
        if (end >= path.length || path[end + 1] !== ']') {
          return { found: false, value: undefined }
        }
        let key: string
        try {
          key = JSON.parse(path.slice(i, end + 1))
        } catch {
          return { found: false, value: undefined }
        }
        if (Array.isArray(curr) || !Object.prototype.hasOwnProperty.call(curr, key)) {
          return { found: false, value: undefined }
        }
        curr = (curr as Record<string, unknown>)[key]
        i = end + 2
      } else {
        const close = path.indexOf(']', i)
        if (close === -1) return { found: false, value: undefined }
        const idxStr = path.slice(i, close)
        if (!/^\d+$/.test(idxStr)) return { found: false, value: undefined }
        const idx = Number(idxStr)
        if (!Array.isArray(curr) || idx < 0 || idx >= curr.length) {
          return { found: false, value: undefined }
        }
        curr = curr[idx]
        i = close + 1
      }
    } else {
      return { found: false, value: undefined }
    }
  }
  return { found: true, value: curr }
}

function buildGraph(
  val: unknown,
  title: string,
  path: string,
  counter: { count: number; truncated: boolean },
): GraphNode {
  const id = `n_${counter.count++}`
  const entries: GraphNode['entries'] = []
  const children: GraphNode['children'] = []

  if (val !== null && typeof val === 'object') {
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        const childPath = `${path}[${idx}]`
        if (item !== null && typeof item === 'object') {
          if (counter.count < MAX_GRAPH_NODES) {
            children.push({
              edgeLabel: `[${idx}]`,
              node: buildGraph(item, `[${idx}]`, childPath, counter),
            })
          } else {
            counter.truncated = true
          }
        } else {
          entries.push({ key: `[${idx}]`, raw: item, type: valueType(item) })
        }
      })
      const h = Math.max(46, 32 + Math.min(entries.length, 10) * 20 + (entries.length > 10 ? 18 : 0))
      return { id, path, title: `${title} [${val.length}]`, kind: 'array', entries, children, raw: val, x: 0, y: 0, w: 224, h }
    }

    const keys = Object.keys(val as Record<string, unknown>)
    for (const k of keys) {
      const childVal = (val as Record<string, unknown>)[k]
      const childPath = formatChildPath(path, k)
      if (childVal !== null && typeof childVal === 'object') {
        if (counter.count < MAX_GRAPH_NODES) {
          children.push({
            edgeLabel: k,
            node: buildGraph(childVal, k, childPath, counter),
          })
        } else {
          counter.truncated = true
        }
      } else {
        entries.push({ key: k, raw: childVal, type: valueType(childVal) })
      }
    }
    const h = Math.max(46, 32 + Math.min(entries.length, 10) * 20 + (entries.length > 10 ? 18 : 0))
    return { id, path, title: `${title} {${keys.length}}`, kind: 'object', entries, children, raw: val, x: 0, y: 0, w: 224, h }
  }

  entries.push({ key: 'value', raw: val, type: valueType(val) })
  return { id, path, title, kind: 'primitive', entries, children, raw: val, x: 0, y: 0, w: 210, h: 56 }
}

function layoutGraph(root: GraphNode): { width: number; height: number; nodes: GraphNode[]; edges: Array<{ from: GraphNode; to: GraphNode; label: string }> } {
  const colGap = 76
  const rowGap = 20
  const pad = 28

  const subtreeH = new Map<string, number>()
  const computeHeight = (node: GraphNode): number => {
    if (node.children.length === 0) {
      subtreeH.set(node.id, node.h)
      return node.h
    }
    let total = 0
    node.children.forEach((c, idx) => {
      total += computeHeight(c.node)
      if (idx > 0) total += rowGap
    })
    const best = Math.max(node.h, total)
    subtreeH.set(node.id, best)
    return best
  }

  computeHeight(root)

  const nodes: GraphNode[] = []
  const edges: Array<{ from: GraphNode; to: GraphNode; label: string }> = []
  let maxX = 0
  let maxY = 0

  const place = (node: GraphNode, x: number, topY: number) => {
    const mySubH = subtreeH.get(node.id) ?? node.h
    node.x = x
    node.y = topY + (mySubH - node.h) / 2
    nodes.push(node)
    maxX = Math.max(maxX, node.x + node.w)
    maxY = Math.max(maxY, node.y + node.h)

    if (node.children.length === 0) return
    const childrenTotal = node.children.reduce(
      (sum, c, idx) => sum + (subtreeH.get(c.node.id) ?? c.node.h) + (idx > 0 ? rowGap : 0),
      0,
    )
    let curY = topY + (mySubH - childrenTotal) / 2
    for (const c of node.children) {
      const ch = subtreeH.get(c.node.id) ?? c.node.h
      place(c.node, x + node.w + colGap, curY)
      edges.push({ from: node, to: c.node, label: c.edgeLabel })
      curY += ch + rowGap
    }
  }

  place(root, pad, pad)
  return {
    width: Math.max(420, maxX + pad),
    height: Math.max(260, maxY + pad),
    nodes,
    edges,
  }
}

function countStats(val: unknown): { nodes: number; maxDepth: number; keys: number } {
  let nodes = 0
  let maxDepth = 0
  let keys = 0
  const walk = (v: unknown, depth: number) => {
    nodes++
    if (depth > maxDepth) maxDepth = depth
    if (v && typeof v === 'object') {
      if (Array.isArray(v)) {
        for (const item of v) walk(item, depth + 1)
      } else {
        const ks = Object.keys(v as Record<string, unknown>)
        keys += ks.length
        for (const k of ks) walk((v as Record<string, unknown>)[k], depth + 1)
      }
    }
  }
  walk(val, 1)
  return { nodes, maxDepth, keys }
}

function nodeMatchesQuery(node: GraphNode, q: string): boolean {
  if (!q) return false
  const lower = q.toLowerCase()
  if (node.title.toLowerCase().includes(lower) || node.path.toLowerCase().includes(lower)) {
    return true
  }
  return node.entries.some(
    (e) =>
      e.key.toLowerCase().includes(lower) ||
      formatFullScalar(e.raw).toLowerCase().includes(lower),
  )
}

interface TreeRowProps {
  name: string
  value: unknown
  path: string
  depth: number
  query: string
  defaultExpandedDepth: number
  onSelect: (path: string, val: unknown) => void
  selectedPath: string
}

function JsonTreeRow({
  name,
  value,
  path,
  depth,
  query,
  defaultExpandedDepth,
  onSelect,
  selectedPath,
}: TreeRowProps) {
  const isObj = value !== null && typeof value === 'object'
  const isArr = Array.isArray(value)
  const [open, setOpen] = useState(depth < defaultExpandedDepth)
  const isSelected = selectedPath === path

  const lowerQ = query.trim().toLowerCase()
  const selfMatch =
    lowerQ.length > 0 &&
    (name.toLowerCase().includes(lowerQ) ||
      (!isObj && String(value).toLowerCase().includes(lowerQ)))

  const entries = isObj
    ? isArr
      ? (value as unknown[]).map((v, i) => [String(i), v, `${path}[${i}]`] as const)
      : Object.entries(value as Record<string, unknown>).map(
          ([k, v]) => [k, v, formatChildPath(path, k)] as const,
        )
    : []

  const typeColor = (v: unknown) => {
    if (v === null) return 'text-[var(--pt-ink-muted)]'
    if (typeof v === 'string') return 'text-emerald-700 dark:text-emerald-400'
    if (typeof v === 'number') return 'text-blue-700 dark:text-blue-400'
    if (typeof v === 'boolean') return 'text-amber-700 dark:text-amber-400'
    return 'text-[var(--pt-ink)]'
  }

  return (
    <div>
      <div
        onClick={() => onSelect(path, value)}
        style={{ paddingLeft: `${depth * 16 + 6}px` }}
        className={`flex cursor-pointer items-center gap-1.5 py-1 pr-2 pt-mono text-xs transition-colors ${
          isSelected
            ? 'bg-[var(--pt-accent)]/15 font-semibold'
            : selfMatch
              ? 'bg-amber-200/40 dark:bg-amber-500/20'
              : 'hover:bg-[var(--pt-surface-alt)]'
        }`}
      >
        {isObj ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setOpen((o) => !o)
            }}
            className="flex h-4 w-4 shrink-0 items-center justify-center text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            aria-label="Toggle node"
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-block w-4 shrink-0" />
        )}
        <span className="font-medium text-[var(--pt-ink)]">{name}</span>
        <span className="text-[var(--pt-ink-muted)]">:</span>
        {isObj ? (
          <span className="text-[var(--pt-ink-muted)]">
            {isArr ? `Array(${entries.length})` : `Object{${entries.length}}`}
          </span>
        ) : (
          <span className={`truncate ${typeColor(value)}`}>
            {typeof value === 'string' ? `"${value}"` : String(value)}
          </span>
        )}
      </div>
      {isObj && open && (
        <div>
          {entries.map(([k, v, childPath]) => (
            <JsonTreeRow
              key={childPath}
              name={isArr ? `[${k}]` : k}
              value={v}
              path={childPath}
              depth={depth + 1}
              query={query}
              defaultExpandedDepth={defaultExpandedDepth}
              onSelect={onSelect}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      )}
    </div>
  )
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    viewTitle: string
    inspectorTitle: string
    tabGraph: string
    tabTree: string
    uploadFile: string
    formatBtn: string
    searchPlaceholder: string
    exportSvg: string
    invalidJson: string
    truncatedNote: string
    statNodes: string
    statDepth: string
    statKeys: string
    selectedPath: string
    copyPath: string
    copyJson: string
    expandAll: string
    collapseAll: string
  }
> = {
  en: {
    inputTitle: 'JSON Input',
    viewTitle: 'Visual Graph & Tree Explorer',
    inspectorTitle: 'Selected Node Inspector',
    tabGraph: 'Node Graph',
    tabTree: 'Interactive Tree',
    uploadFile: 'Load .json',
    formatBtn: 'Format',
    searchPlaceholder: 'Search keys or values...',
    exportSvg: 'Export SVG',
    invalidJson: 'Invalid JSON syntax',
    truncatedNote: 'Graph capped at 120 container nodes for smooth rendering (full data visible in Tree view).',
    statNodes: 'Total Values',
    statDepth: 'Max Depth',
    statKeys: 'Object Keys',
    selectedPath: 'JSONPath',
    copyPath: 'Copy Path',
    copyJson: 'Copy Sub-JSON',
    expandAll: 'Expand All',
    collapseAll: 'Collapse',
  },
  'zh-CN': {
    inputTitle: 'JSON 源码输入',
    viewTitle: '节点关系图与交互树形浏览',
    inspectorTitle: '选中节点路径与详情',
    tabGraph: '节点关系图',
    tabTree: '交互折叠树',
    uploadFile: '导入 .json',
    formatBtn: '格式化',
    searchPlaceholder: '搜索键名或值...',
    exportSvg: '导出 SVG',
    invalidJson: 'JSON 语法错误',
    truncatedNote: '关系图最多展示 120 个容器节点以保持流畅（完整数据请切换至交互树浏览）。',
    statNodes: '节点总数',
    statDepth: '最大层级',
    statKeys: '字段键数',
    selectedPath: 'JSONPath 路径',
    copyPath: '复制路径',
    copyJson: '复制子树 JSON',
    expandAll: '全部展开',
    collapseAll: '折叠首层',
  },
  ja: {
    inputTitle: 'JSON 入力',
    viewTitle: 'ノード関係図＆ツリービューア',
    inspectorTitle: '選択ノード詳細',
    tabGraph: 'ノード図',
    tabTree: 'ツリー表示',
    uploadFile: '.json 読込',
    formatBtn: '整形',
    searchPlaceholder: 'キー・値を検索...',
    exportSvg: 'SVG 保存',
    invalidJson: 'JSON 構文エラー',
    truncatedNote: '描画性能のためノード図は最大120コンテナまで表示します（全件はツリー表示で確認可能）。',
    statNodes: '値総数',
    statDepth: '最大階層',
    statKeys: 'キー数',
    selectedPath: 'JSONPath',
    copyPath: 'パスをコピー',
    copyJson: 'サブ JSON コピー',
    expandAll: 'すべて展開',
    collapseAll: '折りたたむ',
  },
}

export function JsonTreeGraphViewerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const [rawJson, setRawJson] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('graph')
  const [search, setSearch] = useState('')
  const [zoom, setZoom] = useState(1)
  const [treeKey, setTreeKey] = useState(0)
  const [expandDepth, setExpandDepth] = useState(3)
  const [selectedPath, setSelectedPath] = useState('$')

  const parsed = useMemo(() => {
    if (!rawJson.trim()) {
      return { ok: false as const, empty: true as const, value: null, error: '' }
    }
    try {
      const value = JSON.parse(rawJson)
      return { ok: true as const, empty: false as const, value, error: '' }
    } catch (err) {
      return {
        ok: false as const,
        empty: false as const,
        value: null,
        error: err instanceof Error ? err.message : copy.invalidJson,
      }
    }
  }, [rawJson, copy.invalidJson])

  const stats = useMemo(
    () => (parsed.ok ? countStats(parsed.value) : { nodes: 0, maxDepth: 0, keys: 0 }),
    [parsed],
  )

  const graph = useMemo(() => {
    if (!parsed.ok) return null
    const counter = { count: 0, truncated: false }
    const root = buildGraph(parsed.value, 'root', '$', counter)
    const layout = layoutGraph(root)
    return { ...layout, truncated: counter.truncated }
  }, [parsed])

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((txt) => {
      setRawJson(txt)
      setSelectedPath('$')
    })
    e.target.value = ''
  }

  const formatInput = () => {
    if (!parsed.ok) return
    setRawJson(JSON.stringify(parsed.value, null, 2))
  }

  const exportGraphSvg = () => {
    const el = svgRef.current
    if (!el) return
    const serializer = new XMLSerializer()
    let src = serializer.serializeToString(el)
    if (!src.includes('xmlns="http://www.w3.org/2000/svg"')) {
      src = src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
    }
    const blob = new Blob([src], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-json-graph.svg'
    a.click()
    URL.revokeObjectURL(url)
  }

  const selection = useMemo(() => {
    if (!parsed.ok) {
      return { path: '$', hasValue: false as const, value: undefined as unknown }
    }
    const resolved = resolveJsonPath(parsed.value, selectedPath)
    if (resolved.found) {
      return { path: selectedPath, hasValue: true as const, value: resolved.value }
    }
    return { path: '$', hasValue: true as const, value: parsed.value }
  }, [parsed, selectedPath])

  const selectedSnippet = useMemo(() => {
    if (!selection.hasValue) return ''
    try {
      return JSON.stringify(selection.value, null, 2)
    } catch {
      return String(selection.value)
    }
  }, [selection])

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statNodes} value={stats.nodes} />
        <StatTile label={copy.statDepth} value={stats.maxDepth} />
        <StatTile label={copy.statKeys} value={stats.keys} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.25fr)]">
        {/* Left: Input + Node Inspector */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.inputTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLES.map((s) => (
                  <ToolButton
                    key={s.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRawJson(s.json)
                      setSelectedPath('$')
                    }}
                  >
                    {s.label[locale]}
                  </ToolButton>
                ))}
                <ToolButton variant="secondary" size="sm" onClick={formatInput} disabled={!parsed.ok}>
                  {copy.formatBtn}
                </ToolButton>
                <label className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.uploadFile}</span>
                  <input type="file" accept=".json,application/json" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            }
          >
            <ToolTextarea
              rows={14}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value)
                setSelectedPath('$')
              }}
              placeholder={SAMPLES[0].json}
              className="pt-mono text-xs"
              spellCheck={false}
            />
            {!parsed.ok && !parsed.empty && (
              <div className="mt-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]">
                {copy.invalidJson}: {parsed.error}
              </div>
            )}
          </ToolPanel>

          <ToolPanel
            title={copy.inspectorTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <CopyButton value={selection.path} label={copy.copyPath} />
                <CopyButton value={selectedSnippet} label={copy.copyJson} />
              </div>
            }
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs">
                <span className="pt-label shrink-0">{copy.selectedPath}</span>
                <span className="truncate font-semibold text-[var(--pt-accent)]">{selection.path}</span>
              </div>
              <CodeOutput value={selectedSnippet} copyable={false} className="max-h-52 overflow-auto" />
            </div>
          </ToolPanel>
        </div>

        {/* Right: Graph / Tree Explorer */}
        <ToolPanel
          title={copy.viewTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant={viewMode === 'graph' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('graph')}
              >
                <GitFork className="h-3.5 w-3.5" />
                <span>{copy.tabGraph}</span>
              </ToolButton>
              <ToolButton
                variant={viewMode === 'tree' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('tree')}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>{copy.tabTree}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
              <ToolInput
                size="sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pl-8"
              />
            </div>

            {viewMode === 'graph' ? (
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolBadge>{Math.round(zoom * 100)}%</ToolBadge>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={exportGraphSvg} disabled={!graph}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportSvg}</span>
                </ToolButton>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setExpandDepth(99)
                    setTreeKey((k) => k + 1)
                  }}
                >
                  {copy.expandAll}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setExpandDepth(1)
                    setTreeKey((k) => k + 1)
                  }}
                >
                  {copy.collapseAll}
                </ToolButton>
              </div>
            )}
          </div>

          {!parsed.ok ? (
            <div className="py-12 text-center text-xs text-[var(--pt-ink-muted)]">
              {parsed.empty ? '—' : copy.invalidJson}
            </div>
          ) : viewMode === 'graph' && graph ? (
            <div className="space-y-2">
              {graph.truncated && (
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.truncatedNote}</p>
              )}
              <div className="max-h-[560px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                <svg
                  ref={svgRef}
                  width={Math.round(graph.width * zoom)}
                  height={Math.round(graph.height * zoom)}
                  viewBox={`0 0 ${graph.width} ${graph.height}`}
                  xmlns="http://www.w3.org/2000/svg"
                  className="block"
                >
                  <rect x={0} y={0} width={graph.width} height={graph.height} fill="#f8fafc" />
                  {/* Edges */}
                  {graph.edges.map((edge) => {
                    const x1 = edge.from.x + edge.from.w
                    const y1 = edge.from.y + edge.from.h / 2
                    const x2 = edge.to.x
                    const y2 = edge.to.y + edge.to.h / 2
                    const mx = (x1 + x2) / 2
                    const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
                    return (
                      <g key={`${edge.from.id}-${edge.to.id}`}>
                        <path d={d} fill="none" stroke="#94a3b8" strokeWidth={1.6} />
                        <circle cx={x2} cy={y2} r={3} fill="#64748b" />
                      </g>
                    )
                  })}

                  {/* Nodes */}
                  {graph.nodes.map((node) => {
                    const isMatch = nodeMatchesQuery(node, search.trim())
                    const isSel = selection.path === node.path
                    const headerFill =
                      node.kind === 'array' ? '#0f766e' : node.kind === 'object' ? '#1e3a8a' : '#475569'
                    const visibleEntries = node.entries.slice(0, 10)
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => {
                          setSelectedPath(node.path)
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={0}
                          y={0}
                          width={node.w}
                          height={node.h}
                          rx={6}
                          fill={isMatch ? '#fef3c7' : '#ffffff'}
                          stroke={isSel ? '#dc2626' : isMatch ? '#d97706' : '#cbd5e1'}
                          strokeWidth={isSel || isMatch ? 2.4 : 1.2}
                        />
                        <rect x={0} y={0} width={node.w} height={24} rx={6} fill={headerFill} />
                        <rect x={0} y={14} width={node.w} height={10} fill={headerFill} />
                        <text
                          x={10}
                          y={16}
                          fill="#ffffff"
                          fontSize={11}
                          fontWeight={700}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {node.title.slice(0, 26)}
                        </text>
                        {visibleEntries.map((entry, idx) => (
                          <g key={`${node.id}-e-${idx}`} transform={`translate(10, ${40 + idx * 20})`}>
                            <text
                              x={0}
                              y={0}
                              fill="#334155"
                              fontSize={11}
                              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            >
                              {entry.key.slice(0, 12)}:
                            </text>
                            <text
                              x={node.w - 20}
                              y={0}
                              textAnchor="end"
                              fill={
                                entry.type === 'string'
                                  ? '#047857'
                                  : entry.type === 'number'
                                    ? '#1d4ed8'
                                    : entry.type === 'boolean'
                                      ? '#b45309'
                                      : '#64748b'
                              }
                              fontSize={11}
                              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            >
                              {formatScalar(entry.raw).slice(0, 18)}
                            </text>
                          </g>
                        ))}
                        {node.entries.length > 10 && (
                          <text
                            x={10}
                            y={40 + 10 * 20}
                            fill="#64748b"
                            fontSize={10}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            +{node.entries.length - 10} more…
                          </text>
                        )}
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>
          ) : (
            <div
              key={treeKey}
              className="max-h-[560px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] py-2"
            >
              <JsonTreeRow
                name="root"
                value={parsed.value}
                path="$"
                depth={0}
                query={search}
                defaultExpandedDepth={expandDepth}
                onSelect={(p) => {
                  setSelectedPath(p)
                }}
                selectedPath={selection.path}
              />
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
