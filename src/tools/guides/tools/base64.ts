import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Encodes and decodes UTF-8 safe Base64 and Base64URL strings, plus converts local files directly into Data URIs.",
    specs: [
      {
        label: "Variants",
        value: "Standard Base64 & URL-safe Base64URL",
      },
      {
        label: "Unicode",
        value: "Full UTF-8 support (CJK, emoji, multi-byte text)",
      },
      {
        label: "File Mode",
        value: "Local file-to-Data-URI converter included",
      },
      {
        label: "Privacy",
        value: "100% client-side — zero uploads",
      },
    ],
    note: "Switch to Base64URL when embedding tokens in URLs or JWT segments to avoid + and / escaping.",
  },
  'zh-CN': {
    summary: "支持完整 UTF-8 字符的 Base64 与 Base64URL 双向编解码，并可将任意本地文件直接转为 Data URI。",
    specs: [
      {
        label: "编码变体",
        value: "标准 Base64 与 URL 安全的 Base64URL",
      },
      {
        label: "字符集",
        value: "原生支持中文、Emoji 等多字节 UTF-8 文本",
      },
      {
        label: "文件模式",
        value: "支持拖入本地文件直接生成 Data URI",
      },
      {
        label: "隐私安全",
        value: "100% 本地编解码，零上传",
      },
    ],
    note: "需要将编码串放进 URL 参数或 JWT 时，请开启 Base64URL 以避免 + 和 / 触发转义问题。",
  },
  ja: {
    summary: "UTF-8対応のBase64/Base64URL双方向変換に加え、ローカルファイルのData URI化にも対応します。",
    specs: [
      {
        label: "方式",
        value: "標準 Base64 および URL安全な Base64URL",
      },
      {
        label: "文字対応",
        value: "日本語・絵文字を含む UTF-8 フル対応",
      },
      {
        label: "ファイル変換",
        value: "ローカルファイルから Data URI を即時生成",
      },
      {
        label: "プライバシー",
        value: "100% クライアント処理・送信ゼロ",
      },
    ],
    note: "URLパラメータやJWT内で使う場合は + と / のエスケープを避けるため Base64URL を利用してください。",
  },
}

export default guide
