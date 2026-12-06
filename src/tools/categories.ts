import {
  Binary,
  Braces,
  Clock,
  Film,
  Globe,
  Image,
  ShieldCheck,
  Type,
} from 'lucide-react'
import type { ToolCategory, ToolCategoryId } from './types'

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
  {
    id: 'images',
    name: 'Images & Graphics',
    shortName: 'Images',
    kanji: '画',
    hallZone: 'A',
    description: 'Compress, convert, resize, crop, filter, watermark, and inspect images locally.',
    icon: Image,
  },
  {
    id: 'videos',
    name: 'Videos & Motion',
    shortName: 'Videos',
    kanji: '影',
    hallZone: 'V',
    description:
      'Convert, compress, extract frames, make GIFs, trim, crop, rotate, adjust speed, and extract audio locally.',
    icon: Film,
  },
  {
    id: 'crypto',
    name: 'Crypto & Security',
    shortName: 'Crypto',
    kanji: '密',
    hallZone: 'B',
    description: 'Hashing, UUIDs, tokens, JWT inspection, and HMAC signatures.',
    icon: ShieldCheck,
  },
  {
    id: 'encoders',
    name: 'Encoders & Colors',
    shortName: 'Encoders',
    kanji: '码',
    hallZone: 'C',
    description: 'Base64, URL parsing, arbitrary radix conversion, and color spaces.',
    icon: Binary,
  },
  {
    id: 'data',
    name: 'Data & Diff',
    shortName: 'Data',
    kanji: '格',
    hallZone: 'D',
    description: 'JSON formatting, YAML/CSV conversion, and line-level code diffing.',
    icon: Braces,
  },
  {
    id: 'web',
    name: 'Web & Network',
    shortName: 'Network',
    kanji: '网',
    hallZone: 'E',
    description: 'Cron expressions, HTTP status codes, chmod permissions, and CIDR subnets.',
    icon: Globe,
  },
  {
    id: 'text',
    name: 'Text & Regex',
    shortName: 'Text',
    kanji: '文',
    hallZone: 'F',
    description: 'Regular expressions, case transforms, slugs, and placeholder copy.',
    icon: Type,
  },
  {
    id: 'time',
    name: 'Time & Media',
    shortName: 'Time',
    kanji: '时',
    hallZone: 'G',
    description:
      'Countdown timers, fullscreen flip clock, Pomodoro, stopwatch, world clock, alarms, date & duration math, timestamps, and SVG QR codes.',
    icon: Clock,
  },
] as const

export const CATEGORY_BY_ID: ReadonlyMap<string, ToolCategory> = new Map(
  TOOL_CATEGORIES.map((category) => [category.id, category]),
)

export function findCategory(id: string): ToolCategory | undefined {
  return CATEGORY_BY_ID.get(id)
}

export function getCategory(id: ToolCategoryId): ToolCategory {
  return CATEGORY_BY_ID.get(id) ?? TOOL_CATEGORIES[0]
}
