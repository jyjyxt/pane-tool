import type { LucideIcon } from 'lucide-react'
import {
  Bookmark,
  Briefcase,
  Code2,
  Cpu,
  Dices,
  Folder,
  Heart,
  Image,
  Layers,
  Palette,
  Rocket,
  Sparkles,
  Star,
  Terminal,
  Wrench,
  Zap,
} from 'lucide-react'
import type { LocaleId } from '#/i18n/types'
import { CATEGORY_BY_ID } from '#/tools/categories'
import type { ToolCategoryId } from '#/tools/types'

export type BuiltinWorkspacePackId =
  | 'dev'
  | 'media'
  | 'design'
  | 'office'
  | 'party'
  | 'ai'

export type WorkspacePackId = BuiltinWorkspacePackId | (string & {})

export const SHARED_PREVIEW_PACK_ID = '__shared_preview__'
export const CUSTOM_PACK_ID_PREFIX = 'custom-'
export const MAX_CUSTOM_PACKS = 24
export const MAX_TOOLS_PER_CUSTOM_PACK = 200
export const MAX_CUSTOM_PACK_NAME_LENGTH = 40
export const MAX_CUSTOM_PACK_TAGLINE_LENGTH = 100

export type CustomPackIconId =
  | 'folder'
  | 'sparkles'
  | 'star'
  | 'bookmark'
  | 'code'
  | 'terminal'
  | 'wrench'
  | 'palette'
  | 'image'
  | 'briefcase'
  | 'cpu'
  | 'rocket'
  | 'zap'
  | 'dices'
  | 'heart'
  | 'layers'

export const CUSTOM_PACK_ICON_OPTIONS: readonly {
  id: CustomPackIconId
  icon: LucideIcon
}[] = [
  { id: 'folder', icon: Folder },
  { id: 'sparkles', icon: Sparkles },
  { id: 'star', icon: Star },
  { id: 'bookmark', icon: Bookmark },
  { id: 'code', icon: Code2 },
  { id: 'terminal', icon: Terminal },
  { id: 'wrench', icon: Wrench },
  { id: 'palette', icon: Palette },
  { id: 'image', icon: Image },
  { id: 'briefcase', icon: Briefcase },
  { id: 'cpu', icon: Cpu },
  { id: 'rocket', icon: Rocket },
  { id: 'zap', icon: Zap },
  { id: 'dices', icon: Dices },
  { id: 'heart', icon: Heart },
  { id: 'layers', icon: Layers },
] as const

const CUSTOM_PACK_ICON_MAP: ReadonlyMap<CustomPackIconId, LucideIcon> = new Map(
  CUSTOM_PACK_ICON_OPTIONS.map((item) => [item.id, item.icon]),
)

export function isCustomPackIconId(value: unknown): value is CustomPackIconId {
  return (
    typeof value === 'string' &&
    CUSTOM_PACK_ICON_MAP.has(value as CustomPackIconId)
  )
}

export function getCustomPackIcon(iconId: CustomPackIconId | undefined): LucideIcon {
  if (iconId && CUSTOM_PACK_ICON_MAP.has(iconId)) {
    return CUSTOM_PACK_ICON_MAP.get(iconId)!
  }
  return Folder
}

export interface WorkspacePackToolRef {
  id: string
  category: ToolCategoryId
}

export interface CustomWorkspacePackRecord {
  id: string
  name: string
  tagline: string
  icon: CustomPackIconId
  tools: WorkspacePackToolRef[]
  createdAt: number
  updatedAt: number
}

export interface WorkspacePackLocalizedCopy {
  name: string
  shortName: string
  tagline: string
}

export interface WorkspacePack {
  id: WorkspacePackId
  icon: LucideIcon
  iconId?: CustomPackIconId
  isCustom?: boolean
  isSharedPreview?: boolean
  rawTagline?: string
  tools: readonly WorkspacePackToolRef[]
  toolIds: readonly string[]
  toolIdSet: ReadonlySet<string>
  categoryCounts: Readonly<Partial<Record<ToolCategoryId, number>>>
  copy: Record<LocaleId, WorkspacePackLocalizedCopy>
  createdAt?: number
  updatedAt?: number
}

interface WorkspacePackSeed {
  id: BuiltinWorkspacePackId
  icon: LucideIcon
  tools: readonly WorkspacePackToolRef[]
  copy: Record<LocaleId, WorkspacePackLocalizedCopy>
}

export function normalizePackToolRefs(
  tools: readonly WorkspacePackToolRef[],
): WorkspacePackToolRef[] {
  const seen = new Set<string>()
  const out: WorkspacePackToolRef[] = []
  for (const ref of tools) {
    if (!ref || typeof ref.id !== 'string') continue
    const id = ref.id.trim()
    if (!id || seen.has(id)) continue
    if (typeof ref.category !== 'string' || !CATEGORY_BY_ID.has(ref.category)) {
      continue
    }
    seen.add(id)
    out.push({ id, category: ref.category })
    if (out.length >= MAX_TOOLS_PER_CUSTOM_PACK) break
  }
  return out
}

function buildPack(seed: WorkspacePackSeed): WorkspacePack {
  const toolIds = seed.tools.map((t) => t.id)
  const categoryCounts: Partial<Record<ToolCategoryId, number>> = {}
  for (const t of seed.tools) {
    categoryCounts[t.category] = (categoryCounts[t.category] ?? 0) + 1
  }
  return {
    ...seed,
    isCustom: false,
    toolIds,
    toolIdSet: new Set(toolIds),
    categoryCounts,
  }
}

export function buildCustomWorkspacePack(
  record: CustomWorkspacePackRecord,
  options?: { isSharedPreview?: boolean },
): WorkspacePack {
  const normalizedTools = normalizePackToolRefs(record.tools)
  const toolIds = normalizedTools.map((t) => t.id)
  const categoryCounts: Partial<Record<ToolCategoryId, number>> = {}
  for (const t of normalizedTools) {
    categoryCounts[t.category] = (categoryCounts[t.category] ?? 0) + 1
  }
  const cleanName =
    record.name.trim().slice(0, MAX_CUSTOM_PACK_NAME_LENGTH) || 'Custom Pack'
  const cleanTagline = record.tagline
    .trim()
    .slice(0, MAX_CUSTOM_PACK_TAGLINE_LENGTH)
  const iconId: CustomPackIconId = isCustomPackIconId(record.icon)
    ? record.icon
    : 'folder'

  const localized: Record<LocaleId, WorkspacePackLocalizedCopy> = {
    en: {
      name: cleanName,
      shortName: cleanName,
      tagline: cleanTagline || `Custom toolkit (${toolIds.length} tools)`,
    },
    'zh-CN': {
      name: cleanName,
      shortName: cleanName,
      tagline: cleanTagline || `自定义工具包（${toolIds.length} 款工具）`,
    },
    ja: {
      name: cleanName,
      shortName: cleanName,
      tagline: cleanTagline || `カスタムパック（${toolIds.length} 件のツール）`,
    },
  }

  return {
    id: options?.isSharedPreview ? SHARED_PREVIEW_PACK_ID : record.id,
    icon: getCustomPackIcon(iconId),
    iconId,
    isCustom: true,
    isSharedPreview: options?.isSharedPreview ?? false,
    rawTagline: cleanTagline,
    tools: normalizedTools,
    toolIds,
    toolIdSet: new Set(toolIds),
    categoryCounts,
    copy: localized,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

export function generateCustomPackId(): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return `${CUSTOM_PACK_ID_PREFIX}${Date.now().toString(36)}-${rand}`
}

export function isCustomPackId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.startsWith(CUSTOM_PACK_ID_PREFIX) &&
    value.length > CUSTOM_PACK_ID_PREFIX.length
  )
}

export function sanitizeCustomPackRecords(
  raw: unknown,
): CustomWorkspacePackRecord[] {
  if (!Array.isArray(raw)) return []
  const seenIds = new Set<string>()
  const out: CustomWorkspacePackRecord[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const id =
      typeof obj.id === 'string' && isCustomPackId(obj.id)
        ? obj.id
        : generateCustomPackId()
    if (seenIds.has(id)) continue
    const name =
      typeof obj.name === 'string'
        ? obj.name.trim().slice(0, MAX_CUSTOM_PACK_NAME_LENGTH)
        : ''
    if (!name) continue
    const tagline =
      typeof obj.tagline === 'string'
        ? obj.tagline.trim().slice(0, MAX_CUSTOM_PACK_TAGLINE_LENGTH)
        : ''
    const icon: CustomPackIconId = isCustomPackIconId(obj.icon)
      ? obj.icon
      : 'folder'
    const rawTools = Array.isArray(obj.tools)
      ? (obj.tools as WorkspacePackToolRef[])
      : []
    const tools = normalizePackToolRefs(rawTools)
    if (tools.length === 0) continue
    const now = Date.now()
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : now
    const updatedAt =
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : createdAt
    seenIds.add(id)
    out.push({ id, name, tagline, icon, tools, createdAt, updatedAt })
    if (out.length >= MAX_CUSTOM_PACKS) break
  }
  return out
}

export function buildWorkspacePackShareUrl(pack: WorkspacePack): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const url = origin ? new URL(origin) : new URL('https://panetool.com')
  url.pathname = '/'
  if (!pack.isCustom) {
    url.searchParams.set('pack', pack.id)
  } else {
    url.searchParams.set('pack', 'custom')
    url.searchParams.set('packName', pack.copy.en.name)
    if (pack.iconId && pack.iconId !== 'folder') {
      url.searchParams.set('packIcon', pack.iconId)
    }
    const rawTagline = pack.rawTagline?.trim() ?? ''
    if (rawTagline) {
      url.searchParams.set('packDesc', rawTagline)
    }
    url.searchParams.set('packTools', pack.toolIds.join(','))
  }
  return origin ? url.toString() : `${url.pathname}${url.search}`
}

export interface ParsedSharedPackParams {
  name: string
  tagline: string
  icon: CustomPackIconId
  toolIds: string[]
}

export function parseSharedPackFromSearch(
  search: string,
): ParsedSharedPackParams | null {
  const sp = new URLSearchParams(search)
  if (sp.get('pack') !== 'custom') return null
  const rawTools = sp.get('packTools') ?? ''
  const toolIds = Array.from(
    new Set(
      rawTools
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ).slice(0, MAX_TOOLS_PER_CUSTOM_PACK)
  if (toolIds.length === 0) return null

  const rawName = (sp.get('packName') ?? '').trim().slice(0, MAX_CUSTOM_PACK_NAME_LENGTH)
  const rawDesc = (sp.get('packDesc') ?? '').trim().slice(0, MAX_CUSTOM_PACK_TAGLINE_LENGTH)
  const rawIcon = sp.get('packIcon')

  return {
    name: rawName || 'Shared Pack',
    tagline: rawDesc,
    icon: isCustomPackIconId(rawIcon) ? rawIcon : 'sparkles',
    toolIds,
  }
}

export const WORKSPACE_PACKS: readonly WorkspacePack[] = [
  buildPack({
    id: 'dev',
    icon: Code2,
    tools: [
      { id: 'json-formatter', category: 'data' },
      { id: 'json-yaml-csv', category: 'data' },
      { id: 'text-diff', category: 'data' },
      { id: 'curl-to-code', category: 'data' },
      { id: 'sql-formatter-dialect', category: 'data' },
      { id: 'json-to-code-types', category: 'data' },
      { id: 'base64-encoder', category: 'encoders' },
      { id: 'base64-decoder', category: 'encoders' },
      { id: 'url-parser', category: 'encoders' },
      { id: 'jwt-decoder', category: 'crypto' },
      { id: 'hash-generator', category: 'crypto' },
      { id: 'uuid-generator', category: 'crypto' },
      { id: 'aes-text-cipher', category: 'crypto' },
      { id: 'regex-tester', category: 'text' },
      { id: 'case-converter', category: 'text' },
      { id: 'cron-explainer', category: 'web' },
      { id: 'docker-run-to-compose', category: 'web' },
      { id: 'timestamp', category: 'time' },
    ],
    copy: {
      en: {
        name: 'Developer Kit',
        shortName: 'Developer',
        tagline: 'JSON, JWT, Base64, Diff, Regex, Cron, Docker & Timestamp',
      },
      'zh-CN': {
        name: '开发者工具包',
        shortName: '开发者',
        tagline: 'JSON、JWT、Base64、Diff、正则、Cron、Docker 与时间戳',
      },
      ja: {
        name: '開発者パック',
        shortName: '開発者',
        tagline: 'JSON・JWT・Base64・Diff・正規表現・Cron・Docker・タイムスタンプ',
      },
    },
  }),
  buildPack({
    id: 'media',
    icon: Image,
    tools: [
      { id: 'image-compressor', category: 'images' },
      { id: 'image-converter', category: 'images' },
      { id: 'image-resizer', category: 'images' },
      { id: 'image-cropper', category: 'images' },
      { id: 'image-watermark', category: 'images' },
      { id: 'image-bg-remover', category: 'images' },
      { id: 'image-ocr', category: 'images' },
      { id: 'image-metadata', category: 'images' },
      { id: 'photo-exif-frame', category: 'images' },
      { id: 'code-to-image', category: 'images' },
      { id: 'auto-blur-faces', category: 'images' },
      { id: 'video-compressor', category: 'videos' },
      { id: 'video-to-gif', category: 'videos' },
      { id: 'video-trimmer', category: 'videos' },
      { id: 'screen-recorder', category: 'videos' },
      { id: 'qr-code', category: 'generators' },
    ],
    copy: {
      en: {
        name: 'Creator & Media',
        shortName: 'Creator',
        tagline: 'Compress, convert, cutout, watermark, blur faces & video to GIF',
      },
      'zh-CN': {
        name: '做图与自媒体',
        shortName: '自媒体',
        tagline: '压缩、转格式、AI 抠图、水印、打码、录屏与视频转 GIF',
      },
      ja: {
        name: 'クリエイター',
        shortName: '画像・動画',
        tagline: '画像圧縮・変換・背景切り抜き・透かし・顔ぼかし・GIF 作成',
      },
    },
  }),
  buildPack({
    id: 'design',
    icon: Palette,
    tools: [
      { id: 'color-converter', category: 'generators' },
      { id: 'random-palette', category: 'generators' },
      { id: 'tailwind-color-shades', category: 'generators' },
      { id: 'color-contrast-matrix', category: 'generators' },
      { id: 'css-gradient-generator', category: 'generators' },
      { id: 'css-mesh-gradient', category: 'generators' },
      { id: 'css-box-shadow', category: 'generators' },
      { id: 'css-glassmorphism', category: 'generators' },
      { id: 'css-grid-generator', category: 'generators' },
      { id: 'svg-wave-divider', category: 'generators' },
      { id: 'aspect-ratio-calc', category: 'generators' },
      { id: 'image-palette', category: 'images' },
      { id: 'image-favicon', category: 'images' },
      { id: 'image-svg-optimizer', category: 'images' },
      { id: 'svg-to-png-batch', category: 'images' },
      { id: 'css-units-px-rem', category: 'web' },
    ],
    copy: {
      en: {
        name: 'Design & UI',
        shortName: 'Design UI',
        tagline: 'Palettes, Tailwind shades, CSS gradients, shadows, SVG & Favicon',
      },
      'zh-CN': {
        name: '设计与前端 UI',
        shortName: '设计前端',
        tagline: '配色色阶、对比度、渐变阴影、SVG 优化与 Favicon 生成',
      },
      ja: {
        name: 'デザイン・UI',
        shortName: 'デザイン',
        tagline: '配色・Tailwind 色階・CSS グラデーション・SVG・Favicon',
      },
    },
  }),
  buildPack({
    id: 'office',
    icon: Briefcase,
    tools: [
      { id: 'pdf-merger', category: 'images' },
      { id: 'pdf-splitter', category: 'images' },
      { id: 'pdf-watermark', category: 'images' },
      { id: 'pdf-page-organizer', category: 'images' },
      { id: 'pdf-signature', category: 'images' },
      { id: 'pdf-look-scanned', category: 'images' },
      { id: 'image-pdf', category: 'images' },
      { id: 'image-ocr', category: 'images' },
      { id: 'id-card-a4-watermark', category: 'images' },
      { id: 'signature-pad', category: 'images' },
      { id: 'markdown-live-editor', category: 'text' },
      { id: 'chinese-rmb-uppercase', category: 'text' },
      { id: 'smart-typography-fixer', category: 'text' },
      { id: 'business-days-calculator', category: 'time' },
      { id: 'meeting-timezone-planner', category: 'time' },
      { id: 'pomodoro-timer', category: 'time' },
    ],
    copy: {
      en: {
        name: 'Office & PDF',
        shortName: 'Office',
        tagline: 'PDF merge/split/sign, OCR, Markdown, timezone & Pomodoro',
      },
      'zh-CN': {
        name: '效率办公与文档',
        shortName: '办公文档',
        tagline: 'PDF 合并拆分签名、证件水印、OCR、排版、时区与番茄钟',
      },
      ja: {
        name: 'オフィス・PDF',
        shortName: 'オフィス',
        tagline: 'PDF 結合・分割・署名、OCR、Markdown、時差計算、ポモドーロ',
      },
    },
  }),
  buildPack({
    id: 'party',
    icon: Dices,
    tools: [
      { id: 'spin-wheel', category: 'random' },
      { id: 'dice-roller', category: 'random' },
      { id: 'coin-flip', category: 'random' },
      { id: 'random-picker', category: 'random' },
      { id: 'team-shuffler', category: 'random' },
      { id: 'tournament-bracket-gen', category: 'random' },
      { id: 'scoreboard-tally-counter', category: 'random' },
      { id: 'scratch-card-raffle', category: 'random' },
      { id: 'plinko-drop-picker', category: 'random' },
      { id: 'capsule-gachapon-picker', category: 'random' },
      { id: 'bingo-card-generator', category: 'random' },
      { id: 'secret-santa-matcher', category: 'random' },
      { id: 'countdown-timer', category: 'time' },
      { id: 'fullscreen-clock', category: 'time' },
    ],
    copy: {
      en: {
        name: 'Party & Events',
        shortName: 'Events',
        tagline: 'Spin wheel, dice, brackets, scoreboard, raffle & countdown',
      },
      'zh-CN': {
        name: '活动与聚会抽签',
        shortName: '活动抽签',
        tagline: '大转盘、骰子、分组、淘汰赛对阵、计分板与全屏倒计时',
      },
      ja: {
        name: 'イベント・抽選',
        shortName: '抽選・進行',
        tagline: 'ルーレット・サイコロ・チーム分け・トーナメント表・タイマー',
      },
    },
  }),
  buildPack({
    id: 'ai',
    icon: Cpu,
    tools: [
      { id: 'llm-token-counter', category: 'text' },
      { id: 'prompt-template-batch', category: 'text' },
      { id: 'rag-chunk-visualizer', category: 'text' },
      { id: 'text-splitter-chunks', category: 'text' },
      { id: 'transcript-cleaner', category: 'text' },
      { id: 'pii-text-redactor', category: 'text' },
      { id: 'llm-vram-quant-calc', category: 'data' },
      { id: 'finetune-jsonl-validator', category: 'data' },
      { id: 'jsonl-ndjson-viewer', category: 'data' },
      { id: 'ai-image-prompt-inspector', category: 'encoders' },
      { id: 'ai-footprint-remover', category: 'images' },
      { id: 'image-ocr', category: 'images' },
    ],
    copy: {
      en: {
        name: 'AI & Prompts',
        shortName: 'AI Lab',
        tagline: 'Tokens, VRAM calc, RAG chunks, JSONL, PII redact & prompt metadata',
      },
      'zh-CN': {
        name: 'AI 与提示词',
        shortName: 'AI 工程',
        tagline: 'Token 估算、显存计算、RAG 切块、JSONL 校验与隐私脱敏',
      },
      ja: {
        name: 'AI・プロンプト',
        shortName: 'AI 開発',
        tagline: 'トークン計算・VRAM 試算・RAG 分割・JSONL 検証・PII 伏せ字',
      },
    },
  }),
] as const

export const WORKSPACE_PACK_BY_ID: ReadonlyMap<
  BuiltinWorkspacePackId,
  WorkspacePack
> = new Map(
  WORKSPACE_PACKS.map((pack) => [pack.id as BuiltinWorkspacePackId, pack]),
)

export function isBuiltinWorkspacePackId(
  value: unknown,
): value is BuiltinWorkspacePackId {
  return (
    typeof value === 'string' &&
    WORKSPACE_PACK_BY_ID.has(value as BuiltinWorkspacePackId)
  )
}

export function isWorkspacePackId(value: unknown): value is BuiltinWorkspacePackId {
  return isBuiltinWorkspacePackId(value)
}

export function getWorkspacePack(
  id: WorkspacePackId | null | undefined,
  customPacks?: readonly WorkspacePack[],
): WorkspacePack | null {
  if (!id) return null
  if (isBuiltinWorkspacePackId(id)) {
    return WORKSPACE_PACK_BY_ID.get(id) ?? null
  }
  if (customPacks) {
    return customPacks.find((pack) => pack.id === id) ?? null
  }
  return null
}

export const ALL_PACK_ICON = Layers
