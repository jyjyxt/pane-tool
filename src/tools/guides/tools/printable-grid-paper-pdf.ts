import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate crisp, print-ready vector PDF and SVG stationery sheets locally — choose from Dot Grid, Square Graph, Ruled Lined, Cornell Notes, 5-Line Music Staff, 30° Isometric Grid, and Mizige/Tianzige calligraphy paper in A4, A5, B5, or US Letter.',
    specs: [
      {
        label: '7 Printable Stationery Templates',
        value: 'Dot Grid, Graph Paper (5-cell major lines), Lined, Cornell Notes, Music Staff, 30° Isometric, and Chinese Mizige/Tianzige',
      },
      {
        label: 'True Vector PDF & SVG Output',
        value: 'Drawn directly in millimeter-accurate PDF vector coordinates via pdf-lib for razor-sharp printing at any DPI',
      },
      {
        label: 'Custom Paper, Pitch & Ink Controls',
        value: 'Configure A4/A5/B5/Letter, portrait or landscape, grid spacing, margins, ink color presets, opacity, and 1–20 pages',
      },
      {
        label: 'Live Millimeter Preview & Print',
        value: 'Inspect exact sheet proportions before exporting PDF/SVG or printing directly from your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地矢量打印纸 PDF / SVG 生成器：内置点阵纸（手账）、方格纸、横线纸、康奈尔笔记、五线谱、30° 等轴测草图纸与米字格/田字格 7 套模板，支持 A4/A5/B5/Letter、横竖排、间距、边距、配色、透明度与多页批量导出。',
    specs: [
      {
        label: '7 种常用学习与设计打印模板',
        value: '覆盖点阵纸、方格纸（5 格加粗）、横线笔记本、康奈尔笔记、五线谱、等轴测 30° 网格及书法米字格/田字格',
      },
      {
        label: '高精度毫米级矢量 PDF 输出',
        value: '基于 pdf-lib 直接绘制矢量路径与圆点，任意 DPI 打印机输出均清晰锐利无锯齿',
      },
      {
        label: '纸张、间距与配色全自定义',
        value: '支持 A4/A5/B5/US Letter、横竖方向、网格间距、页边距、墨水配色透明度及 1–20 页合并导出',
      },
      {
        label: '实时预览与一键直接打印',
        value: '实时呈现精确毫米比例 SVG 预览，支持下载 PDF、SVG 或直接唤起系统打印',
      },
    ],
  },
  ja: {
    summary:
      'ドット方眼・方眼紙・横罫・コーネル式ノート・五線譜・30°アイソメトリック・米字格/田字格の7種テンプレートを正確なミリ単位のベクター PDF / SVG としてブラウザ内で即時生成できる印刷用紙メーカーです。',
    specs: [
      {
        label: '7種の実用テンプレート搭載',
        value: 'ドット方眼、方眼紙（5マス強調）、横罫、コーネルノート、五線譜、等角投影グリッド、漢字練字マス',
      },
      {
        label: '高精細ベクター PDF / SVG 出力',
        value: 'pdf-lib による完全ベクター描画で、家庭用・業務用プリンターでも滲みなく鮮明に印刷可能',
      },
      {
        label: '用紙・間隔・濃度の自由調整',
        value: 'A4 / A5 / B5 / Letter、縦横向き、マス間隔、余白、インク色・不透明度、1〜20ページ出力に対応',
      },
      {
        label: 'リアルタイムプレビュー＆直接印刷',
        value: '正確な比率の SVG プレビューを確認後、PDF・SVG 保存またはそのままブラウザ印刷が可能',
      },
    ],
  },
}

export default guide
