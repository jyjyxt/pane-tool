import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'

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

export interface ToolDefinition {
  id: string
  /** Booth / Block edition code, e.g. A-01 */
  code: string
  name: string
  shortName: string
  description: string
  category: ToolCategoryId
  keywords: string[]
  icon: LucideIcon
  hallCoord: HallCoord
  featured?: boolean
  component: ComponentType
}
