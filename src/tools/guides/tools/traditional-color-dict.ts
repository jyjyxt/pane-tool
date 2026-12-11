import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Curated offline atlas of 88 authentic Chinese Traditional Colors and Japanese Wasoku colors with instant search by name, pinyin, romaji, or hue family, live HEX/RGB/HSL/OKLCH/CMYK conversions, WCAG contrast ratios, and CSS variable palette export.',
    specs: [
      {
        label: '88 Curated Heritage Swatches',
        value: '44 Chinese traditional colors (Tianqing, Cinnabar, Moonlight) and 44 Japanese Wasoku colors (Sakura, Asagi, Ruri)',
      },
      {
        label: 'Multi-Space Color Conversion',
        value: 'One-click copy in HEX, RGB, HSL, modern perceptual OKLCH, and print-ready CMYK formats',
      },
      {
        label: 'Hue Filter & Instant Search',
        value: 'Filter by tradition or 8 hue families and search across CJK names, pinyin/romaji readings, English glosses, or HEX',
      },
      {
        label: 'Palette Collector & CSS Export',
        value: 'Pin up to 8 colors into a custom swatch bar with white/black WCAG contrast checks and export `:root` CSS variables',
      },
    ],
  },
  'zh-CN': {
    summary:
      '收录 88 种精选中国传统色（天青、朱砂、黛蓝、月白等）与日本和色（桜色、浅葱、瑠璃、萌黄等）的离线色卡辞典。支持色名/拼音/罗马音与色系筛选、HEX/RGB/HSL/OKLCH/CMYK 一键复制、对比度检视及自定义 CSS 变量配色板导出。',
    specs: [
      {
        label: '88 种中日经典传统色卡',
        value: '涵盖 44 种中国传统色与 44 种日本和色，附带完整中文/和文色名、拼音/罗马音读法及英文释义',
      },
      {
        label: '全色彩空间即时换算',
        value: '选中色卡自动换算并一键复制 HEX、RGB、HSL、现代感知色彩 OKLCH 与印刷 CMYK 参数',
      },
      {
        label: '色系与多语种快速检索',
        value: '按传统体系（中/和）与红橙黄绿青蓝紫墨 8 大色系筛选，支持关键字实时模糊搜索',
      },
      {
        label: '配色板收藏与 CSS 导出',
        value: '支持收藏最多 8 种传统色组合预览，自动显示白底/黑底 WCAG 对比度并生成 `:root` CSS 变量代码',
      },
    ],
  },
  ja: {
    summary:
      '日本の伝統色（和色）44色と中国伝統色44色の計88色を収録したオフライン色見本辞典。色名・読み・色相での検索に加え、HEX / RGB / HSL / OKLCH / CMYK 変換、WCAG コントラスト比確認、CSS 変数パレット出力に対応します。',
    specs: [
      {
        label: '和色・中国伝統色 88色収録',
        value: '桜色・浅葱・瑠璃・萌黄などの和色44色と、天青・朱砂・月白などの中国伝統色44色を一覧閲覧',
      },
      {
        label: 'マルチ色空間ワンクリックコピー',
        value: 'HEX・RGB・HSL・最新 OKLCH・印刷用 CMYK の各表記をリアルタイム算出して即コピー',
      },
      {
        label: '色相フィルター＆多言語検索',
        value: '8系統の色相ボタンと、漢字名・読み・英語名・HEX コードによるインクリメンタル検索に対応',
      },
      {
        label: 'パレット作成＆CSS変数書き出し',
        value: '最大8色をパレットに保存して配色確認し、そのまま使える `:root` CSS カスタムプロパティを出力',
      },
    ],
  },
}

export default guide
