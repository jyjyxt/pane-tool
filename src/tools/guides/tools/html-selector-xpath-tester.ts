import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Paste any HTML snippet to live-test CSS Selectors and XPath 1.0 expressions using the browser native DOMParser and XPath engine, inspect matched element attributes, and bulk-export extracted values as lines, JSON, or CSV.',
    specs: [
      {
        label: 'Dual CSS Selector & XPath 1.0 Modes',
        value: 'Switch seamlessly between querySelectorAll CSS selectors and full XPath 1.0 expressions including scalar functions like count()',
      },
      {
        label: 'Flexible Field Extraction',
        value: 'Extract textContent, innerHTML, outerHTML, or any custom attribute (href, src, data-*) across all matched elements',
      },
      {
        label: 'Structured Match Inspector & Export',
        value: 'Inspect tag, ID, classes, and attributes per matched node, then copy bulk results as plain lines, JSON array, or CSV',
      },
      {
        label: 'Built-In Samples & Cheat Sheet',
        value: 'Includes e-commerce card, article link feed, and pricing table fixtures plus one-click selector examples',
      },
    ],
  },
  'zh-CN': {
    summary:
      'HTML CSS 选择器与 XPath 1.0 实时测试工具。调用浏览器原生 DOMParser 与 XPath 引擎即时高亮匹配节点与属性，支持提取纯文本、HTML 或任意属性值并一键导出为逐行文本、JSON 数组或 CSV。',
    specs: [
      {
        label: 'CSS 选择器 / XPath 1.0 双引擎',
        value: '同时支持标准 CSS 选择器与完整 XPath 1.0 表达式（含属性提取 /@href 及 count() 等标量函数）',
      },
      {
        label: '按需提取节点内容与属性',
        value: '一键切换提取 textContent、innerHTML、outerHTML 或任意指定属性（href/src/data-*），适合爬虫与测试调试',
      },
      {
        label: '批量导出与明细检查',
        value: '逐条展示命中节点的标签名、ID、类名与全部属性，并将全部提取结果即时格式化为纯文本、JSON 或 CSV 复制',
      },
      {
        label: '内置样例与常用速查',
        value: '预置商品卡片、文章列表、数据表格三组 HTML 场景与高频表达式速查卡片，点击即可试跑',
      },
    ],
  },
  ja: {
    summary:
      'HTML スニペットに対してブラウザ標準エンジンで CSS セレクタと XPath 1.0 式をリアルタイム検証できるテスターです。一致要素の属性確認やテキスト・属性値の一括抽出（改行／JSON／CSV）に対応します。',
    specs: [
      {
        label: 'CSS セレクタ & XPath 1.0 両対応',
        value: 'querySelectorAll と XPath 1.0（属性ノード抽出や count() などのスカラー関数含む）をワンクリック切替',
      },
      {
        label: '柔軟な抽出モード',
        value: '一致要素から textContent・innerHTML・outerHTML・任意属性（href / src / data-*）を自在に抽出',
      },
      {
        label: '一括コピー＆ノード詳細',
        value: 'タグ名・ID・クラス・属性一覧を確認でき、抽出した値を行テキスト・JSON 配列・CSV 形式でまとめてコピー可能',
      },
      {
        label: '実用サンプル＆チートシート',
        value: 'EC 商品カード・記事一覧・料金表のサンプル HTML とよく使う構文チートシートを内蔵',
      },
    ],
  },
}

export default guide
