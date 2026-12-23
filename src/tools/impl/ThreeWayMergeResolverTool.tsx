import { diffArrays } from 'diff'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  FileCode2,
  FileDiff,
  GitMerge,
  Layers,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type InputMode = 'three-way' | 'git-conflict'
type ChunkKind = 'clean' | 'auto-ours' | 'auto-theirs' | 'auto-both-same' | 'conflict'
type ConflictResolutionMode =
  | 'ours'
  | 'theirs'
  | 'both-ours-first'
  | 'both-theirs-first'
  | 'base'
  | 'manual'
type FilterMode = 'all' | 'conflicts' | 'auto'
type OutputStyle = 'clean' | 'markers-2way' | 'markers-diff3'
type PreviewView = 'annotated' | 'raw'
type PresetId = 'package-json' | 'ts-api-client' | 'docker-compose' | 'raw-git-conflict'

interface ConflictResolution {
  mode: ConflictResolutionMode
  manualText?: string
}

interface EditHunk {
  baseStart: number
  baseEnd: number
  targetStart: number
  targetEnd: number
}

interface MergedRegion {
  baseStart: number
  baseEnd: number
  oursHunks: EditHunk[]
  theirsHunks: EditHunk[]
}

interface MergeChunk {
  id: string
  kind: ChunkKind
  baseStartLine: number
  baseEndLine: number
  baseLines: string[]
  oursLines: string[]
  theirsLines: string[]
  resolvedLines: string[]
  conflictIndex?: number
}

type ImportedSegment =
  | { kind: 'clean'; lines: string[] }
  | { kind: 'conflict'; baseLines: string[]; oursLines: string[]; theirsLines: string[] }

interface ParsedConflictResult {
  ok: boolean
  error?: 'no-markers' | 'unclosed-marker' | 'malformed-marker'
  base: string
  ours: string
  theirs: string
  segments: ImportedSegment[]
  oursLabel?: string
  baseLabel?: string
  theirsLabel?: string
  conflictCount: number
  diff3Count: number
  twoWayCount: number
}

interface ImportNotice {
  conflictCount: number
  diff3Count: number
  twoWayCount: number
}

interface MergePreset {
  id: PresetId
  mode: InputMode
  filename: string
  oursLabel: string
  baseLabel: string
  theirsLabel: string
  base: string
  ours: string
  theirs: string
  rawConflict?: string
}

const MERGE_PRESETS: readonly MergePreset[] = [
  {
    id: 'package-json',
    mode: 'three-way',
    filename: 'package.json',
    oursLabel: 'HEAD (release/v2.4)',
    baseLabel: 'Common Base (v2.3)',
    theirsLabel: 'feat/vite-upgrade',
    base: `{
  "name": "@acme/web-studio",
  "version": "2.3.0",
  "private": true,
  "scripts": {
    "dev": "vite --port 3000",
    "preview": "vite preview",
    "build": "tsc -b && vite build",
    "test": "vitest run",
    "lint": "eslint src"
  },
  "dependencies": {
    "clsx": "^2.1.1",
    "lucide-react": "^0.460.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "eslint": "^9.15.0",
    "typescript": "^5.5.4",
    "vitest": "^2.1.4",
    "vite": "^5.4.0"
  }
}`,
    ours: `{
  "name": "@acme/web-studio",
  "version": "2.4.0",
  "private": true,
  "scripts": {
    "dev": "vite --port 5173 --host",
    "preview": "vite preview",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "lint": "eslint src",
    "lint:fix": "eslint src --fix"
  },
  "dependencies": {
    "clsx": "^2.1.1",
    "lucide-react": "^0.460.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "eslint": "^9.15.0",
    "typescript": "^5.7.2",
    "vitest": "^2.1.4",
    "vite": "^5.4.0"
  }
}`,
    theirs: `{
  "name": "@acme/web-studio",
  "version": "2.3.1-beta.1",
  "private": true,
  "scripts": {
    "dev": "vite --port 4000 --open",
    "preview": "vite preview",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "lint": "eslint src"
  },
  "dependencies": {
    "clsx": "^2.1.1",
    "lucide-react": "^0.460.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "eslint": "^9.15.0",
    "typescript": "^5.7.2",
    "vitest": "^2.1.4",
    "vite": "^6.1.0"
  }
}`,
  },
  {
    id: 'ts-api-client',
    mode: 'three-way',
    filename: 'api-client.ts',
    oursLabel: 'HEAD (main)',
    baseLabel: 'Common Base',
    theirsLabel: 'feat/resilient-fetch',
    base: `export interface ApiClientConfig {
  baseUrl: string
  timeoutMs: number
  retries: number
  authHeader: string
}

export const defaultConfig: ApiClientConfig = {
  baseUrl: '/api/v1',
  timeoutMs: 8000,
  retries: 1,
  authHeader: 'Authorization',
}

export async function requestJson<T>(path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers[defaultConfig.authHeader] = \`Bearer \${token}\`
  }

  const res = await fetch(\`\${defaultConfig.baseUrl}\${path}\`, { headers })
  if (!res.ok) {
    throw new Error(\`HTTP \${res.status}\`)
  }
  return (await res.json()) as T
}`,
    ours: `export interface ApiClientConfig {
  baseUrl: string
  timeoutMs: number
  retries: number
  authHeader: string
  tracePrefix: string
}

export const defaultConfig: ApiClientConfig = {
  baseUrl: '/api/v2',
  timeoutMs: 12000,
  retries: 2,
  authHeader: 'X-Session-Token',
  tracePrefix: 'web',
}

export async function requestJson<T>(path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Id': \`\${defaultConfig.tracePrefix}-\${Date.now()}\`,
  }
  if (token) {
    headers[defaultConfig.authHeader] = \`Bearer \${token}\`
  }

  const res = await fetch(\`\${defaultConfig.baseUrl}\${path}\`, { headers })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(\`API error \${res.status}: \${body}\`)
  }
  return (await res.json()) as T
}`,
    theirs: `export interface ApiClientConfig {
  baseUrl: string
  timeoutMs: number
  retries: number
  backoffMs: number
  authHeader: string
}

export const defaultConfig: ApiClientConfig = {
  baseUrl: '/api/v2',
  timeoutMs: 15000,
  retries: 3,
  backoffMs: 400,
  authHeader: 'Authorization',
}

export async function requestJson<T>(path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers[defaultConfig.authHeader] = \`Bearer \${token}\`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), defaultConfig.timeoutMs)
  const res = await fetch(\`\${defaultConfig.baseUrl}\${path}\`, {
    headers,
    signal: controller.signal,
  })
  clearTimeout(timer)
  if (!res.ok) {
    throw new Error(\`Request failed (\${res.status}) for \${path}\`)
  }
  return (await res.json()) as T
}`,
  },
  {
    id: 'docker-compose',
    mode: 'three-way',
    filename: 'docker-compose.yml',
    oursLabel: 'HEAD (prod-hardening)',
    baseLabel: 'Common Base',
    theirsLabel: 'feat/redis-cache',
    base: `services:
  api:
    image: ghcr.io/acme/api:1.8.0
    restart: unless-stopped
    ports:
      - "8080:8080"
    environment:
      NODE_ENV: production
      LOG_LEVEL: info
      PORT: "8080"
    deploy:
      replicas: 2

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: studio`,
    ours: `services:
  api:
    image: ghcr.io/acme/api:1.9.2-secure
    restart: always
    ports:
      - "8080:8080"
    environment:
      NODE_ENV: production
      LOG_LEVEL: warn
      NODE_OPTIONS: "--max-old-space-size=1024"
      PORT: "8080"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080/health"]
      interval: 15s
    deploy:
      replicas: 4

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: studio`,
    theirs: `services:
  api:
    image: ghcr.io/acme/api:1.9.0-cache
    restart: unless-stopped
    ports:
      - "8080:8080"
    environment:
      NODE_ENV: production
      LOG_LEVEL: debug
      REDIS_URL: "redis://redis:6379"
      PORT: "8080"
    deploy:
      replicas: 3

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: studio

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"`,
  },
  {
    id: 'raw-git-conflict',
    mode: 'git-conflict',
    filename: 'auth-middleware.ts',
    oursLabel: 'HEAD',
    baseLabel: 'merged common ancestors',
    theirsLabel: 'feat/jwt-rotation',
    base: '',
    ours: '',
    theirs: '',
    rawConflict: `import type { RequestContext } from './types'

export interface AuthPolicy {
<<<<<<< HEAD
  issuer: 'https://auth.acme.dev'
  clockToleranceSec: 5
  strictAudience: true
||||||| merged common ancestors
  issuer: 'https://auth.acme.dev'
  clockToleranceSec: 30
=======
  issuer: 'https://id.acme.dev'
  clockToleranceSec: 10
  allowKeyRotation: true
>>>>>>> feat/jwt-rotation
}

export function verifySession(ctx: RequestContext): boolean {
  const token = ctx.headers.get('authorization')
  if (!token) return false

<<<<<<< HEAD
  return token.startsWith('Bearer ') && token.length > 32
=======
  const [scheme, jwt] = token.split(' ')
  return scheme === 'Bearer' && Boolean(jwt && jwt.split('.').length === 3)
>>>>>>> feat/jwt-rotation
}`,
  },
]

interface CopyBundle {
  presetsEyebrow: string
  presetsTitle: string
  modeThreeWay: string
  modeGitImport: string
  presetLabels: Record<PresetId, string>
  swapOursTheirs: string
  ignoreTrailingWs: string
  branchOurs: string
  branchBase: string
  branchTheirs: string
  linesCount: (n: number) => string
  importHint: string
  importPlaceholder: string
  parseAndResolve: string
  loadRawSample: string
  detectedMarkers: (n: number) => string
  noMarkersDetected: string
  importErrorNoMarkers: string
  importErrorUnclosed: string
  importErrorMalformed: string
  importSuccessBanner: (total: number, diff3: number, twoWay: number) => string
  dismiss: string
  workbenchEyebrow: string
  workbenchTitle: string
  statTotalLines: string
  statAutoMerged: string
  statUnresolved: string
  statResolved: string
  statAllClear: string
  statNeedsAction: string
  filterAll: (n: number) => string
  filterConflicts: (n: number) => string
  filterAuto: (n: number) => string
  jumpNextUnresolved: string
  bulkOurs: string
  bulkTheirs: string
  bulkBoth: string
  bulkReset: string
  cleanEmptyConflicts: string
  cleanEmptyAuto: string
  emptyInputs: string
  chunkClean: string
  chunkAutoOurs: string
  chunkAutoTheirs: string
  chunkAutoBothSame: string
  chunkConflict: (n: number) => string
  unresolvedBadge: string
  resolvedBadge: (modeLabel: string) => string
  lineRange: (start: number, end: number) => string
  insertionPoint: (line: number) => string
  expandLines: (n: number) => string
  collapseLines: string
  actionOurs: string
  actionTheirs: string
  actionBothOT: string
  actionBothTO: string
  actionBase: string
  actionManual: string
  clearChoice: string
  colOurs: string
  colBase: string
  colTheirs: string
  emptyDeleted: string
  emptyInsertion: string
  manualEditorLabel: string
  manualFillOurs: string
  manualFillTheirs: string
  manualFillBoth: string
  resolvedPreviewLabel: string
  outputEyebrow: string
  outputTitle: string
  statusReady: string
  statusPending: (n: number) => string
  outputStyleLabel: string
  styleClean: string
  styleMarkers2Way: string
  styleMarkersDiff3: string
  viewAnnotated: string
  viewRaw: string
  filenameLabel: string
  copyMerged: string
  downloadMerged: string
  unresolvedFallbackNote: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsEyebrow: 'Input & Presets',
    presetsTitle: '3-Way Sources & Conflict Importer',
    modeThreeWay: '3-Way Inputs (Base / Ours / Theirs)',
    modeGitImport: 'Import Git Conflict File',
    presetLabels: {
      'package-json': 'package.json',
      'ts-api-client': 'TS API Client',
      'docker-compose': 'Docker YAML',
      'raw-git-conflict': 'Raw Git Conflict',
    },
    swapOursTheirs: 'Swap Ours ↔ Theirs',
    ignoreTrailingWs: 'Ignore trailing whitespace',
    branchOurs: 'Ours Label',
    branchBase: 'Base Label',
    branchTheirs: 'Theirs Label',
    linesCount: (n) => `${n} ${n === 1 ? 'line' : 'lines'}`,
    importHint: 'Supports standard 2-way (<<<<<<< / ======= / >>>>>>>) and diff3 (with ||||||| base) markers.',
    importPlaceholder: 'Paste a Git conflicted file with <<<<<<< / ======= / >>>>>>> markers here...',
    parseAndResolve: 'Parse Conflicts & Resolve',
    loadRawSample: 'Load Conflict Sample',
    detectedMarkers: (n) => `${n} conflict block${n === 1 ? '' : 's'} detected`,
    noMarkersDetected: 'No conflict markers detected yet',
    importErrorNoMarkers: 'No Git conflict markers (<<<<<<< / ======= / >>>>>>>) were found in the pasted text.',
    importErrorUnclosed: 'Found an unclosed conflict marker block. Make sure every <<<<<<< has a matching ======= and >>>>>>>.',
    importErrorMalformed: 'Malformed conflict markers detected (unexpected =======, |||||||, or >>>>>>> order).',
    importSuccessBanner: (total, diff3, twoWay) =>
      `Parsed ${total} conflict${total === 1 ? '' : 's'} (${diff3} diff3 with base, ${twoWay} 2-way) into Base / Ours / Theirs.`,
    dismiss: 'Dismiss',
    workbenchEyebrow: 'Conflict Workbench',
    workbenchTitle: 'Interactive Hunk-by-Hunk Merge',
    statTotalLines: 'Merged Lines',
    statAutoMerged: 'Auto-Merged Hunks',
    statUnresolved: 'Unresolved Conflicts',
    statResolved: 'Resolved Conflicts',
    statAllClear: 'Clean — ready to export',
    statNeedsAction: 'Action required',
    filterAll: (n) => `All Chunks (${n})`,
    filterConflicts: (n) => `Conflicts Only (${n})`,
    filterAuto: (n) => `Auto-Merged (${n})`,
    jumpNextUnresolved: 'Jump to Next Unresolved',
    bulkOurs: 'Accept All Ours',
    bulkTheirs: 'Accept All Theirs',
    bulkBoth: 'Accept All Both (Ours → Theirs)',
    bulkReset: 'Reset Choices',
    cleanEmptyConflicts: 'Zero conflicts detected — all changes merged cleanly!',
    cleanEmptyAuto: 'No auto-merged hunks in this comparison.',
    emptyInputs: 'Enter text in Base, Ours, and Theirs above to run a 3-way merge.',
    chunkClean: 'Unchanged Context',
    chunkAutoOurs: 'Auto-Merged · Ours',
    chunkAutoTheirs: 'Auto-Merged · Theirs',
    chunkAutoBothSame: 'Auto-Merged · Identical Both',
    chunkConflict: (n) => `Conflict #${n}`,
    unresolvedBadge: 'Unresolved',
    resolvedBadge: (mode) => `Resolved · ${mode}`,
    lineRange: (s, e) => (s === e ? `Base L${s}` : `Base L${s}–L${e}`),
    insertionPoint: (l) => `Insert @ Base L${l}`,
    expandLines: (n) => `Show all ${n} unchanged lines`,
    collapseLines: 'Collapse context',
    actionOurs: 'Accept Ours',
    actionTheirs: 'Accept Theirs',
    actionBothOT: 'Both (Ours + Theirs)',
    actionBothTO: 'Both (Theirs + Ours)',
    actionBase: 'Keep Base',
    actionManual: 'Manual Edit',
    clearChoice: 'Unresolve',
    colOurs: 'Ours',
    colBase: 'Base',
    colTheirs: 'Theirs',
    emptyDeleted: '(empty / deleted)',
    emptyInsertion: '(empty / insertion point)',
    manualEditorLabel: 'Manual Hunk Resolution',
    manualFillOurs: 'Seed Ours',
    manualFillTheirs: 'Seed Theirs',
    manualFillBoth: 'Seed Both',
    resolvedPreviewLabel: 'Selected Output for This Hunk',
    outputEyebrow: 'Live Output',
    outputTitle: 'Merged File & Export',
    statusReady: 'Ready · 0 Conflicts',
    statusPending: (n) => `${n} Unresolved`,
    outputStyleLabel: 'Output Style',
    styleClean: 'Clean Merged Result',
    styleMarkers2Way: 'Git Conflict Markers (2-way)',
    styleMarkersDiff3: 'Git Conflict Markers (diff3)',
    viewAnnotated: 'Annotated',
    viewRaw: 'Raw Text',
    filenameLabel: 'Export Filename',
    copyMerged: 'Copy Merged',
    downloadMerged: 'Download File',
    unresolvedFallbackNote: 'Unresolved conflicts still emit Git conflict markers until resolved.',
  },
  'zh-CN': {
    presetsEyebrow: '输入与预设',
    presetsTitle: '三方源码输入与 Git 冲突文件导入',
    modeThreeWay: '三方输入（Base / Ours / Theirs）',
    modeGitImport: '导入 Git 冲突文件',
    presetLabels: {
      'package-json': 'package.json 依赖冲突',
      'ts-api-client': 'TS API 客户端冲突',
      'docker-compose': 'Docker YAML 部署冲突',
      'raw-git-conflict': '原始 Git 冲突文件',
    },
    swapOursTheirs: '互换 Ours ↔ Theirs',
    ignoreTrailingWs: '忽略行尾空白',
    branchOurs: 'Ours 分支标签',
    branchBase: 'Base 共同祖先标签',
    branchTheirs: 'Theirs 分支标签',
    linesCount: (n) => `${n} 行`,
    importHint: '支持标准双段冲突标记（<<<<<<< / ======= / >>>>>>>）以及 diff3 标记（含 ||||||| Base）。',
    importPlaceholder: '在此粘贴包含 <<<<<<< / ======= / >>>>>>> 冲突标记的文件内容…',
    parseAndResolve: '解析冲突并进入工作台',
    loadRawSample: '载入冲突示例',
    detectedMarkers: (n) => `已检测到 ${n} 处冲突块`,
    noMarkersDetected: '暂未检测到 Git 冲突标记',
    importErrorNoMarkers: '粘贴文本中未找到 Git 冲突标记（<<<<<<< / ======= / >>>>>>>）。',
    importErrorUnclosed: '检测到未闭合的冲突块，请确认每组 <<<<<<< 都有对应的 ======= 与 >>>>>>>。',
    importErrorMalformed: '冲突标记格式异常（|||||||、======= 或 >>>>>>> 出现顺序有误）。',
    importSuccessBanner: (total, diff3, twoWay) =>
      `已解析 ${total} 处冲突（${diff3} 处含 diff3 Base，${twoWay} 处标准双段）并自动填充至 Base / Ours / Theirs。`,
    dismiss: '关闭',
    workbenchEyebrow: '冲突消解台',
    workbenchTitle: '逐块交互式三方合并工作台',
    statTotalLines: '合并后总行数',
    statAutoMerged: '自动合并块',
    statUnresolved: '未解决冲突',
    statResolved: '已解决冲突',
    statAllClear: '无冲突，可直接导出',
    statNeedsAction: '待处理',
    filterAll: (n) => `全部块 (${n})`,
    filterConflicts: (n) => `仅冲突 (${n})`,
    filterAuto: (n) => `仅自动合并 (${n})`,
    jumpNextUnresolved: '跳至下一处未解冲突',
    bulkOurs: '全部采纳 Ours',
    bulkTheirs: '全部采纳 Theirs',
    bulkBoth: '全部保留双方 (Ours → Theirs)',
    bulkReset: '重置选择',
    cleanEmptyConflicts: '未检测到冲突，所有变更均已无冲突自动合并！',
    cleanEmptyAuto: '当前对比中没有自动合并的变更块。',
    emptyInputs: '请在上方输入 Base、Ours 与 Theirs 内容以开始三方合并。',
    chunkClean: '未变更上下文',
    chunkAutoOurs: '自动合并 · 仅 Ours 修改',
    chunkAutoTheirs: '自动合并 · 仅 Theirs 修改',
    chunkAutoBothSame: '自动合并 · 双方改动一致',
    chunkConflict: (n) => `冲突 #${n}`,
    unresolvedBadge: '未解决',
    resolvedBadge: (mode) => `已解决 · ${mode}`,
    lineRange: (s, e) => (s === e ? `Base 第 ${s} 行` : `Base 第 ${s}–${e} 行`),
    insertionPoint: (l) => `Base 第 ${l} 行插入点`,
    expandLines: (n) => `展开全部 ${n} 行未变更代码`,
    collapseLines: '收起上下文',
    actionOurs: '采纳 Ours',
    actionTheirs: '采纳 Theirs',
    actionBothOT: '保留双方 (Ours + Theirs)',
    actionBothTO: '保留双方 (Theirs + Ours)',
    actionBase: '保留 Base',
    actionManual: '手工编辑',
    clearChoice: '撤销选择',
    colOurs: 'Ours（当前）',
    colBase: 'Base（祖先）',
    colTheirs: 'Theirs（传入）',
    emptyDeleted: '（空 / 已删除）',
    emptyInsertion: '（空 / 新增插入点）',
    manualEditorLabel: '当前冲突块手工编辑',
    manualFillOurs: '填入 Ours',
    manualFillTheirs: '填入 Theirs',
    manualFillBoth: '填入双方',
    resolvedPreviewLabel: '本块最终输出预览',
    outputEyebrow: '实时输出',
    outputTitle: '合并结果与导出',
    statusReady: '就绪 · 0 冲突',
    statusPending: (n) => `剩余 ${n} 处未解`,
    outputStyleLabel: '输出格式',
    styleClean: '干净合并结果',
    styleMarkers2Way: 'Git 冲突标记（2-way）',
    styleMarkersDiff3: 'Git 冲突标记（diff3）',
    viewAnnotated: '带行号高亮',
    viewRaw: '纯文本',
    filenameLabel: '导出文件名',
    copyMerged: '复制合并结果',
    downloadMerged: '下载文件',
    unresolvedFallbackNote: '尚未解决的冲突块在导出结果中仍会保留 Git 冲突标记。',
  },
  ja: {
    presetsEyebrow: '入力・プリセット',
    presetsTitle: '3-Way 入力＆Git コンフリクト取込',
    modeThreeWay: '3-Way 入力（Base / Ours / Theirs）',
    modeGitImport: 'Git コンフリクトファイル取込',
    presetLabels: {
      'package-json': 'package.json 競合',
      'ts-api-client': 'TS API クライアント',
      'docker-compose': 'Docker YAML 競合',
      'raw-git-conflict': '生 Git コンフリクト',
    },
    swapOursTheirs: 'Ours ↔ Theirs 入替',
    ignoreTrailingWs: '行末の空白を無視',
    branchOurs: 'Ours ラベル',
    branchBase: 'Base ラベル',
    branchTheirs: 'Theirs ラベル',
    linesCount: (n) => `${n} 行`,
    importHint: '標準 2-way（<<<<<<< / ======= / >>>>>>>）および diff3（||||||| Base 付き）形式に対応します。',
    importPlaceholder: '<<<<<<< / ======= / >>>>>>> を含む Git コンフリクトファイルを貼り付け…',
    parseAndResolve: 'コンフリクト解析＆解消へ',
    loadRawSample: 'サンプルを読込',
    detectedMarkers: (n) => `${n} 件のコンフリクトを検出`,
    noMarkersDetected: 'コンフリクトマーカー未検出',
    importErrorNoMarkers: '貼り付けたテキストに Git コンフリクトマーカー（<<<<<<< / ======= / >>>>>>>）が見つかりません。',
    importErrorUnclosed: '閉じていないコンフリクトブロックがあります。<<<<<<< に対応する ======= と >>>>>>> を確認してください。',
    importErrorMalformed: 'コンフリクトマーカーの順序が不正です（||||||| / ======= / >>>>>>>）。',
    importSuccessBanner: (total, diff3, twoWay) =>
      `${total} 件のコンフリクト（diff3: ${diff3} 件 / 2-way: ${twoWay} 件）を Base・Ours・Theirs に展開しました。`,
    dismiss: '閉じる',
    workbenchEyebrow: 'コンフリクト解消台',
    workbenchTitle: 'ハンク単位の対話型マージワークベンチ',
    statTotalLines: 'マージ後行数',
    statAutoMerged: '自動マージ数',
    statUnresolved: '未解消コンフリクト',
    statResolved: '解消済み',
    statAllClear: '競合なし・出力可能',
    statNeedsAction: '要対応',
    filterAll: (n) => `すべて (${n})`,
    filterConflicts: (n) => `コンフリクトのみ (${n})`,
    filterAuto: (n) => `自動マージ (${n})`,
    jumpNextUnresolved: '次の未解消へ移動',
    bulkOurs: 'すべて Ours を採用',
    bulkTheirs: 'すべて Theirs を採用',
    bulkBoth: 'すべて両方 (Ours → Theirs)',
    bulkReset: '選択をリセット',
    cleanEmptyConflicts: 'コンフリクトはありません。すべての変更が自動マージされました！',
    cleanEmptyAuto: '自動マージされたハンクはありません。',
    emptyInputs: '上部の Base・Ours・Theirs にテキストを入力すると 3-Way マージを実行します。',
    chunkClean: '変更なし',
    chunkAutoOurs: '自動マージ · Ours',
    chunkAutoTheirs: '自動マージ · Theirs',
    chunkAutoBothSame: '自動マージ · 両側同一',
    chunkConflict: (n) => `コンフリクト #${n}`,
    unresolvedBadge: '未解消',
    resolvedBadge: (mode) => `解消済 · ${mode}`,
    lineRange: (s, e) => (s === e ? `Base L${s}` : `Base L${s}–L${e}`),
    insertionPoint: (l) => `Base L${l} 挿入点`,
    expandLines: (n) => `変更なしの ${n} 行をすべて表示`,
    collapseLines: '折りたたむ',
    actionOurs: 'Ours を採用',
    actionTheirs: 'Theirs を採用',
    actionBothOT: '両方 (Ours + Theirs)',
    actionBothTO: '両方 (Theirs + Ours)',
    actionBase: 'Base を維持',
    actionManual: '手動編集',
    clearChoice: '解除',
    colOurs: 'Ours（現在）',
    colBase: 'Base（共通祖先）',
    colTheirs: 'Theirs（取り込み）',
    emptyDeleted: '（空 / 削除）',
    emptyInsertion: '（空 / 挿入点）',
    manualEditorLabel: 'ハンク手動編集',
    manualFillOurs: 'Ours を入力',
    manualFillTheirs: 'Theirs を入力',
    manualFillBoth: '両方を入力',
    resolvedPreviewLabel: 'このハンクの出力プレビュー',
    outputEyebrow: 'ライブ出力',
    outputTitle: 'マージ結果＆エクスポート',
    statusReady: '完了 · 競合 0 件',
    statusPending: (n) => `未解消 ${n} 件`,
    outputStyleLabel: '出力形式',
    styleClean: 'クリーンなマージ結果',
    styleMarkers2Way: 'Git コンフリクトマーカー (2-way)',
    styleMarkersDiff3: 'Git コンフリクトマーカー (diff3)',
    viewAnnotated: '行番号・色分け',
    viewRaw: 'プレーンテキスト',
    filenameLabel: '出力ファイル名',
    copyMerged: '結果をコピー',
    downloadMerged: 'ファイル保存',
    unresolvedFallbackNote: '未解消のコンフリクトには引き続き Git コンフリクトマーカーが出力されます。',
  },
}

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

function splitLines(text: string): string[] {
  const normalized = normalizeNewlines(text)
  return normalized === '' ? [] : normalized.split('\n')
}

function compareLine(a: string, b: string, ignoreTrailingWs: boolean): boolean {
  if (!ignoreTrailingWs) return a === b
  return a.replace(/[ \t]+$/, '') === b.replace(/[ \t]+$/, '')
}

function linesEqual(a: string[], b: string[], ignoreTrailingWs: boolean): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (!compareLine(a[i], b[i], ignoreTrailingWs)) return false
  }
  return true
}

function extractEditHunks(
  baseLines: string[],
  targetLines: string[],
  ignoreTrailingWs: boolean,
): EditHunk[] {
  const parts = diffArrays(baseLines, targetLines, {
    comparator: (left, right) => compareLine(left, right, ignoreTrailingWs),
  })

  const hunks: EditHunk[] = []
  let bIdx = 0
  let tIdx = 0
  let current: EditHunk | null = null

  for (const part of parts) {
    const len = part.value.length
    if (!part.added && !part.removed) {
      if (current) {
        hunks.push(current)
        current = null
      }
      bIdx += len
      tIdx += len
    } else {
      if (!current) {
        current = {
          baseStart: bIdx,
          baseEnd: bIdx,
          targetStart: tIdx,
          targetEnd: tIdx,
        }
      }
      if (part.removed) {
        bIdx += len
        current.baseEnd = bIdx
      }
      if (part.added) {
        tIdx += len
        current.targetEnd = tIdx
      }
    }
  }

  if (current) {
    hunks.push(current)
  }

  return hunks
}

function fnv1aHash(input: string): string {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function computeThreeWayMerge(
  baseText: string,
  oursText: string,
  theirsText: string,
  ignoreTrailingWs: boolean,
): MergeChunk[] {
  const baseLines = splitLines(baseText)
  const oursLines = splitLines(oursText)
  const theirsLines = splitLines(theirsText)

  if (baseLines.length === 0 && oursLines.length === 0 && theirsLines.length === 0) {
    return []
  }

  const oursHunks = extractEditHunks(baseLines, oursLines, ignoreTrailingWs)
  const theirsHunks = extractEditHunks(baseLines, theirsLines, ignoreTrailingWs)

  const tagged: Array<{ side: 'ours' | 'theirs'; hunk: EditHunk }> = [
    ...oursHunks.map((hunk) => ({ side: 'ours' as const, hunk })),
    ...theirsHunks.map((hunk) => ({ side: 'theirs' as const, hunk })),
  ]

  tagged.sort((a, b) => {
    if (a.hunk.baseStart !== b.hunk.baseStart) {
      return a.hunk.baseStart - b.hunk.baseStart
    }
    return a.hunk.baseEnd - b.hunk.baseEnd
  })

  const regions: MergedRegion[] = []
  for (const item of tagged) {
    const prev = regions[regions.length - 1]
    if (prev && item.hunk.baseStart <= prev.baseEnd) {
      prev.baseEnd = Math.max(prev.baseEnd, item.hunk.baseEnd)
      if (item.side === 'ours') {
        prev.oursHunks.push(item.hunk)
      } else {
        prev.theirsHunks.push(item.hunk)
      }
    } else {
      regions.push({
        baseStart: item.hunk.baseStart,
        baseEnd: item.hunk.baseEnd,
        oursHunks: item.side === 'ours' ? [item.hunk] : [],
        theirsHunks: item.side === 'theirs' ? [item.hunk] : [],
      })
    }
  }

  const chunks: MergeChunk[] = []
  const sigCount = new Map<string, number>()
  let cursor = 0
  let oursDelta = 0
  let theirsDelta = 0
  let conflictCounter = 0

  for (const region of regions) {
    if (region.baseStart > cursor) {
      const cleanBase = baseLines.slice(cursor, region.baseStart)
      const cleanOurs = oursLines.slice(cursor + oursDelta, region.baseStart + oursDelta)
      const cleanTheirs = theirsLines.slice(cursor + theirsDelta, region.baseStart + theirsDelta)
      chunks.push({
        id: `clean-${cursor}-${region.baseStart}`,
        kind: 'clean',
        baseStartLine: cursor + 1,
        baseEndLine: region.baseStart,
        baseLines: cleanBase,
        oursLines: cleanOurs,
        theirsLines: cleanTheirs,
        resolvedLines: cleanOurs,
      })
    }

    const oursStart = region.baseStart + oursDelta
    for (const h of region.oursHunks) {
      oursDelta += h.targetEnd - h.targetStart - (h.baseEnd - h.baseStart)
    }
    const oursEnd = region.baseEnd + oursDelta

    const theirsStart = region.baseStart + theirsDelta
    for (const h of region.theirsHunks) {
      theirsDelta += h.targetEnd - h.targetStart - (h.baseEnd - h.baseStart)
    }
    const theirsEnd = region.baseEnd + theirsDelta

    const baseSlice = baseLines.slice(region.baseStart, region.baseEnd)
    const oursSlice = oursLines.slice(oursStart, oursEnd)
    const theirsSlice = theirsLines.slice(theirsStart, theirsEnd)

    const oursChanged = region.oursHunks.length > 0
    const theirsChanged = region.theirsHunks.length > 0

    let kind: ChunkKind
    let resolvedLines: string[] = []
    let conflictIndex: number | undefined

    if (oursChanged && !theirsChanged) {
      kind = 'auto-ours'
      resolvedLines = oursSlice
    } else if (!oursChanged && theirsChanged) {
      kind = 'auto-theirs'
      resolvedLines = theirsSlice
    } else if (linesEqual(oursSlice, theirsSlice, ignoreTrailingWs)) {
      kind = 'auto-both-same'
      resolvedLines = oursSlice
    } else {
      kind = 'conflict'
      conflictCounter += 1
      conflictIndex = conflictCounter
    }

    const rawSig = `${kind}\0${baseSlice.join('\n')}\0${oursSlice.join('\n')}\0${theirsSlice.join('\n')}`
    const sigHash = fnv1aHash(rawSig)
    const occ = (sigCount.get(sigHash) ?? 0) + 1
    sigCount.set(sigHash, occ)

    chunks.push({
      id: `${kind}-${sigHash}-${occ}`,
      kind,
      baseStartLine: region.baseStart + 1,
      baseEndLine: region.baseEnd,
      baseLines: baseSlice,
      oursLines: oursSlice,
      theirsLines: theirsSlice,
      resolvedLines,
      conflictIndex,
    })

    cursor = region.baseEnd
  }

  if (cursor < baseLines.length) {
    const cleanBase = baseLines.slice(cursor)
    const cleanOurs = oursLines.slice(cursor + oursDelta)
    const cleanTheirs = theirsLines.slice(cursor + theirsDelta)
    chunks.push({
      id: `clean-${cursor}-${baseLines.length}`,
      kind: 'clean',
      baseStartLine: cursor + 1,
      baseEndLine: baseLines.length,
      baseLines: cleanBase,
      oursLines: cleanOurs,
      theirsLines: cleanTheirs,
      resolvedLines: cleanOurs,
    })
  }

  return chunks
}

function detectConflictMarkersCount(raw: string): number {
  const lines = splitLines(raw)
  let count = 0
  for (const line of lines) {
    if (/^<{7,}(?:\s|$)/.test(line)) {
      count += 1
    }
  }
  return count
}

function parseGitConflictFile(raw: string): ParsedConflictResult {
  const lines = splitLines(raw)
  const baseOut: string[] = []
  const oursOut: string[] = []
  const theirsOut: string[] = []
  const segments: ImportedSegment[] = []
  let curClean: string[] = []

  const flushClean = () => {
    if (curClean.length > 0) {
      segments.push({ kind: 'clean', lines: curClean })
      curClean = []
    }
  }

  let state: 'normal' | 'ours' | 'base' | 'theirs' = 'normal'
  let curOurs: string[] = []
  let curBase: string[] = []
  let curTheirs: string[] = []
  let hasBaseSection = false

  let oursLabel: string | undefined
  let baseLabel: string | undefined
  let theirsLabel: string | undefined
  let conflictCount = 0
  let diff3Count = 0
  let twoWayCount = 0

  for (const line of lines) {
    const startMatch = line.match(/^<{7,}(?:\s+(.*))?$/)

    if (state === 'normal') {
      if (startMatch) {
        flushClean()
        state = 'ours'
        curOurs = []
        curBase = []
        curTheirs = []
        hasBaseSection = false
        const label = startMatch[1]?.trim()
        if (label && !oursLabel) {
          oursLabel = label
        }
        continue
      }

      curClean.push(line)
      baseOut.push(line)
      oursOut.push(line)
      theirsOut.push(line)
      continue
    }

    if (startMatch) {
      return {
        ok: false,
        error: 'malformed-marker',
        base: '',
        ours: '',
        theirs: '',
        segments: [],
        conflictCount: 0,
        diff3Count: 0,
        twoWayCount: 0,
      }
    }

    const baseMatch = line.match(/^\|{7,}(?:\s+(.*))?$/)
    const sepMatch = /^={7,}\s*$/.test(line)
    const endMatch = line.match(/^>{7,}(?:\s+(.*))?$/)

    if (baseMatch) {
      if (state !== 'ours') {
        return {
          ok: false,
          error: 'malformed-marker',
          base: '',
          ours: '',
          theirs: '',
          segments: [],
          conflictCount: 0,
          diff3Count: 0,
          twoWayCount: 0,
        }
      }
      state = 'base'
      hasBaseSection = true
      const label = baseMatch[1]?.trim()
      if (label && !baseLabel) {
        baseLabel = label
      }
      continue
    }

    if (sepMatch) {
      if (state !== 'ours' && state !== 'base') {
        return {
          ok: false,
          error: 'malformed-marker',
          base: '',
          ours: '',
          theirs: '',
          segments: [],
          conflictCount: 0,
          diff3Count: 0,
          twoWayCount: 0,
        }
      }
      state = 'theirs'
      continue
    }

    if (endMatch) {
      if (state !== 'theirs') {
        return {
          ok: false,
          error: 'malformed-marker',
          base: '',
          ours: '',
          theirs: '',
          segments: [],
          conflictCount: 0,
          diff3Count: 0,
          twoWayCount: 0,
        }
      }
      const label = endMatch[1]?.trim()
      if (label && !theirsLabel) {
        theirsLabel = label
      }

      conflictCount += 1
      oursOut.push(...curOurs)
      theirsOut.push(...curTheirs)

      if (hasBaseSection) {
        diff3Count += 1
        baseOut.push(...curBase)
      } else {
        twoWayCount += 1
      }

      segments.push({
        kind: 'conflict',
        baseLines: hasBaseSection ? [...curBase] : [],
        oursLines: [...curOurs],
        theirsLines: [...curTheirs],
      })

      state = 'normal'
      continue
    }

    if (state === 'ours') {
      curOurs.push(line)
    } else if (state === 'base') {
      curBase.push(line)
    } else {
      curTheirs.push(line)
    }
  }

  flushClean()

  if (state !== 'normal') {
    return {
      ok: false,
      error: 'unclosed-marker',
      base: '',
      ours: '',
      theirs: '',
      segments: [],
      conflictCount: 0,
      diff3Count: 0,
      twoWayCount: 0,
    }
  }

  if (conflictCount === 0) {
    return {
      ok: false,
      error: 'no-markers',
      base: '',
      ours: '',
      theirs: '',
      segments: [],
      conflictCount: 0,
      diff3Count: 0,
      twoWayCount: 0,
    }
  }

  return {
    ok: true,
    base: baseOut.join('\n'),
    ours: oursOut.join('\n'),
    theirs: theirsOut.join('\n'),
    segments,
    oursLabel,
    baseLabel,
    theirsLabel,
    conflictCount,
    diff3Count,
    twoWayCount,
  }
}

function buildChunksFromImportedSegments(
  segments: ImportedSegment[],
  ignoreTrailingWs: boolean,
): MergeChunk[] {
  const chunks: MergeChunk[] = []
  const sigCount = new Map<string, number>()
  let baseCursor = 0
  let conflictCounter = 0

  for (const seg of segments) {
    if (seg.kind === 'clean') {
      const start = baseCursor
      baseCursor += seg.lines.length
      chunks.push({
        id: `clean-${start}-${baseCursor}`,
        kind: 'clean',
        baseStartLine: start + 1,
        baseEndLine: baseCursor,
        baseLines: seg.lines,
        oursLines: seg.lines,
        theirsLines: seg.lines,
        resolvedLines: seg.lines,
      })
      continue
    }

    const start = baseCursor
    baseCursor += seg.baseLines.length
    const isSame = linesEqual(seg.oursLines, seg.theirsLines, ignoreTrailingWs)
    const kind: ChunkKind = isSame ? 'auto-both-same' : 'conflict'
    let conflictIndex: number | undefined
    if (kind === 'conflict') {
      conflictCounter += 1
      conflictIndex = conflictCounter
    }

    const rawSig = `${kind}\0${seg.baseLines.join('\n')}\0${seg.oursLines.join('\n')}\0${seg.theirsLines.join('\n')}`
    const sigHash = fnv1aHash(rawSig)
    const occ = (sigCount.get(sigHash) ?? 0) + 1
    sigCount.set(sigHash, occ)

    chunks.push({
      id: `${kind}-${sigHash}-${occ}`,
      kind,
      baseStartLine: start + 1,
      baseEndLine: baseCursor,
      baseLines: seg.baseLines,
      oursLines: seg.oursLines,
      theirsLines: seg.theirsLines,
      resolvedLines: isSame ? seg.oursLines : [],
      conflictIndex,
    })
  }

  return chunks
}

function getConflictResolvedLines(
  chunk: MergeChunk,
  resolution: ConflictResolution,
): string[] {
  switch (resolution.mode) {
    case 'ours':
      return chunk.oursLines
    case 'theirs':
      return chunk.theirsLines
    case 'both-ours-first':
      return [...chunk.oursLines, ...chunk.theirsLines]
    case 'both-theirs-first':
      return [...chunk.theirsLines, ...chunk.oursLines]
    case 'base':
      return chunk.baseLines
    case 'manual':
      return splitLines(resolution.manualText ?? '')
  }
}

function buildMarkerLines(
  chunk: MergeChunk,
  style: '2way' | 'diff3',
  oursLabel: string,
  baseLabel: string,
  theirsLabel: string,
): string[] {
  const out: string[] = [`<<<<<<< ${oursLabel || 'HEAD'}`]
  out.push(...chunk.oursLines)
  if (style === 'diff3') {
    out.push(`||||||| ${baseLabel || 'base'}`)
    out.push(...chunk.baseLines)
  }
  out.push('=======')
  out.push(...chunk.theirsLines)
  out.push(`>>>>>>> ${theirsLabel || 'theirs'}`)
  return out
}

function buildMergedLines(
  chunks: MergeChunk[],
  resolutions: Record<string, ConflictResolution>,
  outputStyle: OutputStyle,
  oursLabel: string,
  baseLabel: string,
  theirsLabel: string,
): Array<{ text: string; tone: 'normal' | 'marker' | 'auto' | 'resolved' }> {
  const result: Array<{ text: string; tone: 'normal' | 'marker' | 'auto' | 'resolved' }> = []

  for (const chunk of chunks) {
    if (chunk.kind === 'clean') {
      for (const line of chunk.resolvedLines) {
        result.push({ text: line, tone: 'normal' })
      }
    } else if (chunk.kind !== 'conflict') {
      for (const line of chunk.resolvedLines) {
        result.push({ text: line, tone: 'auto' })
      }
    } else if (outputStyle === 'markers-2way') {
      for (const line of buildMarkerLines(chunk, '2way', oursLabel, baseLabel, theirsLabel)) {
        const isMarker = /^(<{7}|={7}|>{7})/.test(line)
        result.push({ text: line, tone: isMarker ? 'marker' : 'normal' })
      }
    } else if (outputStyle === 'markers-diff3') {
      for (const line of buildMarkerLines(chunk, 'diff3', oursLabel, baseLabel, theirsLabel)) {
        const isMarker = /^(<{7}|\|{7}|={7}|>{7})/.test(line)
        result.push({ text: line, tone: isMarker ? 'marker' : 'normal' })
      }
    } else {
      const resolution = resolutions[chunk.id]
      if (resolution) {
        for (const line of getConflictResolvedLines(chunk, resolution)) {
          result.push({ text: line, tone: 'resolved' })
        }
      } else {
        for (const line of buildMarkerLines(chunk, '2way', oursLabel, baseLabel, theirsLabel)) {
          const isMarker = /^(<{7}|={7}|>{7})/.test(line)
          result.push({ text: line, tone: isMarker ? 'marker' : 'normal' })
        }
      }
    }
  }

  return result
}

function getResolutionLabel(mode: ConflictResolutionMode, copy: CopyBundle): string {
  switch (mode) {
    case 'ours':
      return copy.actionOurs
    case 'theirs':
      return copy.actionTheirs
    case 'both-ours-first':
      return copy.actionBothOT
    case 'both-theirs-first':
      return copy.actionBothTO
    case 'base':
      return copy.actionBase
    case 'manual':
      return copy.actionManual
  }
}

export function ThreeWayMergeResolverTool() {
  const copy = useLocalizedCopy(COPY)
  const initialPreset = MERGE_PRESETS[0]

  const [inputMode, setInputMode] = useState<InputMode>('three-way')
  const [activePreset, setActivePreset] = useState<PresetId | null>(null)

  const [oursLabel, setOursLabel] = useState(initialPreset.oursLabel)
  const [baseLabel, setBaseLabel] = useState(initialPreset.baseLabel)
  const [theirsLabel, setTheirsLabel] = useState(initialPreset.theirsLabel)

  const [baseText, setBaseText] = useState('')
  const [oursText, setOursText] = useState('')
  const [theirsText, setTheirsText] = useState('')
  const [importedSegments, setImportedSegments] = useState<ImportedSegment[] | null>(null)

  const [rawConflictInput, setRawConflictInput] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<ImportNotice | null>(null)

  const [ignoreTrailingWs, setIgnoreTrailingWs] = useState(false)
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [outputStyle, setOutputStyle] = useState<OutputStyle>('clean')
  const [previewView, setPreviewView] = useState<PreviewView>('annotated')
  const [filename, setFilename] = useState(initialPreset.filename)

  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({})
  const [expandedCleanIds, setExpandedCleanIds] = useState<Record<string, boolean>>({})
  const [focusedConflictId, setFocusedConflictId] = useState<string | null>(null)
  const [jumpCursor, setJumpCursor] = useState(0)

  const workbenchRef = useRef<HTMLDivElement | null>(null)
  const hunkRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const chunks = useMemo(
    () =>
      importedSegments
        ? buildChunksFromImportedSegments(importedSegments, ignoreTrailingWs)
        : computeThreeWayMerge(baseText, oursText, theirsText, ignoreTrailingWs),
    [importedSegments, baseText, oursText, theirsText, ignoreTrailingWs],
  )

  const conflictChunks = useMemo(
    () => chunks.filter((c) => c.kind === 'conflict'),
    [chunks],
  )

  const autoMergedChunks = useMemo(
    () =>
      chunks.filter(
        (c) =>
          c.kind === 'auto-ours' ||
          c.kind === 'auto-theirs' ||
          c.kind === 'auto-both-same',
      ),
    [chunks],
  )

  const unresolvedConflicts = useMemo(
    () => conflictChunks.filter((c) => !resolutions[c.id]),
    [conflictChunks, resolutions],
  )

  const resolvedConflictCount = conflictChunks.length - unresolvedConflicts.length

  const visibleChunks = useMemo(() => {
    if (filterMode === 'conflicts') return conflictChunks
    if (filterMode === 'auto') return autoMergedChunks
    return chunks
  }, [chunks, conflictChunks, autoMergedChunks, filterMode])

  const mergedLines = useMemo(
    () =>
      buildMergedLines(
        chunks,
        resolutions,
        outputStyle,
        oursLabel,
        baseLabel,
        theirsLabel,
      ),
    [chunks, resolutions, outputStyle, oursLabel, baseLabel, theirsLabel],
  )

  const mergedText = useMemo(
    () => mergedLines.map((l) => l.text).join('\n'),
    [mergedLines],
  )

  const detectedRawConflicts = useMemo(
    () => detectConflictMarkersCount(rawConflictInput),
    [rawConflictInput],
  )

  const handleLoadPreset = useCallback((preset: MergePreset) => {
    setActivePreset(preset.id)
    setImportedSegments(null)
    setImportError(null)
    setImportNotice(null)
    setFilename(preset.filename)
    setResolutions({})
    setExpandedCleanIds({})
    setFocusedConflictId(null)
    setJumpCursor(0)

    if (preset.mode === 'git-conflict' && preset.rawConflict) {
      setInputMode('git-conflict')
      setRawConflictInput(preset.rawConflict)
    } else {
      setInputMode('three-way')
      setOursLabel(preset.oursLabel)
      setBaseLabel(preset.baseLabel)
      setTheirsLabel(preset.theirsLabel)
      setBaseText(preset.base)
      setOursText(preset.ours)
      setTheirsText(preset.theirs)
    }
  }, [])

  const handleSwapOursTheirs = useCallback(() => {
    setOursText(theirsText)
    setTheirsText(oursText)
    setOursLabel(theirsLabel)
    setTheirsLabel(oursLabel)
    setImportedSegments((prev) =>
      prev
        ? prev.map((seg) =>
            seg.kind === 'conflict'
              ? { ...seg, oursLines: seg.theirsLines, theirsLines: seg.oursLines }
              : seg,
          )
        : null,
    )
    setResolutions({})
    setFocusedConflictId(null)
    setActivePreset(null)
  }, [oursText, theirsText, oursLabel, theirsLabel])

  const handleParseGitConflict = useCallback(() => {
    const parsed = parseGitConflictFile(rawConflictInput)
    if (!parsed.ok) {
      if (parsed.error === 'unclosed-marker') {
        setImportError(copy.importErrorUnclosed)
      } else if (parsed.error === 'malformed-marker') {
        setImportError(copy.importErrorMalformed)
      } else {
        setImportError(copy.importErrorNoMarkers)
      }
      return
    }

    setImportError(null)
    setBaseText(parsed.base)
    setOursText(parsed.ours)
    setTheirsText(parsed.theirs)
    setImportedSegments(parsed.segments)
    if (parsed.oursLabel) setOursLabel(parsed.oursLabel)
    if (parsed.baseLabel) setBaseLabel(parsed.baseLabel)
    if (parsed.theirsLabel) setTheirsLabel(parsed.theirsLabel)
    setResolutions({})
    setExpandedCleanIds({})
    setFocusedConflictId(null)
    setJumpCursor(0)
    setFilterMode('all')
    setInputMode('three-way')
    setImportNotice({
      conflictCount: parsed.conflictCount,
      diff3Count: parsed.diff3Count,
      twoWayCount: parsed.twoWayCount,
    })

    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [rawConflictInput, copy])

  const setConflictChoice = useCallback(
    (chunk: MergeChunk, mode: ConflictResolutionMode) => {
      setResolutions((prev) => {
        if (mode === 'manual') {
          const existing = prev[chunk.id]
          const seed =
            existing?.mode === 'manual'
              ? existing.manualText ?? ''
              : existing
                ? getConflictResolvedLines(chunk, existing).join('\n')
                : [...chunk.oursLines, ...chunk.theirsLines].join('\n')
          return {
            ...prev,
            [chunk.id]: { mode: 'manual', manualText: seed },
          }
        }
        return {
          ...prev,
          [chunk.id]: { mode },
        }
      })
    },
    [],
  )

  const updateManualText = useCallback((chunkId: string, nextText: string) => {
    setResolutions((prev) => ({
      ...prev,
      [chunkId]: { mode: 'manual', manualText: nextText },
    }))
  }, [])

  const clearConflictChoice = useCallback((chunkId: string) => {
    setResolutions((prev) => {
      const next = { ...prev }
      delete next[chunkId]
      return next
    })
  }, [])

  const handleBulkResolve = useCallback(
    (mode: 'ours' | 'theirs' | 'both-ours-first') => {
      setResolutions((prev) => {
        const next = { ...prev }
        for (const chunk of conflictChunks) {
          next[chunk.id] = { mode }
        }
        return next
      })
      setFocusedConflictId(null)
    },
    [conflictChunks],
  )

  const handleResetChoices = useCallback(() => {
    setResolutions({})
    setFocusedConflictId(null)
    setJumpCursor(0)
  }, [])

  const handleJumpNextUnresolved = useCallback(() => {
    if (unresolvedConflicts.length === 0) return
    if (filterMode === 'auto') {
      setFilterMode('all')
    }
    const idx = jumpCursor % unresolvedConflicts.length
    const target = unresolvedConflicts[idx]
    setJumpCursor((idx + 1) % unresolvedConflicts.length)
    setFocusedConflictId(target.id)

    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const el = hunkRefs.current[target.id]
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    }
  }, [unresolvedConflicts, jumpCursor, filterMode])

  const handleDownload = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const safeName = filename.trim() || 'merged.txt'
    const blob = new Blob([mergedText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = safeName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }, [filename, mergedText])

  const applyExtension = useCallback((ext: string) => {
    setFilename((prev) => {
      const base = (prev.trim() || 'merged').replace(/\.[^./\\]+$/, '')
      return `${base}${ext}`
    })
  }, [])

  const oursLineCount = useMemo(() => splitLines(oursText).length, [oursText])
  const baseLineCount = useMemo(() => splitLines(baseText).length, [baseText])
  const theirsLineCount = useMemo(() => splitLines(theirsText).length, [theirsText])

  return (
    <div className="space-y-4">
      {/* Panel 1: Presets & Dual Input Source */}
      <ToolPanel
        eyebrow={copy.presetsEyebrow}
        title={copy.presetsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {MERGE_PRESETS.map((preset) => (
              <ToolButton
                key={preset.id}
                size="sm"
                variant={activePreset === preset.id ? 'primary' : 'ghost'}
                onClick={() => handleLoadPreset(preset)}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.presetLabels[preset.id]}</span>
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="space-y-4">
          {/* Dual Mode Switcher + Options */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pt-border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                size="sm"
                variant={inputMode === 'three-way' ? 'primary' : 'secondary'}
                onClick={() => setInputMode('three-way')}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{copy.modeThreeWay}</span>
              </ToolButton>
              <ToolButton
                size="sm"
                variant={inputMode === 'git-conflict' ? 'primary' : 'secondary'}
                onClick={() => setInputMode('git-conflict')}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{copy.modeGitImport}</span>
              </ToolButton>
            </div>

            {inputMode === 'three-way' && (
              <div className="flex flex-wrap items-center gap-3">
                <ToolToggle
                  checked={ignoreTrailingWs}
                  onChange={setIgnoreTrailingWs}
                  label={copy.ignoreTrailingWs}
                />
                <ToolButton size="sm" variant="ghost" onClick={handleSwapOursTheirs}>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{copy.swapOursTheirs}</span>
                </ToolButton>
              </div>
            )}
          </div>

          {importNotice && inputMode === 'three-way' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] px-3 py-2 text-xs text-[var(--pt-diff-add-ink)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {copy.importSuccessBanner(
                    importNotice.conflictCount,
                    importNotice.diff3Count,
                    importNotice.twoWayCount,
                  )}
                </span>
              </div>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setImportNotice(null)}
              >
                {copy.dismiss}
              </ToolButton>
            </div>
          )}

          {inputMode === 'three-way' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Ours */}
              <div className="space-y-2">
                <ToolField
                  label={copy.branchOurs}
                  actions={
                    <ToolBadge tone="accent2">{copy.linesCount(oursLineCount)}</ToolBadge>
                  }
                >
                  <ToolInput
                    value={oursLabel}
                    onChange={(e) => setOursLabel(e.target.value)}
                    placeholder="HEAD (Ours)"
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolTextarea
                  rows={12}
                  spellCheck={false}
                  value={oursText}
                  onChange={(e) => {
                    setOursText(e.target.value)
                    setImportedSegments(null)
                    setActivePreset(null)
                  }}
                  placeholder={initialPreset.ours}
                  className="w-full pt-mono text-xs leading-relaxed"
                />
              </div>

              {/* Base */}
              <div className="space-y-2">
                <ToolField
                  label={copy.branchBase}
                  actions={
                    <ToolBadge tone="neutral">{copy.linesCount(baseLineCount)}</ToolBadge>
                  }
                >
                  <ToolInput
                    value={baseLabel}
                    onChange={(e) => setBaseLabel(e.target.value)}
                    placeholder="Common Base"
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolTextarea
                  rows={12}
                  spellCheck={false}
                  value={baseText}
                  onChange={(e) => {
                    setBaseText(e.target.value)
                    setImportedSegments(null)
                    setActivePreset(null)
                  }}
                  placeholder={initialPreset.base}
                  className="w-full pt-mono text-xs leading-relaxed"
                />
              </div>

              {/* Theirs */}
              <div className="space-y-2">
                <ToolField
                  label={copy.branchTheirs}
                  actions={
                    <ToolBadge tone="accent">{copy.linesCount(theirsLineCount)}</ToolBadge>
                  }
                >
                  <ToolInput
                    value={theirsLabel}
                    onChange={(e) => setTheirsLabel(e.target.value)}
                    placeholder="feature (Theirs)"
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolTextarea
                  rows={12}
                  spellCheck={false}
                  value={theirsText}
                  onChange={(e) => {
                    setTheirsText(e.target.value)
                    setImportedSegments(null)
                    setActivePreset(null)
                  }}
                  placeholder={initialPreset.theirs}
                  className="w-full pt-mono text-xs leading-relaxed"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.importHint}</p>
                <ToolBadge tone={detectedRawConflicts > 0 ? 'accent' : 'neutral'}>
                  {detectedRawConflicts > 0
                    ? copy.detectedMarkers(detectedRawConflicts)
                    : copy.noMarkersDetected}
                </ToolBadge>
              </div>

              <ToolTextarea
                rows={14}
                spellCheck={false}
                value={rawConflictInput}
                onChange={(e) => {
                  setRawConflictInput(e.target.value)
                  setImportError(null)
                }}
                placeholder={MERGE_PRESETS[3].rawConflict ?? copy.importPlaceholder}
                className="w-full pt-mono text-xs leading-relaxed"
              />

              {importError && (
                <div className="flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-diff-del-bg)] px-3 py-2 text-xs text-[var(--pt-diff-del-ink)]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="primary"
                  onClick={handleParseGitConflict}
                  disabled={!rawConflictInput.trim()}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>{copy.parseAndResolve}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  onClick={() => {
                    const sample = MERGE_PRESETS[3]
                    setRawConflictInput(sample.rawConflict ?? '')
                    setFilename(sample.filename)
                    setImportError(null)
                  }}
                >
                  <FileDiff className="h-3.5 w-3.5" />
                  <span>{copy.loadRawSample}</span>
                </ToolButton>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Panel 2: Interactive Conflict Workbench */}
      <div ref={workbenchRef}>
        <ToolPanel
          eyebrow={copy.workbenchEyebrow}
          title={copy.workbenchTitle}
          actions={
            <ToolButton
              size="sm"
              variant={unresolvedConflicts.length > 0 ? 'primary' : 'ghost'}
              disabled={unresolvedConflicts.length === 0}
              onClick={handleJumpNextUnresolved}
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>{copy.jumpNextUnresolved}</span>
            </ToolButton>
          }
        >
          <div className="space-y-4">
            {/* Stat Tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={copy.statTotalLines} value={mergedLines.length} />
              <StatTile label={copy.statAutoMerged} value={autoMergedChunks.length} />
              <StatTile
                label={copy.statUnresolved}
                value={unresolvedConflicts.length}
                sub={
                  unresolvedConflicts.length === 0
                    ? copy.statAllClear
                    : copy.statNeedsAction
                }
              />
              <StatTile
                label={copy.statResolved}
                value={`${resolvedConflictCount} / ${conflictChunks.length}`}
              />
            </div>

            {/* Filter + Bulk Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[var(--pt-border-subtle)] py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant={filterMode === 'all' ? 'primary' : 'ghost'}
                  onClick={() => setFilterMode('all')}
                >
                  {copy.filterAll(chunks.length)}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={filterMode === 'conflicts' ? 'primary' : 'ghost'}
                  onClick={() => setFilterMode('conflicts')}
                >
                  {copy.filterConflicts(conflictChunks.length)}
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={filterMode === 'auto' ? 'primary' : 'ghost'}
                  onClick={() => setFilterMode('auto')}
                >
                  {copy.filterAuto(autoMergedChunks.length)}
                </ToolButton>
              </div>

              {conflictChunks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => handleBulkResolve('ours')}
                  >
                    {copy.bulkOurs}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => handleBulkResolve('theirs')}
                  >
                    {copy.bulkTheirs}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => handleBulkResolve('both-ours-first')}
                  >
                    {copy.bulkBoth}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={resolvedConflictCount === 0}
                    onClick={handleResetChoices}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.bulkReset}</span>
                  </ToolButton>
                </div>
              )}
            </div>

            {/* Hunks List */}
            {chunks.length === 0 ? (
              <div className="border border-dashed border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-8 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyInputs}
              </div>
            ) : visibleChunks.length === 0 ? (
              <div className="flex items-center justify-center gap-2 border border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)] px-4 py-6 text-xs font-medium text-[var(--pt-diff-add-ink)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {filterMode === 'conflicts'
                    ? copy.cleanEmptyConflicts
                    : copy.cleanEmptyAuto}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleChunks.map((chunk) => {
                  if (chunk.kind === 'clean') {
                    const isCollapsible = chunk.resolvedLines.length > 6
                    const isExpanded = Boolean(expandedCleanIds[chunk.id])
                    const displayLines =
                      isCollapsible && !isExpanded
                        ? [
                            ...chunk.resolvedLines.slice(0, 2).map((text, idx) => ({
                              lineNo: chunk.baseStartLine + idx,
                              text,
                              ellipsis: false,
                            })),
                            {
                              lineNo: -1,
                              text: '',
                              ellipsis: true,
                            },
                            ...chunk.resolvedLines.slice(-2).map((text, idx) => ({
                              lineNo:
                                chunk.baseStartLine +
                                chunk.resolvedLines.length -
                                2 +
                                idx,
                              text,
                              ellipsis: false,
                            })),
                          ]
                        : chunk.resolvedLines.map((text, idx) => ({
                            lineNo: chunk.baseStartLine + idx,
                            text,
                            ellipsis: false,
                          }))

                    return (
                      <div
                        key={chunk.id}
                        className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
                          <div className="flex items-center gap-2">
                            <ToolBadge tone="neutral">{copy.chunkClean}</ToolBadge>
                            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                              {copy.lineRange(chunk.baseStartLine, chunk.baseEndLine)} ·{' '}
                              {copy.linesCount(chunk.resolvedLines.length)}
                            </span>
                          </div>
                          {isCollapsible && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCleanIds((prev) => ({
                                  ...prev,
                                  [chunk.id]: !prev[chunk.id],
                                }))
                              }
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronDown className="h-3.5 w-3.5" />
                                  <span>{copy.collapseLines}</span>
                                </>
                              ) : (
                                <>
                                  <ChevronRight className="h-3.5 w-3.5" />
                                  <span>{copy.expandLines(chunk.resolvedLines.length)}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        <div className="overflow-x-auto px-2 py-1.5 pt-mono text-xs leading-relaxed">
                          {displayLines.map((item, idx) =>
                            item.ellipsis ? (
                              <div
                                key={`${chunk.id}-gap`}
                                className="select-none px-2 py-0.5 text-xs text-[var(--pt-ink-muted)] italic"
                              >
                                ··· {chunk.resolvedLines.length - 4} ···
                              </div>
                            ) : (
                              <div
                                key={`${chunk.id}-${idx}`}
                                className="flex whitespace-pre text-[var(--pt-ink-soft)]"
                              >
                                <span className="mr-3 inline-block w-8 shrink-0 select-none text-right text-xs text-[var(--pt-ink-muted)] opacity-70">
                                  {item.lineNo}
                                </span>
                                <span>{item.text || ' '}</span>
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    )
                  }

                  if (chunk.kind !== 'conflict') {
                    const badgeLabel =
                      chunk.kind === 'auto-ours'
                        ? copy.chunkAutoOurs
                        : chunk.kind === 'auto-theirs'
                          ? copy.chunkAutoTheirs
                          : copy.chunkAutoBothSame
                    const badgeTone =
                      chunk.kind === 'auto-both-same' ? 'success' : 'accent2'

                    return (
                      <div
                        key={chunk.id}
                        className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
                          <div className="flex items-center gap-2">
                            <ToolBadge tone={badgeTone}>
                              <GitMerge className="h-3 w-3" />
                              <span>{badgeLabel}</span>
                            </ToolBadge>
                            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                              {chunk.baseLines.length === 0
                                ? copy.insertionPoint(chunk.baseStartLine)
                                : copy.lineRange(chunk.baseStartLine, chunk.baseEndLine)}
                            </span>
                          </div>
                          <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                            -{chunk.baseLines.length} / +{chunk.resolvedLines.length}
                          </span>
                        </div>
                        <div className="overflow-x-auto p-2 pt-mono text-xs leading-relaxed">
                          {chunk.baseLines.map((line, idx) => (
                            <div
                              key={`${chunk.id}-base-${idx}`}
                              className="flex whitespace-pre bg-[var(--pt-diff-del-bg)] px-2 py-0.5 text-[var(--pt-diff-del-ink)]"
                            >
                              <span className="mr-2 inline-block w-4 shrink-0 select-none font-bold">
                                -
                              </span>
                              <span className="line-through opacity-85">{line || ' '}</span>
                            </div>
                          ))}
                          {chunk.resolvedLines.map((line, idx) => (
                            <div
                              key={`${chunk.id}-res-${idx}`}
                              className="flex whitespace-pre bg-[var(--pt-diff-add-bg)] px-2 py-0.5 text-[var(--pt-diff-add-ink)]"
                            >
                              <span className="mr-2 inline-block w-4 shrink-0 select-none font-bold">
                                +
                              </span>
                              <span>{line || ' '}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  }

                  // Conflict Hunk Card
                  const resolution = resolutions[chunk.id]
                  const isResolved = Boolean(resolution)
                  const isFocused = focusedConflictId === chunk.id
                  const resolvedPreview = resolution
                    ? getConflictResolvedLines(chunk, resolution)
                    : []

                  const oursSelected =
                    resolution?.mode === 'ours' ||
                    resolution?.mode === 'both-ours-first' ||
                    resolution?.mode === 'both-theirs-first'
                  const baseSelected = resolution?.mode === 'base'
                  const theirsSelected =
                    resolution?.mode === 'theirs' ||
                    resolution?.mode === 'both-ours-first' ||
                    resolution?.mode === 'both-theirs-first'

                  return (
                    <div
                      key={chunk.id}
                      ref={(el) => {
                        hunkRefs.current[chunk.id] = el
                      }}
                      className={cn(
                        'border-2 bg-[var(--pt-surface-elevated)] transition-shadow',
                        isResolved
                          ? 'border-[var(--pt-success)]'
                          : 'border-[var(--pt-danger)]',
                        isFocused && 'ring-2 ring-[var(--pt-accent)] ring-offset-2 ring-offset-[var(--pt-surface)]',
                      )}
                    >
                      {/* Conflict Header */}
                      <div
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2',
                          isResolved
                            ? 'border-[var(--pt-success)] bg-[var(--pt-diff-add-bg)]'
                            : 'border-[var(--pt-danger)] bg-[var(--pt-diff-del-bg)]',
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <ToolBadge tone={isResolved ? 'success' : 'danger'}>
                            {isResolved ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            <span>{copy.chunkConflict(chunk.conflictIndex ?? 1)}</span>
                          </ToolBadge>
                          <ToolBadge tone={isResolved ? 'success' : 'neutral'}>
                            {isResolved && resolution
                              ? copy.resolvedBadge(getResolutionLabel(resolution.mode, copy))
                              : copy.unresolvedBadge}
                          </ToolBadge>
                          <span className="pt-mono text-xs text-[var(--pt-ink-soft)]">
                            {chunk.baseLines.length === 0
                              ? copy.insertionPoint(chunk.baseStartLine)
                              : copy.lineRange(chunk.baseStartLine, chunk.baseEndLine)}
                          </span>
                        </div>

                        {isResolved && (
                          <ToolButton
                            size="sm"
                            variant="ghost"
                            onClick={() => clearConflictChoice(chunk.id)}
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>{copy.clearChoice}</span>
                          </ToolButton>
                        )}
                      </div>

                      {/* 1-Click Action Pills */}
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-2">
                        <ToolButton
                          size="sm"
                          variant={resolution?.mode === 'ours' ? 'primary' : 'secondary'}
                          onClick={() => setConflictChoice(chunk, 'ours')}
                        >
                          {copy.actionOurs}
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant={resolution?.mode === 'theirs' ? 'primary' : 'secondary'}
                          onClick={() => setConflictChoice(chunk, 'theirs')}
                        >
                          {copy.actionTheirs}
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant={
                            resolution?.mode === 'both-ours-first' ? 'primary' : 'secondary'
                          }
                          onClick={() => setConflictChoice(chunk, 'both-ours-first')}
                        >
                          {copy.actionBothOT}
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant={
                            resolution?.mode === 'both-theirs-first' ? 'primary' : 'secondary'
                          }
                          onClick={() => setConflictChoice(chunk, 'both-theirs-first')}
                        >
                          {copy.actionBothTO}
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant={resolution?.mode === 'base' ? 'primary' : 'ghost'}
                          onClick={() => setConflictChoice(chunk, 'base')}
                        >
                          {copy.actionBase}
                        </ToolButton>
                        <ToolButton
                          size="sm"
                          variant={resolution?.mode === 'manual' ? 'primary' : 'ghost'}
                          onClick={() => setConflictChoice(chunk, 'manual')}
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>{copy.actionManual}</span>
                        </ToolButton>
                      </div>

                      {/* 3-Column Comparison: Ours | Base | Theirs */}
                      <div className="grid grid-cols-1 divide-y divide-[var(--pt-border-subtle)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                        {/* Ours Column */}
                        <div
                          className={cn(
                            'flex flex-col',
                            oursSelected && 'bg-[var(--pt-diff-add-bg)]/40',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
                            <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              {copy.colOurs}: {oursLabel}
                            </span>
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {copy.linesCount(chunk.oursLines.length)}
                            </span>
                          </div>
                          <div className="flex-1 overflow-x-auto p-2 pt-mono text-xs leading-relaxed">
                            {chunk.oursLines.length === 0 ? (
                              <div className="px-2 py-1 text-xs text-[var(--pt-ink-muted)] italic">
                                {copy.emptyDeleted}
                              </div>
                            ) : (
                              chunk.oursLines.map((line, idx) => (
                                <div
                                  key={`${chunk.id}-ours-${idx}`}
                                  className="flex whitespace-pre bg-[var(--pt-diff-add-bg)] px-2 py-0.5 text-[var(--pt-diff-add-ink)]"
                                >
                                  <span className="mr-2 inline-block w-4 shrink-0 select-none font-bold opacity-75">
                                    +
                                  </span>
                                  <span>{line || ' '}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        {/* Base Column */}
                        <div
                          className={cn(
                            'flex flex-col',
                            baseSelected && 'bg-[var(--pt-diff-add-bg)]/40',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
                            <span className="pt-mono text-xs font-bold text-[var(--pt-ink-soft)]">
                              {copy.colBase}: {baseLabel}
                            </span>
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {copy.linesCount(chunk.baseLines.length)}
                            </span>
                          </div>
                          <div className="flex-1 overflow-x-auto p-2 pt-mono text-xs leading-relaxed">
                            {chunk.baseLines.length === 0 ? (
                              <div className="px-2 py-1 text-xs text-[var(--pt-ink-muted)] italic">
                                {copy.emptyInsertion}
                              </div>
                            ) : (
                              chunk.baseLines.map((line, idx) => (
                                <div
                                  key={`${chunk.id}-base-${idx}`}
                                  className="flex whitespace-pre bg-[var(--pt-surface-alt)] px-2 py-0.5 text-[var(--pt-ink-soft)]"
                                >
                                  <span className="mr-2 inline-block w-4 shrink-0 select-none opacity-60">
                                    ·
                                  </span>
                                  <span>{line || ' '}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        {/* Theirs Column */}
                        <div
                          className={cn(
                            'flex flex-col',
                            theirsSelected && 'bg-[var(--pt-diff-add-bg)]/40',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-1.5">
                            <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              {copy.colTheirs}: {theirsLabel}
                            </span>
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {copy.linesCount(chunk.theirsLines.length)}
                            </span>
                          </div>
                          <div className="flex-1 overflow-x-auto p-2 pt-mono text-xs leading-relaxed">
                            {chunk.theirsLines.length === 0 ? (
                              <div className="px-2 py-1 text-xs text-[var(--pt-ink-muted)] italic">
                                {copy.emptyDeleted}
                              </div>
                            ) : (
                              chunk.theirsLines.map((line, idx) => (
                                <div
                                  key={`${chunk.id}-theirs-${idx}`}
                                  className="flex whitespace-pre bg-[var(--pt-accent-soft)] px-2 py-0.5 text-[var(--pt-ink)]"
                                >
                                  <span className="mr-2 inline-block w-4 shrink-0 select-none font-bold text-[var(--pt-accent)]">
                                    +
                                  </span>
                                  <span>{line || ' '}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Inline Manual Edit Textarea */}
                      {resolution?.mode === 'manual' && (
                        <div className="space-y-2 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="pt-label">{copy.manualEditorLabel}</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ToolButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  updateManualText(chunk.id, chunk.oursLines.join('\n'))
                                }
                              >
                                {copy.manualFillOurs}
                              </ToolButton>
                              <ToolButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  updateManualText(chunk.id, chunk.theirsLines.join('\n'))
                                }
                              >
                                {copy.manualFillTheirs}
                              </ToolButton>
                              <ToolButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  updateManualText(
                                    chunk.id,
                                    [...chunk.oursLines, ...chunk.theirsLines].join('\n'),
                                  )
                                }
                              >
                                {copy.manualFillBoth}
                              </ToolButton>
                            </div>
                          </div>
                          <ToolTextarea
                            rows={Math.max(4, Math.min(12, splitLines(resolution.manualText ?? '').length + 1))}
                            spellCheck={false}
                            value={resolution.manualText ?? ''}
                            onChange={(e) => updateManualText(chunk.id, e.target.value)}
                            className="w-full pt-mono text-xs leading-relaxed"
                          />
                        </div>
                      )}

                      {/* Compact Resolved Preview for Non-Manual Selections */}
                      {isResolved && resolution && resolution.mode !== 'manual' && (
                        <div className="border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-2">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="pt-label">{copy.resolvedPreviewLabel}</span>
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {copy.linesCount(resolvedPreview.length)}
                            </span>
                          </div>
                          <div className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2 pt-mono text-xs leading-relaxed">
                            {resolvedPreview.length === 0 ? (
                              <span className="text-xs text-[var(--pt-ink-muted)] italic">
                                {copy.emptyDeleted}
                              </span>
                            ) : (
                              resolvedPreview.map((line, idx) => (
                                <div
                                  key={`${chunk.id}-preview-${idx}`}
                                  className="whitespace-pre text-[var(--pt-ink)]"
                                >
                                  {line || ' '}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      {/* Panel 3: Live Merged Output & Export */}
      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={
          <ToolBadge tone={unresolvedConflicts.length === 0 ? 'success' : 'danger'}>
            {unresolvedConflicts.length === 0 ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <AlertTriangle className="h-3 w-3" />
            )}
            <span>
              {unresolvedConflicts.length === 0
                ? copy.statusReady
                : copy.statusPending(unresolvedConflicts.length)}
            </span>
          </ToolBadge>
        }
      >
        <div className="space-y-4">
          {/* Output Controls */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <ToolField label={copy.outputStyleLabel}>
                <ToolSelect
                  value={outputStyle}
                  onChange={(e) => setOutputStyle(e.target.value as OutputStyle)}
                >
                  <option value="clean">{copy.styleClean}</option>
                  <option value="markers-2way">{copy.styleMarkers2Way}</option>
                  <option value="markers-diff3">{copy.styleMarkersDiff3}</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="md:col-span-4">
              <ToolField
                label={copy.filenameLabel}
                actions={
                  <div className="flex items-center gap-1">
                    {['.ts', '.json', '.yml', '.txt'].map((ext) => (
                      <button
                        key={ext}
                        type="button"
                        onClick={() => applyExtension(ext)}
                        className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                      >
                        {ext}
                      </button>
                    ))}
                  </div>
                }
              >
                <ToolInput
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="merged.txt"
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:col-span-4 md:justify-end">
              <ToolButton
                size="sm"
                variant={previewView === 'annotated' ? 'secondary' : 'ghost'}
                onClick={() =>
                  setPreviewView((prev) => (prev === 'annotated' ? 'raw' : 'annotated'))
                }
              >
                {previewView === 'annotated' ? copy.viewRaw : copy.viewAnnotated}
              </ToolButton>
              <CopyButton value={mergedText} label={copy.copyMerged} size="sm" />
              <ToolButton
                size="sm"
                variant="primary"
                disabled={!mergedText}
                onClick={handleDownload}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadMerged}</span>
              </ToolButton>
            </div>
          </div>

          {outputStyle === 'clean' && unresolvedConflicts.length > 0 && (
            <div className="flex items-center gap-2 border border-[var(--pt-warning)] bg-[var(--pt-accent-soft)] px-3 py-2 text-xs text-[var(--pt-ink)]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
              <span>{copy.unresolvedFallbackNote}</span>
            </div>
          )}

          {previewView === 'raw' ? (
            <CodeOutput
              value={mergedText}
              className="max-h-[480px] overflow-auto break-normal whitespace-pre"
            />
          ) : (
            <div className="pt-code-output max-h-[480px] overflow-auto p-3 pt-mono text-xs leading-relaxed">
              {mergedLines.length === 0 ? (
                <span className="text-[var(--pt-ink-muted)] italic">{copy.emptyInputs}</span>
              ) : (
                <div className="space-y-0.5">
                  {mergedLines.map((line, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'flex whitespace-pre px-2 py-0.5',
                        line.tone === 'marker' &&
                          'bg-[var(--pt-diff-del-bg)] font-bold text-[var(--pt-diff-del-ink)]',
                        line.tone === 'auto' &&
                          'bg-[var(--pt-diff-add-bg)]/55 text-[var(--pt-ink)]',
                        line.tone === 'resolved' &&
                          'bg-[var(--pt-diff-add-bg)] text-[var(--pt-diff-add-ink)]',
                        line.tone === 'normal' && 'text-[var(--pt-ink)]',
                      )}
                    >
                      <span className="mr-3 inline-block w-8 shrink-0 select-none text-right text-xs text-[var(--pt-ink-muted)] opacity-70">
                        {idx + 1}
                      </span>
                      <span>{line.text || ' '}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
