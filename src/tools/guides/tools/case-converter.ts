import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Converts strings across camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, and Title Case with UTF-8 byte stats.",
    "specs": [
      {
        "label": "Conventions",
        "value": "camelCase, PascalCase, snake_case, kebab-case, UPPER"
      },
      {
        "label": "Metrics",
        "value": "Characters, words, lines & UTF-8 byte length"
      },
      {
        "label": "Use Cases",
        "value": "Identifier refactoring, API keys & CSS naming"
      },
      {
        "label": "Runtime",
        "value": "Real-time local updates with one-click copy"
      }
    ],
    "steps": [
      "Paste variable names, headings, or multi-line prose into the input box.",
      "Inspect instant conversions across camelCase, snake_case, kebab-case, PascalCase, CONSTANT_CASE, and Title Case.",
      "Check live character, word, line, and UTF-8 byte counts, then copy any variant."
    ],
    "faq": [
      {
        "question": "Which naming case should I use for JS, Python, SQL, and URLs?",
        "answer": "Use camelCase for JavaScript/TypeScript variables, PascalCase for classes and React components, snake_case for Python and SQL columns, CONSTANT_CASE for env vars, and kebab-case for URLs and CSS classes."
      },
      {
        "question": "Why is the UTF-8 byte count larger than the character count?",
        "answer": "ASCII characters take 1 byte, accented Latin takes 2 bytes, CJK characters take 3 bytes, and Emoji take 4+ bytes. Checking UTF-8 bytes prevents silent truncation in database columns, HTTP headers, or API limits."
      }
    ]
  },
  "zh-CN": {
    "summary": "一键在 camelCase、PascalCase、snake_case、kebab-case、CONSTANT_CASE 等命名风格间切换，并统计字符与 UTF-8 字节数。",
    "specs": [
      {
        "label": "命名风格",
        "value": "camelCase、PascalCase、snake_case、kebab-case、全大写"
      },
      {
        "label": "文本统计",
        "value": "字符数、词数、行数与精确 UTF-8 字节数"
      },
      {
        "label": "适用场景",
        "value": "变量重命名、接口字段对齐与 CSS 类名规范化"
      },
      {
        "label": "运行方式",
        "value": "本地实时转换，点击即复制"
      }
    ],
    "steps": [
      "粘贴变量名、英文标题或多行文本到输入框。",
      "实时查看 camelCase、snake_case、kebab-case、PascalCase、CONSTANT_CASE 等全部转换结果。",
      "核对字符数、词数、行数与 UTF-8 字节数后一键复制目标格式。"
    ],
    "faq": [
      {
        "question": "不同语言和场景下该用哪种命名规范？",
        "answer": "JS/TS 变量常用 camelCase，类与 React 组件用 PascalCase，Python 与 SQL 字段用 snake_case，环境变量用 CONSTANT_CASE，URL 路径和 CSS 类名用 kebab-case。"
      },
      {
        "question": "为什么 UTF-8 字节数比字符数大？",
        "answer": "英文和数字占 1 字节，中文/日文字符在 UTF-8 下占 3 字节，Emoji 占 4 字节以上。核对字节数可避免数据库字段、HTTP 头或接口长度超限截断。"
      }
    ]
  },
  "ja": {
    "summary": "camelCase・PascalCase・snake_case・kebab-caseなどの命名変換と同時に文字数・単語数・UTF-8バイト数を計測します。",
    "specs": [
      {
        "label": "対応形式",
        "value": "camelCase, PascalCase, snake_case, kebab-case, UPPER"
      },
      {
        "label": "計測値",
        "value": "文字数・単語数・行数・UTF-8 バイト長"
      },
      {
        "label": "用途",
        "value": "変数リファクタリング、APIキー・CSSクラス命名"
      },
      {
        "label": "動作",
        "value": "ローカルリアルタイム変換・ワンクリックコピー"
      }
    ],
    "steps": [
      "変数名や見出し、複数行テキストを入力欄に貼り付けます。",
      "camelCase・snake_case・kebab-case・PascalCase・CONSTANT_CASE への変換結果を即時確認します。",
      "文字数・単語数・UTF-8 バイト数を確認して必要な形式をコピーします。"
    ],
    "faq": [
      {
        "question": "言語や用途ごとの命名規則の使い分けは？",
        "answer": "JS/TS 変数は camelCase、クラスや React コンポーネントは PascalCase、Python や SQL カラムは snake_case、環境変数は CONSTANT_CASE、URL や CSS は kebab-case が一般的です。"
      },
      {
        "question": "UTF-8 バイト数が文字数より多いのはなぜですか？",
        "answer": "ASCII は 1 バイトですが、日本語の漢字・かなは 3 バイト、絵文字は 4 バイト以上を消費します。DB カラムや API のバイト制限確認に役立ちます。"
      }
    ]
  }
}

export default guide
