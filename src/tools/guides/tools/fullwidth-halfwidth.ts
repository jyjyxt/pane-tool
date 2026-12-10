import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert between full-width and half-width digits, Latin letters, ASCII symbols, ideographic spaces (U+3000), CJK punctuation, and Japanese Katakana (including dakuten/handakuten combining marks) with per-category toggles and instant stats.',
    specs: [
      {
        label: 'Granular Character Controls',
        value: 'Independently enable or disable digits, Latin letters, ASCII symbols, full-width spaces, CJK punctuation, and Katakana',
      },
      {
        label: 'Japanese Katakana Dakuten Support',
        value: 'Accurately merges half-width voiced marks (ｶﾞ → ガ, ﾊﾟ → パ) to full-width and splits them cleanly in reverse',
      },
      {
        label: 'One-Click Presets & Swap',
        value: 'Quickly normalize full-width alphanumerics/spaces in CJK documents or fix legacy half-width Japanese Katakana forms',
      },
      {
        label: 'Instant Local Processing',
        value: 'Runs 100% locally in your browser with live character diff counts and one-click copy',
      },
    ],
  },
  'zh-CN': {
    summary:
      '全角 ↔ 半角字符与标点在线互转工具。支持按需勾选数字、英文字母、ASCII 符号、全角空格（U+3000）、中文标点及日文半角/全角片假名（含浊音/半浊音自动合并拆分），实时统计转换字符数。',
    specs: [
      {
        label: '分维度精准控制',
        value: '可独立勾选数字、英文字母、常规符号、全角空格、中文标点与日文片假名，避免误伤正文排版',
      },
      {
        label: '日文片假名浊音合并',
        value: '完整支持半角片假名与浊点/半浊点（ｶﾞ→ガ、ﾊﾟ→パ）双向无损转换，适配中日双语数据清洗',
      },
      {
        label: '高频场景一键预设',
        value: '内置「仅规整数字字母与空格」与「半角片假名转全角」快捷模式，支持结果一键回填反向测试',
      },
      {
        label: '纯本地实时转换',
        value: '输入即得结果并展示转换字数统计，大段文稿也能零延迟在浏览器内完成规整',
      },
    ],
  },
  ja: {
    summary:
      '全角・半角の数字、英字、記号、スペース（U+3000）、句読点、および日本語カタカナ（濁点・半濁点の結合・分解対応）をカテゴリ別に自在に変換できるローカル正規化ツールです。',
    specs: [
      {
        label: '文字種ごとの細かな制御',
        value: '数字・英字・記号・スペース・句読点・カタカナを個別にオン／オフして安全に変換',
      },
      {
        label: '半角カナ濁点・半濁点対応',
        value: '「ｶﾞ→ガ」「ﾊﾟ→パ」の結合および逆変換の分解を正確に処理',
      },
      {
        label: '実用プリセット＆入替',
        value: '「英数字・スペースのみ半角化」「半角カナのみ全角化」プリセットと出力→入力のワンクリック入替を搭載',
      },
      {
        label: '完全ローカル即時処理',
        value: '入力と同時にブラウザ内で変換し、変換文字数のカウントとワンクリックコピーが可能',
      },
    ],
  },
}

export default guide
