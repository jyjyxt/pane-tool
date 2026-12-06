import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import type { LocaleId, LocalizedTool } from '#/i18n/types'
import type { LocalizedToolGuide } from '#/tools/guides/types'

export type ToolCategoryId =
  | 'images'
  | 'videos'
  | 'random'
  | 'generators'
  | 'crypto'
  | 'encoders'
  | 'data'
  | 'web'
  | 'text'
  | 'time'

export type ToolIconName =
  | 'activity'
  | 'alarm-clock'
  | 'app-window'
  | 'arrow-left-right'
  | 'binary'
  | 'braces'
  | 'calculator'
  | 'calendar-clock'
  | 'calendar-days'
  | 'case-sensitive'
  | 'clock'
  | 'code-2'
  | 'coins'
  | 'columns-2'
  | 'compass'
  | 'crop'
  | 'database'
  | 'dices'
  | 'disc-3'
  | 'eraser'
  | 'eye'
  | 'eye-off'
  | 'file-diff'
  | 'file-image'
  | 'file-spreadsheet'
  | 'file-text'
  | 'film'
  | 'fingerprint'
  | 'flame'
  | 'frame'
  | 'gauge'
  | 'globe-2'
  | 'grid-2x2'
  | 'grid-3x3'
  | 'hash'
  | 'hourglass'
  | 'id-card'
  | 'image-down'
  | 'images'
  | 'info'
  | 'key-round'
  | 'layers'
  | 'layout-grid'
  | 'layout-template'
  | 'link-2'
  | 'lock'
  | 'map-pin'
  | 'maximize-2'
  | 'message-square-text'
  | 'monitor'
  | 'music'
  | 'network'
  | 'palette'
  | 'pen-tool'
  | 'percent'
  | 'pipette'
  | 'qr-code'
  | 'regex'
  | 'rotate-cw'
  | 'scan-qr-code'
  | 'scan-text'
  | 'scissors'
  | 'shield-alert'
  | 'shuffle'
  | 'sliders-horizontal'
  | 'smartphone'
  | 'smile'
  | 'spade'
  | 'sparkles'
  | 'spline'
  | 'stamp'
  | 'swatch-book'
  | 'terminal'
  | 'terminal-square'
  | 'ticket'
  | 'timer'
  | 'trophy'
  | 'users'
  | 'wand-2'
  | 'watch'
  | 'zoom-in'

export interface HallCoord {
  /** Column index 0..7 representing A..H */
  col: number
  /** Row index 0..5 representing 1..6 */
  row: number
}

export interface ToolCategory {
  id: ToolCategoryId
  name: string
  shortName: string
  kanji: string
  hallZone: string
  description: string
  icon: LucideIcon
}

export interface ToolSeoConfig {
  /** Explicit SEO title override when auto-generated title is suboptimal */
  titleOverride?: string
  /** Whether search engines should index this tool page (default: true) */
  indexable?: boolean
  /** Optional canonical tool ID when consolidating near-duplicate variants */
  canonicalId?: string
}

/**
 * Props accepted by any tool runtime engine component.
 * Existing custom tools taking no props remain assignable to this contract.
 */
export interface ToolEngineProps<TConfig = Record<string, unknown>> {
  toolId?: string
  config?: TConfig
}

export type ToolEngineComponent<TConfig = Record<string, unknown>> = ComponentType<
  ToolEngineProps<TConfig>
>

/**
 * Pure JSON-serializable tool specification (no React components or icon functions).
 * Stored locally in Phase 1 and directly ingestible into Cloudflare D1 / R2 in Phase 2.
 */
export interface ToolSpec {
  id: string
  /** Booth / Block edition code, e.g. A-01 */
  code: string
  name: string
  shortName: string
  description: string
  category: ToolCategoryId
  /** Optional family grouping for parameterized variants (e.g. 'image-format-conversion') */
  family?: string
  keywords: string[]
  iconName: ToolIconName
  hallCoord?: HallCoord
  featured?: boolean
  /** Key into ENGINE_REGISTRY (shared across parameterized variants) */
  engineId: string
  /** Serializable initial preset / declarative schema consumed by the engine */
  engineConfig?: Record<string, unknown>
  /** Optional explicit related tool IDs (falls back to same-family / same-category neighbors) */
  relatedIds?: string[]
  seo?: ToolSeoConfig
}

/**
 * Lightweight tool representation for catalog cards, search results, related strips, and sitemaps.
 */
export interface ToolSummary {
  id: string
  code: string
  name: string
  shortName: string
  description: string
  category: ToolCategoryId
  family?: string
  keywords?: string[]
  iconName: ToolIconName
  featured?: boolean
  seo?: ToolSeoConfig
  /** Per-tool localized metadata shipped inline on paged/queried items (zero whole-catalog bundles) */
  i18n?: Partial<Record<LocaleId, LocalizedTool>>
}

/**
 * Full tool detail representation loaded only on `/tools/$toolId`.
 */
export interface ToolDetail extends ToolSummary {
  keywords: string[]
  engineId: string
  engineConfig?: Record<string, unknown>
  relatedIds?: string[]
}

export interface ToolPageData {
  tool: ToolDetail | null
  relatedTools: ToolSummary[]
  guideEntry?: LocalizedToolGuide
}

export interface IndexableToolRef {
  id: string
  category: ToolCategoryId
}

export interface CatalogPageResult {
  items: ToolSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CatalogOverview {
  totalTools: number
  categoryCounts: Record<ToolCategoryId, number>
  featuredTools: ToolSummary[]
}
