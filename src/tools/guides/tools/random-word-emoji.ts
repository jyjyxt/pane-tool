import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Creative seed generator producing random English prompt words, Chinese vocabulary prompts, filtered alphanumeric characters, and categorized emoji batches for brainstorming and games.',
    specs: [
      { label: 'Word Prompts', value: 'Curated English and Chinese evocative words for naming & writing' },
      { label: 'Character Mode', value: 'Uppercase/lowercase letters + digits with ambiguous-char filter (I/l/1/O/0)' },
      { label: 'Emoji Picker', value: 'Filter by Faces, Animals, Food, Objects, Nature, or All categories' },
      { label: 'Batch Controls', value: 'Generate 1–100 unique or repeatable picks with one-click copy' },
    ],
  },
  'zh-CN': {
    summary:
      '适用于起名灵感、头脑风暴与聚会破冰的随机素材生成器，支持英文灵感词、中文雅致词汇、排除易混字符的字母数字串以及按主题分类的随机 Emoji。',
    specs: [
      { label: '中英词库', value: '精选英文创意词与中文意象词汇，适合起名、写作与你画我猜' },
      { label: '字符模式', value: '支持大小写字母与数字，可一键排除 I / l / 1 / O / 0 易混字符' },
      { label: '主题 Emoji', value: '按表情、动物、美食、物品、自然分类或全库随机抽取' },
      { label: '灵活批量', value: '支持 1–100 个放回或不放回批量抽取并一键复制' },
    ],
  },
  ja: {
    summary:
      'ネーミング・ブレインストーミング・アイスブレイクに役立つランダム単語・文字・絵文字ジェネレーター。英単語、漢字語彙、英数字、カテゴリ別絵文字をまとめて生成します。',
    specs: [
      { label: '単語プロンプト', value: '創作やアイデア出しに使いやすい英単語・漢字語彙を厳選収録' },
      { label: '文字生成', value: '大文字・小文字・数字に加え、紛らわしい文字（I/l/1/O/0）を除外可能' },
      { label: '絵文字カテゴリ', value: '顔・動物・食べ物・アイテム・自然または全体からランダム抽出' },
      { label: '一括出力', value: '1〜100件を重複あり／なしで生成しワンクリックコピー' },
    ],
  },
}

export default guide
