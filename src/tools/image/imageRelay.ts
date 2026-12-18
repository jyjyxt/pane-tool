import type { LocaleId } from '#/i18n/types'

export interface ImageRelayPayload {
  files: File[]
  fromToolId: string
  targetToolId: string
  createdAt: number
}

const RELAY_TTL_MS = 60_000

let pendingRelay: ImageRelayPayload | null = null

export function stageImageRelay(params: {
  files: File[]
  fromToolId: string
  targetToolId: string
}): void {
  if (params.files.length === 0) return
  pendingRelay = {
    files: params.files,
    fromToolId: params.fromToolId,
    targetToolId: params.targetToolId,
    createdAt: Date.now(),
  }
}

export function consumeImageRelay(
  expectedTargetId?: string,
): ImageRelayPayload | null {
  if (!pendingRelay) return null
  if (Date.now() - pendingRelay.createdAt > RELAY_TTL_MS) {
    pendingRelay = null
    return null
  }
  if (
    expectedTargetId &&
    pendingRelay.targetToolId !== '*' &&
    pendingRelay.targetToolId !== expectedTargetId
  ) {
    return null
  }
  const payload = pendingRelay
  pendingRelay = null
  return payload
}

export function resolveCurrentRelayTargetId(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const path = window.location.pathname
  if (path === '/workflows' || path.startsWith('/workflows/')) {
    return 'workflows'
  }
  const match = path.match(/^\/tools\/([^/?#]+)/)
  return match?.[1]
}

export interface RelayTargetDef {
  id: string
  route: 'tool' | 'workflows'
  label: Record<LocaleId, string>
}

export const IMAGE_RELAY_TARGETS: readonly RelayTargetDef[] = [
  {
    id: 'image-compressor',
    route: 'tool',
    label: { en: 'Compress', 'zh-CN': '压缩', ja: '圧縮' },
  },
  {
    id: 'image-converter',
    route: 'tool',
    label: { en: 'Convert', 'zh-CN': '转格式', ja: '形式変換' },
  },
  {
    id: 'image-resizer',
    route: 'tool',
    label: { en: 'Resize', 'zh-CN': '改尺寸', ja: 'リサイズ' },
  },
  {
    id: 'image-cropper',
    route: 'tool',
    label: { en: 'Crop', 'zh-CN': '裁剪', ja: '切り抜き' },
  },
  {
    id: 'image-watermark',
    route: 'tool',
    label: { en: 'Watermark', 'zh-CN': '加水印', ja: '透かし' },
  },
  {
    id: 'image-bg-remover',
    route: 'tool',
    label: { en: 'AI Cutout', 'zh-CN': 'AI 抠图', ja: '背景切り抜き' },
  },
  {
    id: 'image-metadata',
    route: 'tool',
    label: { en: 'Strip EXIF', 'zh-CN': '去元数据', ja: 'EXIF 削除' },
  },
  {
    id: 'image-filters',
    route: 'tool',
    label: { en: 'Filters', 'zh-CN': '滤镜调色', ja: 'フィルター' },
  },
  {
    id: 'workflows',
    route: 'workflows',
    label: { en: 'Recipe Pipeline', 'zh-CN': '配方流水线', ja: 'レシピ連携' },
  },
] as const
