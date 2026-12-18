import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn spreadsheet rows or pasted CSV/TSV tables into crisp, publication-ready charts completely offline in your browser. Switch seamlessly across 6 chart types—Vertical Bar, Stacked Bar, Horizontal Bar, Line/Smooth Area, Pie/Donut, and Radar/Spider—customize typography, curated palettes, and aspect ratios, inspect exact figures via live hover tooltips and summary stats, then export clean standalone SVG or high-DPI 2× PNG.',
    specs: [
      {
        label: '6 Chart Types & Smart Layouts',
        value: 'Render grouped Vertical Bars, multi-series Stacked Bars, Horizontal Bars, smooth monotone cubic Line/Area plots, configurable Pie/Donut rings (0–75% inner hole with callout labels), and multi-series Radar/Spider polygons with negative-value and zero-baseline handling',
      },
      {
        label: 'Synced Spreadsheet & CSV / TSV Studio',
        value: 'Edit labels, series headers, and numeric cells inline, add or remove rows/series, transpose rows and columns, sort ascending or descending, or bulk-paste directly from Excel and Google Sheets with automatic Tab/Comma/Semicolon detection plus 4 built-in presets',
      },
      {
        label: '6 Curated Palettes & Surface Modes',
        value: 'Pair Vibrant Editorial, Ocean Breeze, Warm Sunset, Forest Botanical, Monochrome Ink, or colorblind-safe Okabe-Ito palettes with Transparent, Light Paper, or Dark Obsidian canvases, custom unit prefixes/suffixes, legend placement, and 16:9 / 4:3 / 1:1 aspect ratios',
      },
      {
        label: 'Crisp Local Vector & Retina Exports',
        value: 'Download self-contained SVG with embedded font fallbacks, copy SVG markup directly to the clipboard, rasterize 2× high-DPI PNGs via offscreen HTML5 Canvas, or export cleaned UTF-8 CSV data with zero server uploads',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的快捷图表制作工坊，无需上传数据即可将表格或粘贴的 CSV/TSV 转为清晰可发布的矢量图表。一键切换纵向柱状图、堆叠柱状图、横向条形图、平滑折线/面积图、饼图/环形图与雷达蛛网图 6 种图表，自由搭配 6 套精选配色与多种画布背景，实时悬停查看数值占比与汇总统计，本地导出独立 SVG、2× 高清 PNG 或 CSV。',
    specs: [
      {
        label: '6 种图表类型与自适应几何排版',
        value: '支持分组纵向柱状图、多系列堆叠柱状图、横向条形图、单调平滑贝塞尔折线/面积图、可调内径（0–75%）饼图/环形图及多系列雷达蛛网图，完整兼容负数与零基准线',
      },
      {
        label: '双向同步表格与 CSV / TSV 批量粘贴',
        value: '支持单元格内联编辑、增删行列、行列转置与升降序排列；可直接从 Excel 或在线表格复制粘贴并自动识别制表符、逗号与分号，另附 4 套真实业务示例一键载入',
      },
      {
        label: '6 套专业配色与多模式画布定制',
        value: '内置编辑部活力、海洋清风、暖调日落、森系植物、单色墨韵与色盲友好 Okabe-Ito 配色，搭配透明底/纸张浅色/曜石深色背景、单位前后缀、图例位置及 16:9、4:3、1:1 画幅比例',
      },
      {
        label: '本地高清矢量与位图导出',
        value: '支持一键下载含内嵌字体的独立 SVG、复制 SVG 源码、通过离屏 Canvas 栅格化导出 2× 高清 PNG，以及导出标准 UTF-8 CSV 数据文件',
      },
    ],
  },
  ja: {
    summary:
      'スプレッドシート編集や Excel / Google スプレッドシートからの CSV・TSV 貼り付けだけで、そのまま資料に使える高品質なチャートをブラウザ内だけで作成できます。縦棒・積み上げ棒・横棒・折れ線/エリア・円/ドーナツ・レーダーの6種類を自在に切り替え、配色・単位・比率・ホバー詳細を確認しながら、独立 SVG や 2× 高解像度 PNG を完全ローカルで書き出せます。',
    specs: [
      {
        label: '6種類のチャート＆堅牢なスケール計算',
        value: 'グループ縦棒、積み上げ棒、横棒、単調補間の滑らか折れ線/エリア、内径比率（0〜75%）調整対応の円/ドーナツ、複数系列のレーダーチャートに対応し、負の値やゼロ基準線も正確に描画',
      },
      {
        label: '同期スプレッドシート＆CSV / TSV 一括貼付',
        value: '行・系列の追加削除、インライン編集、行列入替、昇順/降順ソートに対応。タブ・カンマ・セミコロン自動判別の一括貼り付けと、すぐ試せる4種の実践プリセットを内蔵',
      },
      {
        label: '6種の厳選パレット＆柔軟なスタイル設定',
        value: 'エディトリアル、オーシャン、ウォームサンセット、フォレスト、モノクローム、色覚配慮の Okabe-Ito パレットに加え、透過/ライト/ダーク背景、単位前後綴り、凡例位置、16:9・4:3・1:1 比率を設定可能',
      },
      {
        label: 'ローカル完結の SVG / 2× PNG / CSV 書き出し',
        value: 'フォントフォールバック埋め込み済みのスタンドアロン SVG 保存・クリップボードコピー、オフスクリーン Canvas による 2× 高解像度 PNG 生成、UTF-8 CSV 出力に対応',
      },
    ],
  },
}

export default guide
