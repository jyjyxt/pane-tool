import {
  Binary,
  Braces,
  Clock,
  Dices,
  Film,
  Globe,
  Image,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react'
import type { ToolCategory, ToolCategoryId } from './types'

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
  {
    id: 'images',
    name: 'Images & Graphics',
    shortName: 'Images',
    hallZone: 'A',
    description:
      'Compress, convert, resize, crop, remove backgrounds, run OCR, create passport photos, and merge, split, or sign PDFs locally.',
    icon: Image,
  },
  {
    id: 'videos',
    name: 'Videos & Motion',
    shortName: 'Videos',
    hallZone: 'V',
    description:
      'Convert, compress, trim, crop, make GIFs, edit SRT/VTT subtitles, record screen or webcam, and edit or normalize audio locally.',
    icon: Film,
  },
  {
    id: 'random',
    name: 'Random & Chance',
    shortName: 'Random',
    hallZone: 'R',
    description:
      'Dice roller, coin flip, decision wheel, raffle picker, team shuffler, playing cards, oracle, random numbers, lottery, and gacha simulator.',
    icon: Dices,
  },
  {
    id: 'generators',
    name: 'Design & Generators',
    shortName: 'Generators',
    hallZone: 'H',
    description:
      'Color palettes, WCAG/APCA contrast, Tailwind scales, CSS Grid/Flexbox/shadows/animations, SVG waves & patterns, QR/barcodes, and mock data.',
    icon: Sparkles,
  },
  {
    id: 'time',
    name: 'Time & Clocks',
    shortName: 'Time',
    hallZone: 'G',
    description:
      'Countdown timers, fullscreen flip clock, Pomodoro, stopwatch, world clock, alarms, HIIT intervals, date & work-hours math, and timestamps.',
    icon: Clock,
  },
  {
    id: 'crypto',
    name: 'Crypto & Security',
    shortName: 'Crypto',
    hallZone: 'B',
    description:
      'AES-256-GCM encryption, RSA/ECDSA/SSH/X.509 keys, JWT signing & decoding, TOTP 2FA, UUIDs, passwords, SHA/HMAC hashes, and checksums.',
    icon: ShieldCheck,
  },
  {
    id: 'encoders',
    name: 'Encoders & Radix',
    shortName: 'Encoders',
    hallZone: 'C',
    description:
      'Base64, URL, HTML entities, Unicode, Gzip, MessagePack, CBOR, Protobuf, ASN.1 DER, IEEE-754 floats, hex dumps, and number bases.',
    icon: Binary,
  },
  {
    id: 'data',
    name: 'Data & Diff',
    shortName: 'Data',
    hallZone: 'D',
    description:
      'JSON formatting, JSONPath, YAML/TOML/XML/CSV/SQL conversion, bank PDF to CSV, TypeScript/Zod generation, OpenAPI, GraphQL, and code/table diffs.',
    icon: Braces,
  },
  {
    id: 'web',
    name: 'Web & Network',
    shortName: 'Network',
    hallZone: 'E',
    description:
      'Cron schedules, IPv4/IPv6 CIDR subnets, Nginx/Caddy/Docker/CSP/CORS/SPF/robots.txt configs, JSON-LD, OAuth PKCE, and keyboard/mouse tests.',
    icon: Globe,
  },
  {
    id: 'text',
    name: 'Text & Regex',
    shortName: 'Text',
    hallZone: 'F',
    description:
      'Regex & glob testing, case & Kana conversion, Markdown editing, word/LLM token counting, RAG chunking, PII redaction, and transcript cleanup.',
    icon: Type,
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
