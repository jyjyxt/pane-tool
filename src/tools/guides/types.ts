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

export interface ToolFaqItem {
  question: string
  answer: string
}

export interface ToolCredit {
  label: string
  name: string
  href: string
}

export interface ToolGuide {
  summary: string
  specs: readonly CapabilityItem[]
  /** Present only for multi-step or parameter-rich tools where guidance adds real value */
  steps?: readonly string[]
  /** Concise practical tip when genuinely helpful */
  note?: string
  /** Optional external inspiration/author attribution rendered with rel="nofollow" */
  credit?: ToolCredit
  comparison?: {
    title: string
    headers: readonly [string, string, string]
    rows: readonly (readonly [task: string, paneTool: string, competitor: string])[]
    source: Pick<ToolCredit, 'name' | 'href'>
  }
  /** Real user questions & practical answers (never filler) */
  faq?: readonly ToolFaqItem[]
}

export interface GuideLabels {
  capabilitiesEyebrow: string
  capabilitiesTitle: string
  howToEyebrow: string
  howToTitle: string
  faqEyebrow: string
  faqTitle: string
  categoryCapabilitiesEyebrow: string
  categoryCapabilitiesTitle: string
  noteLabel: string
}

export interface GuideMetaBundle {
  labels: GuideLabels
  categories: Record<ToolCategoryId, CategoryGuide>
}

export type LocalizedToolGuide = Record<LocaleId, ToolGuide>
