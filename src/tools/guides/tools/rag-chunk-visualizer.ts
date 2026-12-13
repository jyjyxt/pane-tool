import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Debug and tune Retrieval-Augmented Generation (RAG) document chunking visually in your browser — compare Recursive, Sentence-Aware, Markdown-Aware, and Fixed Window splitters with color-coded boundaries, explicit overlap highlighting, token estimates, and JSONL export.',
    specs: [
      {
        label: '4 Production Chunking Strategies',
        value: 'Switch between Recursive Character, Sentence-Aware, Markdown Heading/Paragraph, and Fixed Sliding Window splitters',
      },
      {
        label: 'Color-Coded Overlap Highlight Map',
        value: 'Highlights every chunk boundary in place and visually hatches shared overlap zones so you never cut sentences blindly',
      },
      {
        label: 'CJK-Aware Token & Distribution Stats',
        value: 'Inspect chunk count, average length, CJK-aware estimated tokens, overlap overhead %, and a clickable length histogram',
      },
      {
        label: 'Vector-DB Ready JSON & JSONL Export',
        value: 'Copy structured chunks with character offsets as JSON or download .jsonl directly for embedding pipelines',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为 RAG 与知识库检索打造的可视化文本分块调试器：支持递归字符、句子边界、Markdown 标题感知与固定滑动窗口 4 种切分策略，彩色高亮分块边界与重叠上下文（Overlap），统计估算 Token 数并一键导出 JSON / JSONL。',
    specs: [
      {
        label: '4 种主流 RAG 切分策略',
        value: '支持递归字符（段落→换行→句子）、句子边界保护、Markdown 标题结构感知与固定字符滑动窗口',
      },
      {
        label: '分块边界与重叠区彩色高亮',
        value: '在原文中直接用不同色块标示分块，并以斜纹下划线高亮相邻分块共享的 Overlap 重叠上下文',
      },
      {
        label: '中英文 Token 估算与长度分布图',
        value: '实时统计总块数、平均字数、兼容 CJK 的估算 Token 数、重叠冗余率及可点击长度柱状分布',
      },
      {
        label: '向量入库级 JSON / JSONL 导出',
        value: '附带起止偏移与元数据，一键复制 JSON 或下载标准 .jsonl 文件供向量化脚本直接使用',
      },
    ],
  },
  ja: {
    summary:
      'RAG（検索拡張生成）向けドキュメント分割をブラウザ内で可視化デバッグ。再帰文字・文境界・Markdown 見出し・固定ウィンドウの4戦略を比較し、チャンク境界とオーバーラップ重複区間をカラー表示、推定トークン数集計と JSON / JSONL 出力に対応します。',
    specs: [
      {
        label: '4種の RAG 分割アルゴリズム',
        value: '再帰文字分割、文境界優先、Markdown 見出し・段落ベース、固定スライディングウィンドウを即比較',
      },
      {
        label: '重複（オーバーラップ）の直感的可視化',
        value: '原文上で各チャンクを色分けし、隣接チャンク間の重複コンテキストを斜線＋下線で明確に表示',
      },
      {
        label: '日本語対応トークン推定＆長さ分布',
        value: '総チャンク数、平均文字数、CJK 考慮の推定トークン数、重複率、クリック可能な長さ分布バーを表示',
      },
      {
        label: 'ベクトル DB 向け JSON / JSONL 書き出し',
        value: '文字オフセット・推定トークン付きの構造化 JSON コピーと .jsonl ダウンロードに対応',
      },
    ],
  },
}

export default guide
