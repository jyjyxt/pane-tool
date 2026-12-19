import type { LocaleId } from '#/i18n/types'
import {
  consumeFileRelay,
  resolveCurrentToolRouteId,
  stageFileRelay,
  type FileRelayPayload,
} from '#/tools/omni/payloadRelay'

export type ImageRelayPayload = FileRelayPayload

export function stageImageRelay(params: {
  files: File[]
  fromToolId: string
  targetToolId: string
}): void {
  stageFileRelay(params)
}

export function consumeImageRelay(
  expectedTargetId?: string,
): ImageRelayPayload | null {
  return consumeFileRelay(expectedTargetId)
}

export function resolveCurrentRelayTargetId(): string | undefined {
  return resolveCurrentToolRouteId()
}

export interface RelayTargetDef {
  id: string
  route: 'tool' | 'workflows' | 'airlock' | 'airpane'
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
  {
    id: 'airlock',
    route: 'airlock',
    label: { en: 'Privacy Mask', 'zh-CN': '隐私打码', ja: '黒塗り' },
  },
  {
    id: 'airpane',
    route: 'airpane',
    label: { en: 'Send to Phone', 'zh-CN': '推给手机', ja: 'スマホへ転送' },
  },
] as const
