import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Parse, lint, and live-test ICU MessageFormat templates locally using native browser Intl.PluralRules, Intl.NumberFormat, and Intl.DateTimeFormat—with nested plural/select/selectordinal support, CLDR missing-branch auditing, and key-number stress sweeps.',
    specs: [
      {
        label: 'Full Recursive ICU MessageFormat Parser',
        value: 'Supports nested plural (with offset:N and # substitution), selectordinal, select, number/currency/percent, date/time, and apostrophe escaping',
      },
      {
        label: 'Auto-Generated Interactive Variable Controls',
        value: 'Extracts every placeholder and generates sliders for numbers, dropdowns for select branches, date pickers, and text inputs automatically',
      },
      {
        label: 'CLDR Plural Category Auditor',
        value: 'Queries Intl.PluralRules for 10+ locales (including Russian, Polish, Arabic) and flags missing zero/one/two/few/many/other branches',
      },
      {
        label: 'Key-Number Stress Matrix & i18n JSON Export',
        value: 'Sweeps 0, 1, 2, 3, 5, 11, 21, and 102 side by side with resolved CLDR categories and outputs copy-ready compacted JSON entries',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 ICU MessageFormat 国际化文案解析、CLDR 复数审计与实时预览实验室。支持嵌套 plural/offset/#、selectordinal、select、货币/百分比/日期格式化，自动生成变量调试控件并按目标语言检查遗漏复数分支。',
    specs: [
      {
        label: '完整递归 ICU 语法解析与高亮报错',
        value: '支持嵌套 plural（含 offset:N 与 # 替换）、selectordinal 序数词、select 分支、货币/百分比/日期以及单引号转义',
      },
      {
        label: '自动提取占位符并生成交互控件',
        value: '自动识别数字、枚举、日期与字符串变量，即时生成滑块、下拉框与日期选择器进行所见即所得调试',
      },
      {
        label: 'CLDR 多语言复数分支完备性审计',
        value: '调用浏览器原生 Intl.PluralRules 校验英、中、日、俄、波兰、阿拉伯等 10+ 语种的复数形态，精准定位缺失分支',
      },
      {
        label: '边界数值矩阵扫测与 JSON 压缩导出',
        value: '自动遍历 0/1/2/3/5/11/21/102 等关键边界值展示对应 CLDR 类别与输出文案，并生成可复制的 i18n JSON 条目',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準の Intl.PluralRules / NumberFormat / DateTimeFormat を使って ICU MessageFormat 構文をローカル検証。ネストした plural・select・selectordinal、CLDR 複数形漏れ監査、境界値マトリクス比較に対応します。',
    specs: [
      {
        label: '再帰下降 ICU MessageFormat パーサー',
        value: 'offset:N や # 置換を含む plural、selectordinal、select、数値/通貨/パーセント、日付フォーマットとエスケープを解析',
      },
      {
        label: '引数自動検出＆インタラクティブ UI 生成',
        value: 'テンプレート内の変数を自動抽出し、数値スライダー・選択肢ドロップダウン・日付入力を即座に構築',
      },
      {
        label: 'CLDR 複数形カテゴリ監査',
        value: '英語・日本語・ロシア語・ポーランド語・アラビア語など10ロケール以上の必須複数形分岐の欠落を警告',
      },
      {
        label: '境界値一括検証マトリクス＆JSON 出力',
        value: '0, 1, 2, 3, 5, 11, 21, 102 の出力結果を CLDR 判定つきで一覧比較し、i18n JSON エントリをコピー可能',
      },
    ],
  },
}

export default guide
