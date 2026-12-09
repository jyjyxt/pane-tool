import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual CSS Grid layout and named grid-area builder. Configure custom column/row tracks and gaps, merge cells interactively into named areas, and export clean Pure CSS, Tailwind CSS, or HTML snippets.',
    specs: [
      {
        label: 'Interactive Cell Merging',
        value: 'Click any two cells to merge into named grid-template-areas with automatic collision prevention',
      },
      {
        label: 'Custom Track Sizing',
        value: 'Edit individual column and row tracks using fr, px, %, auto, or minmax() expressions plus independent row/column gaps',
      },
      {
        label: 'Production Presets',
        value: 'Start quickly from Bento Dashboard, Holy Grail App, Editorial Magazine, or Admin Sidebar templates',
      },
      {
        label: 'Multi-Format Export',
        value: 'Copy ready-to-use Pure CSS (grid-template-areas), Tailwind CSS utility classes, or complete HTML + CSS',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 CSS Grid 网格布局与命名区域生成器。自由调整行列轨道尺寸与间距，点击单元格即可合并命名区域（grid-template-areas），一键导出原生 CSS、Tailwind CSS 与完整 HTML 片段。',
    specs: [
      {
        label: '可视化框选合并区域',
        value: '在画布上先后点击起止单元格即可合并生成命名 grid-area，自动检测重叠并支持重命名',
      },
      {
        label: '灵活行列轨道与间距',
        value: '支持最多 8 列 6 行，自由填写 fr、px、auto、minmax() 轨道语法及独立行列 gap',
      },
      {
        label: '常用版式一键套用',
        value: '内置 Bento 仪表盘、经典圣杯布局、杂志专题与后台侧栏卡片 4 套常用模板',
      },
      {
        label: '多格式代码即拷即用',
        value: '实时同步输出原生 CSS、Tailwind CSS 栅格类名与独立 HTML + CSS 演示代码',
      },
    ],
  },
  ja: {
    summary:
      'CSS Grid レイアウトと名前付きエリアを視覚的に設計できるビルダー。列・行トラックとギャップを調整し、セル結合で grid-template-areas を生成。Pure CSS / Tailwind CSS / HTML を即座に書き出せます。',
    specs: [
      {
        label: 'セル結合でエリア作成',
        value: 'グリッド上の2セルをクリックするだけで重複チェック付きの名前付き grid-area を生成',
      },
      {
        label: '柔軟なトラック編集',
        value: 'fr / px / auto / minmax() による列・行サイズ指定と行・列ギャップの個別調整に対応',
      },
      {
        label: '定番テンプレート収録',
        value: 'Bento ダッシュボード・ホーリー・グレイル・マガジン・管理画面レイアウトをワンクリック適用',
      },
      {
        label: '3 形式のコード出力',
        value: 'Pure CSS（grid-template-areas）、Tailwind CSS クラス、HTML + CSS をタブ切替でコピー',
      },
    ],
  },
}

export default guide
