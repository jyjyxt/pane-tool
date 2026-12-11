import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert integers (1–3,999) and Roman numerals bidirectionally with canonical rule validation, step-by-step additive and subtractive token breakdown, a symbol reference chart, and a bulk multi-line converter.',
    specs: [
      {
        label: 'Bidirectional 1–3,999 Conversion',
        value: 'Instantly converts Arabic integers to Roman numerals and parses Roman strings back to integers as you type',
      },
      {
        label: 'Canonical Validation & Auto-Fix',
        value: 'Flags non-standard notations (such as IIII or IC) and offers one-click normalization to canonical classical Roman form',
      },
      {
        label: 'Step-by-Step Rule Breakdown',
        value: 'Displays every additive and subtractive token (CM, CD, XC, XL, IX, IV) with individual values and running totals',
      },
      {
        label: 'Bulk Multi-Line Converter',
        value: 'Paste a mixed list of years, chapters, or Roman numerals to convert every line in a single pass',
      },
    ],
  },
  'zh-CN': {
    summary:
      '罗马数字与阿拉伯数字双向实时互转器（1–3,999）。提供逐位加法/左减右加构词拆解表、非标准写法检测与一键规范化、基数速查表以及支持混合输入的多行批量转换。',
    specs: [
      {
        label: '1–3,999 双向实时互转',
        value: '输入任意阿拉伯整数或罗马数字即刻同步得出对应结果，内置高频年份与边界数字快捷示例',
      },
      {
        label: '标准写法校验与一键修正',
        value: '自动识别非规范写法（如 IIII、IC 等）并提示标准罗马数字形式，支持一键规范化',
      },
      {
        label: '逐位构词法则拆解',
        value: '以表格清晰展示每个加法叠加或左减右加符号段（IV/IX/XL/XC/CD/CM）的分项值与累计值',
      },
      {
        label: '多行混合批量转换',
        value: '一次粘贴多行年份、章节号或罗马数字，自动逐行判断方向并批量输出转换结果',
      },
    ],
  },
  ja: {
    summary:
      '1〜3,999 のアラビア数字とローマ数字をリアルタイムで相互変換。加算則・減算則のステップ別分解表、非標準表記の自動検出＆正規化、記号リファレンス、複数行の一括変換を搭載しています。',
    specs: [
      {
        label: '1〜3,999 双方向リアルタイム変換',
        value: 'アラビア整数とローマ数字のどちらを入力しても即座に相互変換し、代表的な年号プリセットも用意',
      },
      {
        label: '標準表記チェック＆ワンクリック修正',
        value: 'IIII や IC などの非標準表記を検知し、正しい標準ローマ数字表記を提示・一括補正',
      },
      {
        label: '加算・減算トークン分解表',
        value: 'IV・IX・XL・XC・CD・CM を含む各記号の規則、値、累計をステップごとに可視化',
      },
      {
        label: '複数行の一括変換',
        value: '数字とローマ数字が混在したリストをまとめて貼り付け、1行ずつ自動判定して一括変換',
      },
    ],
  },
}

export default guide
