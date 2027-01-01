import type { LocaleId } from '#/i18n/types'
import { SITE_URL } from '#/lib/seo'

export type XShareToolId =
  | 'cursed-qr-code'
  | 'photo-exif-frame'
  | 'code-to-image'
  | 'image-ascii'
  | 'image-pixel-dither'
  | 'image-meme'
  | 'handwriting-simulator'

interface ToolXShareEntry {
  /**
   * Optional original X launch post URL (e.g. `https://x.com/handle/status/123...`).
   * When set, appending it as the final line turns every user share into a Quote Tweet
   * of the original post, compounding engagement onto that launch thread.
   */
  quotePostUrl: string
  hashtag: string
  copy: Record<LocaleId, string>
}

export const TOOL_X_SHARE_CONFIG: Record<XShareToolId, ToolXShareEntry> = {
  'cursed-qr-code': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Try scanning this cursed QR code 👀',
      'zh-CN': '试试看你能不能扫出这个离谱二维码 👀',
      ja: 'このクセ強QRコード、読み取れる？👀',
    },
  },
  'photo-exif-frame': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Framed this shot with EXIF metadata 📷',
      'zh-CN': '给这张照片加了个相机 EXIF 相框 📷',
      ja: '写真にEXIFフレームを付けてみた 📷',
    },
  },
  'code-to-image': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Turned this code snippet into a clean card',
      'zh-CN': '把这段代码转成了高清卡片',
      ja: 'コードをきれいな画像カードにしてみた',
    },
  },
  'image-ascii': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Turned an image into ASCII art',
      'zh-CN': '把图片转成了 ASCII 字符画',
      ja: '画像をアスキーアートにしてみた',
    },
  },
  'image-pixel-dither': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Dithered this image into retro pixel art',
      'zh-CN': '把这张图做成了复古像素抖动风',
      ja: '画像をレトロなドット絵にしてみた',
    },
  },
  'image-meme': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Made a quick meme',
      'zh-CN': '随手做了张梗图',
      ja: 'ミーム画像を作ってみた',
    },
  },
  'handwriting-simulator': {
    quotePostUrl: '',
    hashtag: '#PaneTool',
    copy: {
      en: 'Generated a realistic handwritten page',
      'zh-CN': '生成了一页仿真手写稿',
      ja: '手書き風の紙面を作ってみた',
    },
  },
}

const VALID_X_POST_RE = /^https:\/\/(?:x|twitter)\.com\/[^/\s]+\/status\/\d+/i

export function buildXShareIntentUrl({
  toolId,
  locale,
  pathQuery,
  customText,
}: {
  toolId: XShareToolId
  locale: LocaleId
  pathQuery?: string
  customText?: string
}): string {
  const entry = TOOL_X_SHARE_CONFIG[toolId]
  const lead = (customText?.trim() || entry.copy[locale] || entry.copy.en).trim()
  const normalizedQuery =
    pathQuery && pathQuery.trim()
      ? pathQuery.startsWith('?')
        ? pathQuery
        : `?${pathQuery}`
      : ''
  const toolUrl = `${SITE_URL}/tools/${toolId}${normalizedQuery}`
  const quoteUrl = entry.quotePostUrl.trim()
  const validQuoteUrl = VALID_X_POST_RE.test(quoteUrl) ? quoteUrl : ''

  const lines = [lead, toolUrl, entry.hashtag, validQuoteUrl].filter(Boolean)
  return `https://x.com/intent/tweet?text=${encodeURIComponent(lines.join('\n'))}`
}
