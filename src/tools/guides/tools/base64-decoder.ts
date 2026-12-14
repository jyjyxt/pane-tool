import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Decodes standard Base64, URL-safe Base64URL, multiline MIME Base64, and Data URI strings directly back into UTF-8 text.',
    specs: [
      {
        label: 'Auto-Detect',
        value: 'Standard Base64, Base64URL (- and _), and Data URI prefixes',
      },
      {
        label: 'Normalization',
        value: 'Automatically strips whitespace/newlines and restores missing padding',
      },
      {
        label: 'Unicode',
        value: 'Full UTF-8 decoding (CJK, emoji, multi-byte characters)',
      },
      {
        label: 'Privacy',
        value: '100% client-side — zero uploads',
      },
    ],
    note: 'For binary Base64 payloads like PNG, PDF, or ZIP files, use the Base64 / Data URI File Sniffer to preview and download the original file.',
  },
  'zh-CN': {
    summary:
      '自动识别并解码标准 Base64、URL 安全 Base64URL、多行换行文本及 Data URI 字符串，即时还原为 UTF-8 明文。',
    specs: [
      {
        label: '自动识别',
        value: '兼容标准 Base64、Base64URL（- 与 _）及 Data URI 前缀',
      },
      {
        label: '容错处理',
        value: '自动忽略空白与换行符，并补全缺失的 = 填充符',
      },
      {
        label: '字符集',
        value: '完整支持中文、Emoji 等多字节 UTF-8 解码',
      },
      {
        label: '隐私安全',
        value: '100% 本地实时解码，零上传',
      },
    ],
    note: '如果需要还原图片、PDF 或 ZIP 等二进制 Base64 文件，请搭配「Base64 文件还原与类型嗅探」工具使用。',
  },
  ja: {
    summary:
      '標準 Base64・URL セーフな Base64URL・改行入り MIME Base64・Data URI 文字列を自動判定して UTF-8 テキストへデコードします。',
    specs: [
      {
        label: '自動判定',
        value: '標準 Base64・Base64URL（- と _）・Data URI プレフィックスに対応',
      },
      {
        label: '自動正規化',
        value: '空白や改行を自動除去し、省略された = パディングを補完',
      },
      {
        label: '文字対応',
        value: '日本語・絵文字を含む UTF-8 フルデコード',
      },
      {
        label: 'プライバシー',
        value: '100% クライアント処理・送信ゼロ',
      },
    ],
    note: 'PNG・PDF・ZIP などのバイナリ Base64 を元のファイルとして復元・プレビューしたい場合は「Base64 / Data URI ファイル復元」をご利用ください。',
  },
}

export default guide
