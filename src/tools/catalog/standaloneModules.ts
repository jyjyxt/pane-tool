import type { LocaleId } from '#/i18n/types'

export type StandaloneModuleRoute =
  | '/airpane'
  | '/workflows'
  | '/airlock'
  | '/drop'
  | '/hookbin'

export interface StandaloneModuleSearchEntry {
  id: 'airpane' | 'workflows' | 'airlock' | 'drop' | 'hookbin'
  to: StandaloneModuleRoute
  badge: string
  keywords: readonly string[]
  copy: Record<LocaleId, { name: string; shortName: string; description: string }>
}

export const STANDALONE_MODULES: readonly StandaloneModuleSearchEntry[] = [
  {
    id: 'airpane',
    to: '/airpane',
    badge: 'P2P',
    keywords: [
      'airpane',
      'localsend',
      'local send',
      'pairdrop',
      'snapdrop',
      'airdrop',
      'p2p',
      'lan',
      'wifi',
      'nearby',
      'transfer',
      'send file',
      'share file',
      'folder transfer',
      'clipboard sync',
      'beam',
      'phone to pc',
      'signature pad',
      'barcode scanner',
      'webrtc',
      '双屏虫洞',
      '传文件',
      '互传',
      '快传',
      '局域网',
      '隔空投送',
      '附近设备',
      '跨设备',
      '手机传电脑',
      '扫码传',
      '传文件夹',
      '手写签名板',
      '无线扫码枪',
      'ファイル転送',
      'エアドロップ',
      '端末間転送',
    ],
    copy: {
      en: {
        name: 'AirPane P2P · Nearby & Cross-Network Transfer',
        shortName: 'AirPane P2P',
        description:
          'PairDrop / LocalSend-style same-Wi-Fi radar & cross-network WebRTC file/folder beam, direct disk save, live signature pad & scanner.',
      },
      'zh-CN': {
        name: '双屏虫洞 P2P · 同网免扫码快传与跨网直连',
        shortName: '双屏虫洞 P2P',
        description:
          '类似 LocalSend / PairDrop：同 Wi-Fi 自动发现附近设备、拖文件到头像即传、整文件夹传输、流式落盘与手机签名板/扫码枪。',
      },
      ja: {
        name: 'AirPane P2P · 同一 Wi-Fi 自動検出＆端末間転送',
        shortName: 'AirPane P2P',
        description:
          'LocalSend / PairDrop 風の同一 Wi-Fi 自動検出、フォルダ丸ごと P2P 転送、直接保存、手書き署名パッド＆スキャナー。',
      },
    },
  },
  {
    id: 'drop',
    to: '/drop',
    badge: 'BURN',
    keywords: [
      'ghostdrop',
      'trace free',
      'burndrop',
      'burn after reading',
      'secret',
      'pickup code',
      'env',
      'password share',
      'wechat',
      'feishu',
      'lark',
      'dingtalk',
      'slack',
      'discord',
      'teams',
      'whatsapp',
      'line',
      'id photo',
      'watermark',
      '无痕闪传',
      '无痕',
      '闪传',
      '阅后即焚',
      '微信',
      '飞书',
      '钉钉',
      '身份证',
      '水印',
      '取件码',
      '加密分享',
      'ゴースト転送',
      '焼却共有',
    ],
    copy: {
      en: {
        name: 'GhostDrop · Trace-Free Burn-After-Reading (5 MB)',
        shortName: 'GhostDrop',
        description:
          'Keep passwords, ID photos & files up to 5 MB out of Slack, Discord, Teams, WhatsApp & WeChat — encrypted locally and burned on open.',
      },
      'zh-CN': {
        name: '无痕闪传 · 微信/飞书/Slack 防留底阅后即焚（5MB）',
        shortName: '无痕闪传',
        description:
          '不想留在微信、飞书、钉钉、Slack、Discord 聊天记录？密码、证件照与文件发前本地加密，去定位可加防盗水印，看完立刻销毁。',
      },
      ja: {
        name: 'ゴースト転送 · 痕跡ゼロ閲覧後消去（5MB対応）',
        shortName: 'ゴースト転送',
        description:
          'LINE・Slack・Teams・Discord に履歴を残さず写真・パスワード・ファイルを暗号化送信。位置情報削除・透かし・6桁コード対応。',
      },
    },
  },
  {
    id: 'workflows',
    to: '/workflows',
    badge: 'BATCH',
    keywords: [
      'workflows',
      'batch image',
      'batch images',
      'batch processor',
      'batch resize',
      'batch crop',
      'batch watermark',
      'batch compress',
      'bulk image',
      'image recipes',
      'pipeline',
      'watermark',
      'resize',
      'compress',
      'strip exif',
      '图片批处理',
      '批量修图',
      '批量处理图片',
      '批量改尺寸',
      '批量裁剪',
      '批量加水印',
      '批量压缩',
      '批量去水印',
      '去 exif',
      '图像配方',
      '流水线',
      '画像一括処理',
      '一括リサイズ',
      '一括透かし',
      '一括圧縮',
      '画像レシピ',
    ],
    copy: {
      en: {
        name: 'Batch Image Processor · Resize, Watermark & Compress',
        shortName: 'Batch Images',
        description:
          'Resize, crop, filter, watermark, strip EXIF, and compress whole folders of photos in one pass.',
      },
      'zh-CN': {
        name: '图片批处理 · 改尺寸、裁切、加水印与压缩',
        shortName: '图片批处理',
        description: '一次把多张图片统一改尺寸、裁切、调色、加水印、去 EXIF 并压缩导出。',
      },
      ja: {
        name: '画像一括処理 · リサイズ・透かし・圧縮',
        shortName: '画像一括処理',
        description: '複数画像のリサイズ・切り抜き・色調補正・透かし・EXIF削除・圧縮を一括実行。',
      },
    },
  },
  {
    id: 'airlock',
    to: '/airlock',
    badge: 'SAFE',
    keywords: [
      'airlock',
      'privacy',
      'redact',
      'mask',
      'pii',
      'chatgpt',
      'claude',
      '脱敏',
      '隐私气闸舱',
      '打码',
      'エアロック',
    ],
    copy: {
      en: {
        name: 'AI Privacy Airlock',
        shortName: 'AI Privacy Airlock',
        description:
          'Mask API keys, PII & sensitive screenshot regions before pasting to AI, restore in 1 click.',
      },
      'zh-CN': {
        name: 'AI 隐私气闸舱',
        shortName: 'AI 隐私气闸舱',
        description: '发给 AI 前一键脱敏密钥、手机号与截图隐私区，收到回复秒还原。',
      },
      ja: {
        name: 'AI プライバシーエアロック',
        shortName: 'AI エアロック',
        description: 'AI 送信前に機密情報やスクショを自動マスクし、ワンクリック復元。',
      },
    },
  },
  {
    id: 'hookbin',
    to: '/hookbin',
    badge: 'HOOK',
    keywords: [
      'hookbin',
      'webhook',
      'catcher',
      'callback',
      'stripe',
      'github',
      'mock',
      'curl replay',
      '回调抓包',
      'webhook 捕获箱',
    ],
    copy: {
      en: {
        name: 'HookBin · Live Webhook Catcher',
        shortName: 'HookBin Catcher',
        description:
          'Instant public webhook URL to inspect payloads live, mock replies & replay cURL.',
      },
      'zh-CN': {
        name: 'Webhook 捕获箱',
        shortName: 'Webhook 捕获箱',
        description: '免费免登录临时公网回调地址，实时抓包检查请求并一键回放 cURL。',
      },
      ja: {
        name: 'HookBin Webhook 受信箱',
        shortName: 'HookBin',
        description: '登録不要の一時公開 Webhook URL・Mock 応答・cURL リプレイ。',
      },
    },
  },
]

export function searchStandaloneModules(
  rawQuery: string,
  locale: LocaleId,
  isModuleVisible?: (id: StandaloneModuleSearchEntry['id']) => boolean,
): StandaloneModuleSearchEntry[] {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return []
  const tokens = q.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return []

  const scored: Array<{ entry: StandaloneModuleSearchEntry; score: number }> = []
  for (const entry of STANDALONE_MODULES) {
    if (isModuleVisible && !isModuleVisible(entry.id)) continue
    const localized = entry.copy[locale] ?? entry.copy.en
    const enCopy = entry.copy.en
    const haystack = [
      entry.id,
      entry.badge,
      localized.name,
      localized.shortName,
      localized.description,
      enCopy.name,
      ...entry.keywords,
    ]
      .join(' ')
      .toLowerCase()

    let matched = true
    let score = 0
    for (const token of tokens) {
      if (!haystack.includes(token)) {
        matched = false
        break
      }
      if (entry.keywords.some((kw) => kw.toLowerCase() === token)) {
        score += 10
      } else if (
        entry.id === token ||
        localized.shortName.toLowerCase().includes(token) ||
        entry.keywords.some((kw) => kw.toLowerCase().startsWith(token))
      ) {
        score += 5
      } else {
        score += 2
      }
    }

    if (matched) {
      scored.push({ entry, score })
    }
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.map((item) => item.entry)
}
