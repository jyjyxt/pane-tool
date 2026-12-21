import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Prettifies, minifies, validates, and sorts JSON keys locally with syntax diagnostics, byte size, and nesting depth metrics.",
    "specs": [
      {
        "label": "Operations",
        "value": "Format (2/4 spaces or tabs), Minify, Sort Keys"
      },
      {
        "label": "Diagnostics",
        "value": "Instant syntax validation with error location"
      },
      {
        "label": "Metrics",
        "value": "Byte size, key count & maximum nesting depth"
      },
      {
        "label": "Privacy",
        "value": "100% local — safe for API payloads and configs"
      }
    ],
    "steps": [
      "Paste raw JSON (or drop a .json file) into the input editor.",
      "Choose Format (2/4 spaces or tabs), Minify for compact payloads, or Sort Keys for deterministic diffs.",
      "Inspect syntax error line/column hints if invalid, then copy or download the clean JSON."
    ],
    "faq": [
      {
        "question": "Why does valid JavaScript object syntax fail JSON validation?",
        "answer": "Strict RFC 8259 JSON requires double quotes around every key and string, forbids trailing commas, and does not allow comments or undefined values. Check the highlighted error line to fix single quotes or trailing commas."
      },
      {
        "question": "Is it safe to paste production API responses or config secrets here?",
        "answer": "Yes. Formatting, minifying, and key sorting run strictly inside your browser memory with zero network uploads, analytics payload capture, or server logging."
      },
      {
        "question": "When should I use Sort Keys?",
        "answer": "Enable Sort Keys before comparing two JSON configs or committing fixtures to Git so reordered object properties do not produce noisy diffs."
      }
    ]
  },
  "zh-CN": {
    "summary": "本地美化、压缩、校验 JSON 并支持键名排序，实时展示字节体积、键数量与最大嵌套深度。",
    "specs": [
      {
        "label": "核心操作",
        "value": "格式化（2/4 空格或 Tab）、压缩、键名排序"
      },
      {
        "label": "语法诊断",
        "value": "实时语法校验与具体报错定位"
      },
      {
        "label": "结构指标",
        "value": "字节体积、键总数与最大嵌套深度统计"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地处理，适合调试接口返回与线上配置"
      }
    ],
    "steps": [
      "将原始 JSON 粘贴到输入框（或直接拖入 .json 文件）。",
      "按需选择美化缩进（2/4 空格或 Tab）、压缩单行或按键名排序。",
      "若语法报错，直接根据定位提示修正后一键复制或下载结果。"
    ],
    "faq": [
      {
        "question": "为什么 JS 对象粘贴进来会提示 JSON 语法错误？",
        "answer": "标准 RFC 8259 JSON 要求所有键名和字符串必须使用双引号，且不允许尾逗号、注释或 undefined。按报错位置修正单引号或多余逗号即可通过校验。"
      },
      {
        "question": "粘贴线上接口返回或配置文件安全吗？",
        "answer": "安全。所有解析、美化与排序均在浏览器本地内存完成，不发任何网络请求，也不记录输入内容。"
      },
      {
        "question": "「键名排序」适合什么场景？",
        "answer": "在对比两份 JSON 配置或提交测试快照到 Git 前先按键名排序，可以避免属性顺序不同造成的无效 Diff 噪音。"
      }
    ]
  },
  "ja": {
    "summary": "JSONの整形・圧縮・構文検証・キー並び替えをローカル実行し、バイト数やネスト深度も表示します。",
    "specs": [
      {
        "label": "操作",
        "value": "整形（2/4スペース・Tab）、圧縮、キー昇順ソート"
      },
      {
        "label": "検証",
        "value": "構文エラー箇所を即時診断"
      },
      {
        "label": "統計",
        "value": "バイト容量・キー数・最大ネスト深度"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理・APIレスポンスも安心"
      }
    ],
    "steps": [
      "生の JSON を貼り付けるか、.json ファイルをドロップします。",
      "整形（2/4スペース・Tab）、圧縮（Minify）、またはキー昇順ソートを選択します。",
      "構文エラーがあれば行・列の指摘を修正し、ワンクリックでコピーまたは保存します。"
    ],
    "faq": [
      {
        "question": "JavaScript のオブジェクト記法が JSON エラーになるのはなぜですか？",
        "answer": "RFC 8259 準拠の JSON ではキーと文字列にダブルクォートが必須で、末尾カンマやコメントは許可されません。エラー箇所のシングルクォートや末尾カンマを修正してください。"
      },
      {
        "question": "本番 API のレスポンスや設定ファイルを貼っても安全ですか？",
        "answer": "はい。整形・検証はすべてブラウザ内メモリで完結し、外部サーバーへの送信やログ記録は一切行いません。"
      },
      {
        "question": "キーソート機能はどんなときに役立ちますか？",
        "answer": "2つの JSON 設定を差分比較するときや Git にコミットする前にソートしておくと、キー順の違いによる不要な差分を防げます。"
      }
    ]
  }
}

export default guide
