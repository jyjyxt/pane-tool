import type { LocaleId } from '#/i18n/types'

export type OmniFieldTone = 'default' | 'accent' | 'good' | 'warn'

export interface OmniField {
  label: string
  value: string
  tone?: OmniFieldTone
  copyValue?: string
}

export interface OmniToolAction {
  toolId: string
  route: 'tool' | 'workflows'
  label: string
  badge?: string
  relayKind: 'text' | 'files'
  relayText?: string
}

export type OmniTextKind =
  | 'jwt'
  | 'timestamp'
  | 'cron'
  | 'color'
  | 'cidr'
  | 'curl'
  | 'url'
  | 'json'
  | 'uuid'
  | 'urlencoded'
  | 'base64'
  | 'math'
  | 'regex'
  | 'html-entity'
  | 'structured-doc'

export interface OmniTextDetection {
  kind: OmniTextKind
  badge: string
  title: string
  summary: string
  statusBadge?: { label: string; tone: OmniFieldTone }
  swatchColor?: string
  fields: OmniField[]
  previewCode?: string
  primaryCopyLabel: string
  primaryCopyValue: string
  actions: OmniToolAction[]
}

export type OmniFileGroupKind =
  | 'image'
  | 'heic'
  | 'svg'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'text-data'
  | 'mixed'

export interface OmniFileDetection {
  kind: OmniFileGroupKind
  badge: string
  title: string
  subtitle: string
  files: File[]
  totalBytes: number
  textFileKind?: string
  actions: OmniToolAction[]
}

interface SnifferCopy {
  copyResult: string
  copyPayload: string
  copyIso: string
  copyDecoded: string
  copyFormatted: string
  copyFetch: string
  copyHex: string
  valid: string
  expired: string
  noExp: string
  algorithm: string
  subject: string
  expires: string
  localTime: string
  utcTime: string
  relative: string
  unitSeconds: string
  unitMilliseconds: string
  nextRuns: string
  schedule: string
  network: string
  broadcast: string
  netmask: string
  usableHosts: string
  method: string
  endpoint: string
  headers: string
  host: string
  path: string
  params: string
  decoded: string
  keys: string
  size: string
  version: string
  compact: string
  contrastWhite: string
  contrastBlack: string
  expression: string
  result: string
  pattern: string
  flags: string
  ago: (val: string) => string
  inTime: (val: string) => string
  justNow: string
  actionLabels: Record<string, string>
  fileKinds: Record<OmniFileGroupKind, { badge: string; title: (n: number) => string }>
}

const SNIFFER_COPY: Record<LocaleId, SnifferCopy> = {
  en: {
    copyResult: 'Copy Result',
    copyPayload: 'Copy Payload JSON',
    copyIso: 'Copy ISO-8601',
    copyDecoded: 'Copy Decoded Text',
    copyFormatted: 'Copy Pretty JSON',
    copyFetch: 'Copy fetch() Code',
    copyHex: 'Copy HEX',
    valid: 'VALID',
    expired: 'EXPIRED',
    noExp: 'NO EXPIRY',
    algorithm: 'Algorithm',
    subject: 'Subject / Issuer',
    expires: 'Expires At',
    localTime: 'Local Time',
    utcTime: 'UTC / ISO-8601',
    relative: 'Relative',
    unitSeconds: 'Seconds (10-digit)',
    unitMilliseconds: 'Milliseconds (13-digit)',
    nextRuns: 'Next 3 Runs',
    schedule: 'Cron Pattern',
    network: 'Network',
    broadcast: 'Broadcast',
    netmask: 'Subnet Mask',
    usableHosts: 'Usable Hosts',
    method: 'Method',
    endpoint: 'URL',
    headers: 'Headers',
    host: 'Host',
    path: 'Path',
    params: 'Query Params',
    decoded: 'Decoded',
    keys: 'Keys / Items',
    size: 'Payload Size',
    version: 'Version',
    compact: 'Compact Upper',
    contrastWhite: 'Contrast vs White',
    contrastBlack: 'Contrast vs Black',
    expression: 'Expression',
    result: 'Result',
    pattern: 'Pattern',
    flags: 'Flags',
    ago: (v) => `${v} ago`,
    inTime: (v) => `in ${v}`,
    justNow: 'just now',
    actionLabels: {
      'jwt-decoder': 'JWT Decoder',
      'json-formatter': 'JSON Formatter',
      'json-yaml-csv': 'JSON / YAML / CSV',
      'json-to-code-types': 'JSON → Types',
      'json-path-jq-playground': 'JSONPath Query',
      'timestamp': 'Timestamp Studio',
      'cron-explainer': 'Cron Explainer',
      'color-converter': 'Color Converter',
      'tailwind-color-shades': 'Tailwind Shades',
      'color-contrast-matrix': 'Contrast Matrix',
      'ipv4-subnet': 'IPv4 / CIDR Calc',
      'curl-to-code': 'cURL → Code',
      'url-parser': 'URL Parser',
      'qr-code': 'QR Generator',
      'uuid-generator': 'UUID Inspector',
      'base64-decoder': 'Base64 Decoder',
      'base64-encoder': 'Base64 Encoder',
      'regex-tester': 'Regex Tester',
      'html-entity-codec': 'HTML Entities',
      'xml-formatter-converter': 'XML Formatter',
      'sql-formatter-dialect': 'SQL Formatter',
      'markdown-live-editor': 'Markdown Editor',
      'csv-table-editor': 'CSV Table Editor',
      'jsonl-ndjson-viewer': 'JSONL Viewer',
      'text-diff': 'Text Diff',
      'image-compressor': 'Compress Image',
      'image-bg-remover': 'AI Cutout',
      'image-converter': 'Convert Format',
      'image-resizer': 'Resize Image',
      'image-cropper': 'Crop Image',
      'image-ocr': 'Local OCR',
      'image-metadata': 'Strip EXIF',
      'image-watermark': 'Add Watermark',
      'image-heic': 'HEIC Converter',
      'image-svg-optimizer': 'SVG Optimizer',
      'svg-to-png-batch': 'SVG → PNG Batch',
      'workflows': 'Image Recipe Pipeline',
      'video-compressor': 'Compress Video',
      'video-converter': 'Convert Video',
      'video-to-gif': 'Video → GIF',
      'video-trimmer': 'Trim Video',
      'video-to-audio': 'Extract Audio',
      'video-to-frames': 'Extract Frames',
      'video-inspector': 'Inspect Video',
      'audio-waveform-trimmer': 'Trim Audio',
      'audio-silence-remover': 'Remove Silence',
      'audio-speed-pitch-eq': 'Speed / Pitch / EQ',
      'audio-bpm-key-detector': 'BPM & Key',
      'pdf-merger': 'Merge PDF',
      'pdf-splitter': 'Split PDF',
      'pdf-watermark': 'PDF Watermark',
      'pdf-signature': 'Sign PDF',
      'pdf-page-organizer': 'Organize Pages',
      'pdf-metadata-cleaner': 'Clean Metadata',
      'subtitle-editor': 'Subtitle Editor',
      'hash-generator': 'Hash Generator',
    },
    fileKinds: {
      image: { badge: 'IMAGE', title: (n) => (n === 1 ? '1 Image Ready' : `${n} Images Ready`) },
      heic: { badge: 'HEIC', title: (n) => (n === 1 ? '1 HEIC Photo' : `${n} HEIC Photos`) },
      svg: { badge: 'SVG', title: (n) => (n === 1 ? '1 SVG Vector' : `${n} SVG Vectors`) },
      video: { badge: 'VIDEO', title: (n) => (n === 1 ? '1 Video Ready' : `${n} Videos Ready`) },
      audio: { badge: 'AUDIO', title: (n) => (n === 1 ? '1 Audio Track' : `${n} Audio Tracks`) },
      pdf: { badge: 'PDF', title: (n) => (n === 1 ? '1 PDF Document' : `${n} PDF Documents`) },
      'text-data': { badge: 'TEXT / DATA', title: (n) => (n === 1 ? '1 Data File' : `${n} Data Files`) },
      mixed: { badge: 'FILES', title: (n) => `${n} Mixed Files` },
    },
  },
  'zh-CN': {
    copyResult: '复制结果',
    copyPayload: '复制 Payload JSON',
    copyIso: '复制 ISO 时间',
    copyDecoded: '复制解码文本',
    copyFormatted: '复制格式化 JSON',
    copyFetch: '复制 fetch() 代码',
    copyHex: '复制 HEX 色值',
    valid: '有效期内',
    expired: '已过期',
    noExp: '无过期声明',
    algorithm: '签名算法',
    subject: '主体 / 签发者',
    expires: '过期时间',
    localTime: '本地时间',
    utcTime: 'UTC / ISO-8601',
    relative: '相对时间',
    unitSeconds: '秒级 (10 位)',
    unitMilliseconds: '毫秒级 (13 位)',
    nextRuns: '接下来 3 次触发',
    schedule: 'Cron 表达式',
    network: '网络地址',
    broadcast: '广播地址',
    netmask: '子网掩码',
    usableHosts: '可用主机范围',
    method: '请求方法',
    endpoint: '目标地址',
    headers: '请求头',
    host: '主机名',
    path: '路径',
    params: '查询参数',
    decoded: '解码结果',
    keys: '键 / 条目数',
    size: '数据体积',
    version: '版本',
    compact: '无横杠大写',
    contrastWhite: '对比度 (白底)',
    contrastBlack: '对比度 (黑底)',
    expression: '算式',
    result: '计算结果',
    pattern: '匹配模式',
    flags: '修饰符',
    ago: (v) => `${v}前`,
    inTime: (v) => `${v}后`,
    justNow: '刚刚',
    actionLabels: {
      'jwt-decoder': 'JWT 解析器',
      'json-formatter': 'JSON 格式化',
      'json-yaml-csv': 'JSON / YAML / CSV',
      'json-to-code-types': 'JSON 转类型代码',
      'json-path-jq-playground': 'JSONPath 查询',
      'timestamp': 'Unix 时间戳',
      'cron-explainer': 'Cron 解析器',
      'color-converter': '色彩空间转换',
      'tailwind-color-shades': 'Tailwind 色阶',
      'color-contrast-matrix': '对比度矩阵',
      'ipv4-subnet': 'IPv4 / CIDR 子网',
      'curl-to-code': 'cURL 转代码',
      'url-parser': 'URL 解析与编解码',
      'qr-code': '矢量二维码',
      'uuid-generator': 'UUID 工具',
      'base64-decoder': 'Base64 解码',
      'base64-encoder': 'Base64 编码',
      'regex-tester': '正则测试替换',
      'html-entity-codec': 'HTML 实体编解码',
      'xml-formatter-converter': 'XML 格式化',
      'sql-formatter-dialect': 'SQL 格式化',
      'markdown-live-editor': 'Markdown 编辑器',
      'csv-table-editor': 'CSV 表格编辑',
      'jsonl-ndjson-viewer': 'JSONL 查看器',
      'text-diff': '文本代码 Diff',
      'image-compressor': '压缩图片',
      'image-bg-remover': 'AI 智能抠图',
      'image-converter': '格式转换',
      'image-resizer': '调整尺寸',
      'image-cropper': '裁剪图片',
      'image-ocr': '本地 OCR 提字',
      'image-metadata': '清除 EXIF 隐私',
      'image-watermark': '添加水印',
      'image-heic': 'HEIC 转常规图',
      'image-svg-optimizer': 'SVG 压缩优化',
      'svg-to-png-batch': 'SVG 批量转 PNG',
      'workflows': '图像配方流水线',
      'video-compressor': '视频压缩',
      'video-converter': '视频格式转换',
      'video-to-gif': '视频转 GIF',
      'video-trimmer': '视频裁剪',
      'video-to-audio': '提取音频',
      'video-to-frames': '视频抽帧',
      'video-inspector': '视频信息探针',
      'audio-waveform-trimmer': '音频波形剪辑',
      'audio-silence-remover': '去除音频静音',
      'audio-speed-pitch-eq': '音频变速变调',
      'audio-bpm-key-detector': 'BPM 与调性检测',
      'pdf-merger': 'PDF 合并',
      'pdf-splitter': 'PDF 拆分',
      'pdf-watermark': 'PDF 加水印',
      'pdf-signature': 'PDF 电子签名',
      'pdf-page-organizer': 'PDF 页面整理',
      'pdf-metadata-cleaner': 'PDF 隐私清理',
      'subtitle-editor': '字幕编辑器',
      'hash-generator': '哈希生成器',
    },
    fileKinds: {
      image: { badge: '图像', title: (n) => (n === 1 ? '已捕获 1 张图片' : `已捕获 ${n} 张图片`) },
      heic: { badge: 'HEIC', title: (n) => (n === 1 ? '已捕获 1 张 HEIC 照片' : `已捕获 ${n} 张 HEIC 照片`) },
      svg: { badge: 'SVG 矢量', title: (n) => (n === 1 ? '已捕获 1 个 SVG 文件' : `已捕获 ${n} 个 SVG 文件`) },
      video: { badge: '视频', title: (n) => (n === 1 ? '已捕获 1 个视频文件' : `已捕获 ${n} 个视频文件`) },
      audio: { badge: '音频', title: (n) => (n === 1 ? '已捕获 1 个音频文件' : `已捕获 ${n} 个音频文件`) },
      pdf: { badge: 'PDF 文档', title: (n) => (n === 1 ? '已捕获 1 份 PDF 文档' : `已捕获 ${n} 份 PDF 文档`) },
      'text-data': { badge: '文本 / 数据', title: (n) => (n === 1 ? '已捕获 1 个数据文件' : `已捕获 ${n} 个数据文件`) },
      mixed: { badge: '多类型文件', title: (n) => `已捕获 ${n} 个文件` },
    },
  },
  ja: {
    copyResult: '結果をコピー',
    copyPayload: 'Payload JSON をコピー',
    copyIso: 'ISO-8601 をコピー',
    copyDecoded: 'デコード結果をコピー',
    copyFormatted: '整形 JSON をコピー',
    copyFetch: 'fetch() をコピー',
    copyHex: 'HEX をコピー',
    valid: '有効期限内',
    expired: '期限切れ',
    noExp: '期限なし',
    algorithm: 'アルゴリズム',
    subject: 'Subject / Issuer',
    expires: '有効期限',
    localTime: 'ローカル時刻',
    utcTime: 'UTC / ISO-8601',
    relative: '相対時間',
    unitSeconds: '秒 (10桁)',
    unitMilliseconds: 'ミリ秒 (13桁)',
    nextRuns: '次回実行 (3回)',
    schedule: 'Cron パターン',
    network: 'ネットワーク',
    broadcast: 'ブロードキャスト',
    netmask: 'サブネットマスク',
    usableHosts: '利用可能ホスト',
    method: 'メソッド',
    endpoint: 'URL',
    headers: 'ヘッダー',
    host: 'ホスト',
    path: 'パス',
    params: 'クエリ引数',
    decoded: 'デコード結果',
    keys: 'キー / 要素数',
    size: 'サイズ',
    version: 'バージョン',
    compact: 'ハイフンなし大文字',
    contrastWhite: '白背景コントラスト',
    contrastBlack: '黒背景コントラスト',
    expression: '数式',
    result: '計算結果',
    pattern: 'パターン',
    flags: 'フラグ',
    ago: (v) => `${v}前`,
    inTime: (v) => `${v}後`,
    justNow: 'たった今',
    actionLabels: {
      'jwt-decoder': 'JWT デコーダー',
      'json-formatter': 'JSON 整形',
      'json-yaml-csv': 'JSON / YAML / CSV',
      'json-to-code-types': 'JSON → 型定義',
      'json-path-jq-playground': 'JSONPath 検索',
      'timestamp': 'Unix タイムスタンプ',
      'cron-explainer': 'Cron 解析',
      'color-converter': 'カラー変換',
      'tailwind-color-shades': 'Tailwind シェード',
      'color-contrast-matrix': 'コントラスト表',
      'ipv4-subnet': 'IPv4 / CIDR 計算',
      'curl-to-code': 'cURL → コード',
      'url-parser': 'URL 解析',
      'qr-code': 'QR 生成',
      'uuid-generator': 'UUID ツール',
      'base64-decoder': 'Base64 デコード',
      'base64-encoder': 'Base64 エンコード',
      'regex-tester': '正規表現テスト',
      'html-entity-codec': 'HTML 実体変換',
      'xml-formatter-converter': 'XML 整形',
      'sql-formatter-dialect': 'SQL 整形',
      'markdown-live-editor': 'Markdown エディタ',
      'csv-table-editor': 'CSV テーブル編集',
      'jsonl-ndjson-viewer': 'JSONL ビューア',
      'text-diff': 'テキスト Diff',
      'image-compressor': '画像圧縮',
      'image-bg-remover': 'AI 背景切り抜き',
      'image-converter': '画像形式変換',
      'image-resizer': 'リサイズ',
      'image-cropper': 'トリミング',
      'image-ocr': 'ローカル OCR',
      'image-metadata': 'EXIF 削除',
      'image-watermark': '透かし追加',
      'image-heic': 'HEIC 変換',
      'image-svg-optimizer': 'SVG 最適化',
      'svg-to-png-batch': 'SVG → PNG 一括',
      'workflows': '画像レシピパイプライン',
      'video-compressor': '動画圧縮',
      'video-converter': '動画形式変換',
      'video-to-gif': '動画 → GIF',
      'video-trimmer': '動画カット',
      'video-to-audio': '音声抽出',
      'video-to-frames': 'フレーム抽出',
      'video-inspector': '動画インスペクタ',
      'audio-waveform-trimmer': '音声トリミング',
      'audio-silence-remover': '無音区間カット',
      'audio-speed-pitch-eq': '速度・ピッチ調整',
      'audio-bpm-key-detector': 'BPM・キー検出',
      'pdf-merger': 'PDF 結合',
      'pdf-splitter': 'PDF 分割',
      'pdf-watermark': 'PDF 透かし',
      'pdf-signature': 'PDF 電子署名',
      'pdf-page-organizer': 'PDF ページ整理',
      'pdf-metadata-cleaner': 'PDF メタ削除',
      'subtitle-editor': '字幕エディタ',
      'hash-generator': 'ハッシュ生成',
    },
    fileKinds: {
      image: { badge: '画像', title: (n) => `${n} 枚の画像を取得` },
      heic: { badge: 'HEIC', title: (n) => `${n} 枚の HEIC 画像を取得` },
      svg: { badge: 'SVG', title: (n) => `${n} 件の SVG を取得` },
      video: { badge: '動画', title: (n) => `${n} 本の動画を取得` },
      audio: { badge: '音声', title: (n) => `${n} 件の音声を取得` },
      pdf: { badge: 'PDF', title: (n) => `${n} 件の PDF を取得` },
      'text-data': { badge: 'テキスト', title: (n) => `${n} 件のデータファイルを取得` },
      mixed: { badge: 'ファイル', title: (n) => `${n} 件のファイルを取得` },
    },
  },
}

function makeTextAction(
  copy: SnifferCopy,
  toolId: string,
  relayText: string,
  badge?: string,
): OmniToolAction {
  return {
    toolId,
    route: 'tool',
    label: copy.actionLabels[toolId] ?? toolId,
    badge,
    relayKind: 'text',
    relayText,
  }
}

function makeFileAction(
  copy: SnifferCopy,
  toolId: string,
  route: 'tool' | 'workflows' = 'tool',
  relayKind: 'files' | 'text' = 'files',
): OmniToolAction {
  return {
    toolId,
    route,
    label: copy.actionLabels[toolId] ?? toolId,
    relayKind,
  }
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function formatLocalDate(date: Date, locale: LocaleId): string {
  try {
    return new Intl.DateTimeFormat(locale === 'zh-CN' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

function formatRelativeDelta(ms: number, copy: SnifferCopy, locale: LocaleId): string {
  const diffSec = Math.round((ms - Date.now()) / 1000)
  const abs = Math.abs(diffSec)
  if (abs < 5) return copy.justNow
  const units: Array<{ s: number; en: string; zh: string; ja: string }> = [
    { s: 31_536_000, en: 'y', zh: '年', ja: '年' },
    { s: 2_592_000, en: 'mo', zh: '个月', ja: 'ヶ月' },
    { s: 86_400, en: 'd', zh: '天', ja: '日' },
    { s: 3_600, en: 'h', zh: '小时', ja: '時間' },
    { s: 60, en: 'm', zh: '分钟', ja: '分' },
    { s: 1, en: 's', zh: '秒', ja: '秒' },
  ]
  for (const u of units) {
    if (abs >= u.s) {
      const count = Math.floor(abs / u.s)
      const label =
        locale === 'zh-CN' ? `${count}${u.zh}` : locale === 'ja' ? `${count}${u.ja}` : `${count}${u.en}`
      return diffSec < 0 ? copy.ago(label) : copy.inTime(label)
    }
  }
  return copy.justNow
}

function decodeBase64UrlToUtf8(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const bin = atob(normalized + pad)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i)
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

/* ── 1. JWT ────────────────────────────────────────────────────── */

function trySniffJwt(raw: string, locale: LocaleId, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim().replace(/^Bearer\s+/i, '')
  const parts = trimmed.split('.')
  if (parts.length !== 3) return null
  if (!parts[0].startsWith('eyJ') || parts[0].length < 8 || parts[1].length < 4) return null
  if (!/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null

  const headerStr = decodeBase64UrlToUtf8(parts[0])
  const payloadStr = decodeBase64UrlToUtf8(parts[1])
  if (!headerStr || !payloadStr) return null

  let header: Record<string, unknown>
  let payload: Record<string, unknown>
  try {
    header = JSON.parse(headerStr)
    payload = JSON.parse(payloadStr)
    if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') return null
  } catch {
    return null
  }

  const alg = typeof header.alg === 'string' ? header.alg : 'unknown'
  const exp = typeof payload.exp === 'number' ? payload.exp : null
  const isExpired = exp !== null && exp * 1000 < Date.now()
  const prettyPayload = JSON.stringify(payload, null, 2)

  const fields: OmniField[] = [{ label: copy.algorithm, value: alg, tone: 'accent' }]
  const principal =
    typeof payload.sub === 'string'
      ? payload.sub
      : typeof payload.email === 'string'
        ? payload.email
        : typeof payload.iss === 'string'
          ? payload.iss
          : null
  if (principal) {
    fields.push({ label: copy.subject, value: principal })
  }
  if (exp !== null) {
    const expDate = new Date(exp * 1000)
    fields.push({
      label: copy.expires,
      value: `${formatLocalDate(expDate, locale)} (${formatRelativeDelta(exp * 1000, copy, locale)})`,
      tone: isExpired ? 'warn' : 'good',
    })
  }

  return {
    kind: 'jwt',
    badge: 'JWT',
    title: `JWT · ${alg}`,
    summary: Object.keys(payload).slice(0, 6).join(', '),
    statusBadge:
      exp === null
        ? { label: copy.noExp, tone: 'default' }
        : isExpired
          ? { label: copy.expired, tone: 'warn' }
          : { label: copy.valid, tone: 'good' },
    fields,
    previewCode: prettyPayload.slice(0, 420),
    primaryCopyLabel: copy.copyPayload,
    primaryCopyValue: prettyPayload,
    actions: [
      makeTextAction(copy, 'jwt-decoder', trimmed),
      makeTextAction(copy, 'json-formatter', prettyPayload),
    ],
  }
}

/* ── 2. Unix Timestamp ─────────────────────────────────────────── */

function trySniffTimestamp(
  raw: string,
  locale: LocaleId,
  copy: SnifferCopy,
): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!/^-?\d{10}$/.test(trimmed) && !/^-?\d{13}$/.test(trimmed)) return null
  const num = Number(trimmed)
  if (!Number.isFinite(num)) return null
  const isMs = trimmed.replace('-', '').length === 13
  const ms = isMs ? num : num * 1000
  // Plausible window: 1971-01-01 to 2100-01-01
  if (ms < 31_536_000_000 || ms > 4_102_444_800_000) return null

  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return null

  const iso = date.toISOString()
  const local = formatLocalDate(date, locale)
  const rel = formatRelativeDelta(ms, copy, locale)

  return {
    kind: 'timestamp',
    badge: 'UNIX TIME',
    title: local,
    summary: isMs ? copy.unitMilliseconds : copy.unitSeconds,
    fields: [
      { label: copy.localTime, value: local, tone: 'accent', copyValue: local },
      { label: copy.utcTime, value: iso, copyValue: iso },
      { label: copy.relative, value: rel },
    ],
    primaryCopyLabel: copy.copyIso,
    primaryCopyValue: iso,
    actions: [makeTextAction(copy, 'timestamp', trimmed)],
  }
}

/* ── 3. Cron Expression ────────────────────────────────────────── */

const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

function parseCronField(expr: string, min: number, max: number): Set<number> | null {
  const values = new Set<number>()
  for (const part of expr.split(',')) {
    if (!part) return null
    const [rangePart, stepPart] = part.split('/')
    const step = stepPart !== undefined ? Number(stepPart) : 1
    if (!Number.isInteger(step) || step <= 0 || step > max) return null

    if (rangePart === '*') {
      for (let v = min; v <= max; v += step) values.add(v)
    } else if (rangePart.includes('-')) {
      const [sStr, eStr] = rangePart.split('-')
      const start = Number(sStr)
      const end = Number(eStr)
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end) {
        return null
      }
      for (let v = start; v <= end; v += step) values.add(v)
    } else {
      const val = Number(rangePart)
      if (!Number.isInteger(val) || val < min || val > max) return null
      if (stepPart !== undefined) {
        for (let v = val; v <= max; v += step) values.add(v)
      } else {
        values.add(val)
      }
    }
  }
  return values.size > 0 ? values : null
}

function computeNextCronRuns(expr: string, count = 3): Date[] | null {
  const normalized = CRON_MACROS[expr.toLowerCase()] ?? expr
  const parts = normalized.trim().split(/\s+/)
  if (parts.length !== 5) return null
  // Require at least one cron-ish token so normal 5-word text never matches
  if (!parts.every((p) => /^[\d*,/-]+$/.test(p))) return null
  if (!parts.some((p) => p === '*' || p.includes('/') || p.includes('-') || p.includes(','))) {
    // Allow 5 pure numbers only if clearly valid cron bounds
    if (!parts.every((p) => /^\d{1,2}$/.test(p))) return null
  }

  const mins = parseCronField(parts[0], 0, 59)
  const hours = parseCronField(parts[1], 0, 23)
  const doms = parseCronField(parts[2], 1, 31)
  const months = parseCronField(parts[3], 1, 12)
  const dowsRaw = parseCronField(parts[4], 0, 7)
  if (!mins || !hours || !doms || !months || !dowsRaw) return null

  const dows = new Set<number>()
  for (const d of dowsRaw) dows.add(d === 7 ? 0 : d)
  const domAny = parts[2] === '*'
  const dowAny = parts[4] === '*'

  const results: Date[] = []
  const cursor = new Date()
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  const maxDate = cursor.getTime() + 366 * 24 * 60 * 60 * 1000 * 2
  let guard = 0
  while (results.length < count && cursor.getTime() < maxDate && guard < 10_000) {
    guard++
    if (!months.has(cursor.getMonth() + 1)) {
      cursor.setMonth(cursor.getMonth() + 1, 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }
    const domMatch = doms.has(cursor.getDate())
    const dowMatch = dows.has(cursor.getDay())
    const dayOk = domAny && dowAny ? true : domAny ? dowMatch : dowAny ? domMatch : domMatch || dowMatch
    if (!dayOk) {
      cursor.setDate(cursor.getDate() + 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }
    if (!hours.has(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0)
      continue
    }
    if (!mins.has(cursor.getMinutes())) {
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
      continue
    }
    results.push(new Date(cursor.getTime()))
    cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
  }

  return results.length > 0 ? results : null
}

function trySniffCron(raw: string, locale: LocaleId, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (trimmed.length > 64 || trimmed.includes('\n')) return null
  const isMacro = trimmed.toLowerCase() in CRON_MACROS
  const parts = trimmed.split(/\s+/)
  if (!isMacro && parts.length !== 5) return null
  // Avoid matching plain IP/version/numbers without any cron punctuation
  if (!isMacro && !/[*/,-]/.test(trimmed)) return null

  const runs = computeNextCronRuns(trimmed, 3)
  if (!runs) return null

  const formattedRuns = runs.map((d) => formatLocalDate(d, locale))

  return {
    kind: 'cron',
    badge: 'CRON',
    title: trimmed,
    summary: formattedRuns[0],
    fields: [
      { label: copy.schedule, value: CRON_MACROS[trimmed.toLowerCase()] ?? trimmed, tone: 'accent' },
      { label: copy.nextRuns, value: formattedRuns.join(' · ') },
    ],
    primaryCopyLabel: copy.copyResult,
    primaryCopyValue: formattedRuns.join('\n'),
    actions: [makeTextAction(copy, 'cron-explainer', trimmed)],
  }
}

/* ── 4. Color Value ────────────────────────────────────────────── */

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0)
        break
      case gn:
        h = (bn - rn) / d + 2
        break
      default:
        h = (rn - gn) / d + 4
        break
    }
    h *= 60
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let rn = 0
  let gn = 0
  let bn = 0
  if (h < 60) [rn, gn, bn] = [c, x, 0]
  else if (h < 120) [rn, gn, bn] = [x, c, 0]
  else if (h < 180) [rn, gn, bn] = [0, c, x]
  else if (h < 240) [rn, gn, bn] = [0, x, c]
  else if (h < 300) [rn, gn, bn] = [x, 0, c]
  else [rn, gn, bn] = [c, 0, x]
  return [Math.round((rn + m) * 255), Math.round((gn + m) * 255), Math.round((bn + m) * 255)]
}

function relativeLuminance(r: number, g: number, b: number): number {
  const chan = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2]
}

function contrastRatio(lum1: number, lum2: number): number {
  const hi = Math.max(lum1, lum2)
  const lo = Math.min(lum1, lum2)
  return (hi + 0.05) / (lo + 0.05)
}

function trySniffColor(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  let r: number | null = null
  let g: number | null = null
  let b: number | null = null

  const hexMatch = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)
  if (hexMatch) {
    const h = hexMatch[1]
    if (h.length === 3) {
      r = parseInt(h[0] + h[0], 16)
      g = parseInt(h[1] + h[1], 16)
      b = parseInt(h[2] + h[2], 16)
    } else {
      r = parseInt(h.slice(0, 2), 16)
      g = parseInt(h.slice(2, 4), 16)
      b = parseInt(h.slice(4, 6), 16)
    }
  }

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
  )
  if (rgbMatch) {
    r = Number(rgbMatch[1])
    g = Number(rgbMatch[2])
    b = Number(rgbMatch[3])
    if (r > 255 || g > 255 || b > 255) return null
  }

  const hslMatch = trimmed.match(
    /^hsla?\(\s*(\d{1,3}(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
  )
  if (hslMatch) {
    const h = ((Number(hslMatch[1]) % 360) + 360) % 360
    const s = Number(hslMatch[2])
    const l = Number(hslMatch[3])
    if (s > 100 || l > 100) return null
    ;[r, g, b] = hslToRgb(h, s, l)
  }

  if (r === null || g === null || b === null) return null

  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`
  const rgbStr = `rgb(${r}, ${g}, ${b})`
  const [h, s, l] = rgbToHsl(r, g, b)
  const hslStr = `hsl(${h}, ${s}%, ${l}%)`
  const lum = relativeLuminance(r, g, b)
  const vsWhite = contrastRatio(lum, 1).toFixed(2)
  const vsBlack = contrastRatio(lum, 0).toFixed(2)

  return {
    kind: 'color',
    badge: 'COLOR',
    title: hex,
    summary: `${rgbStr} · ${hslStr}`,
    swatchColor: hex,
    fields: [
      { label: 'HEX', value: hex, tone: 'accent', copyValue: hex },
      { label: 'RGB', value: rgbStr, copyValue: rgbStr },
      { label: 'HSL', value: hslStr, copyValue: hslStr },
      {
        label: copy.contrastWhite,
        value: `${vsWhite}:1 (${Number(vsWhite) >= 4.5 ? 'AA' : 'Low'})`,
        tone: Number(vsWhite) >= 4.5 ? 'good' : 'default',
      },
      {
        label: copy.contrastBlack,
        value: `${vsBlack}:1 (${Number(vsBlack) >= 4.5 ? 'AA' : 'Low'})`,
        tone: Number(vsBlack) >= 4.5 ? 'good' : 'default',
      },
    ],
    primaryCopyLabel: trimmed.startsWith('#') ? copy.copyResult : copy.copyHex,
    primaryCopyValue: trimmed.startsWith('#') ? rgbStr : hex,
    actions: [
      makeTextAction(copy, 'color-converter', hex),
      makeTextAction(copy, 'tailwind-color-shades', hex),
      makeTextAction(copy, 'color-contrast-matrix', hex),
    ],
  }
}

/* ── 5. IPv4 CIDR ──────────────────────────────────────────────── */

function ipToInt(parts: number[]): number {
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0)
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

function trySniffCidr(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  const m = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/)
  if (!m) return null
  const octets = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]
  const prefix = Number(m[5])
  if (octets.some((o) => o > 255) || prefix < 0 || prefix > 32) return null

  const ipInt = ipToInt(octets)
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
  const network = (ipInt & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const total = 2 ** (32 - prefix)
  const usableCount = prefix >= 31 ? total : Math.max(0, total - 2)
  const firstHost = prefix >= 31 ? network : (network + 1) >>> 0
  const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0
  const rangeStr = `${intToIp(firstHost)} – ${intToIp(lastHost)} (${usableCount.toLocaleString()})`

  const summaryText = `${intToIp(network)}/${prefix} | Mask ${intToIp(mask)} | ${rangeStr}`

  return {
    kind: 'cidr',
    badge: 'CIDR',
    title: `${intToIp(network)}/${prefix}`,
    summary: rangeStr,
    fields: [
      { label: copy.network, value: `${intToIp(network)}/${prefix}`, tone: 'accent' },
      { label: copy.netmask, value: intToIp(mask) },
      { label: copy.broadcast, value: intToIp(broadcast) },
      { label: copy.usableHosts, value: rangeStr },
    ],
    primaryCopyLabel: copy.copyResult,
    primaryCopyValue: summaryText,
    actions: [makeTextAction(copy, 'ipv4-subnet', trimmed)],
  }
}

/* ── 6. cURL Command ───────────────────────────────────────────── */

function trySniffCurl(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!/^curl\s+/i.test(trimmed)) return null

  const urlMatch = trimmed.match(/(?:https?:\/\/[^\s'"]+)/i)
  if (!urlMatch) return null
  const url = urlMatch[0]
  const methodMatch = trimmed.match(/(?:-X|--request)\s+['"]?([A-Z]+)['"]?/i)
  const hasData = /(?:-d|--data|--data-raw|--data-binary|--json)\s+/.test(trimmed)
  const method = (methodMatch?.[1] ?? (hasData ? 'POST' : 'GET')).toUpperCase()

  const headers: Record<string, string> = {}
  const headerRe = /(?:-H|--header)\s+['"]([^'"]+)['"]/g
  let hm: RegExpExecArray | null
  while ((hm = headerRe.exec(trimmed)) !== null) {
    const idx = hm[1].indexOf(':')
    if (idx > 0) {
      headers[hm[1].slice(0, idx).trim()] = hm[1].slice(idx + 1).trim()
    }
  }

  const dataMatch = trimmed.match(/(?:-d|--data|--data-raw|--data-binary|--json)\s+(['"])([\s\S]*?)\1/)
  const body = dataMatch?.[2]

  const fetchOpts: Record<string, unknown> = { method }
  if (Object.keys(headers).length > 0) fetchOpts.headers = headers
  if (body !== undefined) fetchOpts.body = body
  const fetchCode = `const res = await fetch(${JSON.stringify(url)}, ${JSON.stringify(fetchOpts, null, 2)});\nconst data = await res.json();`

  return {
    kind: 'curl',
    badge: 'cURL',
    title: `${method} ${url.length > 52 ? `${url.slice(0, 52)}…` : url}`,
    summary: `${Object.keys(headers).length} headers${body ? ' · with body' : ''}`,
    fields: [
      { label: copy.method, value: method, tone: 'accent' },
      { label: copy.endpoint, value: url },
      { label: copy.headers, value: String(Object.keys(headers).length) },
    ],
    previewCode: fetchCode.slice(0, 380),
    primaryCopyLabel: copy.copyFetch,
    primaryCopyValue: fetchCode,
    actions: [
      makeTextAction(copy, 'curl-to-code', trimmed),
      makeTextAction(copy, 'url-parser', url),
    ],
  }
}

/* ── 7. URL ────────────────────────────────────────────────────── */

function trySniffUrl(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  const paramsEntries = Array.from(parsed.searchParams.entries())
  let decodedUrl = trimmed
  try {
    decodedUrl = decodeURI(trimmed)
  } catch {
    // keep raw
  }

  const fields: OmniField[] = [
    { label: copy.host, value: parsed.host, tone: 'accent' },
    { label: copy.path, value: parsed.pathname || '/' },
  ]
  if (paramsEntries.length > 0) {
    fields.push({
      label: `${copy.params} (${paramsEntries.length})`,
      value: paramsEntries
        .slice(0, 4)
        .map(([k, v]) => `${k}=${v}`)
        .join(' · '),
    })
  }

  const primaryCopy =
    paramsEntries.length > 0
      ? JSON.stringify(Object.fromEntries(paramsEntries), null, 2)
      : decodedUrl

  return {
    kind: 'url',
    badge: 'URL',
    title: parsed.host,
    summary: paramsEntries.length > 0 ? `${paramsEntries.length} query params` : parsed.pathname,
    fields,
    primaryCopyLabel: paramsEntries.length > 0 ? copy.copyFormatted : copy.copyDecoded,
    primaryCopyValue: primaryCopy,
    actions: [
      makeTextAction(copy, 'url-parser', trimmed),
      makeTextAction(copy, 'qr-code', trimmed),
    ],
  }
}

/* ── 8. JSON ───────────────────────────────────────────────────── */

function trySniffJson(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (
    !(
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    )
  ) {
    return null
  }
  if (trimmed.length < 2 || trimmed.length > 1_000_000) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return null
  }

  const pretty = JSON.stringify(parsed, null, 2)
  const itemCount = Array.isArray(parsed)
    ? `${parsed.length} items`
    : parsed && typeof parsed === 'object'
      ? `${Object.keys(parsed).length} keys`
      : '1 value'

  return {
    kind: 'json',
    badge: 'JSON',
    title: Array.isArray(parsed) ? `JSON Array (${parsed.length})` : `JSON Object (${itemCount})`,
    summary: formatByteSize(new Blob([trimmed]).size),
    fields: [
      { label: copy.keys, value: itemCount, tone: 'accent' },
      { label: copy.size, value: formatByteSize(new Blob([trimmed]).size) },
    ],
    previewCode: pretty.slice(0, 420),
    primaryCopyLabel: copy.copyFormatted,
    primaryCopyValue: pretty,
    actions: [
      makeTextAction(copy, 'json-formatter', trimmed),
      makeTextAction(copy, 'json-yaml-csv', trimmed),
      makeTextAction(copy, 'json-to-code-types', trimmed),
      makeTextAction(copy, 'json-path-jq-playground', trimmed),
    ],
  }
}

/* ── 9. UUID ───────────────────────────────────────────────────── */

function trySniffUuid(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  const m = trimmed.match(
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-([1-8])[0-9a-fA-F]{3}-([89abAB])[0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,
  )
  if (!m) return null
  const version = `v${m[1]}`
  const compactUpper = trimmed.replace(/-/g, '').toUpperCase()

  return {
    kind: 'uuid',
    badge: `UUID ${version}`,
    title: trimmed.toLowerCase(),
    summary: `RFC 4122 / 9562 · ${version}`,
    fields: [
      { label: copy.version, value: version, tone: 'accent' },
      { label: copy.compact, value: compactUpper, copyValue: compactUpper },
    ],
    primaryCopyLabel: copy.copyResult,
    primaryCopyValue: compactUpper,
    actions: [
      makeTextAction(copy, 'uuid-generator', trimmed),
      makeTextAction(copy, 'hash-generator', trimmed),
    ],
  }
}

/* ── 10. URL-Encoded String ────────────────────────────────────── */

function trySniffUrlEncoded(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!/%[0-9A-Fa-f]{2}/.test(trimmed)) return null
  try {
    const decoded = decodeURIComponent(trimmed.replace(/\+/g, ' '))
    if (decoded === trimmed) return null
    return {
      kind: 'urlencoded',
      badge: 'URL ENCODED',
      title: decoded.length > 64 ? `${decoded.slice(0, 64)}…` : decoded,
      summary: `${trimmed.length} → ${decoded.length} chars`,
      fields: [{ label: copy.decoded, value: decoded.slice(0, 260), tone: 'accent' }],
      primaryCopyLabel: copy.copyDecoded,
      primaryCopyValue: decoded,
      actions: [makeTextAction(copy, 'url-parser', trimmed)],
    }
  } catch {
    return null
  }
}

/* ── 11. Base64 / Base64URL ────────────────────────────────────── */

function isMostlyPrintableUtf8(str: string): boolean {
  if (!str) return false
  let printable = 0
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      printable++
    }
  }
  return printable / str.length >= 0.94
}

function trySniffBase64(
  raw: string,
  copy: SnifferCopy,
  mode: 'search' | 'paste',
): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (trimmed.length < 12 || trimmed.length > 200_000 || /\s/.test(trimmed)) return null
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(trimmed)) return null
  if (trimmed.length % 4 === 1) return null

  // Strong heuristic to avoid matching regular English words or camelCase identifiers while typing in Cmd+K
  const hasB64Signal =
    trimmed.endsWith('=') ||
    /[+/]/.test(trimmed) ||
    (trimmed.length >= 16 &&
      /[A-Z]/.test(trimmed) &&
      /[a-z]/.test(trimmed) &&
      /[0-9]/.test(trimmed))
  if (!hasB64Signal && mode === 'search') return null
  if (mode === 'paste' && !hasB64Signal && trimmed.length < 20) return null

  const decoded = decodeBase64UrlToUtf8(trimmed)
  if (!decoded || decoded.length < 3 || !isMostlyPrintableUtf8(decoded)) return null

  return {
    kind: 'base64',
    badge: 'BASE64 → UTF-8',
    title: decoded.length > 68 ? `${decoded.slice(0, 68)}…` : decoded,
    summary: `${trimmed.length} chars → ${decoded.length} chars`,
    fields: [{ label: copy.decoded, value: decoded.slice(0, 260), tone: 'accent' }],
    primaryCopyLabel: copy.copyDecoded,
    primaryCopyValue: decoded,
    actions: [
      makeTextAction(copy, 'base64-decoder', trimmed),
      makeTextAction(copy, 'base64-encoder', decoded),
    ],
  }
}

/* ── 12. Safe Arithmetic Evaluator (zero eval) ─────────────────── */

function evalSafeMath(input: string): number | null {
  const normalized = input.replace(/\*\*/g, '^').replace(/\s+/g, '')
  if (!/^[\d.+*/%^()-]+$/.test(normalized)) return null
  if (!/[+*/%^]/.test(normalized) && !/\d-\d/.test(normalized)) return null

  let pos = 0
  const peek = () => normalized[pos]

  function parseExpression(): number | null {
    let left = parseTerm()
    if (left === null) return null
    while (peek() === '+' || peek() === '-') {
      const op = normalized[pos++]
      const right = parseTerm()
      if (right === null) return null
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseTerm(): number | null {
    let left = parsePower()
    if (left === null) return null
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = normalized[pos++]
      const right = parsePower()
      if (right === null) return null
      if ((op === '/' || op === '%') && right === 0) return null
      left = op === '*' ? left * right : op === '/' ? left / right : left % right
    }
    return left
  }

  function parsePower(): number | null {
    const base = parseUnary()
    if (base === null) return null
    if (peek() === '^') {
      pos++
      const exp = parsePower()
      if (exp === null || Math.abs(exp) > 1000) return null
      return base ** exp
    }
    return base
  }

  function parseUnary(): number | null {
    if (peek() === '+') {
      pos++
      return parseUnary()
    }
    if (peek() === '-') {
      pos++
      const v = parseUnary()
      return v === null ? null : -v
    }
    return parsePrimary()
  }

  function parsePrimary(): number | null {
    if (peek() === '(') {
      pos++
      const v = parseExpression()
      if (v === null || peek() !== ')') return null
      pos++
      return v
    }
    const start = pos
    let dotSeen = false
    while (pos < normalized.length) {
      const ch = normalized[pos]
      if (ch >= '0' && ch <= '9') pos++
      else if (ch === '.' && !dotSeen) {
        dotSeen = true
        pos++
      } else break
    }
    if (pos === start) return null
    const num = Number(normalized.slice(start, pos))
    return Number.isFinite(num) ? num : null
  }

  const value = parseExpression()
  if (value === null || pos !== normalized.length || !Number.isFinite(value)) return null
  return value
}

function trySniffMath(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (trimmed.length < 3 || trimmed.length > 80) return null
  // Do not confuse dates like 2026-12-18 or tool codes like A-01
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const val = evalSafeMath(trimmed)
  if (val === null) return null

  const formatted = Number.isInteger(val)
    ? val.toLocaleString('en-US')
    : Number(val.toPrecision(12)).toString()
  const rawResult = Number.isInteger(val) ? String(val) : Number(val.toPrecision(12)).toString()

  return {
    kind: 'math',
    badge: 'CALC',
    title: `= ${formatted}`,
    summary: trimmed,
    fields: [
      { label: copy.expression, value: trimmed },
      { label: copy.result, value: formatted, tone: 'accent', copyValue: rawResult },
    ],
    primaryCopyLabel: copy.copyResult,
    primaryCopyValue: rawResult,
    actions: [],
  }
}

/* ── 13. Regex Literal & HTML Entities ─────────────────────────── */

function trySniffRegex(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  const m = trimmed.match(/^\/(.+)\/([dgimsuvy]*)$/)
  if (!m || m[1].startsWith('/')) return null
  try {
    new RegExp(m[1], m[2])
  } catch {
    return null
  }
  return {
    kind: 'regex',
    badge: 'REGEX',
    title: trimmed,
    summary: m[2] ? `flags: ${m[2]}` : 'no flags',
    fields: [
      { label: copy.pattern, value: m[1], tone: 'accent' },
      { label: copy.flags, value: m[2] || '—' },
    ],
    primaryCopyLabel: copy.copyResult,
    primaryCopyValue: m[1],
    actions: [makeTextAction(copy, 'regex-tester', trimmed)],
  }
}

function trySniffHtmlEntities(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!/&(?:#\d+|#x[0-9a-fA-F]+|lt|gt|amp|quot|apos|nbsp);/.test(trimmed)) return null
  const map: Record<string, string> = {
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&apos;': "'",
    '&nbsp;': ' ',
  }
  const decoded = trimmed.replace(
    /&(?:#(\d+)|#x([0-9a-fA-F]+)|lt|gt|amp|quot|apos|nbsp);/g,
    (full, dec, hex) => {
      if (dec) return String.fromCodePoint(Number(dec))
      if (hex) return String.fromCodePoint(parseInt(hex, 16))
      return map[full] ?? full
    },
  )
  if (decoded === trimmed) return null

  return {
    kind: 'html-entity',
    badge: 'HTML ENTITY',
    title: decoded.length > 64 ? `${decoded.slice(0, 64)}…` : decoded,
    summary: `${trimmed.length} → ${decoded.length} chars`,
    fields: [{ label: copy.decoded, value: decoded.slice(0, 260), tone: 'accent' }],
    primaryCopyLabel: copy.copyDecoded,
    primaryCopyValue: decoded,
    actions: [makeTextAction(copy, 'html-entity-codec', trimmed)],
  }
}

/* ── 14. Multi-line Structured Documents (paste mode only) ─────── */

function trySniffStructuredDoc(raw: string, copy: SnifferCopy): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (trimmed.length < 16) return null
  const lines = trimmed.split(/\r?\n/)

  // SQL
  if (/^(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|WITH)\s+/i.test(trimmed)) {
    return {
      kind: 'structured-doc',
      badge: 'SQL',
      title: lines[0].slice(0, 64),
      summary: `${lines.length} lines · ${formatByteSize(new Blob([trimmed]).size)}`,
      fields: [{ label: copy.size, value: `${lines.length} lines`, tone: 'accent' }],
      previewCode: trimmed.slice(0, 360),
      primaryCopyLabel: copy.copyResult,
      primaryCopyValue: trimmed,
      actions: [
        makeTextAction(copy, 'sql-formatter-dialect', trimmed),
        makeTextAction(copy, 'text-diff', trimmed),
      ],
    }
  }

  // XML / SVG markup
  if (trimmed.startsWith('<') && trimmed.endsWith('>') && /<\/[a-zA-Z][\w:-]*>$/.test(trimmed)) {
    const isSvg = /^<svg[\s>]/i.test(trimmed)
    return {
      kind: 'structured-doc',
      badge: isSvg ? 'SVG' : 'XML / HTML',
      title: isSvg ? 'SVG Markup' : 'XML / HTML Markup',
      summary: `${lines.length} lines · ${formatByteSize(new Blob([trimmed]).size)}`,
      fields: [{ label: copy.size, value: formatByteSize(new Blob([trimmed]).size), tone: 'accent' }],
      previewCode: trimmed.slice(0, 360),
      primaryCopyLabel: copy.copyResult,
      primaryCopyValue: trimmed,
      actions: isSvg
        ? [
            makeTextAction(copy, 'image-svg-optimizer', trimmed),
            makeTextAction(copy, 'xml-formatter-converter', trimmed),
          ]
        : [
            makeTextAction(copy, 'xml-formatter-converter', trimmed),
            makeTextAction(copy, 'text-diff', trimmed),
          ],
    }
  }

  // Multi-line CSV (at least 3 lines with consistent commas)
  if (lines.length >= 3) {
    const commaCounts = lines.slice(0, 5).map((l) => (l.match(/,/g) ?? []).length)
    if (commaCounts[0] >= 2 && commaCounts.every((c) => c === commaCounts[0])) {
      return {
        kind: 'structured-doc',
        badge: 'CSV',
        title: `${lines.length} rows × ${commaCounts[0] + 1} cols`,
        summary: lines[0].slice(0, 64),
        fields: [{ label: copy.keys, value: `${lines.length} rows`, tone: 'accent' }],
        previewCode: lines.slice(0, 6).join('\n').slice(0, 360),
        primaryCopyLabel: copy.copyResult,
        primaryCopyValue: trimmed,
        actions: [
          makeTextAction(copy, 'csv-table-editor', trimmed),
          makeTextAction(copy, 'json-yaml-csv', trimmed),
        ],
      }
    }
  }

  // Multi-line YAML
  if (
    lines.length >= 3 &&
    lines.slice(0, 6).filter((l) => /^\s*[a-zA-Z0-9_-]+:\s*.+$/.test(l)).length >= 3
  ) {
    return {
      kind: 'structured-doc',
      badge: 'YAML',
      title: `YAML · ${lines.length} lines`,
      summary: lines[0].slice(0, 64),
      fields: [{ label: copy.size, value: `${lines.length} lines`, tone: 'accent' }],
      previewCode: lines.slice(0, 8).join('\n').slice(0, 360),
      primaryCopyLabel: copy.copyResult,
      primaryCopyValue: trimmed,
      actions: [
        makeTextAction(copy, 'json-yaml-csv', trimmed),
        makeTextAction(copy, 'text-diff', trimmed),
      ],
    }
  }

  // Markdown
  if (lines.length >= 2 && /^#{1,6}\s+.+/m.test(trimmed)) {
    return {
      kind: 'structured-doc',
      badge: 'MARKDOWN',
      title: lines.find((l) => /^#{1,6}\s+/.test(l))?.replace(/^#+\s+/, '').slice(0, 60) ?? 'Markdown',
      summary: `${lines.length} lines · ${trimmed.length} chars`,
      fields: [{ label: copy.size, value: `${lines.length} lines`, tone: 'accent' }],
      previewCode: trimmed.slice(0, 360),
      primaryCopyLabel: copy.copyResult,
      primaryCopyValue: trimmed,
      actions: [
        makeTextAction(copy, 'markdown-live-editor', trimmed),
        makeTextAction(copy, 'text-diff', trimmed),
      ],
    }
  }

  return null
}

/**
 * Synchronously sniff text input for instant zero-latency compute & tool routing.
 * - `mode: 'search'`: used inside Cmd+K while typing or pasting (stricter heuristics).
 * - `mode: 'paste'`: used for global Ctrl+V / Cmd+V anywhere on the page.
 */
export function sniffText(
  raw: string,
  locale: LocaleId,
  options?: { mode?: 'search' | 'paste' },
): OmniTextDetection | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const mode = options?.mode ?? 'search'
  const copy = SNIFFER_COPY[locale] ?? SNIFFER_COPY.en

  return (
    trySniffJwt(trimmed, locale, copy) ??
    trySniffTimestamp(trimmed, locale, copy) ??
    trySniffColor(trimmed, copy) ??
    trySniffCidr(trimmed, copy) ??
    trySniffCurl(trimmed, copy) ??
    trySniffUrl(trimmed, copy) ??
    trySniffJson(trimmed, copy) ??
    trySniffUuid(trimmed, copy) ??
    trySniffCron(trimmed, locale, copy) ??
    trySniffUrlEncoded(trimmed, copy) ??
    trySniffMath(trimmed, copy) ??
    trySniffHtmlEntities(trimmed, copy) ??
    trySniffRegex(trimmed, copy) ??
    trySniffBase64(trimmed, copy, mode) ??
    (mode === 'paste' ? trySniffStructuredDoc(trimmed, copy) : null)
  )
}

/* ── File Sniffer ──────────────────────────────────────────────── */

const IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif|bmp|ico)$/i
const HEIC_EXT = /\.(heic|heif)$/i
const SVG_EXT = /\.svg$/i
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts)$/i
const AUDIO_EXT = /\.(mp3|wav|m4a|ogg|flac|aac|opus|weba)$/i
const PDF_EXT = /\.pdf$/i
const TEXT_DATA_EXT = /\.(json|jsonl|ndjson|csv|tsv|ya?ml|xml|sql|md|markdown|txt|log|srt|vtt)$/i

function classifyFile(file: File): OmniFileGroupKind | 'other' {
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  if (HEIC_EXT.test(name) || type === 'image/heic' || type === 'image/heif') return 'heic'
  if (SVG_EXT.test(name) || type === 'image/svg+xml') return 'svg'
  if (IMAGE_EXT.test(name) || type.startsWith('image/')) return 'image'
  if (VIDEO_EXT.test(name) || type.startsWith('video/')) return 'video'
  if (AUDIO_EXT.test(name) || type.startsWith('audio/')) return 'audio'
  if (PDF_EXT.test(name) || type === 'application/pdf') return 'pdf'
  if (TEXT_DATA_EXT.test(name) || type.startsWith('text/') || type === 'application/json') {
    return 'text-data'
  }
  return 'other'
}

export function sniffFiles(files: File[], locale: LocaleId): OmniFileDetection {
  const copy = SNIFFER_COPY[locale] ?? SNIFFER_COPY.en
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
  const counts = new Map<OmniFileGroupKind | 'other', number>()
  for (const f of files) {
    const k = classifyFile(f)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }

  let primaryKind: OmniFileGroupKind = 'mixed'
  if (counts.size === 1) {
    const only = Array.from(counts.keys())[0]
    primaryKind = only === 'other' ? 'mixed' : only
  } else {
    // If all are image variants (image + svg + heic), treat as image batch
    const allImages = Array.from(counts.keys()).every(
      (k) => k === 'image' || k === 'svg' || k === 'heic',
    )
    if (allImages) primaryKind = 'image'
  }

  const firstName = files[0]?.name ?? ''
  const subtitle =
    files.length === 1
      ? `${firstName} · ${formatByteSize(totalBytes)}`
      : `${files.slice(0, 2).map((f) => f.name).join(', ')}${files.length > 2 ? ` +${files.length - 2}` : ''} · ${formatByteSize(totalBytes)}`

  let actions: OmniToolAction[] = []
  let textFileKind: string | undefined

  switch (primaryKind) {
    case 'image':
      actions = [
        makeFileAction(copy, 'image-compressor'),
        makeFileAction(copy, 'image-bg-remover'),
        makeFileAction(copy, 'image-converter'),
        makeFileAction(copy, 'image-resizer'),
        makeFileAction(copy, 'image-metadata'),
        makeFileAction(copy, 'image-ocr'),
        makeFileAction(copy, 'workflows', 'workflows'),
      ]
      break
    case 'heic':
      actions = [
        makeFileAction(copy, 'image-heic'),
        makeFileAction(copy, 'image-converter'),
        makeFileAction(copy, 'image-compressor'),
      ]
      break
    case 'svg':
      actions = [
        makeFileAction(copy, 'image-svg-optimizer'),
        makeFileAction(copy, 'svg-to-png-batch'),
        makeFileAction(copy, 'image-converter'),
        makeFileAction(copy, 'image-resizer'),
      ]
      break
    case 'video':
      actions = [
        makeFileAction(copy, 'video-compressor'),
        makeFileAction(copy, 'video-converter'),
        makeFileAction(copy, 'video-to-gif'),
        makeFileAction(copy, 'video-trimmer'),
        makeFileAction(copy, 'video-to-audio'),
        makeFileAction(copy, 'video-to-frames'),
        makeFileAction(copy, 'video-inspector'),
      ]
      break
    case 'audio':
      actions = [
        makeFileAction(copy, 'audio-waveform-trimmer'),
        makeFileAction(copy, 'audio-silence-remover'),
        makeFileAction(copy, 'audio-speed-pitch-eq'),
        makeFileAction(copy, 'audio-bpm-key-detector'),
      ]
      break
    case 'pdf':
      actions = [
        makeFileAction(copy, 'pdf-merger'),
        makeFileAction(copy, 'pdf-splitter'),
        makeFileAction(copy, 'pdf-watermark'),
        makeFileAction(copy, 'pdf-signature'),
        makeFileAction(copy, 'pdf-page-organizer'),
        makeFileAction(copy, 'pdf-metadata-cleaner'),
      ]
      break
    case 'text-data': {
      const ext = firstName.split('.').pop()?.toLowerCase() ?? 'txt'
      textFileKind = ext.toUpperCase()
      if (ext === 'json') {
        actions = [
          makeFileAction(copy, 'json-formatter', 'tool', 'text'),
          makeFileAction(copy, 'json-yaml-csv', 'tool', 'text'),
          makeFileAction(copy, 'json-to-code-types', 'tool', 'text'),
          makeFileAction(copy, 'json-path-jq-playground', 'tool', 'text'),
        ]
      } else if (ext === 'jsonl' || ext === 'ndjson') {
        actions = [
          makeFileAction(copy, 'jsonl-ndjson-viewer', 'tool', 'text'),
          makeFileAction(copy, 'json-formatter', 'tool', 'text'),
        ]
      } else if (ext === 'csv' || ext === 'tsv') {
        actions = [
          makeFileAction(copy, 'csv-table-editor', 'tool', 'text'),
          makeFileAction(copy, 'json-yaml-csv', 'tool', 'text'),
        ]
      } else if (ext === 'yaml' || ext === 'yml') {
        actions = [
          makeFileAction(copy, 'json-yaml-csv', 'tool', 'text'),
          makeFileAction(copy, 'text-diff', 'tool', 'text'),
        ]
      } else if (ext === 'xml') {
        actions = [makeFileAction(copy, 'xml-formatter-converter', 'tool', 'text')]
      } else if (ext === 'sql') {
        actions = [makeFileAction(copy, 'sql-formatter-dialect', 'tool', 'text')]
      } else if (ext === 'md' || ext === 'markdown') {
        actions = [makeFileAction(copy, 'markdown-live-editor', 'tool', 'text')]
      } else if (ext === 'srt' || ext === 'vtt') {
        actions = [makeFileAction(copy, 'subtitle-editor', 'tool', 'text')]
      } else {
        actions = [
          makeFileAction(copy, 'text-diff', 'tool', 'text'),
          makeFileAction(copy, 'json-formatter', 'tool', 'text'),
          makeFileAction(copy, 'hash-generator', 'tool', 'text'),
        ]
      }
      break
    }
    default:
      actions = [
        makeFileAction(copy, 'hash-generator', 'tool', 'files'),
        makeFileAction(copy, 'image-compressor'),
        makeFileAction(copy, 'video-inspector'),
      ]
      break
  }

  const meta = copy.fileKinds[primaryKind]
  return {
    kind: primaryKind,
    badge: textFileKind ?? meta.badge,
    title: meta.title(files.length),
    subtitle,
    files,
    totalBytes,
    textFileKind,
    actions,
  }
}
