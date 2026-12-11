import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Split long articles, transcripts, or prompts into clean chunks by character count, word count, or estimated LLM tokens—preserving paragraph and sentence boundaries, supporting configurable RAG overlap, auto numbering `(1/N)`, and one-click per-chunk copy.',
    specs: [
      {
        label: 'Characters, Words & Est. LLM Tokens',
        value: 'Switch splitting budgets between exact character counts, word counts, and CJK/Latin-aware LLM token estimates',
      },
      {
        label: 'Social & RAG One-Click Presets',
        value: 'Built-in presets for X/Twitter (280 chars), Threads (500), RedNote (1000), RAG 256/512 tokens, and LLM 2000-token prompts',
      },
      {
        label: 'Smart Boundary & Overlap Control',
        value: 'Prefers paragraph and sentence punctuation breaks and supports configurable overlap to retain context across chunks',
      },
      {
        label: 'Auto Numbering & Batch Export',
        value: 'Optionally append `(1/N)` or prepend `[Part 1/N]` badges, copy individual chunks, copy as JSON array, or download `.txt`',
      },
    ],
  },
  'zh-CN': {
    summary:
      '将长文章、会议稿或提示词按字符数、词数或近似 LLM Token 数智能切分为多段。优先在自然段落与句末标点处断开，内置 X 串文/Threads/小红书及 RAG 切片预设，支持相邻重叠（Overlap）、自动编号 `(1/N)` 与逐段复制。',
    specs: [
      {
        label: '字符 / 词数 / LLM Token 三模式',
        value: '同时支持精确字符上限、中英词数及兼顾 CJK 与英文子词的 LLM Token 估算切分',
      },
      {
        label: '社媒与 RAG 场景一键预设',
        value: '内置 X (280字)、Threads (500字)、小红书 (1000字) 与 RAG 256/512/2000 Token 常用配置',
      },
      {
        label: '自然句边界与上下文重叠',
        value: '优先保留段落与句号/问号完整性不截断半句，并可设置相邻片段 Overlap 重叠区提升 RAG 检索效果',
      },
      {
        label: '自动编号与多格式导出',
        value: '支持段尾 `(1/N)` 或段首 `[Part 1/N]` 自动编号、单段卡片一键复制、JSON 数组复制及 `.txt` 下载',
      },
    ],
  },
  ja: {
    summary:
      '長文記事やプロンプトを文字数・単語数・推定 LLM トークン数で自動分割。段落や句読点の区切りを尊重し、X スレッド／SNS／RAG プリセット、オーバーラップ設定、`(1/N)` 自動連番、個別コピーと JSON / TXT 書き出しに対応します。',
    specs: [
      {
        label: '文字数・単語数・推定トークン対応',
        value: '正確な文字数上限に加え、日本語・英語混在テキストを考慮した推定 LLM トークン数での分割が可能',
      },
      {
        label: 'SNS・RAG ワンクリックプリセット',
        value: 'X スレッド（280文字）、Threads（500文字）、RAG 256/512 トークン、LLM 2000 トークンを内蔵',
      },
      {
        label: '文境界保持＆オーバーラップ制御',
        value: '段落や句読点を優先して自然に分割でき、RAG 向けにチャンク間の重複（Overlap）量も指定可能',
      },
      {
        label: '自動連番＆一括書き出し',
        value: '`(1/N)` や `[Part 1/N]` の自動付与、各チャンクの即時コピー、JSON 配列コピー、`.txt` 保存に対応',
      },
    ],
  },
}

export default guide
