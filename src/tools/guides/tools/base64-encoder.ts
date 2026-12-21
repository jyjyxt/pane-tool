import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Encodes UTF-8 text into standard Base64 or URL-safe Base64URL strings, and converts local files directly into Base64 Data URIs.",
    "specs": [
      {
        "label": "Variants",
        "value": "Standard Base64 & URL-safe Base64URL (- and _, no padding)"
      },
      {
        "label": "Unicode",
        "value": "Full UTF-8 support (CJK, emoji, multi-byte text)"
      },
      {
        "label": "File Mode",
        "value": "Local file-to-Base64 / Data URI converter included"
      },
      {
        "label": "Privacy",
        "value": "100% client-side — zero uploads"
      }
    ],
    "note": "Enable URL-safe Base64URL when embedding tokens in URLs or JWT segments to avoid + and / escaping.",
    "steps": [
      "Paste UTF-8 text or drop a file to encode.",
      "Toggle Standard Base64 vs Base64URL (URL-safe, no padding) or Data URI output.",
      "Copy the encoded payload immediately—zero data leaves your browser."
    ],
    "faq": [
      {
        "question": "Why does Base64 increase size by ~33% and end with = or ==?",
        "answer": "Base64 maps every 3 binary bytes (24 bits) into 4 printable ASCII characters (6 bits each), expanding payload size by 4/3 (~33%). Trailing = signs pad the final block to a multiple of 4."
      },
      {
        "question": "When should I use Base64URL instead of Standard Base64?",
        "answer": "Use Base64URL for JWTs, OAuth parameters, and URL query strings: it replaces + and / with - and _ and typically omits = padding so nothing gets mangled in URLs."
      },
      {
        "question": "Why do Chinese, Japanese, or Emoji characters break in JavaScript btoa()?",
        "answer": "Native btoa() only accepts single-byte Latin-1 strings. This encoder converts text to UTF-8 bytes via TextEncoder first so CJK and Emoji round-trip without corruption."
      }
    ]
  },
  "zh-CN": {
    "summary": "将 UTF-8 文本实时编码为标准 Base64 或 URL 安全的 Base64URL 字符串，并支持将任意本地文件直接转换为 Base64 / Data URI。",
    "specs": [
      {
        "label": "编码变体",
        "value": "标准 Base64 与 URL 安全的 Base64URL（使用 - 和 _，去填充）"
      },
      {
        "label": "字符集",
        "value": "原生支持中文、Emoji 等多字节 UTF-8 文本"
      },
      {
        "label": "文件编码",
        "value": "支持选择本地文件生成完整 Data URI 或纯 Base64 字符串"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地实时编码，零上传"
      }
    ],
    "note": "需要将编码串放进 URL 参数或 JWT 时，请开启 Base64URL 以避免 + 和 / 触发转义问题。",
    "steps": [
      "粘贴任意 UTF-8 文本，或拖入本地文件进行编码。",
      "按需切换标准 Base64、URL 安全的 Base64URL 或 Data URI 格式。",
      "实时查看输出并一键复制，全程本地不上传。"
    ],
    "faq": [
      {
        "question": "为什么 Base64 编码后体积会变大约 33%，末尾还经常带 = 或 ==？",
        "answer": "Base64 每 3 个字节（24 位）拆成 4 个 6 位可读 ASCII 字符，因此体积膨胀约 4/3；末尾的 = 用于将总长度补齐为 4 的倍数。"
      },
      {
        "question": "标准 Base64 和 Base64URL 有什么区别？",
        "answer": "Base64URL 把 + 和 / 替换为 - 和 _，并通常省去末尾 = 填充，适合直接放进 URL 参数、JWT 和 OAuth 回调而不被转义破坏。"
      },
      {
        "question": "为什么有些在线工具编码中文或 Emoji 会乱码？",
        "answer": "浏览器原生 btoa() 只支持 Latin-1 单字节字符。本工具先用 TextEncoder 转为标准 UTF-8 字节流再编码，中文、日文与 Emoji 均可无损往返。"
      }
    ]
  },
  "ja": {
    "summary": "UTF-8 テキストを標準 Base64 または URL セーフな Base64URL に変換し、ローカルファイルの Base64 / Data URI 化にも対応します。",
    "specs": [
      {
        "label": "方式",
        "value": "標準 Base64 および URL セーフな Base64URL（- と _、パディングなし）"
      },
      {
        "label": "文字対応",
        "value": "日本語・絵文字を含む UTF-8 フル対応"
      },
      {
        "label": "ファイル変換",
        "value": "ローカルファイルから Data URI または純粋な Base64 を即時生成"
      },
      {
        "label": "プライバシー",
        "value": "100% クライアント処理・送信ゼロ"
      }
    ],
    "note": "URL パラメータや JWT 内で使う場合は + と / のエスケープを避けるため Base64URL を有効にしてください。",
    "steps": [
      "UTF-8 テキストを貼り付けるか、ファイルをドロップします。",
      "標準 Base64、URL セーフな Base64URL、または Data URI 出力を切り替えます。",
      "ローカルで即座に変換された結果をコピーします。"
    ],
    "faq": [
      {
        "question": "Base64 でデータ量が約 33% 増え、末尾に = が付くのはなぜですか？",
        "answer": "3 バイト（24 bit）を 4 文字の ASCII（各 6 bit）に展開するため約 4/3 倍になります。末尾の = は 4 文字単位に揃えるためのパディングです。"
      },
      {
        "question": "標準 Base64 と Base64URL はどう使い分けますか？",
        "answer": "JWT や URL クエリに埋め込む場合は、+ と / を - と _ に置換してパディングを省ける Base64URL を使用します。"
      },
      {
        "question": "日本語や絵文字が他ツールで文字化けするのはなぜですか？",
        "answer": "標準の btoa() は Latin-1 のみ対応だからです。本ツールは TextEncoder で UTF-8 バイト列に変換してからエンコードするため安全です。"
      }
    ]
  }
}

export default guide
