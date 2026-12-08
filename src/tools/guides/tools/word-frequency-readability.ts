import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Analyze articles, essays, SEO drafts, and multilingual copy locally in your browser. Measure word/character/sentence counts, reading time, Flesch Reading Ease and Grade Level readability scores, and visual keyword frequency and density charts with stop-word filtering and CSV export.',
    specs: [
      {
        label: 'Multilingual Word & CJK Metrics',
        value: 'Counts English words, CJK characters/bigrams, sentences, total characters, and estimated reading time simultaneously',
      },
      {
        label: 'Flesch Readability Scores',
        value: 'Computes Flesch Reading Ease (0–100) and Flesch-Kincaid Grade Level to calibrate clarity before publishing',
      },
      {
        label: 'Keyword Density Visualization',
        value: 'Ranks top 10–40 keywords with count badges, density percentages, proportional progress bars, and min-length filtering',
      },
      {
        label: 'Stop-Word Filter & CSV Copy',
        value: 'Toggle English and Chinese stop-word filtering and copy ranked keyword tables directly as CSV',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向内容创作者与 SEO 编辑的词频统计、关键词密度与可读性分析器。实时统计中英词数、字符数、句子数、预计阅读时长与 Flesch 易读性/年级难度分，通过柱状进度条直观展示高频关键词密度，支持停用词过滤与 CSV 导出。',
    specs: [
      {
        label: '中英混合精准计量',
        value: '同步统计英文单词、中日汉字与二元词组、句子数及综合预计阅读时间，适配双语长文写作',
      },
      {
        label: 'Flesch 可读性评分',
        value: '实时计算 Flesch Reading Ease 易读分与 Flesch-Kincaid 难度年级，辅助优化英文文案清晰度',
      },
      {
        label: '关键词密度可视化排行',
        value: '支持自定义最短词长与 Top 10–40 榜单，直观展示每个高频词的出现频次、占比百分比与对比条',
      },
      {
        label: '停用词过滤与 CSV 导出',
        value: '一键过滤常见英文/中文虚词（the/and/的/了等），并将词频密度表直接复制为 CSV',
      },
    ],
  },
  ja: {
    summary:
      '記事・SEO 原稿・多言語テキストの単語出現頻度・キーワード密度・可読性をローカル解析するツール。文字数・単語数・読了目安・Flesch 可読スコアに加え、ストップワード除外付きのキーワード頻度バーと CSV コピーに対応します。',
    specs: [
      {
        label: '多言語テキスト計測',
        value: '英単語・日本語/中国語文字数・文数・推定読了時間をリアルタイムに一括集計',
      },
      {
        label: 'Flesch 可読性評価',
        value: 'Flesch Reading Ease と Flesch-Kincaid Grade Level を自動計算し英文の読みやすさを診断',
      },
      {
        label: 'キーワード密度バー表示',
        value: '上位 10〜40 語の出現回数と構成比（%）を視覚的なバー付きランキングで一覧表示',
      },
      {
        label: 'ストップワード除外＆CSV出力',
        value: '頻出機能語の除外や最小文字長フィルタを設定し、分析結果をそのまま CSV としてコピー可能',
      },
    ],
  },
}

export default guide
