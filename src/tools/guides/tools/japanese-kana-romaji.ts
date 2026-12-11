import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert Japanese text bidirectionally between Hiragana, Full-Width Katakana, Half-Width Katakana, Modified Hepburn Romaji, and Kunrei-shiki Romaji with full support for sokuon gemination, yoon digraphs, long vowels, and an interactive Gojūon chart.',
    specs: [
      {
        label: '4-Way Simultaneous Output',
        value: 'Type or paste Kana or Romaji once to view Hiragana, Full-Width Katakana, Half-Width Katakana, and Romaji side by side',
      },
      {
        label: 'Hepburn & Kunrei-shiki Romaji',
        value: 'Toggle between Modified Hepburn (shi/chi/tsu/fu) and Kunrei-shiki (si/ti/tu/hu) with accurate sokuon (っ/ッ) and syllabic n handling',
      },
      {
        label: 'Half-Width Katakana & Dakuten',
        value: 'Cleanly converts and normalizes legacy half-width katakana with combined voiced marks (ｶﾞ → ガ, ﾊﾟ → パ)',
      },
      {
        label: 'Interactive Gojūon 50-Sound Chart',
        value: 'Click any tile in the built-in Hiragana/Katakana/Romaji chart to insert characters directly into your text',
      },
    ],
  },
  'zh-CN': {
    summary:
      '日语平假名、全角片假名、半角片假名与罗马音（赫本式 / 训令式）实时双向互转工具。完整处理促音（っ/ッ）、拗音（きゃ/しゃ/ちゃ）、长音（ー）及半角浊音合字，并附可点击输入的五十音图参考表。',
    specs: [
      {
        label: '四形态同步实时输出',
        value: '无论输入假名还是罗马音，均自动识别并同步输出平假名、全角片假名、半角片假名与罗马音',
      },
      {
        label: '赫本式与训令式罗马音切换',
        value: '支持 Hepburn（shi/chi/tsu）与 Kunrei（si/ti/tu），准确处理促音双写、拨音 n\' 与拗音组合',
      },
      {
        label: '半角片假名与浊音规范化',
        value: '完整兼容日本系统常见半角片假名与浊音/半浊音拆分字符（如 ｶﾞ ↔ ガ、ﾊﾟ ↔ パ）',
      },
      {
        label: '交互式五十音图快捷板',
        value: '内置平假名/片假名/罗马音对照五十音表，点击任意音节即可快速追加到输入框',
      },
    ],
  },
  ja: {
    summary:
      'ひらがな・全角カタカナ・半角カナ・ローマ字（ヘボン式／訓令式）をリアルタイムで双方向変換するツール。促音（っ/ッ）・拗音・長音・半角濁点の正規化に加え、クリック入力できる五十音図チャートを備えています。',
    specs: [
      {
        label: '4形式の同時リアルタイム変換',
        value: 'かな・ローマ字どちらを入力しても、ひらがな・全角カタカナ・半角カナ・ローマ字を一覧表示',
      },
      {
        label: 'ヘボン式・訓令式ローマ字対応',
        value: 'shi/chi/tsu のヘボン式と si/ti/tu の訓令式を切替可能。促音・拗音・撥音（n\'）も正確に処理',
      },
      {
        label: '半角カナ・濁点／半濁点の正規化',
        value: 'ｶﾞ → ガ、ﾊﾟ → パ の結合・分解を含む半角カタカナ変換をローカルで正確に実行',
      },
      {
        label: '五十音図クリック入力チャート',
        value: 'ひらがな・カタカナ・ローマ字併記の五十音表からワンクリックで文字を追加可能',
      },
    ],
  },
}

export default guide
