import type { LocaleId } from '#/i18n/types'
import { registerFileRoute, setFallbackFileRoute } from '../registry'
import type { OmniFileRouteRule, OmniLocalizedText, OmniToolAction } from '../types'
import { resolveLocalizedText } from '../utils'

interface FileActionSpec {
  toolId: string
  route?: 'tool' | 'workflows' | 'airlock' | 'airpane'
  relayKind?: 'files' | 'text'
  label: OmniLocalizedText
}

function buildActions(specs: readonly FileActionSpec[], locale: LocaleId): OmniToolAction[] {
  return specs.map((s) => ({
    toolId: s.toolId,
    route: s.route ?? 'tool',
    label: resolveLocalizedText(s.label, locale),
    relayKind: s.relayKind ?? 'files',
  }))
}

const IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif|bmp|ico)$/i
const HEIC_EXT = /\.(heic|heif)$/i
const SVG_EXT = /\.svg$/i
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts)$/i
const AUDIO_EXT = /\.(mp3|wav|m4a|ogg|flac|aac|opus|weba)$/i
const PDF_EXT = /\.pdf$/i
const FIT_EXT = /\.fit$/i
const PPTX_EXT = /\.pptx$/i
const DOCX_EXT = /\.docx$/i
const XLSX_EXT = /\.xlsx$/i
const TEXT_DATA_EXT = /\.(json|jsonl|ndjson|csv|tsv|ya?ml|xml|sql|md|markdown|txt|log|srt|vtt)$/i

const BUILTIN_FILE_ROUTES: readonly OmniFileRouteRule[] = [
  {
    id: 'heic',
    priority: 95,
    kind: 'heic',
    match: (f) =>
      HEIC_EXT.test(f.name.toLowerCase()) ||
      f.type.toLowerCase() === 'image/heic' ||
      f.type.toLowerCase() === 'image/heif',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'heic',
      badge: 'HEIC',
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 张 HEIC 照片`
          : locale === 'ja'
            ? `${files.length} 枚の HEIC 画像を取得`
            : files.length === 1
              ? '1 HEIC Photo'
              : `${files.length} HEIC Photos`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'image-heic',
            label: { en: 'HEIC Converter', 'zh-CN': 'HEIC 转常规图', ja: 'HEIC 変換' },
          },
          {
            toolId: 'image-converter',
            label: { en: 'Convert Format', 'zh-CN': '格式转换', ja: '画像形式変換' },
          },
          {
            toolId: 'image-compressor',
            label: { en: 'Compress Image', 'zh-CN': '压缩图片', ja: '画像圧縮' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'svg',
    priority: 90,
    kind: 'svg',
    match: (f) =>
      SVG_EXT.test(f.name.toLowerCase()) || f.type.toLowerCase() === 'image/svg+xml',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'svg',
      badge: resolveLocalizedText({ en: 'SVG', 'zh-CN': 'SVG 矢量', ja: 'SVG' }, locale),
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 个 SVG 文件`
          : locale === 'ja'
            ? `${files.length} 件の SVG を取得`
            : files.length === 1
              ? '1 SVG Vector'
              : `${files.length} SVG Vectors`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'image-svg-optimizer',
            label: { en: 'SVG Optimizer', 'zh-CN': 'SVG 压缩优化', ja: 'SVG 最適化' },
          },
          {
            toolId: 'svg-to-png-batch',
            label: { en: 'SVG → PNG Batch', 'zh-CN': 'SVG 批量转 PNG', ja: 'SVG → PNG 一括' },
          },
          {
            toolId: 'image-converter',
            label: { en: 'Convert Format', 'zh-CN': '格式转换', ja: '画像形式変換' },
          },
          {
            toolId: 'image-resizer',
            label: { en: 'Resize Image', 'zh-CN': '调整尺寸', ja: 'リサイズ' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'image',
    priority: 85,
    kind: 'image',
    match: (f) => IMAGE_EXT.test(f.name.toLowerCase()) || f.type.toLowerCase().startsWith('image/'),
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'image',
      badge: resolveLocalizedText({ en: 'IMAGE', 'zh-CN': '图像', ja: '画像' }, locale),
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 张图片`
          : locale === 'ja'
            ? `${files.length} 枚の画像を取得`
            : files.length === 1
              ? '1 Image Ready'
              : `${files.length} Images Ready`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'image-compressor',
            label: { en: 'Compress Image', 'zh-CN': '压缩图片', ja: '画像圧縮' },
          },
          {
            toolId: 'image-bg-remover',
            label: { en: 'AI Cutout', 'zh-CN': 'AI 智能抠图', ja: 'AI 背景切り抜き' },
          },
          {
            toolId: 'image-converter',
            label: { en: 'Convert Format', 'zh-CN': '格式转换', ja: '画像形式変換' },
          },
          {
            toolId: 'image-resizer',
            label: { en: 'Resize Image', 'zh-CN': '调整尺寸', ja: 'リサイズ' },
          },
          {
            toolId: 'image-metadata',
            label: { en: 'Strip EXIF', 'zh-CN': '清除 EXIF 隐私', ja: 'EXIF 削除' },
          },
          {
            toolId: 'image-ocr',
            label: { en: 'Local OCR', 'zh-CN': '本地 OCR 提字', ja: 'ローカル OCR' },
          },
          {
            toolId: 'workflows',
            route: 'workflows',
            label: {
              en: 'Batch Image Processor',
              'zh-CN': '图片批处理',
              ja: '画像一括処理',
            },
          },
          {
            toolId: 'airlock',
            route: 'airlock',
            label: {
              en: 'Privacy Airlock (Redact)',
              'zh-CN': '隐私气闸舱（打码）',
              ja: 'エアロック（黒塗り）',
            },
          },
          {
            toolId: 'airpane',
            route: 'airpane',
            label: {
              en: 'AirPane (Send to Phone)',
              'zh-CN': '双屏虫洞（传到手机）',
              ja: 'AirPane（スマホへ転送）',
            },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'video',
    priority: 80,
    kind: 'video',
    match: (f) => VIDEO_EXT.test(f.name.toLowerCase()) || f.type.toLowerCase().startsWith('video/'),
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'video',
      badge: resolveLocalizedText({ en: 'VIDEO', 'zh-CN': '视频', ja: '動画' }, locale),
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 个视频文件`
          : locale === 'ja'
            ? `${files.length} 本の動画を取得`
            : files.length === 1
              ? '1 Video Ready'
              : `${files.length} Videos Ready`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'video-compressor',
            label: { en: 'Compress Video', 'zh-CN': '视频压缩', ja: '動画圧縮' },
          },
          {
            toolId: 'video-converter',
            label: { en: 'Convert Video', 'zh-CN': '视频格式转换', ja: '動画形式変換' },
          },
          {
            toolId: 'video-to-gif',
            label: { en: 'Video → GIF', 'zh-CN': '视频转 GIF', ja: '動画 → GIF' },
          },
          {
            toolId: 'video-trimmer',
            label: { en: 'Trim Video', 'zh-CN': '视频裁剪', ja: '動画カット' },
          },
          {
            toolId: 'video-to-audio',
            label: { en: 'Extract Audio', 'zh-CN': '提取音频', ja: '音声抽出' },
          },
          {
            toolId: 'video-to-frames',
            label: { en: 'Extract Frames', 'zh-CN': '视频抽帧', ja: 'フレーム抽出' },
          },
          {
            toolId: 'video-inspector',
            label: { en: 'Inspect Video', 'zh-CN': '视频信息探针', ja: '動画インスペクタ' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'audio',
    priority: 75,
    kind: 'audio',
    match: (f) => AUDIO_EXT.test(f.name.toLowerCase()) || f.type.toLowerCase().startsWith('audio/'),
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'audio',
      badge: resolveLocalizedText({ en: 'AUDIO', 'zh-CN': '音频', ja: '音声' }, locale),
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 个音频文件`
          : locale === 'ja'
            ? `${files.length} 件の音声を取得`
            : files.length === 1
              ? '1 Audio Track'
              : `${files.length} Audio Tracks`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'audio-waveform-trimmer',
            label: { en: 'Trim Audio', 'zh-CN': '音频波形剪辑', ja: '音声トリミング' },
          },
          {
            toolId: 'audio-silence-remover',
            label: { en: 'Remove Silence', 'zh-CN': '去除音频静音', ja: '無音区間カット' },
          },
          {
            toolId: 'audio-speed-pitch-eq',
            label: { en: 'Speed / Pitch / EQ', 'zh-CN': '音频变速变调', ja: '速度・ピッチ調整' },
          },
          {
            toolId: 'audio-bpm-key-detector',
            label: { en: 'BPM & Key', 'zh-CN': 'BPM 与调性检测', ja: 'BPM・キー検出' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'fit',
    priority: 72,
    kind: 'fit',
    match: (f) => FIT_EXT.test(f.name.toLowerCase()),
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'fit',
      badge: 'FIT',
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 个 FIT 运动数据文件`
          : locale === 'ja'
            ? `${files.length} 件の FIT ファイルを取得`
            : files.length === 1
              ? '1 FIT Activity File'
              : `${files.length} FIT Activity Files`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'fit-file-toolkit',
            label: {
              en: 'Open in FIT File Toolkit',
              'zh-CN': '用 FIT 文件工具箱打开',
              ja: 'FIT ファイルツールで開く',
            },
          },
          {
            toolId: 'hex-dump-viewer',
            label: { en: 'Inspect Hex Dump', 'zh-CN': '查看十六进制字节', ja: 'Hex ダンプ表示' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'pdf',
    priority: 70,
    kind: 'pdf',
    match: (f) => PDF_EXT.test(f.name.toLowerCase()) || f.type.toLowerCase() === 'application/pdf',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'pdf',
      badge: resolveLocalizedText({ en: 'PDF', 'zh-CN': 'PDF 文档', ja: 'PDF' }, locale),
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 份 PDF 文档`
          : locale === 'ja'
            ? `${files.length} 件の PDF を取得`
            : files.length === 1
              ? '1 PDF Document'
              : `${files.length} PDF Documents`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'pdf-compress',
            label: { en: 'Compress PDF', 'zh-CN': 'PDF 压缩瘦身', ja: 'PDF 圧縮' },
          },
          {
            toolId: 'pdf-redact',
            label: { en: 'Redact PDF', 'zh-CN': 'PDF 永久涂黑脱敏', ja: 'PDF 墨消し' },
          },
          {
            toolId: 'pdf-crop-layout',
            label: { en: 'Crop & N-Up PDF', 'zh-CN': 'PDF 裁剪与拼版', ja: 'PDF トリミング/割付' },
          },
          {
            toolId: 'pdf-security',
            label: { en: 'Protect / Unlock PDF', 'zh-CN': 'PDF 加密与解锁', ja: 'PDF 暗号化/解除' },
          },
          {
            toolId: 'pdf-ocr',
            label: { en: 'PDF OCR (Searchable)', 'zh-CN': 'PDF OCR 扫描识别', ja: 'PDF OCR 検索化' },
          },
          {
            toolId: 'pdf-to-markdown',
            label: { en: 'PDF → Markdown (AI)', 'zh-CN': 'PDF 转 Markdown (AI)', ja: 'PDF → Markdown (AI)' },
          },
          {
            toolId: 'pdf-look-scanned',
            label: { en: 'Make Look Scanned', 'zh-CN': 'PDF 做旧成扫描件', ja: 'スキャン風に変換' },
          },
          {
            toolId: 'shipping-label-4x6-cropper',
            label: { en: 'Crop 4×6 Shipping Label', 'zh-CN': '快递面单裁 4×6 热敏', ja: '4×6 ラベル切り抜き' },
          },
          {
            toolId: 'bank-statement-pdf-to-csv',
            label: { en: 'Bank Statement → CSV', 'zh-CN': '银行对账单转 CSV', ja: '銀行明細 → CSV' },
          },
          { toolId: 'pdf-merger', label: { en: 'Merge PDF', 'zh-CN': 'PDF 合并', ja: 'PDF 結合' } },
          { toolId: 'pdf-splitter', label: { en: 'Split PDF', 'zh-CN': 'PDF 拆分', ja: 'PDF 分割' } },
          {
            toolId: 'pdf-watermark',
            label: { en: 'PDF Watermark', 'zh-CN': 'PDF 加水印', ja: 'PDF 透かし' },
          },
          {
            toolId: 'pdf-signature',
            label: { en: 'Sign PDF', 'zh-CN': 'PDF 电子签名', ja: 'PDF 電子署名' },
          },
          {
            toolId: 'pdf-page-organizer',
            label: { en: 'Organize Pages', 'zh-CN': 'PDF 页面整理', ja: 'PDF ページ整理' },
          },
          {
            toolId: 'pdf-metadata-cleaner',
            label: { en: 'Clean Metadata', 'zh-CN': 'PDF 隐私清理', ja: 'PDF メタ削除' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'pptx',
    priority: 66,
    kind: 'pptx',
    match: (f) =>
      PPTX_EXT.test(f.name.toLowerCase()) ||
      f.type.toLowerCase() ===
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'pptx',
      badge: 'PPTX',
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 份 PowerPoint 演示文稿`
          : locale === 'ja'
            ? `${files.length} 件の PowerPoint 資料を取得`
            : files.length === 1
              ? '1 PowerPoint (.pptx) Deck'
              : `${files.length} PowerPoint (.pptx) Decks`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'ppt-merger',
            label: {
              en: 'Merge PowerPoint (PPTX)',
              'zh-CN': '合并 PPTX 演示文稿',
              ja: 'PPTX を結合',
            },
          },
          {
            toolId: 'airpane',
            route: 'airpane',
            label: { en: 'Send via AirPane P2P', 'zh-CN': '虫洞直传给设备', ja: 'AirPane P2P 送信' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'docx',
    priority: 65,
    kind: 'docx',
    match: (f) =>
      DOCX_EXT.test(f.name.toLowerCase()) ||
      f.type.toLowerCase() ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'docx',
      badge: 'DOCX',
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 份 Word 文档`
          : locale === 'ja'
            ? `${files.length} 件の Word 文書を取得`
            : files.length === 1
              ? '1 Word (.docx) Document'
              : `${files.length} Word (.docx) Documents`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'word-merger',
            label: {
              en: 'Merge Word (DOCX)',
              'zh-CN': '合并 Word 文档',
              ja: 'Word 文書を結合',
            },
          },
          {
            toolId: 'handwriting-simulator',
            label: {
              en: 'Handwriting Simulator',
              'zh-CN': '转为高仿真手写稿',
              ja: '手書きシミュレーター',
            },
          },
          {
            toolId: 'airpane',
            route: 'airpane',
            label: { en: 'Send via AirPane P2P', 'zh-CN': '虫洞直传给设备', ja: 'AirPane P2P 送信' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'xlsx',
    priority: 64,
    kind: 'xlsx',
    match: (f) =>
      XLSX_EXT.test(f.name.toLowerCase()) ||
      f.type.toLowerCase() ===
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
      kind: 'xlsx',
      badge: 'XLSX',
      title:
        locale === 'zh-CN'
          ? `已捕获 ${files.length} 份 Excel 工作簿`
          : locale === 'ja'
            ? `${files.length} 件の Excel ブックを取得`
            : files.length === 1
              ? '1 Excel (.xlsx) Workbook'
              : `${files.length} Excel (.xlsx) Workbooks`,
      subtitle,
      files,
      totalBytes,
      actions: buildActions(
        [
          {
            toolId: 'excel-merger',
            label: {
              en: 'Merge Excel / CSV',
              'zh-CN': '合并 Excel 表格',
              ja: 'Excel を結合',
            },
          },
          {
            toolId: 'airpane',
            route: 'airpane',
            label: { en: 'Send via AirPane P2P', 'zh-CN': '虫洞直传给设备', ja: 'AirPane P2P 送信' },
          },
        ],
        locale,
      ),
    }),
  },
  {
    id: 'text-data',
    priority: 50,
    kind: 'text-data',
    match: (f) =>
      TEXT_DATA_EXT.test(f.name.toLowerCase()) ||
      f.type.toLowerCase().startsWith('text/') ||
      f.type.toLowerCase() === 'application/json',
    buildDetection: ({ files, locale, totalBytes, subtitle }) => {
      const ext = (files[0]?.name.split('.').pop() ?? 'txt').toLowerCase()
      const textFileKind = ext.toUpperCase()

      const extActions: Record<string, FileActionSpec[]> = {
        json: [
          {
            toolId: 'json-formatter',
            relayKind: 'text',
            label: { en: 'JSON Formatter', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' },
          },
          {
            toolId: 'json-yaml-csv',
            relayKind: 'text',
            label: 'JSON / YAML / CSV',
          },
          {
            toolId: 'json-to-code-types',
            relayKind: 'text',
            label: { en: 'JSON → Types', 'zh-CN': 'JSON 转类型代码', ja: 'JSON → 型定義' },
          },
          {
            toolId: 'json-path-jq-playground',
            relayKind: 'text',
            label: { en: 'JSONPath Query', 'zh-CN': 'JSONPath 查询', ja: 'JSONPath 検索' },
          },
        ],
        jsonl: [
          {
            toolId: 'jsonl-ndjson-viewer',
            relayKind: 'text',
            label: { en: 'JSONL Viewer', 'zh-CN': 'JSONL 查看器', ja: 'JSONL ビューア' },
          },
          {
            toolId: 'json-formatter',
            relayKind: 'text',
            label: { en: 'JSON Formatter', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' },
          },
        ],
        ndjson: [
          {
            toolId: 'jsonl-ndjson-viewer',
            relayKind: 'text',
            label: { en: 'JSONL Viewer', 'zh-CN': 'JSONL 查看器', ja: 'JSONL ビューア' },
          },
        ],
        csv: [
          {
            toolId: 'excel-merger',
            label: { en: 'Merge Excel / CSV', 'zh-CN': '合并 Excel / CSV', ja: 'Excel / CSV 結合' },
          },
          {
            toolId: 'csv-table-editor',
            relayKind: 'text',
            label: { en: 'CSV Table Editor', 'zh-CN': 'CSV 表格编辑', ja: 'CSV テーブル編集' },
          },
          { toolId: 'json-yaml-csv', relayKind: 'text', label: 'JSON / YAML / CSV' },
        ],
        tsv: [
          {
            toolId: 'excel-merger',
            label: { en: 'Merge Excel / TSV', 'zh-CN': '合并 Excel / TSV', ja: 'Excel / TSV 結合' },
          },
          {
            toolId: 'csv-table-editor',
            relayKind: 'text',
            label: { en: 'CSV Table Editor', 'zh-CN': 'CSV 表格编辑', ja: 'CSV テーブル編集' },
          },
        ],
        yaml: [
          { toolId: 'json-yaml-csv', relayKind: 'text', label: 'JSON / YAML / CSV' },
          {
            toolId: 'text-diff',
            relayKind: 'text',
            label: { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' },
          },
        ],
        yml: [
          { toolId: 'json-yaml-csv', relayKind: 'text', label: 'JSON / YAML / CSV' },
          {
            toolId: 'text-diff',
            relayKind: 'text',
            label: { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' },
          },
        ],
        xml: [
          {
            toolId: 'xml-formatter-converter',
            relayKind: 'text',
            label: { en: 'XML Formatter', 'zh-CN': 'XML 格式化', ja: 'XML 整形' },
          },
        ],
        sql: [
          {
            toolId: 'sql-formatter-dialect',
            relayKind: 'text',
            label: { en: 'SQL Formatter', 'zh-CN': 'SQL 格式化', ja: 'SQL 整形' },
          },
        ],
        md: [
          {
            toolId: 'markdown-live-editor',
            relayKind: 'text',
            label: { en: 'Markdown Editor', 'zh-CN': 'Markdown 编辑器', ja: 'Markdown エディタ' },
          },
        ],
        markdown: [
          {
            toolId: 'markdown-live-editor',
            relayKind: 'text',
            label: { en: 'Markdown Editor', 'zh-CN': 'Markdown 编辑器', ja: 'Markdown エディタ' },
          },
        ],
        srt: [
          {
            toolId: 'subtitle-editor',
            relayKind: 'text',
            label: { en: 'Subtitle Editor', 'zh-CN': '字幕编辑器', ja: '字幕エディタ' },
          },
        ],
        vtt: [
          {
            toolId: 'subtitle-editor',
            relayKind: 'text',
            label: { en: 'Subtitle Editor', 'zh-CN': '字幕编辑器', ja: '字幕エディタ' },
          },
        ],
      }

      const defaultTextActions: FileActionSpec[] = [
        {
          toolId: 'text-diff',
          relayKind: 'text',
          label: { en: 'Text Diff', 'zh-CN': '文本代码 Diff', ja: 'テキスト Diff' },
        },
        {
          toolId: 'json-formatter',
          relayKind: 'text',
          label: { en: 'JSON Formatter', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' },
        },
        {
          toolId: 'hash-generator',
          relayKind: 'text',
          label: { en: 'Hash Generator', 'zh-CN': '哈希生成器', ja: 'ハッシュ生成' },
        },
      ]

      return {
        kind: 'text-data',
        badge: textFileKind,
        title:
          locale === 'zh-CN'
            ? `已捕获 ${files.length} 个数据文件`
            : locale === 'ja'
              ? `${files.length} 件のデータファイルを取得`
              : files.length === 1
                ? '1 Data File'
                : `${files.length} Data Files`,
        subtitle,
        files,
        totalBytes,
        textFileKind,
        actions: buildActions(extActions[ext] ?? defaultTextActions, locale),
      }
    },
  },
]

const MIXED_FALLBACK_ROUTE: OmniFileRouteRule = {
  id: 'mixed',
  priority: 0,
  kind: 'mixed',
  match: () => true,
  buildDetection: ({ files, locale, totalBytes, subtitle }) => ({
    kind: 'mixed',
    badge: resolveLocalizedText({ en: 'FILES', 'zh-CN': '多类型文件', ja: 'ファイル' }, locale),
    title:
      locale === 'zh-CN'
        ? `已捕获 ${files.length} 个文件`
        : locale === 'ja'
          ? `${files.length} 件のファイルを取得`
          : `${files.length} Mixed Files`,
    subtitle,
    files,
    totalBytes,
    actions: buildActions(
      [
        {
          toolId: 'airpane',
          route: 'airpane',
          label: {
            en: 'AirPane P2P Send',
            'zh-CN': '双屏虫洞 P2P 直传',
            ja: 'AirPane P2P 転送',
          },
        },
        {
          toolId: 'hash-generator',
          label: { en: 'Hash Generator', 'zh-CN': '哈希生成器', ja: 'ハッシュ生成' },
        },
        {
          toolId: 'image-compressor',
          label: { en: 'Compress Image', 'zh-CN': '压缩图片', ja: '画像圧縮' },
        },
        {
          toolId: 'video-inspector',
          label: { en: 'Inspect Video', 'zh-CN': '视频信息探针', ja: '動画インスペクタ' },
        },
      ],
      locale,
    ),
  }),
}

export function registerBuiltinFileRoutes(): void {
  for (const rule of BUILTIN_FILE_ROUTES) {
    registerFileRoute(rule)
  }
  setFallbackFileRoute(MIXED_FALLBACK_ROUTE)
}
