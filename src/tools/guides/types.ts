import type { LocaleId } from '#/i18n/types'
import type { ToolCategoryId } from '#/tools/types'

export interface CapabilityItem {
  label: string
  value: string
}

export interface CategoryGuide {
  summary: string
  specs: readonly CapabilityItem[]
}

export interface ToolGuide {
  summary: string
  specs: readonly CapabilityItem[]
  /** Present only for multi-step or parameter-rich tools where guidance adds real value */
  steps?: readonly string[]
  /** Concise practical tip when genuinely helpful */
  note?: string
}

export interface GuideLabels {
  capabilitiesEyebrow: string
  capabilitiesTitle: string
  howToEyebrow: string
  howToTitle: string
  categoryCapabilitiesEyebrow: string
  categoryCapabilitiesTitle: string
  noteLabel: string
}

export interface GuideMetaBundle {
  labels: GuideLabels
  categories: Record<ToolCategoryId, CategoryGuide>
}

export type LocalizedToolGuide = Record<LocaleId, ToolGuide>
