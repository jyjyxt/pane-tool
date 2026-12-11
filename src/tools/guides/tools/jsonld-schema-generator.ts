import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build valid Schema.org JSON-LD structured data for Articles, FAQs, Products, Software Apps, Breadcrumbs, Organizations, and How-To guides with real-time field validation and SERP rich snippet preview.',
    specs: [
      {
        label: '7 High-Impact Schema Templates',
        value: 'Covers Article/BlogPosting, FAQPage, Product (Offer + AggregateRating), SoftwareApplication, BreadcrumbList, Organization, and HowTo',
      },
      {
        label: 'Real-Time Validation Audit',
        value: 'Flags missing recommended properties, malformed http(s) URLs, invalid ISO 8601 dates, headline length limits, and out-of-range ratings',
      },
      {
        label: 'Dynamic List Editors',
        value: 'Easily add, edit, or remove FAQ Q&A items, breadcrumb levels, and How-To instruction steps with automatic position numbering',
      },
      {
        label: 'Ready-to-Embed Output',
        value: 'Toggle <script type="application/ld+json"> wrapping and minification, preview the search snippet, and copy or download .jsonld',
      },
    ],
  },
  'zh-CN': {
    summary:
      'Schema.org JSON-LD 结构化数据可视化生成器。覆盖文章、FAQ 问答、商品评分、软件应用、面包屑、组织信息与教程步骤七大 SEO 模板，内置实时字段合规体检与搜索富结果预览。',
    specs: [
      {
        label: '7 大核心 SEO 结构化模板',
        value: '支持 Article/BlogPosting、FAQPage、Product（含价格与星级）、SoftwareApplication、BreadcrumbList、Organization 与 HowTo',
      },
      {
        label: '实时字段合规校验',
        value: '自动提示缺失必填项、非标准 http(s) URL、ISO 8601 日期格式错误、标题超长与评分越界问题',
      },
      {
        label: '动态列表可视化编辑',
        value: '自由增删 FAQ 问答条目、面包屑导航层级与教程步骤，自动维护 position 序号与嵌套结构',
      },
      {
        label: '开箱即用的嵌入代码',
        value: '一键切换 <script type="application/ld+json"> 包裹与单行压缩格式，支持复制或下载 .jsonld 文件',
      },
    ],
  },
  ja: {
    summary:
      'Article・FAQPage・Product・SoftwareApplication・BreadcrumbList・Organization・HowTo の Schema.org JSON-LD 構造化データをフォーム入力で簡単に作成・検証できる SEO 支援ツールです。',
    specs: [
      {
        label: '主要 7 タイプのテンプレート',
        value: '記事・FAQ・商品（価格/評価）・ソフトウェア・パンくず・組織・ハウツーの主要リッチリザルト形式を網羅',
      },
      {
        label: 'リアルタイム構文・必須項目チェック',
        value: 'URL 形式・ISO 8601 日付・見出し文字数・評価スコア範囲・必須項目の抜け漏れを即時警告',
      },
      {
        label: '動的リストエディタ',
        value: 'FAQ の Q&A、パンくず階層、HowTo 手順を自由に追加・削除でき、position 番号を自動採番',
      },
      {
        label: '即導入できる出力オプション',
        value: '<script type="application/ld+json"> タグ付与や minify を切り替え、検索プレビュー確認後に即コピー／保存可能',
      },
    ],
  },
}

export default guide
