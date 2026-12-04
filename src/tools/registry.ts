import {
  ArrowLeftRight,
  Binary,
  Braces,
  Calculator,
  CalendarClock,
  CaseSensitive,
  Clock,
  FileDiff,
  FileSpreadsheet,
  Fingerprint,
  Hash,
  KeyRound,
  Link2,
  Lock,
  Network,
  Palette,
  QrCode,
  Regex,
  ShieldAlert,
  Sparkles,
  TerminalSquare,
} from 'lucide-react'
import { Base64Tool } from './impl/Base64Tool'
import { CaseConverter } from './impl/CaseConverter'
import { ChmodCalculator } from './impl/ChmodCalculator'
import { ColorConverter } from './impl/ColorConverter'
import { CronExplainer } from './impl/CronExplainer'
import { DiffChecker } from './impl/DiffChecker'
import { HashGenerator } from './impl/HashGenerator'
import { HmacGenerator } from './impl/HmacGenerator'
import { HttpStatusTool } from './impl/HttpStatusTool'
import { Ipv4SubnetTool } from './impl/Ipv4SubnetTool'
import { JsonFormatter } from './impl/JsonFormatter'
import { JsonYamlCsvTool } from './impl/JsonYamlCsvTool'
import { JwtDecoder } from './impl/JwtDecoder'
import { NumberBaseTool } from './impl/NumberBaseTool'
import { PasswordGenerator } from './impl/PasswordGenerator'
import { QrCodeTool } from './impl/QrCodeTool'
import { RegexTester } from './impl/RegexTester'
import { SlugLoremTool } from './impl/SlugLoremTool'
import { TimestampTool } from './impl/TimestampTool'
import { UrlTool } from './impl/UrlTool'
import { UuidGenerator } from './impl/UuidGenerator'
import type { ToolDefinition } from './types'

export const TOOLS: readonly ToolDefinition[] = [
  // Hall A — Crypto & Security
  {
    id: 'hash-generator',
    code: 'A-01',
    name: 'Hash Generator',
    shortName: 'Hash Text',
    description: 'Compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests in HEX or Base64.',
    category: 'crypto',
    keywords: ['md5', 'sha256', 'sha512', 'digest', 'checksum', 'crypto'],
    icon: Hash,
    hallCoord: { col: 0, row: 0 },
    featured: true,
    component: HashGenerator,
  },
  {
    id: 'uuid-generator',
    code: 'A-02',
    name: 'UUID & NanoID Generator',
    shortName: 'UUID / NanoID',
    description: 'Generate bulk UUID v4, time-ordered UUID v7, and compact NanoID strings.',
    category: 'crypto',
    keywords: ['uuid', 'guid', 'ulid', 'nanoid', 'id', 'random'],
    icon: Fingerprint,
    hallCoord: { col: 1, row: 0 },
    component: UuidGenerator,
  },
  {
    id: 'password-generator',
    code: 'A-03',
    name: 'Token & Password Generator',
    shortName: 'Token Gen',
    description: 'Cryptographically secure passwords and API tokens with entropy scoring.',
    category: 'crypto',
    keywords: ['password', 'token', 'secret', 'entropy', 'random', 'key'],
    icon: KeyRound,
    hallCoord: { col: 2, row: 0 },
    component: PasswordGenerator,
  },
  {
    id: 'jwt-decoder',
    code: 'A-04',
    name: 'JWT Decoder & Inspector',
    shortName: 'JWT Decoder',
    description: 'Decode JWT headers, payload claims, expiration windows, and signatures locally.',
    category: 'crypto',
    keywords: ['jwt', 'json web token', 'auth', 'bearer', 'claims', 'decode'],
    icon: Lock,
    hallCoord: { col: 3, row: 0 },
    featured: true,
    component: JwtDecoder,
  },
  {
    id: 'hmac-generator',
    code: 'A-05',
    name: 'HMAC Signature Generator',
    shortName: 'HMAC Signer',
    description: 'Sign webhook payloads using HMAC-SHA256, SHA-512, or SHA-1 with a secret key.',
    category: 'crypto',
    keywords: ['hmac', 'signature', 'webhook', 'sha256', 'auth'],
    icon: ShieldAlert,
    hallCoord: { col: 4, row: 0 },
    component: HmacGenerator,
  },

  // Hall B — Encoders & Colors
  {
    id: 'base64',
    code: 'B-01',
    name: 'Base64 Encoder & Decoder',
    shortName: 'Base64 Codec',
    description: 'UTF-8 safe Base64 and Base64URL codec plus local file-to-Data-URI encoder.',
    category: 'encoders',
    keywords: ['base64', 'encode', 'decode', 'data uri', 'binary', 'utf8'],
    icon: Binary,
    hallCoord: { col: 1, row: 1 },
    featured: true,
    component: Base64Tool,
  },
  {
    id: 'url-parser',
    code: 'B-02',
    name: 'URL Parser & Codec',
    shortName: 'URL Parser',
    description: 'Inspect URL segments, query parameters, and encode/decode URI components.',
    category: 'encoders',
    keywords: ['url', 'uri', 'query', 'params', 'encodeURIComponent', 'parser'],
    icon: Link2,
    hallCoord: { col: 2, row: 1 },
    component: UrlTool,
  },
  {
    id: 'number-base',
    code: 'B-03',
    name: 'Number Base Converter',
    shortName: 'Radix Base',
    description: 'Convert huge integers across Binary, Octal, Decimal, Hex, and custom radix 2–36.',
    category: 'encoders',
    keywords: ['binary', 'hex', 'octal', 'decimal', 'radix', 'bigint'],
    icon: Calculator,
    hallCoord: { col: 3, row: 1 },
    component: NumberBaseTool,
  },
  {
    id: 'color-converter',
    code: 'B-04',
    name: 'Color Converter & Contrast',
    shortName: 'Color Lab',
    description: 'Convert HEX, RGB, HSL, and CMYK values with instant WCAG AA/AAA contrast ratios.',
    category: 'encoders',
    keywords: ['color', 'hex', 'rgb', 'hsl', 'cmyk', 'wcag', 'contrast'],
    icon: Palette,
    hallCoord: { col: 5, row: 1 },
    component: ColorConverter,
  },

  // Hall C — Data & Diff
  {
    id: 'json-formatter',
    code: 'C-01',
    name: 'JSON Formatter & Minifier',
    shortName: 'JSON Format',
    description: 'Prettify, minify, validate, and sort keys in JSON with size and depth metrics.',
    category: 'data',
    keywords: ['json', 'format', 'pretty', 'minify', 'validate', 'lint'],
    icon: Braces,
    hallCoord: { col: 2, row: 2 },
    featured: true,
    component: JsonFormatter,
  },
  {
    id: 'json-yaml-csv',
    code: 'C-02',
    name: 'JSON ↔ YAML & CSV',
    shortName: 'JSON/YAML/CSV',
    description: 'Convert cleanly between JSON, YAML configs, and tabular CSV datasets.',
    category: 'data',
    keywords: ['json', 'yaml', 'yml', 'csv', 'convert', 'table'],
    icon: FileSpreadsheet,
    hallCoord: { col: 4, row: 2 },
    component: JsonYamlCsvTool,
  },
  {
    id: 'text-diff',
    code: 'C-03',
    name: 'Text & Code Diff Checker',
    shortName: 'Diff Checker',
    description: 'Compare two snippets side-by-side with line-level or inline word highlighting.',
    category: 'data',
    keywords: ['diff', 'compare', 'patch', 'changes', 'code'],
    icon: FileDiff,
    hallCoord: { col: 6, row: 2 },
    component: DiffChecker,
  },

  // Hall D — Web & Network
  {
    id: 'cron-explainer',
    code: 'D-01',
    name: 'Cron Expression Explainer',
    shortName: 'Cron Parser',
    description: 'Translate 5-field cron schedules into plain English and preview upcoming runs.',
    category: 'web',
    keywords: ['cron', 'schedule', 'crontab', 'timer', 'job'],
    icon: CalendarClock,
    hallCoord: { col: 3, row: 3 },
    component: CronExplainer,
  },
  {
    id: 'http-status',
    code: 'D-02',
    name: 'HTTP Status Reference',
    shortName: 'HTTP Codes',
    description: 'Fast searchable reference for HTTP 1xx through 5xx status codes and semantics.',
    category: 'web',
    keywords: ['http', 'status', '404', '500', 'rest', 'api', 'rfc'],
    icon: ArrowLeftRight,
    hallCoord: { col: 4, row: 3 },
    component: HttpStatusTool,
  },
  {
    id: 'chmod-calculator',
    code: 'D-03',
    name: 'Chmod Permission Calculator',
    shortName: 'Chmod Calc',
    description: 'Build Unix file permission octals, symbolic flags, and ready-to-run CLI commands.',
    category: 'web',
    keywords: ['chmod', 'unix', 'linux', 'permissions', 'octal', '755'],
    icon: TerminalSquare,
    hallCoord: { col: 5, row: 3 },
    component: ChmodCalculator,
  },
  {
    id: 'ipv4-subnet',
    code: 'D-04',
    name: 'IPv4 / CIDR Subnet Calculator',
    shortName: 'IPv4 Subnet',
    description: 'Calculate network, broadcast, usable host range, mask, and binary representation.',
    category: 'web',
    keywords: ['ip', 'ipv4', 'cidr', 'subnet', 'network', 'mask'],
    icon: Network,
    hallCoord: { col: 6, row: 3 },
    component: Ipv4SubnetTool,
  },

  // Hall E — Text & Regex
  {
    id: 'regex-tester',
    code: 'E-01',
    name: 'Regex Tester & Replacer',
    shortName: 'Regex Lab',
    description: 'Test regular expressions with live match highlights, capture groups, and replace.',
    category: 'text',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'replace', 'groups'],
    icon: Regex,
    hallCoord: { col: 2, row: 4 },
    component: RegexTester,
  },
  {
    id: 'case-converter',
    code: 'E-02',
    name: 'Case Converter & Stats',
    shortName: 'Case & Stats',
    description: 'Switch between camelCase, snake_case, kebab-case, PascalCase, and count bytes.',
    category: 'text',
    keywords: ['case', 'camel', 'snake', 'kebab', 'pascal', 'word count'],
    icon: CaseSensitive,
    hallCoord: { col: 4, row: 4 },
    component: CaseConverter,
  },
  {
    id: 'slug-lorem',
    code: 'E-03',
    name: 'Slug & Copy Generator',
    shortName: 'Slug & Copy',
    description: 'Turn titles into clean URL slugs and generate editorial placeholder paragraphs.',
    category: 'text',
    keywords: ['slug', 'slugify', 'url', 'lorem', 'placeholder', 'copy'],
    icon: Sparkles,
    hallCoord: { col: 5, row: 4 },
    component: SlugLoremTool,
  },

  // Hall F — Time & Media
  {
    id: 'timestamp',
    code: 'F-01',
    name: 'Unix Timestamp Converter',
    shortName: 'Timestamps',
    description: 'Live Unix clock and instant converter between epoch seconds, ms, ISO, and local time.',
    category: 'time',
    keywords: ['timestamp', 'epoch', 'unix', 'date', 'iso', 'time'],
    icon: Clock,
    hallCoord: { col: 3, row: 5 },
    component: TimestampTool,
  },
  {
    id: 'qr-code',
    code: 'F-02',
    name: 'Vector QR Code Generator',
    shortName: 'QR Generator',
    description: 'Create crisp SVG QR codes with custom ink/paper palettes and instant download.',
    category: 'time',
    keywords: ['qr', 'qrcode', 'barcode', 'svg', 'scan', 'link'],
    icon: QrCode,
    hallCoord: { col: 6, row: 5 },
    component: QrCodeTool,
  },
] as const

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.id === id)
}
