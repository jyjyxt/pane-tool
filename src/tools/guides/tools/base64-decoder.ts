import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Decodes standard Base64, URL-safe Base64URL, multiline MIME Base64, and Data URI strings directly back into UTF-8 text.",
    "specs": [
      {
        "label": "Auto-Detect",
        "value": "Standard Base64, Base64URL (- and _), and Data URI prefixes"
      },
      {
        "label": "Normalization",
        "value": "Automatically strips whitespace/newlines and restores missing padding"
      },
      {
        "label": "Unicode",
        "value": "Full UTF-8 decoding (CJK, emoji, multi-byte characters)"
      },
      {
        "label": "Privacy",
        "value": "100% client-side — zero uploads"
      }
    ],
    "note": "For binary Base64 payloads like PNG, PDF, or ZIP files, use the Base64 / Data URI File Sniffer to preview and download the original file.",
    "steps": [
      "Paste a Standard Base64, Base64URL, or Data URI string into the input box.",
      "Automatic padding restoration and UTF-8 decoding immediately render the decoded text or binary preview.",
      "Inspect byte length or copy/download the decoded output locally."
    ],
    "faq": [
      {
        "question": "Why does my Base64 string fail to decode in strict decoders?",
        "answer": "Common culprits are missing = padding, URL-safe -/_ characters, line breaks, or a leading data:...;base64, prefix. This decoder normalizes whitespace, URL-safe alphabets, and padding automatically."
      },
      {
        "question": "Does Base64 decoding decrypt sensitive data?",
        "answer": "No. Base64 is a reversible transport encoding, not encryption. Never rely on Base64 alone to hide passwords, API keys, or PII."
      }
    ]
  },
  "zh-CN": {
    "summary": "自动识别并解码标准 Base64、URL 安全 Base64URL、多行换行文本及 Data URI 字符串，即时还原为 UTF-8 明文。",
    "specs": [
      {
        "label": "自动识别",
        "value": "兼容标准 Base64、Base64URL（- 与 _）及 Data URI 前缀"
      },
      {
        "label": "容错处理",
        "value": "自动忽略空白与换行符，并补全缺失的 = 填充符"
      },
      {
        "label": "字符集",
        "value": "完整支持中文、Emoji 等多字节 UTF-8 解码"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地实时解码，零上传"
      }
    ],
    "note": "如果需要还原图片、PDF 或 ZIP 等二进制 Base64 文件，请搭配「Base64 文件还原与类型嗅探」工具使用。",
    "steps": [
      "粘贴标准 Base64、Base64URL 或带前缀的 Data URI 字符串。",
      "工具自动补齐缺失的 = 填充并按 UTF-8 实时解码还原。",
      "查看解码后的字节长度并一键复制或下载结果。"
    ],
    "faq": [
      {
        "question": "为什么一串 Base64 在别的解码器里报格式错误？",
        "answer": "常见原因包括缺少末尾 = 填充、包含 URL 安全的 -/_ 字符、换行符，或带有 data:image/...;base64, 前缀。本工具会自动兼容清理并还原。"
      },
      {
        "question": "Base64 解码算是解密吗？",
        "answer": "不是。Base64 只是无密钥的可逆编码，不能用于加密敏感信息；真正加密请使用 AES-256-GCM 等加密算法。"
      }
    ]
  },
  "ja": {
    "summary": "標準 Base64・URL セーフな Base64URL・改行入り MIME Base64・Data URI 文字列を自動判定して UTF-8 テキストへデコードします。",
    "specs": [
      {
        "label": "自動判定",
        "value": "標準 Base64・Base64URL（- と _）・Data URI プレフィックスに対応"
      },
      {
        "label": "自動正規化",
        "value": "空白や改行を自動除去し、省略された = パディングを補完"
      },
      {
        "label": "文字対応",
        "value": "日本語・絵文字を含む UTF-8 フルデコード"
      },
      {
        "label": "プライバシー",
        "value": "100% クライアント処理・送信ゼロ"
      }
    ],
    "note": "PNG・PDF・ZIP などのバイナリ Base64 を元のファイルとして復元・プレビューしたい場合は「Base64 / Data URI ファイル復元」をご利用ください。",
    "steps": [
      "標準 Base64・Base64URL・Data URI 文字列を入力欄へ貼り付けます。",
      "不足パディングの補完と UTF-8 デコードが自動で実行されます。",
      "復元されたテキストやバイト数を確認してコピー／保存します。"
    ],
    "faq": [
      {
        "question": "他のデコーダーで Base64 文字列がエラーになるのはなぜですか？",
        "answer": "末尾の = 省略、URL セーフな -/_ 文字、改行、または data:...;base64, プレフィックスが原因のことが多いです。本ツールはこれらを自動正規化して復元します。"
      },
      {
        "question": "Base64 は暗号化ですか？",
        "answer": "いいえ、鍵不要の可逆エンコードにすぎません。機密情報の保護には AES-256-GCM などの暗号化を使ってください。"
      }
    ]
  }
}

export default guide
