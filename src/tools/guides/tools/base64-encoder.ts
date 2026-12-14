import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encodes UTF-8 text into standard Base64 or URL-safe Base64URL strings, and converts local files directly into Base64 Data URIs.',
    specs: [
      {
        label: 'Variants',
        value: 'Standard Base64 & URL-safe Base64URL (- and _, no padding)',
      },
      {
        label: 'Unicode',
        value: 'Full UTF-8 support (CJK, emoji, multi-byte text)',
      },
      {
        label: 'File Mode',
        value: 'Local file-to-Base64 / Data URI converter included',
      },
      {
        label: 'Privacy',
        value: '100% client-side — zero uploads',
      },
    ],
    note: 'Enable URL-safe Base64URL when embedding tokens in URLs or JWT segments to avoid + and / escaping.',
  },
  'zh-CN': {
    summary:
      '将 UTF-8 文本实时编码为标准 Base64 或 URL 安全的 Base64URL 字符串，并支持将任意本地文件直接转换为 Base64 / Data URI。',
    specs: [
      {
        label: '编码变体',
        value: '标准 Base64 与 URL 安全的 Base64URL（使用 - 和 _，去填充）',
      },
      {
        label: '字符集',
        value: '原生支持中文、Emoji 等多字节 UTF-8 文本',
      },
      {
        label: '文件编码',
        value: '支持选择本地文件生成完整 Data URI 或纯 Base64 字符串',
      },
      {
        label: '隐私安全',
        value: '100% 本地实时编码，零上传',
      },
    ],
    note: '需要将编码串放进 URL 参数或 JWT 时，请开启 Base64URL 以避免 + 和 / 触发转义问题。',
  },
  ja: {
    summary:
      'UTF-8 テキストを標準 Base64 または URL セーフな Base64URL に変換し、ローカルファイルの Base64 / Data URI 化にも対応します。',
    specs: [
      {
        label: '方式',
        value: '標準 Base64 および URL セーフな Base64URL（- と _、パディングなし）',
      },
      {
        label: '文字対応',
        value: '日本語・絵文字を含む UTF-8 フル対応',
      },
      {
        label: 'ファイル変換',
        value: 'ローカルファイルから Data URI または純粋な Base64 を即時生成',
      },
      {
        label: 'プライバシー',
        value: '100% クライアント処理・送信ゼロ',
      },
    ],
    note: 'URL パラメータや JWT 内で使う場合は + と / のエスケープを避けるため Base64URL を有効にしてください。',
  },
}

export default guide
