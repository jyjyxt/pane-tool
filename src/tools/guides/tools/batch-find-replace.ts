import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build an ordered multi-rule find-and-replace pipeline to transform logs, code, Markdown, or copy in a single pass. Each rule supports literal or regular expression matching ($1 capture groups), case sensitivity, enable/disable toggling, up/down reordering, and live per-rule match counts.',
    specs: [
      {
        label: 'Sequential Rule Pipeline',
        value: 'Chain unlimited find-and-replace steps, reorder execution priority, and toggle individual rules on or off live',
      },
      {
        label: 'Literal & Regex ($1) Support',
        value: 'Per-rule Regex and Case-Sensitive toggles with real-time match counts and inline regex syntax error alerts',
      },
      {
        label: 'Built-In Starter Presets',
        value: 'Includes presets for PII/Secret Redaction (emails/IPs/API keys), Whitespace & Smart Quote cleanup, and Env swapping',
      },
      {
        label: 'Live Side-by-Side Output',
        value: 'Inspect total replacements, character delta, and transformed text instantaneously with one-click copy',
      },
    ],
  },
  'zh-CN': {
    summary:
      '多规则顺序批量查找替换引擎。支持串联任意条文本或正则替换规则（含 $1 捕获组与 \\n/\\t 转义），可随时启停、上下调整执行顺序并查看每条规则的实时命中次数，内置脱敏、排版清理与环境配置替换预设。',
    specs: [
      {
        label: '有序流水线批量替换',
        value: '按顺序依次执行多条替换规则，支持随时启用/停用单条规则以及上下调整先后顺序',
      },
      {
        label: '字面量与正则 ($1) 双模式',
        value: '每条规则独立控制正则模式与大小写敏感，实时显示命中次数与正则语法错误提示',
      },
      {
        label: '实用规则集一键载入',
        value: '内置邮箱/IP/API Key 敏感信息脱敏、中英智能引号与尾随空格清理、环境地址批量替换模板',
      },
      {
        label: '实时对照与字符统计',
        value: '输入与规则变动实时刷新替换结果，并统计总替换次数与字符数增减',
      },
    ],
  },
  ja: {
    summary:
      '複数の検索・置換ルールを順番に適用できるパイプライン型の一括置換エンジン。各ルールごとに通常文字列／正規表現（$1 キャプチャ対応）・大文字小文字区別・ON/OFF・順序入替を設定し、リアルタイムに一致数と変換結果を確認できます。',
    specs: [
      {
        label: '順序付きパイプライン実行',
        value: '複数ルールを上から順に連続適用でき、個別 ON/OFF や実行順の上下入替もワンクリック',
      },
      {
        label: '正規表現＆キャプチャ対応',
        value: 'ルールごとに正規表現・大小文字区別を切替でき、一致回数バッジと構文エラーを即時表示',
      },
      {
        label: 'すぐ使えるプリセット収録',
        value: '個人情報/APIキー伏せ字化・スマートクォート＆空白整形・環境URL置換のルールセットを内蔵',
      },
      {
        label: 'リアルタイム結果プレビュー',
        value: '総置換数・文字数増減・変換後テキストをローカルで即座に確認してコピー可能',
      },
    ],
  },
}

export default guide
