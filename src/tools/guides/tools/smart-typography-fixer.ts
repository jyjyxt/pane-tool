import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Normalize CJK/Latin typography, spacing, and punctuation in one click. Applies Pangu spacing between CJK and Latin/digits, converts quotes between corner brackets, curly quotes, and straight ASCII quotes, fixes half-width punctuation, and safely protects Markdown code blocks and URLs.',
    specs: [
      {
        label: 'Pangu CJK-Latin Spacing',
        value: 'Automatically inserts clean spaces between Chinese/Japanese/Korean characters and Latin letters, digits, or inline code',
      },
      {
        label: 'Smart Quote Styles',
        value: 'Switch seamlessly between corner brackets (「」『』), curly quotes (“”‘’), and straight quotes while respecting English contractions',
      },
      {
        label: 'Punctuation & Width Cleanup',
        value: 'Fixes half-width commas/colons next to CJK, converts full-width digits/letters to half-width, and normalizes …… and ——',
      },
      {
        label: 'Markdown & URL Safe',
        value: 'Automatically shields fenced code blocks, inline backticks, and http(s) URLs from typography rewrites',
      },
    ],
  },
  'zh-CN': {
    summary:
      '中英文排版规范化与智能引号修复工具。一键完成盘古之白中西文加空格、直角引号「」与弯引号“”互转、中文半角标点修复、全角数字字母转半角及省略号破折号规范化，并自动保护 Markdown 代码块与 URL 链接。',
    specs: [
      {
        label: '盘古之白自动加空格',
        value: '在汉字/日文假名与英文字母、数字、行内代码之间自动补齐清晰易读的半角空格',
      },
      {
        label: '多风格智能引号转换',
        value: '支持一键统一为直角引号（「 」『 』）、中文弯引号（“ ”‘ ’）或英文直引号，同时避免破坏英文缩写撇号',
      },
      {
        label: '标点、破折号与全角修正',
        value: '自动将中文语境误用的半角标点转为全角，全角数字字母转为半角，并将 ... 与 -- 规范为 …… 与 ——',
      },
      {
        label: 'Markdown 代码与链接保护',
        value: '默认跳过围栏代码块、行内代码与 URL 网址，防止破坏技术文档与博客源码',
      },
    ],
  },
  ja: {
    summary:
      '日本語・中国語・英語混在の文章や Markdown をワンクリックで整えるタイポグラフィ整形ツール。和欧文間スペース（盤古スペース）、鉤括弧・カーリークォート統一、全角英数字補正、コードブロック・URL 保護に対応します。',
    specs: [
      {
        label: '和欧文・数字スペース自動挿入',
        value: 'CJK 文字と英数字・インラインコードの間に読みやすい半角スペースを自動補完',
      },
      {
        label: '引用符スタイル統一',
        value: '鉤括弧（「」『』）・カーリークォート（“”‘’）・ストレート引用符を英語短縮形を壊さず一括変換',
      },
      {
        label: '約物・全角英数字クリーニング',
        value: '半角約物の補正、全角英数字の半角化、三点リーダー（……）やダッシュ（——）の正規化を実行',
      },
      {
        label: 'Markdown・URL 保護',
        value: 'コードブロック・バッククォート・URL を自動マスキングして安全に整形',
      },
    ],
  },
}

export default guide
