import { ArrowLeftRight, CheckCircle2, FileDiff, Play, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ModeTab = 'diff' | 'apply'
type PatchFormat = 'rfc6902' | 'rfc7396'

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

interface Rfc6902Op {
  op: 'add' | 'remove' | 'replace'
  path: string
  value?: JsonValue
}

interface DiffEntry {
  kind: 'added' | 'removed' | 'replaced' | 'type-changed'
  path: string
  before?: JsonValue
  after?: JsonValue
}

function escapePointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1')
}

function unescapePointer(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~')
}

function isPlainObject(v: JsonValue): v is { [key: string]: JsonValue } {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function canonicalStringify(v: JsonValue, ignoreArrayOrder = false): string {
  if (Array.isArray(v)) {
    const items = v.map((item) => canonicalStringify(item, ignoreArrayOrder))
    if (ignoreArrayOrder) items.sort()
    return `[${items.join(',')}]`
  }
  if (isPlainObject(v)) {
    const keys = Object.keys(v).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(v[k], ignoreArrayOrder)}`).join(',')}}`
  }
  return JSON.stringify(v)
}

function deepEqual(a: JsonValue, b: JsonValue, ignoreArrayOrder: boolean): boolean {
  if (a === b) return true
  if (typeof a !== typeof b || a === null || b === null) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    if (!ignoreArrayOrder) {
      return a.every((item, idx) => deepEqual(item, b[idx], false))
    }
    const sortedA = a.map((item) => canonicalStringify(item, true)).sort()
    const sortedB = b.map((item) => canonicalStringify(item, true)).sort()
    return sortedA.every((item, idx) => item === sortedB[idx])
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) return false
    return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k], ignoreArrayOrder))
  }
  return false
}

function computeSemanticDiff(
  a: JsonValue,
  b: JsonValue,
  basePath: string,
  ignoreArrayOrder: boolean,
  diffs: DiffEntry[],
  ops: Rfc6902Op[],
): void {
  if (deepEqual(a, b, ignoreArrayOrder)) return

  if (isPlainObject(a) && isPlainObject(b)) {
    const allKeys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort()
    for (const key of allKeys) {
      const nextPath = `${basePath}/${escapePointer(key)}`
      const hasA = Object.prototype.hasOwnProperty.call(a, key)
      const hasB = Object.prototype.hasOwnProperty.call(b, key)
      if (!hasA && hasB) {
        diffs.push({ kind: 'added', path: nextPath, after: b[key] })
        ops.push({ op: 'add', path: nextPath, value: b[key] })
      } else if (hasA && !hasB) {
        diffs.push({ kind: 'removed', path: nextPath, before: a[key] })
        ops.push({ op: 'remove', path: nextPath })
      } else {
        computeSemanticDiff(a[key], b[key], nextPath, ignoreArrayOrder, diffs, ops)
      }
    }
    return
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (ignoreArrayOrder) {
      const setA = a.map((item) => canonicalStringify(item, true))
      const setB = b.map((item) => canonicalStringify(item, true))
      const remainingB = [...setB]
      const removedItems: JsonValue[] = []
      for (let i = 0; i < a.length; i++) {
        const idx = remainingB.indexOf(setA[i])
        if (idx >= 0) remainingB.splice(idx, 1)
        else removedItems.push(a[i])
      }
      const remainingA = [...setA]
      const addedItems: JsonValue[] = []
      for (let i = 0; i < b.length; i++) {
        const idx = remainingA.indexOf(setB[i])
        if (idx >= 0) remainingA.splice(idx, 1)
        else addedItems.push(b[i])
      }
      for (const item of removedItems) {
        diffs.push({ kind: 'removed', path: `${basePath}/*`, before: item })
      }
      for (const item of addedItems) {
        diffs.push({ kind: 'added', path: `${basePath}/*`, after: item })
      }
      if (removedItems.length > 0 || addedItems.length > 0) {
        ops.push({ op: 'replace', path: basePath, value: b })
      }
      return
    }

    const commonLen = Math.min(a.length, b.length)
    for (let i = 0; i < commonLen; i++) {
      computeSemanticDiff(a[i], b[i], `${basePath}/${i}`, false, diffs, ops)
    }
    if (b.length > a.length) {
      for (let i = a.length; i < b.length; i++) {
        const p = `${basePath}/${i}`
        diffs.push({ kind: 'added', path: p, after: b[i] })
        ops.push({ op: 'add', path: `${basePath}/-`, value: b[i] })
      }
    } else if (a.length > b.length) {
      for (let i = a.length - 1; i >= b.length; i--) {
        const p = `${basePath}/${i}`
        diffs.push({ kind: 'removed', path: p, before: a[i] })
        ops.push({ op: 'remove', path: p })
      }
    }
    return
  }

  const sameKind =
    (a === null && b === null) ||
    (Array.isArray(a) === Array.isArray(b) && typeof a === typeof b)

  diffs.push({
    kind: sameKind ? 'replaced' : 'type-changed',
    path: basePath || '/',
    before: a,
    after: b,
  })
  ops.push({ op: 'replace', path: basePath, value: b })
}

function buildMergePatch(a: JsonValue, b: JsonValue): JsonValue {
  if (!isPlainObject(a) || !isPlainObject(b)) {
    return b
  }
  const patch: { [key: string]: JsonValue } = {}
  for (const key of Object.keys(a)) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) {
      patch[key] = null
    }
  }
  for (const key of Object.keys(b)) {
    if (!Object.prototype.hasOwnProperty.call(a, key)) {
      patch[key] = b[key]
    } else if (!deepEqual(a[key], b[key], false)) {
      patch[key] = buildMergePatch(a[key], b[key])
    }
  }
  return patch
}

function parseJsonPointer(pointer: string): string[] {
  if (pointer === '') return []
  if (!pointer.startsWith('/')) {
    throw new Error(`Invalid JSON Pointer "${pointer}": must be "" or start with "/"`)
  }
  return pointer.slice(1).split('/').map(unescapePointer)
}

function parseArrayIndex(segment: string): number {
  if (!/^(0|[1-9]\d*)$/.test(segment)) return -1
  return Number(segment)
}

function setObjectProperty(
  obj: { [key: string]: JsonValue },
  key: string,
  value: JsonValue,
): void {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  } else {
    obj[key] = value
  }
}

function getAtPointer(doc: JsonValue, pointer: string): JsonValue {
  const tokens = parseJsonPointer(pointer)
  let cursor: JsonValue = doc
  for (const seg of tokens) {
    if (Array.isArray(cursor)) {
      const idx = parseArrayIndex(seg)
      if (idx < 0 || idx >= cursor.length) {
        throw new Error(`Array index out of bounds at "${pointer}"`)
      }
      cursor = cursor[idx]
    } else if (isPlainObject(cursor)) {
      if (!Object.prototype.hasOwnProperty.call(cursor, seg)) {
        throw new Error(`Missing path segment "${seg}" in "${pointer}"`)
      }
      cursor = cursor[seg]
    } else {
      throw new Error(`Cannot traverse primitive at "${pointer}"`)
    }
  }
  return cursor
}

function resolvePointerParent(
  doc: JsonValue,
  pointer: string,
): { parent: JsonValue; last: string } {
  const tokens = parseJsonPointer(pointer)
  if (tokens.length === 0) {
    throw new Error(`Invalid JSON Pointer: ${pointer}`)
  }
  let cursor: JsonValue = doc
  for (let i = 0; i < tokens.length - 1; i++) {
    const seg = tokens[i]
    if (Array.isArray(cursor)) {
      const idx = parseArrayIndex(seg)
      if (idx < 0 || idx >= cursor.length) {
        throw new Error(`Array index out of bounds at "${pointer}"`)
      }
      cursor = cursor[idx]
    } else if (isPlainObject(cursor)) {
      if (!Object.prototype.hasOwnProperty.call(cursor, seg)) {
        throw new Error(`Missing path segment "${seg}" in "${pointer}"`)
      }
      cursor = cursor[seg]
    } else {
      throw new Error(`Cannot traverse primitive at "${pointer}"`)
    }
  }
  return { parent: cursor, last: tokens[tokens.length - 1] }
}

function addAtPointer(doc: JsonValue, pointer: string, value: JsonValue): JsonValue {
  const cloned = structuredClone(value)
  if (pointer === '') return cloned
  const { parent, last } = resolvePointerParent(doc, pointer)
  if (Array.isArray(parent)) {
    if (last === '-') {
      parent.push(cloned)
    } else {
      const idx = parseArrayIndex(last)
      if (idx < 0 || idx > parent.length) {
        throw new Error(`Invalid array add index "${last}" at "${pointer}"`)
      }
      parent.splice(idx, 0, cloned)
    }
  } else if (isPlainObject(parent)) {
    setObjectProperty(parent, last, cloned)
  } else {
    throw new Error(`Target parent is not an object or array at "${pointer}"`)
  }
  return doc
}

function removeAtPointer(
  doc: JsonValue,
  pointer: string,
): { doc: JsonValue; removed: JsonValue } {
  if (pointer === '') {
    return { doc: null, removed: doc }
  }
  const { parent, last } = resolvePointerParent(doc, pointer)
  if (Array.isArray(parent)) {
    const idx = parseArrayIndex(last)
    if (idx < 0 || idx >= parent.length) {
      throw new Error(`Invalid array remove index "${last}" at "${pointer}"`)
    }
    const [removed] = parent.splice(idx, 1)
    return { doc, removed }
  }
  if (isPlainObject(parent)) {
    if (!Object.prototype.hasOwnProperty.call(parent, last)) {
      throw new Error(`Cannot remove non-existent key "${last}" at "${pointer}"`)
    }
    const removed = parent[last]
    delete parent[last]
    return { doc, removed }
  }
  throw new Error(`Target parent is not an object or array at "${pointer}"`)
}

function replaceAtPointer(doc: JsonValue, pointer: string, value: JsonValue): JsonValue {
  const cloned = structuredClone(value)
  if (pointer === '') return cloned
  const { parent, last } = resolvePointerParent(doc, pointer)
  if (Array.isArray(parent)) {
    const idx = parseArrayIndex(last)
    if (idx < 0 || idx >= parent.length) {
      throw new Error(`Invalid array replace index "${last}" at "${pointer}"`)
    }
    parent[idx] = cloned
  } else if (isPlainObject(parent)) {
    if (!Object.prototype.hasOwnProperty.call(parent, last)) {
      throw new Error(`Cannot replace non-existent key "${last}" at "${pointer}"`)
    }
    setObjectProperty(parent, last, cloned)
  } else {
    throw new Error(`Target parent is not an object or array at "${pointer}"`)
  }
  return doc
}

function applyRfc6902Patch(target: JsonValue, patchOps: unknown): JsonValue {
  if (!Array.isArray(patchOps)) {
    throw new Error('RFC 6902 Patch must be a JSON array of operations')
  }
  let root: JsonValue = structuredClone(target)

  for (const rawOp of patchOps) {
    if (!rawOp || typeof rawOp !== 'object' || Array.isArray(rawOp)) {
      throw new Error('Invalid patch operation object')
    }
    const op = rawOp as { op?: string; path?: string; value?: JsonValue; from?: string }
    if (typeof op.path !== 'string') {
      throw new Error('Each operation must include a string "path"')
    }
    const hasValue = Object.prototype.hasOwnProperty.call(op, 'value')

    if (op.op === 'add') {
      if (!hasValue) throw new Error(`Operation "add" requires a "value" at "${op.path}"`)
      root = addAtPointer(root, op.path, op.value as JsonValue)
    } else if (op.op === 'remove') {
      root = removeAtPointer(root, op.path).doc
    } else if (op.op === 'replace') {
      if (!hasValue) throw new Error(`Operation "replace" requires a "value" at "${op.path}"`)
      root = replaceAtPointer(root, op.path, op.value as JsonValue)
    } else if (op.op === 'copy') {
      if (typeof op.from !== 'string') {
        throw new Error('Operation "copy" must include a string "from"')
      }
      const val = getAtPointer(root, op.from)
      root = addAtPointer(root, op.path, val)
    } else if (op.op === 'move') {
      if (typeof op.from !== 'string') {
        throw new Error('Operation "move" must include a string "from"')
      }
      parseJsonPointer(op.from)
      parseJsonPointer(op.path)
      if (
        (op.from === '' && op.path !== '') ||
        (op.from !== '' && op.path.startsWith(`${op.from}/`))
      ) {
        throw new Error(`Cannot move "${op.from}" into a child of itself ("${op.path}")`)
      }
      if (op.from === op.path) {
        getAtPointer(root, op.from)
        continue
      }
      const removed = removeAtPointer(root, op.from)
      root = addAtPointer(removed.doc, op.path, removed.removed)
    } else if (op.op === 'test') {
      if (!hasValue) throw new Error(`Operation "test" requires a "value" at "${op.path}"`)
      const actual = getAtPointer(root, op.path)
      if (!deepEqual(actual, op.value as JsonValue, false)) {
        throw new Error(`Test operation failed at "${op.path}"`)
      }
    } else {
      throw new Error(`Unsupported op "${op.op}"`)
    }
  }
  return root
}

function previewVal(v: JsonValue | undefined): string {
  if (v === undefined) return '—'
  const str = JSON.stringify(v)
  return str.length > 120 ? `${str.slice(0, 117)}…` : str
}

const SAMPLE_LEFT = `{
  "service": "panetool-api",
  "version": "2.4.0",
  "features": {
    "edgeCache": true,
    "rateLimit": 120,
    "legacyAuth": true
  },
  "regions": ["us-east", "eu-west"],
  "maintainers": [
    { "name": "Aoi", "role": "admin" },
    { "name": "Ken", "role": "viewer" }
  ]
}`

const SAMPLE_RIGHT = `{
  "version": "2.5.0",
  "service": "panetool-api",
  "regions": ["us-east", "eu-west", "ap-northeast"],
  "features": {
    "rateLimit": 300,
    "edgeCache": true,
    "brotli": true
  },
  "maintainers": [
    { "name": "Aoi", "role": "owner" },
    { "name": "Ken", "role": "viewer" }
  ]
}`

const COPY: Record<
  LocaleId,
  {
    tabDiff: string
    tabApply: string
    leftLabel: string
    rightLabel: string
    swapBtn: string
    formatBtn: string
    sampleBtn: string
    ignoreArrayOrder: string
    statTotal: string
    statAdded: string
    statRemoved: string
    statChanged: string
    identicalBanner: string
    changesTitle: string
    patchTitle: string
    rfc6902Label: string
    rfc7396Label: string
    sendToApply: string
    applyBaseLabel: string
    applyPatchLabel: string
    applyResultTitle: string
    kindAdded: string
    kindRemoved: string
    kindReplaced: string
    kindType: string
    beforeLabel: string
    afterLabel: string
  }
> = {
  en: {
    tabDiff: 'Semantic Diff & Patch',
    tabApply: 'Apply RFC 6902 Patch',
    leftLabel: 'Source JSON (Before)',
    rightLabel: 'Target JSON (After)',
    swapBtn: 'Swap A ↔ B',
    formatBtn: 'Prettify Both',
    sampleBtn: 'Load Sample',
    ignoreArrayOrder: 'Ignore array element order',
    statTotal: 'Total Changes',
    statAdded: 'Added',
    statRemoved: 'Removed',
    statChanged: 'Modified',
    identicalBanner: 'Semantically identical — zero structural differences (key order & whitespace ignored).',
    changesTitle: 'Structured Change List',
    patchTitle: 'Generated Patch Output',
    rfc6902Label: 'RFC 6902 JSON Patch',
    rfc7396Label: 'RFC 7396 Merge Patch',
    sendToApply: 'Test in Apply Tab',
    applyBaseLabel: 'Base JSON Document',
    applyPatchLabel: 'RFC 6902 Patch Operations (JSON Array)',
    applyResultTitle: 'Patched Result JSON',
    kindAdded: 'ADDED',
    kindRemoved: 'REMOVED',
    kindReplaced: 'REPLACED',
    kindType: 'TYPE CHANGED',
    beforeLabel: 'Before',
    afterLabel: 'After',
  },
  'zh-CN': {
    tabDiff: '语义对比与生成 Patch',
    tabApply: '应用 RFC 6902 Patch',
    leftLabel: '原始 JSON (Before)',
    rightLabel: '目标 JSON (After)',
    swapBtn: '交换 A ↔ B',
    formatBtn: '格式化两侧',
    sampleBtn: '载入示例',
    ignoreArrayOrder: '忽略数组元素顺序',
    statTotal: '总变更数',
    statAdded: '新增字段',
    statRemoved: '删除字段',
    statChanged: '值/类型变更',
    identicalBanner: '语义完全一致 — 无结构性差异（已自动忽略键顺序与空白缩进）。',
    changesTitle: '结构化变更明细',
    patchTitle: '自动生成的 Patch',
    rfc6902Label: 'RFC 6902 JSON Patch',
    rfc7396Label: 'RFC 7396 Merge Patch',
    sendToApply: '去应用页测试验证',
    applyBaseLabel: '基础 JSON 文档',
    applyPatchLabel: 'RFC 6902 Patch 操作数组',
    applyResultTitle: '应用 Patch 后的 JSON 结果',
    kindAdded: '新增',
    kindRemoved: '删除',
    kindReplaced: '修改',
    kindType: '类型变更',
    beforeLabel: '原值',
    afterLabel: '新值',
  },
  ja: {
    tabDiff: '構造差分・Patch生成',
    tabApply: 'RFC 6902 Patch適用',
    leftLabel: '比較元 JSON (Before)',
    rightLabel: '比較先 JSON (After)',
    swapBtn: 'A ↔ B 入替',
    formatBtn: '両方整形',
    sampleBtn: 'サンプル読込',
    ignoreArrayOrder: '配列の順序を無視',
    statTotal: '変更総数',
    statAdded: '追加',
    statRemoved: '削除',
    statChanged: '変更',
    identicalBanner: '意味的に完全一致 — 構造差分はありません（キー順と空白は無視されます）。',
    changesTitle: '構造化差分リスト',
    patchTitle: '生成された Patch',
    rfc6902Label: 'RFC 6902 JSON Patch',
    rfc7396Label: 'RFC 7396 Merge Patch',
    sendToApply: '適用タブで検証',
    applyBaseLabel: 'ベース JSON ドキュメント',
    applyPatchLabel: 'RFC 6902 Patch 操作配列',
    applyResultTitle: '適用後の JSON 結果',
    kindAdded: '追加',
    kindRemoved: '削除',
    kindReplaced: '置換',
    kindType: '型変更',
    beforeLabel: '変更前',
    afterLabel: '変更後',
  },
}

export function JsonSemanticDiffTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ModeTab>('diff')
  const [leftText, setLeftText] = useState('')
  const [rightText, setRightText] = useState('')
  const [ignoreArrayOrder, setIgnoreArrayOrder] = useState(false)
  const [patchFormat, setPatchFormat] = useState<PatchFormat>('rfc6902')

  const [applyBase, setApplyBase] = useState('')
  const [applyPatchText, setApplyPatchText] = useState('')

  const diffState = useMemo(() => {
    if (!leftText.trim() || !rightText.trim()) {
      return {
        empty: true as const,
        error: null as string | null,
        diffs: [] as DiffEntry[],
        ops: [] as Rfc6902Op[],
        rfc6902Json: '',
        rfc7396Json: '',
        counts: { added: 0, removed: 0, changed: 0 },
      }
    }
    let leftVal: JsonValue
    let rightVal: JsonValue
    try {
      leftVal = JSON.parse(leftText) as JsonValue
    } catch (e) {
      return { empty: false as const, error: `Left JSON: ${e instanceof Error ? e.message : String(e)}` }
    }
    try {
      rightVal = JSON.parse(rightText) as JsonValue
    } catch (e) {
      return { empty: false as const, error: `Right JSON: ${e instanceof Error ? e.message : String(e)}` }
    }

    const diffs: DiffEntry[] = []
    const ops: Rfc6902Op[] = []
    computeSemanticDiff(leftVal, rightVal, '', ignoreArrayOrder, diffs, ops)
    const mergePatch = buildMergePatch(leftVal, rightVal)

    const counts = {
      added: diffs.filter((d) => d.kind === 'added').length,
      removed: diffs.filter((d) => d.kind === 'removed').length,
      changed: diffs.filter((d) => d.kind === 'replaced' || d.kind === 'type-changed').length,
    }

    return {
      empty: false as const,
      error: null as string | null,
      diffs,
      ops,
      rfc6902Json: JSON.stringify(ops, null, 2),
      rfc7396Json: JSON.stringify(mergePatch, null, 2),
      counts,
    }
  }, [leftText, rightText, ignoreArrayOrder])

  const applyState = useMemo(() => {
    if (!applyBase.trim() || !applyPatchText.trim()) {
      return { error: null as string | null, output: '' }
    }
    try {
      const base = JSON.parse(applyBase) as JsonValue
      const patch = JSON.parse(applyPatchText) as unknown
      const res = applyRfc6902Patch(base, patch)
      return { error: null as string | null, output: JSON.stringify(res, null, 2) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e), output: '' }
    }
  }, [applyBase, applyPatchText])

  const handleFormatBoth = () => {
    try {
      setLeftText(JSON.stringify(JSON.parse(leftText), null, 2))
    } catch {
      // ignore invalid side
    }
    try {
      setRightText(JSON.stringify(JSON.parse(rightText), null, 2))
    } catch {
      // ignore invalid side
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={tab === 'diff' ? 'primary' : 'secondary'}
            onClick={() => setTab('diff')}
          >
            <FileDiff className="h-3.5 w-3.5" />
            {copy.tabDiff}
          </ToolButton>
          <ToolButton
            variant={tab === 'apply' ? 'primary' : 'secondary'}
            onClick={() => setTab('apply')}
          >
            <Play className="h-3.5 w-3.5" />
            {copy.tabApply}
          </ToolButton>
        </div>

        {tab === 'diff' && (
          <div className="flex flex-wrap items-center gap-2">
            <ToolToggle
              checked={ignoreArrayOrder}
              onChange={setIgnoreArrayOrder}
              label={copy.ignoreArrayOrder}
            />
            <ToolButton variant="ghost" size="sm" onClick={handleFormatBoth}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.formatBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setLeftText(rightText)
                setRightText(leftText)
              }}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {copy.swapBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setLeftText(SAMPLE_LEFT)
                setRightText(SAMPLE_RIGHT)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
          </div>
        )}
      </div>

      {tab === 'diff' ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel eyebrow="JSON A" title={copy.leftLabel}>
              <ToolTextarea
                rows={12}
                value={leftText}
                onChange={(e) => setLeftText(e.target.value)}
                placeholder={SAMPLE_LEFT}
                className="pt-mono text-xs"
              />
            </ToolPanel>
            <ToolPanel eyebrow="JSON B" title={copy.rightLabel}>
              <ToolTextarea
                rows={12}
                value={rightText}
                onChange={(e) => setRightText(e.target.value)}
                placeholder={SAMPLE_RIGHT}
                className="pt-mono text-xs"
              />
            </ToolPanel>
          </div>

          {diffState.error ? (
            <ToolPanel>
              <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {diffState.error}
              </div>
            </ToolPanel>
          ) : diffState.empty ? null : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={copy.statTotal} value={diffState.diffs?.length ?? 0} />
                <StatTile label={copy.statAdded} value={diffState.counts?.added ?? 0} />
                <StatTile label={copy.statRemoved} value={diffState.counts?.removed ?? 0} />
                <StatTile label={copy.statChanged} value={diffState.counts?.changed ?? 0} />
              </div>

              <ToolPanel eyebrow="JSON POINTER" title={copy.changesTitle}>
                {!diffState.diffs || diffState.diffs.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2.5 text-xs font-medium text-[var(--pt-ink)]">
                    <CheckCircle2 className="h-4 w-4 text-[var(--pt-success)]" />
                    <span>{copy.identicalBanner}</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {diffState.diffs.map((entry, idx) => {
                      const badgeTone =
                        entry.kind === 'added'
                          ? 'success'
                          : entry.kind === 'removed'
                            ? 'danger'
                            : entry.kind === 'type-changed'
                              ? 'accent2'
                              : 'accent'
                      const kindText =
                        entry.kind === 'added'
                          ? copy.kindAdded
                          : entry.kind === 'removed'
                            ? copy.kindRemoved
                            : entry.kind === 'type-changed'
                              ? copy.kindType
                              : copy.kindReplaced
                      return (
                        <div
                          key={`${entry.path}-${idx}`}
                          className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ToolBadge tone={badgeTone}>{kindText}</ToolBadge>
                              <code className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                                {entry.path}
                              </code>
                            </div>
                          </div>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {entry.before !== undefined && (
                              <div className="rounded-lg border border-[var(--pt-danger)]/25 bg-[var(--pt-danger)]/5 px-2.5 py-1.5">
                                <div className="text-[0.75rem] font-semibold uppercase text-[var(--pt-ink-muted)]">
                                  {copy.beforeLabel}
                                </div>
                                <div className="pt-mono mt-0.5 break-all text-xs text-[var(--pt-ink)]">
                                  {previewVal(entry.before)}
                                </div>
                              </div>
                            )}
                            {entry.after !== undefined && (
                              <div
                                className={cn(
                                  'rounded-lg border border-[var(--pt-success)]/25 bg-[var(--pt-success)]/5 px-2.5 py-1.5',
                                  entry.before === undefined && 'sm:col-span-2',
                                )}
                              >
                                <div className="text-[0.75rem] font-semibold uppercase text-[var(--pt-ink-muted)]">
                                  {copy.afterLabel}
                                </div>
                                <div className="pt-mono mt-0.5 break-all text-xs text-[var(--pt-ink)]">
                                  {previewVal(entry.after)}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </ToolPanel>

              <ToolPanel
                eyebrow="PATCH GENERATOR"
                title={copy.patchTitle}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      size="sm"
                      variant={patchFormat === 'rfc6902' ? 'primary' : 'secondary'}
                      onClick={() => setPatchFormat('rfc6902')}
                    >
                      {copy.rfc6902Label}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant={patchFormat === 'rfc7396' ? 'primary' : 'secondary'}
                      onClick={() => setPatchFormat('rfc7396')}
                    >
                      {copy.rfc7396Label}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setApplyBase(leftText)
                        setApplyPatchText(diffState.rfc6902Json ?? '[]')
                        setTab('apply')
                      }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {copy.sendToApply}
                    </ToolButton>
                    <CopyButton
                      value={
                        patchFormat === 'rfc6902'
                          ? (diffState.rfc6902Json ?? '[]')
                          : (diffState.rfc7396Json ?? '{}')
                      }
                    />
                  </div>
                }
              >
                <CodeOutput
                  value={
                    patchFormat === 'rfc6902'
                      ? (diffState.rfc6902Json ?? '[]')
                      : (diffState.rfc7396Json ?? '{}')
                  }
                  copyable={false}
                  className="max-h-80 overflow-auto"
                />
              </ToolPanel>
            </>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel eyebrow="BASE" title={copy.applyBaseLabel}>
              <ToolField label="JSON">
                <ToolTextarea
                  rows={12}
                  value={applyBase}
                  onChange={(e) => setApplyBase(e.target.value)}
                  placeholder={SAMPLE_LEFT}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </ToolPanel>
            <ToolPanel eyebrow="RFC 6902" title={copy.applyPatchLabel}>
              <ToolField label="Patch Array">
                <ToolTextarea
                  rows={12}
                  value={applyPatchText}
                  onChange={(e) => setApplyPatchText(e.target.value)}
                  placeholder={'[\n  { "op": "replace", "path": "/version", "value": "2.5.0" }\n]'}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </ToolPanel>
          </div>

          <ToolPanel
            eyebrow="OUTPUT"
            title={copy.applyResultTitle}
            actions={!applyState.error && <CopyButton value={applyState.output} />}
          >
            {applyState.error ? (
              <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {applyState.error}
              </div>
            ) : (
              <CodeOutput value={applyState.output} copyable={false} className="max-h-96 overflow-auto" />
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
