import type { LucideIcon } from 'lucide-react'
import {
  Briefcase,
  Code2,
  Cpu,
  Dices,
  Image,
  Layers,
  Palette,
} from 'lucide-react'
import type { LocaleId } from '#/i18n/types'
import type { ToolCategoryId } from '#/tools/types'

export type WorkspacePackId =
  | 'dev'
  | 'media'
  | 'design'
  | 'office'
  | 'party'
  | 'ai'

export interface WorkspacePackToolRef {
  id: string
  category: ToolCategoryId
}

export interface WorkspacePackLocalizedCopy {
  name: string
  shortName: string
  tagline: string
}

export interface WorkspacePack {
  id: WorkspacePackId
  icon: LucideIcon
  tools: readonly WorkspacePackToolRef[]
  toolIds: readonly string[]
  toolIdSet: ReadonlySet<string>
  categoryCounts: Readonly<Partial<Record<ToolCategoryId, number>>>
  copy: Record<LocaleId, WorkspacePackLocalizedCopy>
}

interface WorkspacePackSeed {
  id: WorkspacePackId
  icon: LucideIcon
  tools: readonly WorkspacePackToolRef[]
  copy: Record<LocaleId, WorkspacePackLocalizedCopy>
}

function buildPack(seed: WorkspacePackSeed): WorkspacePack {
  const toolIds = seed.tools.map((t) => t.id)
  const categoryCounts: Partial<Record<ToolCategoryId, number>> = {}
  for (const t of seed.tools) {
    categoryCounts[t.category] = (categoryCounts[t.category] ?? 0) + 1
  }
  return {
    ...seed,
    toolIds,
    toolIdSet: new Set(toolIds),
    categoryCounts,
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

export const WORKSPACE_PACK_BY_ID: ReadonlyMap<WorkspacePackId, WorkspacePack> =
  new Map(WORKSPACE_PACKS.map((pack) => [pack.id, pack]))

export function isWorkspacePackId(value: unknown): value is WorkspacePackId {
  return (
    typeof value === 'string' &&
    WORKSPACE_PACK_BY_ID.has(value as WorkspacePackId)
  )
}

export function getWorkspacePack(
  id: WorkspacePackId | null | undefined,
): WorkspacePack | null {
  if (!id) return null
  return WORKSPACE_PACK_BY_ID.get(id) ?? null
}

export const ALL_PACK_ICON = Layers
