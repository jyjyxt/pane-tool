import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Code-fence-aware Markdown Table of Contents generator and document structure auditor. Generates GitHub, GitLab, and Obsidian anchor slugs with duplicate deduplication, injects <!-- toc --> blocks automatically, and flags skipped headings, broken #anchors, and missing image alt text.',
    specs: [
      {
        label: 'Multi-Platform Anchor Slug Engines',
        value: 'Generates accurate GitHub (GFM), GitLab, and Obsidian [[#Heading]] slugs with Unicode/CJK support and -1/-2 duplicate suffixes',
      },
      {
        label: 'Code-Fence Aware & Marker Injection',
        value: 'Ignores # comments inside ``` or ~~~ code blocks, supports H1–H6 depth filtering, <details> wrapping, and <!-- toc --> auto-update',
      },
      {
        label: 'Heading & Link Accessibility Auditor',
        value: 'Detects multiple H1s, skipped heading levels (e.g. H2 → H4), duplicate titles, broken internal #anchor links, and missing image alt attributes',
      },
      {
        label: 'Interactive Outline with One-Click Slugs',
        value: 'Browse the full indented document outline with line numbers and copy any resolved #anchor slug directly',
      },
    ],
  },
  'zh-CN': {
    summary:
      '支持代码块隔离的 Markdown 目录（TOC）生成器与文档结构体检工具：精准生成 GitHub、GitLab、Obsidian 锚点（完整支持中文与重名后缀），可自动注入 <!-- toc --> 标记，并巡检标题跳级、失效页内锚点与缺失图片 Alt。',
    specs: [
      {
        label: '多平台锚点 Slug 规范',
        value: '精确还原 GitHub (GFM)、GitLab 与 Obsidian [[#标题]] 规则，支持中英文混合标题及重名 -1/-2 自动去重',
      },
      {
        label: '代码块免疫与自动标记注入',
        value: '自动跳过 ``` / ~~~ 代码块内的 # 注释，支持自定义 H1–H6 层级范围、<details> 折叠包裹及 <!-- toc --> 回写全文',
      },
      {
        label: '标题层级、失效锚点与图片体检',
        value: '自动标出多 H1、标题跳级（如 H2→H4）、重名标题、失效页内 #anchor 链接以及缺少 Alt 的图片并定位行号',
      },
      {
        label: '交互式大纲与一键复制锚点',
        value: '可视化展示完整缩进大纲与解析后的 #slug，点击即可复制单个锚点链接',
      },
    ],
  },
  ja: {
    summary:
      'コードブロックを正しく除外する Markdown 目次（TOC）ジェネレーター＆構造監査ツール。GitHub・GitLab・Obsidian 形式のスラッグ生成、<!-- toc --> 自動挿入、見出し飛び級・内部アンカー切れ・画像 alt 欠落の検出に対応します。',
    specs: [
      {
        label: 'マルチプラットフォーム対応スラッグ生成',
        value: 'GitHub (GFM)・GitLab・Obsidian [[#見出し]] 方式に対応し、日本語見出しや重複時の -1/-2 連番も正確に処理',
      },
      {
        label: 'コードブロック除外＆マーカー自動挿入',
        value: '``` や ~~~ 内の # を誤認識せず、H1–H6 階層絞り込み、<details> 折りたたみ、<!-- toc --> 箇所の自動置換が可能',
      },
      {
        label: '見出し階層・リンク切れ・Alt 監査',
        value: '複数 H1・見出し飛び級・重複見出し・無効な内部 #アンカー・画像 alt 未設定を行番号付きでレポート',
      },
      {
        label: '対話型アウトライン＆スラッグコピー',
        value: '見出しツリーと生成済み #slug を一覧表示し、任意のアンカーリンクをワンクリックでコピー可能',
      },
    ],
  },
}

export default guide
