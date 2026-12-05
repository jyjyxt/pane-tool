import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts strings across camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, and Title Case with UTF-8 byte stats.",
    specs: [
      {
        label: "Conventions",
        value: "camelCase, PascalCase, snake_case, kebab-case, UPPER",
      },
      {
        label: "Metrics",
        value: "Characters, words, lines & UTF-8 byte length",
      },
      {
        label: "Use Cases",
        value: "Identifier refactoring, API keys & CSS naming",
      },
      {
        label: "Runtime",
        value: "Real-time local updates with one-click copy",
      },
    ],
  },
  'zh-CN': {
    summary: "一键在 camelCase、PascalCase、snake_case、kebab-case、CONSTANT_CASE 等命名风格间切换，并统计字符与 UTF-8 字节数。",
    specs: [
      {
        label: "命名风格",
        value: "camelCase、PascalCase、snake_case、kebab-case、全大写",
      },
      {
        label: "文本统计",
        value: "字符数、词数、行数与精确 UTF-8 字节数",
      },
      {
        label: "适用场景",
        value: "变量重命名、接口字段对齐与 CSS 类名规范化",
      },
      {
        label: "运行方式",
        value: "本地实时转换，点击即复制",
      },
    ],
  },
  ja: {
    summary: "camelCase・PascalCase・snake_case・kebab-caseなどの命名変換と同時に文字数・単語数・UTF-8バイト数を計測します。",
    specs: [
      {
        label: "対応形式",
        value: "camelCase, PascalCase, snake_case, kebab-case, UPPER",
      },
      {
        label: "計測値",
        value: "文字数・単語数・行数・UTF-8 バイト長",
      },
      {
        label: "用途",
        value: "変数リファクタリング、APIキー・CSSクラス命名",
      },
      {
        label: "動作",
        value: "ローカルリアルタイム変換・ワンクリックコピー",
      },
    ],
  },
}

export default guide
