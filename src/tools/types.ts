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
  | 'clipboard'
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

export interface ToolCategory {
  id: ToolCategoryId
  name: string
  shortName: string
  hallZone: string
  description: string
  icon: LucideIcon
}

export interface ToolSeoConfig {
  /** Explicit SEO title override when auto-generated title is suboptimal */
  titleOverride?: string
  /** Explicit meta description override when card description is too long or needs tailored search copy */
  descriptionOverride?: string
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
  lastmod?: string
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
  newTools?: ToolSummary[]
}
