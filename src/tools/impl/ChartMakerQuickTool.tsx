import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BarChart3,
  BarChartHorizontal,
  Check,
  Download,
  FileCode2,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Palette,
  PieChart,
  Plus,
  Radar,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ChartType =
  | 'bar'
  | 'stacked-bar'
  | 'horizontal-bar'
  | 'line'
  | 'pie'
  | 'radar'

type PaletteId =
  | 'editorial'
  | 'ocean'
  | 'sunset'
  | 'forest'
  | 'mono'
  | 'okabe-ito'

type BackgroundMode = 'transparent' | 'light' | 'dark'
type LegendPosition = 'top' | 'bottom' | 'hidden'
type AspectRatioId = '16:9' | '4:3' | '1:1'
type DataInputTab = 'table' | 'csv'
type PresetId = 'revenue' | 'mau' | 'skills' | 'market'

interface DataRow {
  id: string
  label: string
  values: string[]
}

interface ChartTableData {
  series: string[]
  rows: DataRow[]
}

interface ChartConfig {
  chartType: ChartType
  title: string
  subtitle: string
  xAxisLabel: string
  yAxisLabel: string
  unitPrefix: string
  unitSuffix: string
  paletteId: PaletteId
  bgMode: BackgroundMode
  showGridlines: boolean
  showValueLabels: boolean
  legendPosition: LegendPosition
  aspectRatio: AspectRatioId
  smoothLine: boolean
  areaFill: boolean
  showDots: boolean
  donutHoleRatio: number
  pieSeriesIndex: number
  radarFill: boolean
}

interface PaletteDefinition {
  id: PaletteId
  colors: string[]
  darkColors?: string[]
}

interface SurfaceTheme {
  bgFill: string | null
  bgStroke: string | null
  titleColor: string
  subtitleColor: string
  axisColor: string
  gridColor: string
  tickColor: string
  labelColor: string
  valueLabelColor: string
  zeroLineColor: string
  sliceStroke: string
}

interface HoverInfo {
  id: string
  x: number
  y: number
  color: string
  seriesName: string
  rowLabel: string
  value: number
  pct: number | null
  pctContext: 'pie' | 'row' | 'series'
}

interface LegendItem {
  label: string
  color: string
}

interface TickItem {
  value: number
  label: string
  pos: number
}

interface BarGeometry {
  id: string
  x: number
  y: number
  w: number
  h: number
  rx: number
  color: string
  seriesIdx: number
  rowIdx: number
  seriesName: string
  rowLabel: string
  value: number
  pct: number | null
  pctContext: 'row' | 'series'
  valueLabelX: number
  valueLabelY: number
  valueLabelAnchor: 'start' | 'middle' | 'end'
  valueLabelText: string
  tooltipX: number
  tooltipY: number
}

interface StackedSegmentGeometry {
  id: string
  x: number
  y: number
  w: number
  h: number
  color: string
  seriesIdx: number
  rowIdx: number
  seriesName: string
  rowLabel: string
  value: number
  pct: number | null
  pctContext: 'row' | 'series'
  centerX: number
  centerY: number
  insideLabel: string | null
  tooltipX: number
  tooltipY: number
}

interface StackTotalLabel {
  x: number
  y: number
  text: string
}

interface LinePointGeometry {
  id: string
  x: number
  y: number
  rowIdx: number
  rowLabel: string
  seriesIdx: number
  seriesName: string
  color: string
  value: number
  pct: number | null
  pctContext: 'row' | 'series'
  valueLabelY: number
  valueLabelText: string
}

interface LineSeriesGeometry {
  seriesIdx: number
  seriesName: string
  color: string
  strokePath: string
  areaPath: string | null
  points: LinePointGeometry[]
}

interface PieSliceGeometry {
  id: string
  rowIdx: number
  rowLabel: string
  color: string
  value: number
  pct: number
  path: string
  isFullCircle: boolean
  labelX: number
  labelY: number
  labelAnchor: 'start' | 'end' | 'middle'
  calloutPoints: string | null
  showCallout: boolean
  calloutText: string
  insideX: number
  insideY: number
  showInsidePct: boolean
  tooltipX: number
  tooltipY: number
}

interface RadarAxisGeometry {
  rowIdx: number
  label: string
  x2: number
  y2: number
  labelX: number
  labelY: number
  anchor: 'start' | 'middle' | 'end'
  baseline: 'auto' | 'middle' | 'hanging'
}

interface RadarVertexGeometry {
  id: string
  x: number
  y: number
  rowIdx: number
  rowLabel: string
  seriesIdx: number
  seriesName: string
  color: string
  value: number
  pct: number | null
  pctContext: 'row' | 'series'
  valueLabelText: string
}

interface RadarPolygonGeometry {
  seriesIdx: number
  seriesName: string
  color: string
  pointsAttr: string
  vertices: RadarVertexGeometry[]
}

type ChartBodyScene =
  | { kind: 'empty'; message: string }
  | {
      kind: 'vertical-bar'
      plot: { x: number; y: number; w: number; h: number }
      ticks: TickItem[]
      zeroY: number
      categories: Array<{ label: string; x: number }>
      bars: BarGeometry[]
    }
  | {
      kind: 'stacked-bar'
      plot: { x: number; y: number; w: number; h: number }
      ticks: TickItem[]
      zeroY: number
      categories: Array<{ label: string; x: number }>
      segments: StackedSegmentGeometry[]
      totals: StackTotalLabel[]
    }
  | {
      kind: 'horizontal-bar'
      plot: { x: number; y: number; w: number; h: number }
      ticks: TickItem[]
      zeroX: number
      categories: Array<{ label: string; y: number }>
      bars: BarGeometry[]
    }
  | {
      kind: 'line'
      plot: { x: number; y: number; w: number; h: number }
      ticks: TickItem[]
      zeroY: number
      categories: Array<{ label: string; x: number }>
      seriesLines: LineSeriesGeometry[]
      showDots: boolean
      areaFill: boolean
    }
  | {
      kind: 'pie'
      cx: number
      cy: number
      outerR: number
      innerR: number
      total: number
      totalFormatted: string
      totalLabel: string
      hasNegatives: boolean
      activeSeriesName: string
      slices: PieSliceGeometry[]
    }
  | {
      kind: 'radar'
      cx: number
      cy: number
      radius: number
      ringPolygons: string[]
      ringLabels: Array<{ x: number; y: number; text: string }>
      axes: RadarAxisGeometry[]
      polygons: RadarPolygonGeometry[]
      radarFill: boolean
      showDots: boolean
      fewAxesWarning: boolean
    }

interface ChartScene {
  width: number
  height: number
  surface: SurfaceTheme
  title: string
  subtitle: string
  titleY: number
  subtitleY: number
  xAxisLabel: string
  yAxisLabel: string
  showGridlines: boolean
  showValueLabels: boolean
  legendPosition: LegendPosition
  legendItems: LegendItem[]
  legendY: number
  body: ChartBodyScene
}

const ASPECT_DIMENSIONS: Record<AspectRatioId, { width: number; height: number }> = {
  '16:9': { width: 960, height: 540 },
  '4:3': { width: 880, height: 660 },
  '1:1': { width: 760, height: 760 },
}

const PALETTES: readonly PaletteDefinition[] = [
  {
    id: 'editorial',
    colors: ['#2563EB', '#E11D48', '#D97706', '#059669', '#7C3AED', '#0891B2', '#EA580C', '#4F46E5'],
  },
  {
    id: 'ocean',
    colors: ['#0284C7', '#0D9488', '#38BDF8', '#1D4ED8', '#14B8A6', '#0369A1', '#6366F1', '#06B6D4'],
  },
  {
    id: 'sunset',
    colors: ['#EA580C', '#E11D48', '#F59E0B', '#BE123C', '#FB923C', '#9333EA', '#D97706', '#EC4899'],
  },
  {
    id: 'forest',
    colors: ['#15803D', '#65A30D', '#0D9488', '#CA8A04', '#166534', '#4D7C0F', '#047857', '#A16207'],
  },
  {
    id: 'mono',
    colors: ['#18181B', '#52525B', '#71717A', '#A1A1AA', '#27272A', '#3F3F46', '#D4D4D8', '#09090B'],
    darkColors: ['#FAFAFA', '#D4D4D8', '#A1A1AA', '#71717A', '#E4E4E7', '#B4B4BC', '#52525B', '#F4F4F5'],
  },
  {
    id: 'okabe-ito',
    colors: ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#666666'],
  },
] as const

const SURFACE_THEMES: Record<BackgroundMode, SurfaceTheme> = {
  light: {
    bgFill: '#FAF8F4',
    bgStroke: '#E7E5E4',
    titleColor: '#18181B',
    subtitleColor: '#57534E',
    axisColor: '#A8A29E',
    gridColor: '#E7E5E4',
    tickColor: '#57534E',
    labelColor: '#292524',
    valueLabelColor: '#18181B',
    zeroLineColor: '#78716C',
    sliceStroke: '#FAF8F4',
  },
  dark: {
    bgFill: '#111318',
    bgStroke: '#272A34',
    titleColor: '#F4F4F5',
    subtitleColor: '#A1A1AA',
    axisColor: '#52525B',
    gridColor: '#272A34',
    tickColor: '#A1A1AA',
    labelColor: '#E4E4E7',
    valueLabelColor: '#F4F4F5',
    zeroLineColor: '#71717A',
    sliceStroke: '#111318',
  },
  transparent: {
    bgFill: null,
    bgStroke: null,
    titleColor: '#18181B',
    subtitleColor: '#52525B',
    axisColor: '#9CA3AF',
    gridColor: 'rgba(113, 113, 122, 0.24)',
    tickColor: '#52525B',
    labelColor: '#27272A',
    valueLabelColor: '#18181B',
    zeroLineColor: '#71717A',
    sliceStroke: '#FFFFFF',
  },
}

const SVG_FONT_STYLE = [
  '.pt-c-title{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans","Noto Sans CJK SC","Noto Sans JP",sans-serif;font-weight:700}',
  '.pt-c-sub{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans","Noto Sans CJK SC","Noto Sans JP",sans-serif;font-weight:400}',
  '.pt-c-label{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans","Noto Sans CJK SC","Noto Sans JP",sans-serif;font-weight:500}',
  '.pt-c-num{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;font-weight:600}',
].join('')

interface LocalizedCopy {
  presetsLabel: string
  presets: Record<PresetId, { name: string; tag: string }>
  chartTypesLabel: string
  chartTypes: Record<ChartType, string>
  previewTitle: string
  previewEyebrow: string
  aspectLabel: string
  exportSvg: string
  exportPng: string
  copySvg: string
  exportCsv: string
  pngSaved: string
  svgSaved: string
  csvSaved: string
  pngError: string
  lineOptions: {
    smooth: string
    area: string
    dots: string
  }
  pieOptions: {
    holeRatio: string
    pieMode: string
    donutMode: string
    activeSeries: string
    negativeNote: string
  }
  radarOptions: {
    fill: string
    dots: string
    fewAxesNote: string
  }
  statsEyebrow: string
  statsTitle: string
  statsScopeAll: string
  statTotal: string
  statAverage: string
  statMin: string
  statMax: string
  statPointsSub: (count: number, seriesCount: number) => string
  dataTitle: string
  dataEyebrow: string
  tabTable: string
  tabCsv: string
  addRow: string
  addSeries: string
  transpose: string
  sortAsc: string
  sortDesc: string
  categoryCol: string
  seriesPrefix: string
  rowPrefix: string
  removeRowTitle: string
  removeSeriesTitle: string
  csvHint: string
  csvPlaceholder: string
  csvApply: string
  csvReset: string
  csvApplied: string
  csvEmptyError: string
  csvDetected: (delim: string, rows: number, series: number) => string
  delimTab: string
  delimComma: string
  delimSemicolon: string
  designTitle: string
  designEyebrow: string
  fieldChartTitle: string
  fieldSubtitle: string
  fieldXAxis: string
  fieldYAxis: string
  fieldPrefix: string
  fieldSuffix: string
  fieldPalette: string
  fieldBackground: string
  fieldLegend: string
  toggleGridlines: string
  toggleValueLabels: string
  axisUnusedHint: string
  palettes: Record<PaletteId, string>
  backgrounds: Record<BackgroundMode, string>
  legends: Record<LegendPosition, string>
  tooltipSharePie: string
  tooltipShareRow: string
  tooltipShareSeries: string
  emptyChartMessage: string
  emptyPieMessage: string
  donutCenterTotal: string
  placeholderTitle: string
  placeholderSubtitle: string
  placeholderXAxis: string
  placeholderYAxis: string
}

const COPY: Record<LocaleId, LocalizedCopy> = {
  en: {
    presetsLabel: 'Quick Presets',
    presets: {
      revenue: { name: 'Quarterly Revenue vs Costs', tag: 'Bar' },
      mau: { name: 'Monthly Active Users', tag: 'Area' },
      skills: { name: 'Team Skill Matrix', tag: 'Radar' },
      market: { name: 'Market Share Breakdown', tag: 'Donut' },
    },
    chartTypesLabel: 'Chart Type',
    chartTypes: {
      bar: 'Vertical Bar',
      'stacked-bar': 'Stacked Bar',
      'horizontal-bar': 'Horizontal Bar',
      line: 'Line / Area',
      pie: 'Pie / Donut',
      radar: 'Radar / Spider',
    },
    previewTitle: 'Live Chart Preview',
    previewEyebrow: 'Vector Canvas · Interactive Hover',
    aspectLabel: 'Ratio',
    exportSvg: 'SVG',
    exportPng: '2× PNG',
    copySvg: 'Copy SVG',
    exportCsv: 'Export CSV',
    pngSaved: '2× PNG downloaded',
    svgSaved: 'SVG downloaded',
    csvSaved: 'CSV downloaded',
    pngError: 'Could not rasterize PNG in this browser',
    lineOptions: {
      smooth: 'Smooth Curve',
      area: 'Area Fill',
      dots: 'Data Dots',
    },
    pieOptions: {
      holeRatio: 'Inner Hole',
      pieMode: 'Pie',
      donutMode: 'Donut',
      activeSeries: 'Slice Series',
      negativeNote: 'Negative values are clamped to 0 in Pie/Donut view.',
    },
    radarOptions: {
      fill: 'Polygon Fill',
      dots: 'Vertex Dots',
      fewAxesNote: 'Add at least 3 rows for a closed spider polygon.',
    },
    statsEyebrow: 'Active Series Summary',
    statsTitle: 'Statistics',
    statsScopeAll: 'All Series',
    statTotal: 'Total',
    statAverage: 'Average',
    statMin: 'Minimum',
    statMax: 'Maximum',
    statPointsSub: (count, seriesCount) => `${count} values · ${seriesCount} series`,
    dataTitle: 'Data Studio',
    dataEyebrow: 'Synced Spreadsheet & CSV / TSV',
    tabTable: 'Spreadsheet Table',
    tabCsv: 'CSV / TSV Paste',
    addRow: 'Row',
    addSeries: 'Series',
    transpose: 'Transpose',
    sortAsc: 'Sort ↑',
    sortDesc: 'Sort ↓',
    categoryCol: 'Category',
    seriesPrefix: 'Series',
    rowPrefix: 'Item',
    removeRowTitle: 'Remove row',
    removeSeriesTitle: 'Remove series',
    csvHint: 'Paste directly from Excel, Google Sheets, or CSV (auto-detects Tab, Comma, Semicolon).',
    csvPlaceholder: 'Category,Revenue,Costs\nQ1,142,98\nQ2,178,112',
    csvApply: 'Apply CSV',
    csvReset: 'Sync from Table',
    csvApplied: 'Data updated',
    csvEmptyError: 'Need at least a header row and 1 data row.',
    csvDetected: (delim, rows, series) => `${delim} · ${rows} rows × ${series} series`,
    delimTab: 'Tab (TSV)',
    delimComma: 'Comma (CSV)',
    delimSemicolon: 'Semicolon',
    designTitle: 'Style & Annotations',
    designEyebrow: 'Typography · Palette · Layout',
    fieldChartTitle: 'Chart Title',
    fieldSubtitle: 'Subtitle',
    fieldXAxis: 'X-Axis Label',
    fieldYAxis: 'Y-Axis Label',
    fieldPrefix: 'Unit Prefix',
    fieldSuffix: 'Unit Suffix',
    fieldPalette: 'Color Palette',
    fieldBackground: 'Canvas Background',
    fieldLegend: 'Legend Position',
    toggleGridlines: 'Show Gridlines',
    toggleValueLabels: 'Show Value Labels',
    axisUnusedHint: 'Cartesian axis labels apply to Bar and Line charts.',
    palettes: {
      editorial: 'Vibrant Editorial',
      ocean: 'Ocean Breeze',
      sunset: 'Warm Sunset',
      forest: 'Forest Botanical',
      mono: 'Monochrome Ink',
      'okabe-ito': 'Okabe-Ito Safe',
    },
    backgrounds: {
      transparent: 'Transparent',
      light: 'Light Paper',
      dark: 'Dark Obsidian',
    },
    legends: {
      top: 'Top',
      bottom: 'Bottom',
      hidden: 'Hidden',
    },
    tooltipSharePie: 'of total',
    tooltipShareRow: 'of row',
    tooltipShareSeries: 'of series',
    emptyChartMessage: 'Add at least one row and one series to render a chart.',
    emptyPieMessage: 'Pie/Donut charts require positive numeric values.',
    donutCenterTotal: 'TOTAL',
    placeholderTitle: 'e.g. Quarterly Revenue vs Costs',
    placeholderSubtitle: 'Optional context or date range',
    placeholderXAxis: 'e.g. Quarter',
    placeholderYAxis: 'e.g. USD (Thousands)',
  },
  'zh-CN': {
    presetsLabel: '内置示例',
    presets: {
      revenue: { name: '季度营收与成本', tag: '柱状' },
      mau: { name: '月活用户增长', tag: '面积' },
      skills: { name: '团队能力雷达', tag: '雷达' },
      market: { name: '市场份额分布', tag: '环形' },
    },
    chartTypesLabel: '图表类型',
    chartTypes: {
      bar: '纵向柱状图',
      'stacked-bar': '堆叠柱状图',
      'horizontal-bar': '横向条形图',
      line: '折线 / 面积图',
      pie: '饼图 / 环形图',
      radar: '雷达 / 蛛网图',
    },
    previewTitle: '实时图表预览',
    previewEyebrow: '矢量画布 · 悬停数据提示',
    aspectLabel: '比例',
    exportSvg: '下载 SVG',
    exportPng: '2× PNG',
    copySvg: '复制 SVG',
    exportCsv: '导出 CSV',
    pngSaved: '已下载 2× 高清 PNG',
    svgSaved: '已下载 SVG',
    csvSaved: '已导出 CSV',
    pngError: '当前浏览器无法栅格化导出 PNG',
    lineOptions: {
      smooth: '平滑贝塞尔曲线',
      area: '面积填充',
      dots: '数据圆点',
    },
    pieOptions: {
      holeRatio: '内环比例',
      pieMode: '实心饼图',
      donutMode: '环形图',
      activeSeries: '展示系列',
      negativeNote: '饼图/环形图会自动将负数按 0 处理。',
    },
    radarOptions: {
      fill: '多边形填充',
      dots: '顶点圆点',
      fewAxesNote: '建议至少保留 3 行维度以形成闭合蛛网。',
    },
    statsEyebrow: '当前数据汇总',
    statsTitle: '统计指标',
    statsScopeAll: '全部系列',
    statTotal: '总计',
    statAverage: '平均值',
    statMin: '最小值',
    statMax: '最大值',
    statPointsSub: (count, seriesCount) => `共 ${count} 个数值 · ${seriesCount} 个系列`,
    dataTitle: '数据工作台',
    dataEyebrow: '表格编辑与 CSV / TSV 双向同步',
    tabTable: '交互表格',
    tabCsv: 'CSV / TSV 粘贴',
    addRow: '加行',
    addSeries: '加系列',
    transpose: '行列转置',
    sortAsc: '升序 ↑',
    sortDesc: '降序 ↓',
    categoryCol: '类目',
    seriesPrefix: '系列',
    rowPrefix: '项目',
    removeRowTitle: '删除此行',
    removeSeriesTitle: '删除此系列',
    csvHint: '可直接从 Excel、飞书表格、Google Sheets 复制粘贴（自动识别制表符、逗号与分号）。',
    csvPlaceholder: '类目,营收,成本\nQ1,142,98\nQ2,178,112',
    csvApply: '应用到图表',
    csvReset: '从表格同步',
    csvApplied: '数据已更新',
    csvEmptyError: '至少需要 1 行表头和 1 行数据。',
    csvDetected: (delim, rows, series) => `${delim} · ${rows} 行 × ${series} 系列`,
    delimTab: '制表符 (TSV)',
    delimComma: '逗号 (CSV)',
    delimSemicolon: '分号',
    designTitle: '视觉与标注',
    designEyebrow: '标题 · 配色 · 画布布局',
    fieldChartTitle: '图表主标题',
    fieldSubtitle: '副标题',
    fieldXAxis: 'X 轴标题',
    fieldYAxis: 'Y 轴标题',
    fieldPrefix: '单位前缀',
    fieldSuffix: '单位后缀',
    fieldPalette: '内置配色方案',
    fieldBackground: '画布背景模式',
    fieldLegend: '图例位置',
    toggleGridlines: '显示网格线',
    toggleValueLabels: '显示数值标签',
    axisUnusedHint: 'X / Y 轴标题仅作用于柱状图、条形图与折线图。',
    palettes: {
      editorial: '编辑部活力',
      ocean: '海洋清风',
      sunset: '暖调日落',
      forest: '森系植物',
      mono: '单色墨韵',
      'okabe-ito': '色盲友好 Okabe-Ito',
    },
    backgrounds: {
      transparent: '透明底',
      light: '纸张浅色',
      dark: '曜石深色',
    },
    legends: {
      top: '顶部',
      bottom: '底部',
      hidden: '隐藏',
    },
    tooltipSharePie: '占总量',
    tooltipShareRow: '占同行',
    tooltipShareSeries: '占该系列',
    emptyChartMessage: '请至少保留 1 行类目和 1 个数据系列以生成图表。',
    emptyPieMessage: '饼图 / 环形图需要大于 0 的数值数据。',
    donutCenterTotal: '总计',
    placeholderTitle: '例如：季度营收与成本对比',
    placeholderSubtitle: '可选补充说明或统计时间范围',
    placeholderXAxis: '例如：季度',
    placeholderYAxis: '例如：金额（万元）',
  },
  ja: {
    presetsLabel: 'プリセット',
    presets: {
      revenue: { name: '四半期売上とコスト', tag: '棒グラフ' },
      mau: { name: '月間アクティブ推移', tag: 'エリア' },
      skills: { name: 'チームスキル比較', tag: 'レーダー' },
      market: { name: '市場シェア内訳', tag: 'ドーナツ' },
    },
    chartTypesLabel: 'チャート種類',
    chartTypes: {
      bar: '縦棒グラフ',
      'stacked-bar': '積み上げ棒',
      'horizontal-bar': '横棒グラフ',
      line: '折れ線 / エリア',
      pie: '円 / ドーナツ',
      radar: 'レーダー',
    },
    previewTitle: 'リアルタイムプレビュー',
    previewEyebrow: 'ベクター描画 · ホバー詳細表示',
    aspectLabel: '比率',
    exportSvg: 'SVG 保存',
    exportPng: '2× PNG',
    copySvg: 'SVG コピー',
    exportCsv: 'CSV 出力',
    pngSaved: '2× 高解像度 PNG を保存しました',
    svgSaved: 'SVG を保存しました',
    csvSaved: 'CSV を保存しました',
    pngError: 'このブラウザでは PNG 変換に失敗しました',
    lineOptions: {
      smooth: '滑らか曲線',
      area: 'エリア塗り',
      dots: 'データ点',
    },
    pieOptions: {
      holeRatio: '内径比率',
      pieMode: '円グラフ',
      donutMode: 'ドーナツ',
      activeSeries: '表示系列',
      negativeNote: '円・ドーナツグラフでは負の値は 0 として扱われます。',
    },
    radarOptions: {
      fill: '面を塗る',
      dots: '頂点ドット',
      fewAxesNote: '閉じた多角形を描くには 3 行以上を推奨します。',
    },
    statsEyebrow: 'アクティブ系列サマリー',
    statsTitle: '統計サマリー',
    statsScopeAll: '全系列',
    statTotal: '合計',
    statAverage: '平均',
    statMin: '最小',
    statMax: '最大',
    statPointsSub: (count, seriesCount) => `${count} 件の値 · ${seriesCount} 系列`,
    dataTitle: 'データエディタ',
    dataEyebrow: 'スプレッドシート & CSV / TSV 同期',
    tabTable: 'テーブル編集',
    tabCsv: 'CSV / TSV 貼付',
    addRow: '行を追加',
    addSeries: '系列追加',
    transpose: '行列入替',
    sortAsc: '昇順 ↑',
    sortDesc: '降順 ↓',
    categoryCol: 'カテゴリ',
    seriesPrefix: '系列',
    rowPrefix: '項目',
    removeRowTitle: '行を削除',
    removeSeriesTitle: '系列を削除',
    csvHint: 'Excel や Google スプレッドシートからそのまま貼り付け可能（タブ・カンマ・セミコロン自動判別）。',
    csvPlaceholder: 'カテゴリ,売上,コスト\nQ1,142,98\nQ2,178,112',
    csvApply: 'チャートに適用',
    csvReset: 'テーブルから復元',
    csvApplied: 'データを更新しました',
    csvEmptyError: 'ヘッダー行と 1 行以上のデータが必要です。',
    csvDetected: (delim, rows, series) => `${delim} · ${rows} 行 × ${series} 系列`,
    delimTab: 'タブ (TSV)',
    delimComma: 'カンマ (CSV)',
    delimSemicolon: 'セミコロン',
    designTitle: 'デザインとラベル',
    designEyebrow: 'タイトル · 配色 · レイアウト',
    fieldChartTitle: 'チャートタイトル',
    fieldSubtitle: 'サブタイトル',
    fieldXAxis: 'X 軸ラベル',
    fieldYAxis: 'Y 軸ラベル',
    fieldPrefix: '単位（前）',
    fieldSuffix: '単位（後）',
    fieldPalette: 'カラーパレット',
    fieldBackground: '背景モード',
    fieldLegend: '凡例の位置',
    toggleGridlines: 'グリッド線を表示',
    toggleValueLabels: 'データ値を表示',
    axisUnusedHint: 'X / Y 軸ラベルは棒グラフおよび折れ線グラフに適用されます。',
    palettes: {
      editorial: 'エディトリアル',
      ocean: 'オーシャン',
      sunset: 'ウォームサンセット',
      forest: 'フォレスト',
      mono: 'モノクローム',
      'okabe-ito': '色覚配慮 Okabe-Ito',
    },
    backgrounds: {
      transparent: '透過背景',
      light: 'ライトペーパー',
      dark: 'ダークオブシディアン',
    },
    legends: {
      top: '上部',
      bottom: '下部',
      hidden: '非表示',
    },
    tooltipSharePie: '全体に占める割合',
    tooltipShareRow: '同カテゴリ内比率',
    tooltipShareSeries: '系列内比率',
    emptyChartMessage: 'チャートを描画するには 1 行・1 系列以上が必要です。',
    emptyPieMessage: '円・ドーナツグラフには正の数値が必要です。',
    donutCenterTotal: '合計',
    placeholderTitle: '例：四半期売上とコスト比較',
    placeholderSubtitle: '任意の補足や対象期間',
    placeholderXAxis: '例：四半期',
    placeholderYAxis: '例：金額（万円）',
  },
}

interface PresetPayload {
  table: ChartTableData
  configPatch: Partial<ChartConfig>
}

function buildPreset(presetId: PresetId, locale: LocaleId): PresetPayload {
  if (presetId === 'revenue') {
    const labels =
      locale === 'zh-CN'
        ? {
            title: '季度营收与运营成本对比',
            subtitle: '2026 财年 · 单位：千元',
            xAxis: '季度',
            yAxis: '金额（千元）',
            prefix: '¥',
            suffix: 'k',
            series: ['总营收', '运营成本', '净利润'],
            rows: ['Q1', 'Q2', 'Q3', 'Q4'],
          }
        : locale === 'ja'
          ? {
              title: '四半期別 売上・コスト推移',
              subtitle: 'FY2026 · 単位：百万円',
              xAxis: '四半期',
              yAxis: '金額（百万円）',
              prefix: '¥',
              suffix: 'M',
              series: ['売上高', '営業コスト', '純利益'],
              rows: ['Q1', 'Q2', 'Q3', 'Q4'],
            }
          : {
              title: 'Quarterly Revenue vs Costs',
              subtitle: 'FY 2026 Performance · USD Thousands',
              xAxis: 'Quarter',
              yAxis: 'Amount ($k)',
              prefix: '$',
              suffix: 'k',
              series: ['Revenue', 'Operating Costs', 'Net Profit'],
              rows: ['Q1', 'Q2', 'Q3', 'Q4'],
            }
    const vals = [
      ['142', '98', '44'],
      ['178', '112', '66'],
      ['215', '126', '89'],
      ['264', '145', '119'],
    ]
    return {
      table: {
        series: labels.series,
        rows: labels.rows.map((label, i) => ({
          id: `rev-${i + 1}`,
          label,
          values: vals[i],
        })),
      },
      configPatch: {
        chartType: 'bar',
        title: labels.title,
        subtitle: labels.subtitle,
        xAxisLabel: labels.xAxis,
        yAxisLabel: labels.yAxis,
        unitPrefix: labels.prefix,
        unitSuffix: labels.suffix,
        paletteId: 'editorial',
        showGridlines: true,
        showValueLabels: true,
        legendPosition: 'top',
        pieSeriesIndex: 0,
      },
    }
  }

  if (presetId === 'mau') {
    const labels =
      locale === 'zh-CN'
        ? {
            title: '月活跃用户增长趋势',
            subtitle: '自然增长 vs 裂变推荐（千人）',
            xAxis: '月份',
            yAxis: '活跃用户（k）',
            series: ['自然月活', '推荐月活'],
            rows: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月'],
          }
        : locale === 'ja'
          ? {
              title: '月間アクティブユーザー推移',
              subtitle: 'オーガニック流入 vs 紹介経由（千人）',
              xAxis: '月',
              yAxis: 'MAU（千人）',
              series: ['オーガニック', '紹介経由'],
              rows: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月'],
            }
          : {
              title: 'Monthly Active Users Growth',
              subtitle: 'Organic vs Referral Acquisition (Thousands)',
              xAxis: 'Month',
              yAxis: 'Active Users (k)',
              series: ['Organic MAU', 'Referral MAU'],
              rows: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'],
            }
    const vals = [
      ['18.4', '4.2'],
      ['22.1', '5.8'],
      ['26.5', '7.9'],
      ['31.8', '10.4'],
      ['39.2', '14.1'],
      ['46.0', '17.6'],
      ['53.4', '21.2'],
      ['62.8', '25.9'],
    ]
    return {
      table: {
        series: labels.series,
        rows: labels.rows.map((label, i) => ({
          id: `mau-${i + 1}`,
          label,
          values: vals[i],
        })),
      },
      configPatch: {
        chartType: 'line',
        title: labels.title,
        subtitle: labels.subtitle,
        xAxisLabel: labels.xAxis,
        yAxisLabel: labels.yAxis,
        unitPrefix: '',
        unitSuffix: 'k',
        paletteId: 'ocean',
        smoothLine: true,
        areaFill: true,
        showDots: true,
        showGridlines: true,
        showValueLabels: false,
        legendPosition: 'top',
        pieSeriesIndex: 0,
      },
    }
  }

  if (presetId === 'skills') {
    const labels =
      locale === 'zh-CN'
        ? {
            title: '跨职能研发团队能力矩阵',
            subtitle: '产品前端组 vs 平台架构组（满分 100）',
            series: ['产品前端组', '平台架构组'],
            rows: ['TypeScript', '系统设计', '界面与动效', '数据与 SQL', '安全工程', '自动化运维'],
          }
        : locale === 'ja'
          ? {
              title: '開発チーム スキルマトリクス',
              subtitle: 'プロダクトチーム vs プラットフォームチーム（100点満点）',
              series: ['プロダクト', 'プラットフォーム'],
              rows: ['TypeScript', 'システム設計', 'UI / モーション', 'データ & SQL', 'セキュリティ', 'DevOps'],
            }
          : {
              title: 'Team Skill Matrix',
              subtitle: 'Product Squad vs Platform Squad (0–100 Scale)',
              series: ['Product Squad', 'Platform Squad'],
              rows: ['TypeScript', 'System Design', 'UI & Motion', 'Data & SQL', 'Security', 'DevOps'],
            }
    const vals = [
      ['92', '78'],
      ['74', '95'],
      ['94', '58'],
      ['79', '88'],
      ['68', '91'],
      ['62', '90'],
    ]
    return {
      table: {
        series: labels.series,
        rows: labels.rows.map((label, i) => ({
          id: `skill-${i + 1}`,
          label,
          values: vals[i],
        })),
      },
      configPatch: {
        chartType: 'radar',
        title: labels.title,
        subtitle: labels.subtitle,
        xAxisLabel: '',
        yAxisLabel: '',
        unitPrefix: '',
        unitSuffix: '',
        paletteId: 'forest',
        radarFill: true,
        showDots: true,
        showGridlines: true,
        showValueLabels: false,
        legendPosition: 'top',
        pieSeriesIndex: 0,
      },
    }
  }

  const labels =
    locale === 'zh-CN'
      ? {
          title: '全球区域市场份额分布',
          subtitle: '2026 Q4 活跃收入占比',
          series: ['市场占比'],
          rows: ['北美地区', '欧洲地区', '亚太地区', '拉丁美洲', '中东与非洲'],
        }
      : locale === 'ja'
        ? {
            title: '地域別 市場シェア構成',
            subtitle: '2026年 Q4 売上構成比',
            series: ['シェア'],
            rows: ['北米', 'ヨーロッパ', 'アジア太平洋', '中南米', '中東・アフリカ'],
          }
        : {
            title: 'Market Share Breakdown',
            subtitle: 'Global Revenue Share by Region · Q4 2026',
            series: ['Share'],
            rows: ['North America', 'Europe', 'Asia-Pacific', 'Latin America', 'MEA'],
          }
  const vals = [['38.4'], ['27.2'], ['22.6'], ['7.5'], ['4.3']]
  return {
    table: {
      series: labels.series,
      rows: labels.rows.map((label, i) => ({
        id: `mkt-${i + 1}`,
        label,
        values: vals[i],
      })),
    },
    configPatch: {
      chartType: 'pie',
      title: labels.title,
      subtitle: labels.subtitle,
      xAxisLabel: '',
      yAxisLabel: '',
      unitPrefix: '',
      unitSuffix: '%',
      paletteId: 'sunset',
      donutHoleRatio: 0.56,
      showValueLabels: true,
      legendPosition: 'bottom',
      pieSeriesIndex: 0,
    },
  }
}

function parseNumericCell(raw: string | undefined): number {
  if (!raw) return 0
  const cleaned = raw.trim().replace(/[$,¥€£%\s,]/g, '')
  if (!cleaned) return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

function formatExponential(value: number, maxDecimals: number): string {
  const expStr = value.toExponential(maxDecimals)
  const [mantissa, exponent] = expStr.split('e')
  if (!exponent) return expStr
  const trimmedMantissa = mantissa.includes('.')
    ? mantissa.replace(/\.?0+$/, '')
    : mantissa
  return `${trimmedMantissa}e${exponent}`
}

function isFormattedZero(numStr: string): boolean {
  return /^0(?:\.0+)?(?:[eE][+-]?\d+)?[kMBT]?$/.test(numStr)
}

function formatSmallDecimal(absVal: number, maxSigDigits = 3): string {
  if (absVal === 0) return '0'
  if (absVal < 1e-6) return formatExponential(absVal, Math.max(1, maxSigDigits - 1))
  const exp = Math.floor(Math.log10(absVal))
  const decimals = Math.min(8, Math.max(2, -exp + maxSigDigits - 1))
  return trimDecimals(absVal, decimals)
}

function formatNumberCompact(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const abs = Math.abs(value)
  if (abs === 0) return '0'
  let formatted: string
  if (abs >= 1e15) formatted = formatExponential(abs, 2)
  else if (abs >= 1_000_000_000_000) formatted = `${trimDecimals(abs / 1_000_000_000_000, 2)}T`
  else if (abs >= 1_000_000_000) formatted = `${trimDecimals(abs / 1_000_000_000, 2)}B`
  else if (abs >= 1_000_000) formatted = `${trimDecimals(abs / 1_000_000, 2)}M`
  else if (abs >= 100_000) formatted = `${trimDecimals(abs / 1_000, 1)}k`
  else if (abs < 0.1) formatted = formatSmallDecimal(abs, 3)
  else formatted = trimDecimals(abs, abs < 10 ? 2 : 1)
  if (isFormattedZero(formatted)) return '0'
  return value < 0 ? `-${formatted}` : formatted
}

function trimDecimals(value: number, maxDecimals: number): string {
  if (!Number.isFinite(value)) return '0'
  const clampedDecimals = Math.min(20, Math.max(0, Math.trunc(maxDecimals)))
  const fixed = value.toFixed(clampedDecimals)
  if (fixed.includes('e') || fixed.includes('E')) {
    return formatExponential(value, clampedDecimals)
  }
  if (!fixed.includes('.')) return fixed === '-0' ? '0' : fixed
  const trimmed = fixed.replace(/\.?0+$/, '')
  return trimmed === '' || trimmed === '-0' ? '0' : trimmed
}

function formatValueWithUnits(
  value: number,
  prefix: string,
  suffix: string,
  compact = false,
): string {
  if (!Number.isFinite(value)) return `${prefix}0${suffix}`
  const absVal = Math.abs(value)
  let numStr: string
  if (compact) {
    numStr = formatNumberCompact(absVal)
  } else if (absVal === 0) {
    numStr = '0'
  } else if (absVal >= 1e15) {
    numStr = formatExponential(absVal, 3)
  } else if (absVal < 0.1) {
    numStr = formatSmallDecimal(absVal, 3)
  } else if (Number.isInteger(absVal)) {
    numStr = absVal.toLocaleString('en-US')
  } else {
    numStr = trimDecimals(absVal, absVal < 10 ? 2 : 1)
  }
  const sign = value < 0 && !isFormattedZero(numStr) ? '-' : ''
  return `${sign}${prefix}${numStr}${suffix}`
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  return `${text.slice(0, Math.max(1, maxChars - 1))}…`
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function fmt(n: number): string {
  return Number.isFinite(n) ? Number(n.toFixed(2)).toString() : '0'
}

function addFinite(a: number, b: number): number {
  const sum = a + b
  if (Number.isFinite(sum)) return sum
  if (Number.isNaN(sum)) return 0
  return sum > 0 ? Number.MAX_VALUE : -Number.MAX_VALUE
}

function interpolateScale(scaleMin: number, scaleMax: number, frac: number): number {
  const range = scaleMax - scaleMin
  if (Number.isFinite(range)) {
    const val = scaleMin + frac * range
    if (Number.isFinite(val)) return val
  }
  const val = scaleMin * (1 - frac) + scaleMax * frac
  return Number.isFinite(val) ? val : 0
}

function normalizeInScale(value: number, scaleMin: number, scaleMax: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(scaleMin) || !Number.isFinite(scaleMax)) {
    return 0
  }
  let min = scaleMin
  let max = scaleMax
  let v = value
  let range = max - min
  if (!Number.isFinite(range)) {
    const factor = 4
    min /= factor
    max /= factor
    v /= factor
    range = max - min
  }
  if (!Number.isFinite(range) || range === 0) return 0
  const diff = v - min
  if (!Number.isFinite(diff)) {
    const factor = 4
    const ratio = (v / factor - min / factor) / (range / factor)
    return Number.isFinite(ratio) ? ratio : 0
  }
  const ratio = diff / range
  return Number.isFinite(ratio) ? ratio : 0
}

function computeSafeSharePct(value: number, values: number[]): number | null {
  const absVal = Math.abs(value)
  if (!Number.isFinite(absVal)) return null
  let maxAbs = absVal
  for (const v of values) {
    const av = Math.abs(v)
    if (Number.isFinite(av) && av > maxAbs) maxAbs = av
  }
  if (maxAbs === 0) return null
  let scaledSum = 0
  for (const v of values) {
    const av = Math.abs(v)
    if (Number.isFinite(av)) scaledSum += av / maxAbs
  }
  if (!Number.isFinite(scaledSum) || scaledSum <= 0) return null
  return ((absVal / maxAbs) / scaledSum) * 100
}

function computeNiceScale(
  rawMin: number,
  rawMax: number,
  targetTicks = 5,
  anchorZero = true,
): { min: number; max: number; ticks: number[] } {
  let min = Number.isFinite(rawMin) ? rawMin : 0
  let max = Number.isFinite(rawMax) ? rawMax : 10

  if (min > max) {
    const tmp = min
    min = max
    max = tmp
  }

  if (anchorZero) {
    if (min > 0) min = 0
    if (max < 0) max = 0
  }

  if (min === max) {
    if (min === 0) {
      return { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10] }
    }
    const pad = Math.abs(min) * 0.25
    if (Number.isFinite(pad) && pad > 0) {
      const paddedMin = min > 0 && anchorZero ? 0 : min - pad
      const paddedMax = max < 0 && anchorZero ? 0 : max + pad
      min = Number.isFinite(paddedMin) ? paddedMin : -Number.MAX_VALUE
      max = Number.isFinite(paddedMax) ? paddedMax : Number.MAX_VALUE
    } else {
      min = min > 0 && anchorZero ? 0 : min < 0 ? min * 2 : 0
      max = max < 0 && anchorZero ? 0 : max > 0 ? max * 2 : 0
      if (min === max) {
        min -= 1
        max += 1
      }
    }
  }

  const maxAbs = Math.max(Math.abs(min), Math.abs(max))
  let scaleFactor = 1
  if (maxAbs > 1e150) {
    scaleFactor = 1e-200
  } else if (maxAbs > 0 && maxAbs < 1e-290) {
    scaleFactor = 1e300
  }

  const sMin = min * scaleFactor
  const sMax = max * scaleFactor
  const range = sMax - sMin
  const roughStep = range / Math.max(2, targetTicks)

  const buildFallbackScale = (fMin: number, fMax: number) => {
    const count = Math.max(2, targetTicks)
    const eps = Math.max(Math.abs(fMin), Math.abs(fMax)) * 1e-12
    const ticks: number[] = []
    for (let i = 0; i <= count; i++) {
      const val = interpolateScale(fMin, fMax, i / count)
      const clean = Math.abs(val) < eps ? 0 : val
      if (Number.isFinite(clean) && (ticks.length === 0 || ticks[ticks.length - 1] !== clean)) {
        ticks.push(clean)
      }
    }
    if (ticks.length < 2) {
      return { min: fMin, max: fMax, ticks: [fMin, fMax] }
    }
    return { min: fMin, max: fMax, ticks }
  }

  if (!Number.isFinite(range) || range <= 0 || !Number.isFinite(roughStep) || roughStep <= 0) {
    const fMin = Number.isFinite(min) ? min : 0
    const fMax = Number.isFinite(max) && max > fMin ? max : fMin + 10
    return buildFallbackScale(fMin, fMax)
  }

  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const residual = magnitude > 0 && Number.isFinite(magnitude) ? roughStep / magnitude : 1
  let niceMultiplier = 1
  if (residual <= 1) niceMultiplier = 1
  else if (residual <= 2) niceMultiplier = 2
  else if (residual <= 2.5) niceMultiplier = 2.5
  else if (residual <= 5) niceMultiplier = 5
  else niceMultiplier = 10

  const step = niceMultiplier * magnitude
  if (!Number.isFinite(step) || step <= 0) {
    return buildFallbackScale(min, max)
  }

  const sNiceMin = Math.floor(sMin / step) * step
  const sNiceMax = Math.ceil(sMax / step) * step
  const sCount = Math.min(12, Math.max(1, Math.round((sNiceMax - sNiceMin) / step)))

  const unscale = (v: number): number => (scaleFactor === 1 ? v : v / scaleFactor)
  const rawNiceMin = unscale(sNiceMin)
  const rawNiceMax = unscale(sNiceMax)

  if (!Number.isFinite(rawNiceMin) || !Number.isFinite(rawNiceMax) || rawNiceMax <= rawNiceMin) {
    const fMin = Number.isFinite(rawNiceMin) ? rawNiceMin : min
    const fMax = Number.isFinite(rawNiceMax) ? rawNiceMax : max
    if (!Number.isFinite(fMin) || !Number.isFinite(fMax) || fMax <= fMin) {
      return { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10] }
    }
    return buildFallbackScale(fMin, fMax)
  }

  const ticks: number[] = []
  for (let i = 0; i <= sCount; i++) {
    const sVal = sNiceMin + i * step
    const sClean = Math.abs(sVal) < step * 1e-9 ? 0 : Number(sVal.toPrecision(10))
    const val = unscale(sClean)
    if (Number.isFinite(val) && (ticks.length === 0 || ticks[ticks.length - 1] !== val)) {
      ticks.push(val)
    }
  }

  if (ticks.length < 2) {
    return { min: rawNiceMin, max: rawNiceMax, ticks: [rawNiceMin, rawNiceMax] }
  }

  return { min: rawNiceMin, max: rawNiceMax, ticks }
}

function buildMonotoneCubicPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${fmt(points[0].x)} ${fmt(points[0].y)}`
  if (points.length === 2) {
    return `M ${fmt(points[0].x)} ${fmt(points[0].y)} L ${fmt(points[1].x)} ${fmt(points[1].y)}`
  }

  const n = points.length
  const dx: number[] = []
  const dy: number[] = []
  const m: number[] = []

  for (let i = 0; i < n - 1; i++) {
    const deltaX = points[i + 1].x - points[i].x
    const deltaY = points[i + 1].y - points[i].y
    dx.push(deltaX)
    dy.push(deltaY)
    m.push(deltaX === 0 ? 0 : deltaY / deltaX)
  }

  const tangents: number[] = new Array(n).fill(0)
  tangents[0] = m[0]
  tangents[n - 1] = m[n - 2]

  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0
    } else {
      const common = dx[i - 1] + dx[i]
      tangents[i] =
        common === 0
          ? 0
          : (3 * common) /
            ((common + dx[i]) / m[i - 1] + (common + dx[i - 1]) / m[i])
    }
  }

  let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]
    const cp1x = points[i].x + h / 3
    const cp1y = points[i].y + (tangents[i] * h) / 3
    const cp2x = points[i + 1].x - h / 3
    const cp2y = points[i + 1].y - (tangents[i + 1] * h) / 3
    d += ` C ${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(points[i + 1].x)} ${fmt(points[i + 1].y)}`
  }

  return d
}

function buildPolylinePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ')
}

function describeArcSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle
  if (sweep >= Math.PI * 2 - 1e-4) {
    // Full 360-degree circle/donut via two 180-degree arcs so SVG renders reliably
    const ox1 = cx + outerR
    const ox2 = cx - outerR
    if (innerR <= 0.5) {
      return [
        `M ${fmt(ox1)} ${fmt(cy)}`,
        `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(ox2)} ${fmt(cy)}`,
        `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(ox1)} ${fmt(cy)}`,
        'Z',
      ].join(' ')
    }
    const ix1 = cx + innerR
    const ix2 = cx - innerR
    return [
      `M ${fmt(ox1)} ${fmt(cy)}`,
      `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(ox2)} ${fmt(cy)}`,
      `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(ox1)} ${fmt(cy)}`,
      `M ${fmt(ix1)} ${fmt(cy)}`,
      `A ${fmt(innerR)} ${fmt(innerR)} 0 1 0 ${fmt(ix2)} ${fmt(cy)}`,
      `A ${fmt(innerR)} ${fmt(innerR)} 0 1 0 ${fmt(ix1)} ${fmt(cy)}`,
      'Z',
    ].join(' ')
  }

  const largeArc = sweep > Math.PI ? 1 : 0
  const x1 = cx + outerR * Math.cos(startAngle)
  const y1 = cy + outerR * Math.sin(startAngle)
  const x2 = cx + outerR * Math.cos(endAngle)
  const y2 = cy + outerR * Math.sin(endAngle)

  if (innerR <= 0.5) {
    return [
      `M ${fmt(cx)} ${fmt(cy)}`,
      `L ${fmt(x1)} ${fmt(y1)}`,
      `A ${fmt(outerR)} ${fmt(outerR)} 0 ${largeArc} 1 ${fmt(x2)} ${fmt(y2)}`,
      'Z',
    ].join(' ')
  }

  const x3 = cx + innerR * Math.cos(endAngle)
  const y3 = cy + innerR * Math.sin(endAngle)
  const x4 = cx + innerR * Math.cos(startAngle)
  const y4 = cy + innerR * Math.sin(startAngle)

  return [
    `M ${fmt(x1)} ${fmt(y1)}`,
    `A ${fmt(outerR)} ${fmt(outerR)} 0 ${largeArc} 1 ${fmt(x2)} ${fmt(y2)}`,
    `L ${fmt(x3)} ${fmt(y3)}`,
    `A ${fmt(innerR)} ${fmt(innerR)} 0 ${largeArc} 0 ${fmt(x4)} ${fmt(y4)}`,
    'Z',
  ].join(' ')
}

function getPaletteColors(paletteId: PaletteId, bgMode: BackgroundMode): string[] {
  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0]
  if (bgMode === 'dark' && palette.darkColors) {
    return palette.darkColors
  }
  return palette.colors
}

function parseDelimitedText(raw: string): {
  delimiter: '\t' | ',' | ';'
  table: ChartTableData | null
} {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  if (!normalized) return { delimiter: ',', table: null }

  const firstLine = normalized.split('\n').find((line) => line.trim().length > 0) ?? ''
  const tabCount = (firstLine.match(/\t/g) ?? []).length
  const commaCount = (firstLine.match(/,/g) ?? []).length
  const semiCount = (firstLine.match(/;/g) ?? []).length

  const delimiter: '\t' | ',' | ';' =
    tabCount >= commaCount && tabCount >= semiCount && tabCount > 0
      ? '\t'
      : semiCount > commaCount && semiCount > 0
        ? ';'
        : ','

  const parsedRows: string[][] = []
  let currentRow: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    const next = normalized[i + 1]
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      currentRow.push(cell.trim())
      cell = ''
    } else if (ch === '\n') {
      currentRow.push(cell.trim())
      if (currentRow.some((c) => c.length > 0)) {
        parsedRows.push(currentRow)
      }
      currentRow = []
      cell = ''
    } else {
      cell += ch
    }
  }
  currentRow.push(cell.trim())
  if (currentRow.some((c) => c.length > 0)) {
    parsedRows.push(currentRow)
  }

  if (parsedRows.length < 2) {
    return { delimiter, table: null }
  }

  const maxCols = Math.max(2, ...parsedRows.map((r) => r.length))
  const header = parsedRows[0]
  const series: string[] = []
  for (let c = 1; c < maxCols; c++) {
    series.push(header[c]?.trim() || `Series ${c}`)
  }

  const rows: DataRow[] = parsedRows.slice(1).map((r, idx) => ({
    id: `csv-${idx + 1}-${Date.now().toString(36)}`,
    label: r[0]?.trim() || `Row ${idx + 1}`,
    values: series.map((_, sIdx) => {
      const rawCell = r[sIdx + 1] ?? '0'
      const num = parseNumericCell(rawCell)
      return rawCell.trim() === '' ? '0' : String(num)
    }),
  }))

  return {
    delimiter,
    table: rows.length > 0 && series.length > 0 ? { series, rows } : null,
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function serializeTableToCsv(table: ChartTableData, categoryHeader: string): string {
  const header = [categoryHeader, ...table.series].map(escapeCsvCell).join(',')
  const body = table.rows.map((row) =>
    [row.label, ...table.series.map((_, i) => row.values[i] ?? '0')]
      .map(escapeCsvCell)
      .join(','),
  )
  return [header, ...body].join('\n')
}

function computeChartScene(
  table: ChartTableData,
  config: ChartConfig,
  copy: LocalizedCopy,
): ChartScene {
  const { width, height } = ASPECT_DIMENSIONS[config.aspectRatio]
  const surface = SURFACE_THEMES[config.bgMode]
  const colors = getPaletteColors(config.paletteId, config.bgMode)

  const title = config.title.trim()
  const subtitle = config.subtitle.trim()
  const xAxisLabel = config.xAxisLabel.trim()
  const yAxisLabel = config.yAxisLabel.trim()

  const seriesCount = table.series.length
  const rowCount = table.rows.length
  const safePieSeriesIdx = Math.min(Math.max(0, config.pieSeriesIndex), Math.max(0, seriesCount - 1))

  const legendItems: LegendItem[] =
    config.chartType === 'pie'
      ? table.rows.map((row, idx) => ({
          label: row.label.trim() || `${copy.rowPrefix} ${idx + 1}`,
          color: colors[idx % colors.length],
        }))
      : table.series.map((sName, idx) => ({
          label: sName.trim() || `${copy.seriesPrefix} ${idx + 1}`,
          color: colors[idx % colors.length],
        }))

  const hasLegend = config.legendPosition !== 'hidden' && legendItems.length > 0
  const legendPreviewRows = hasLegend
    ? computeLegendRows(legendItems, width).length
    : 0
  const legendBandH = legendPreviewRows > 0 ? legendPreviewRows * 20 + 10 : 0

  let topCursor = 34
  const titleY = topCursor
  if (title) topCursor += 26
  const subtitleY = topCursor
  if (subtitle) topCursor += 20
  if (title || subtitle) topCursor += 8

  let legendY = 0
  if (hasLegend && config.legendPosition === 'top') {
    legendY = topCursor + 8
    topCursor += legendBandH
  }

  let bottomPadding = 32
  if (hasLegend && config.legendPosition === 'bottom') {
    legendY = height - 16 - (legendPreviewRows - 1) * 20
    bottomPadding += legendBandH + 4
  }

  if (rowCount === 0 || seriesCount === 0) {
    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: { kind: 'empty', message: copy.emptyChartMessage },
    }
  }

  const matrix: number[][] = table.rows.map((row) =>
    table.series.map((_, sIdx) => parseNumericCell(row.values[sIdx])),
  )
  const rowLabels = table.rows.map(
    (row, idx) => row.label.trim() || `${copy.rowPrefix} ${idx + 1}`,
  )
  const seriesNames = table.series.map(
    (sName, idx) => sName.trim() || `${copy.seriesPrefix} ${idx + 1}`,
  )

  const seriesColumns = table.series.map((_, sIdx) => matrix.map((r) => r[sIdx]))

  const computePct = (
    value: number,
    rowIdx: number,
    seriesIdx: number,
  ): { pct: number | null; pctContext: 'row' | 'series' } => {
    if (seriesCount > 1) {
      return {
        pct: computeSafeSharePct(value, matrix[rowIdx]),
        pctContext: 'row',
      }
    }
    return {
      pct: computeSafeSharePct(value, seriesColumns[seriesIdx]),
      pctContext: 'series',
    }
  }

  // PIE / DONUT
  if (config.chartType === 'pie') {
    const rawValues = matrix.map((r) => r[safePieSeriesIdx] ?? 0)
    const hasNegatives = rawValues.some((v) => v < 0)
    const cleanValues = rawValues.map((v) => Math.max(0, v))
    const maxPieVal = Math.max(0, ...cleanValues)
    const scaledPieTotal =
      maxPieVal > 0 ? cleanValues.reduce((acc, v) => acc + v / maxPieVal, 0) : 0
    const total = cleanValues.reduce((acc, v) => addFinite(acc, v), 0)

    if (maxPieVal <= 0 || scaledPieTotal <= 0) {
      return {
        width,
        height,
        surface,
        title,
        subtitle,
        titleY,
        subtitleY,
        xAxisLabel,
        yAxisLabel,
        showGridlines: config.showGridlines,
        showValueLabels: config.showValueLabels,
        legendPosition: config.legendPosition,
        legendItems,
        legendY,
        body: { kind: 'empty', message: copy.emptyPieMessage },
      }
    }

    const availTop = topCursor + 10
    const availBottom = height - bottomPadding - 8
    const availH = Math.max(120, availBottom - availTop)
    const availW = width - (config.showValueLabels ? 240 : 80)
    const outerR = Math.max(52, Math.min(availH * 0.45, availW * 0.44))
    const innerR = outerR * Math.min(0.75, Math.max(0, config.donutHoleRatio))
    const cx = width / 2
    const cy = availTop + availH / 2

    let angle = -Math.PI / 2
    const positiveSlices = cleanValues.filter((v) => v > 0).length
    const slices: PieSliceGeometry[] = []

    const leftLabels: Array<{ idx: number; y: number }> = []
    const rightLabels: Array<{ idx: number; y: number }> = []

    cleanValues.forEach((val, rowIdx) => {
      if (val <= 0) return
      const fraction = (val / maxPieVal) / scaledPieTotal
      const sweep = fraction * Math.PI * 2
      const startAngle = angle
      const endAngle = angle + sweep
      angle = endAngle

      const midAngle = startAngle + sweep / 2
      const pct = fraction * 100
      const path = describeArcSlice(cx, cy, outerR, innerR, startAngle, endAngle)
      const isRight = Math.cos(midAngle) >= 0
      const calloutR = outerR + 18
      const baseLabelY = cy + Math.sin(midAngle) * calloutR
      const midR = innerR > 0 ? (innerR + outerR) / 2 : outerR * 0.62

      const sliceIdx = slices.length
      if (pct >= 2.5) {
        if (isRight) rightLabels.push({ idx: sliceIdx, y: baseLabelY })
        else leftLabels.push({ idx: sliceIdx, y: baseLabelY })
      }

      slices.push({
        id: `pie-${rowIdx}`,
        rowIdx,
        rowLabel: rowLabels[rowIdx],
        color: colors[rowIdx % colors.length],
        value: val,
        pct,
        path,
        isFullCircle: positiveSlices === 1,
        labelX: cx + (isRight ? outerR + 34 : -(outerR + 34)),
        labelY: baseLabelY,
        labelAnchor: isRight ? 'start' : 'end',
        calloutPoints: null,
        showCallout: pct >= 2.5,
        calloutText: `${truncateText(rowLabels[rowIdx], 16)} · ${pct.toFixed(1)}%`,
        insideX: cx + Math.cos(midAngle) * midR,
        insideY: cy + Math.sin(midAngle) * midR,
        showInsidePct: pct >= 9 && outerR - innerR >= 44,
        tooltipX: cx + Math.cos(midAngle) * midR,
        tooltipY: cy + Math.sin(midAngle) * midR,
      })
    })

    // Simple vertical de-overlapping for left & right callouts
    const resolveCollisions = (group: Array<{ idx: number; y: number }>, isRight: boolean) => {
      group.sort((a, b) => a.y - b.y)
      const minGap = 18
      for (let i = 1; i < group.length; i++) {
        if (group[i].y - group[i - 1].y < minGap) {
          group[i].y = group[i - 1].y + minGap
        }
      }
      const maxY = availBottom - 8
      if (group.length > 0 && group[group.length - 1].y > maxY) {
        const shift = group[group.length - 1].y - maxY
        for (const item of group) item.y -= shift
      }
      for (const item of group) {
        const s = slices[item.idx]
        s.labelY = Math.max(availTop + 10, item.y)
        const angleMatch = Math.atan2(s.tooltipY - cy, s.tooltipX - cx)
        const p1x = cx + Math.cos(angleMatch) * (outerR + 3)
        const p1y = cy + Math.sin(angleMatch) * (outerR + 3)
        const p2x = cx + Math.cos(angleMatch) * (outerR + 15)
        const p2y = s.labelY
        const p3x = s.labelX + (isRight ? -5 : 5)
        s.calloutPoints = `${fmt(p1x)},${fmt(p1y)} ${fmt(p2x)},${fmt(p2y)} ${fmt(p3x)},${fmt(p2y)}`
      }
    }
    resolveCollisions(leftLabels, false)
    resolveCollisions(rightLabels, true)

    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: {
        kind: 'pie',
        cx,
        cy,
        outerR,
        innerR,
        total,
        totalFormatted: formatValueWithUnits(total, config.unitPrefix, config.unitSuffix, true),
        totalLabel: copy.donutCenterTotal,
        hasNegatives,
        activeSeriesName: seriesNames[safePieSeriesIdx],
        slices,
      },
    }
  }

  // RADAR / SPIDER
  if (config.chartType === 'radar') {
    const allVals = matrix.flat()
    const rawMin = Math.min(0, ...allVals)
    const rawMax = Math.max(0, ...allVals)
    const scale = computeNiceScale(rawMin, rawMax, 4, true)

    const availTop = topCursor + 24
    const availBottom = height - bottomPadding - 22
    const availH = Math.max(140, availBottom - availTop)
    const availW = width - 190
    const radius = Math.max(54, Math.min(availH * 0.44, availW * 0.44))
    const cx = width / 2
    const cy = availTop + availH / 2

    const axisCount = Math.max(1, rowCount)
    const getAngle = (idx: number) => -Math.PI / 2 + (idx * Math.PI * 2) / axisCount

    const rings = Math.max(3, scale.ticks.length - 1)
    const ringPolygons: string[] = []
    const ringLabels: Array<{ x: number; y: number; text: string }> = []

    for (let r = 1; r <= rings; r++) {
      const frac = r / rings
      const rDist = radius * frac
      const pts: string[] = []
      for (let a = 0; a < axisCount; a++) {
        const ang = getAngle(a)
        pts.push(`${fmt(cx + Math.cos(ang) * rDist)},${fmt(cy + Math.sin(ang) * rDist)}`)
      }
      ringPolygons.push(pts.join(' '))
      const ringVal = interpolateScale(scale.min, scale.max, frac)
      ringLabels.push({
        x: cx + 6,
        y: cy - rDist + 4,
        text: formatValueWithUnits(ringVal, config.unitPrefix, config.unitSuffix, true),
      })
    }

    const axes: RadarAxisGeometry[] = rowLabels.map((label, idx) => {
      const ang = getAngle(idx)
      const cos = Math.cos(ang)
      const sin = Math.sin(ang)
      const labelDist = radius + 18
      const anchor: 'start' | 'middle' | 'end' =
        Math.abs(cos) < 0.18 ? 'middle' : cos > 0 ? 'start' : 'end'
      const baseline: 'auto' | 'middle' | 'hanging' =
        sin < -0.5 ? 'auto' : sin > 0.5 ? 'hanging' : 'middle'
      return {
        rowIdx: idx,
        label: truncateText(label, 18),
        x2: cx + cos * radius,
        y2: cy + sin * radius,
        labelX: cx + cos * labelDist,
        labelY: cy + sin * labelDist,
        anchor,
        baseline,
      }
    })

    const polygons: RadarPolygonGeometry[] = seriesNames.map((sName, sIdx) => {
      const color = colors[sIdx % colors.length]
      const vertices: RadarVertexGeometry[] = rowLabels.map((rLabel, rIdx) => {
        const val = matrix[rIdx][sIdx]
        const norm = Math.max(0, Math.min(1, normalizeInScale(val, scale.min, scale.max)))
        const ang = getAngle(rIdx)
        const x = cx + Math.cos(ang) * radius * norm
        const y = cy + Math.sin(ang) * radius * norm
        const { pct, pctContext } = computePct(val, rIdx, sIdx)
        return {
          id: `radar-${sIdx}-${rIdx}`,
          x,
          y,
          rowIdx: rIdx,
          rowLabel: rLabel,
          seriesIdx: sIdx,
          seriesName: sName,
          color,
          value: val,
          pct,
          pctContext,
          valueLabelText: formatValueWithUnits(val, config.unitPrefix, config.unitSuffix, true),
        }
      })
      return {
        seriesIdx: sIdx,
        seriesName: sName,
        color,
        pointsAttr: vertices.map((v) => `${fmt(v.x)},${fmt(v.y)}`).join(' '),
        vertices,
      }
    })

    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: {
        kind: 'radar',
        cx,
        cy,
        radius,
        ringPolygons,
        ringLabels,
        axes,
        polygons,
        radarFill: config.radarFill,
        showDots: config.showDots,
        fewAxesWarning: rowCount < 3,
      },
    }
  }

  // CARTESIAN CHARTS: Horizontal Bar
  if (config.chartType === 'horizontal-bar') {
    const allVals = matrix.flat()
    const scale = computeNiceScale(Math.min(...allVals), Math.max(...allVals), 5, true)

    const maxLabelLen = Math.min(18, Math.max(4, ...rowLabels.map((l) => l.length)))
    const leftMargin = Math.max(76, maxLabelLen * 7.8 + 26) + (yAxisLabel ? 22 : 0)
    const rightMargin = config.showValueLabels ? 72 : 34
    const xAxisExtra = xAxisLabel ? 26 : 0
    const plotTop = topCursor + 12
    const plotBottom = height - bottomPadding - 24 - xAxisExtra
    const plot = {
      x: leftMargin,
      y: plotTop,
      w: Math.max(120, width - leftMargin - rightMargin),
      h: Math.max(120, plotBottom - plotTop),
    }

    const toX = (v: number) => plot.x + normalizeInScale(v, scale.min, scale.max) * plot.w
    const zeroX = toX(0)
    const ticks: TickItem[] = scale.ticks.map((v) => ({
      value: v,
      label: formatValueWithUnits(v, config.unitPrefix, config.unitSuffix, true),
      pos: toX(v),
    }))

    const bandH = plot.h / rowCount
    const groupPad = Math.min(18, bandH * 0.22)
    const innerH = Math.max(10, bandH - groupPad)
    const barGap = seriesCount > 1 ? Math.min(4, innerH * 0.1) : 0
    const barH = Math.max(4, (innerH - barGap * (seriesCount - 1)) / seriesCount)

    const categories: Array<{ label: string; y: number }> = []
    const bars: BarGeometry[] = []

    rowLabels.forEach((rLabel, rIdx) => {
      const bandTop = plot.y + rIdx * bandH
      categories.push({
        label: truncateText(rLabel, 18),
        y: bandTop + bandH / 2,
      })

      seriesNames.forEach((sName, sIdx) => {
        const val = matrix[rIdx][sIdx]
        const xVal = toX(val)
        const x = Math.min(zeroX, xVal)
        const w = Math.max(1.5, Math.abs(xVal - zeroX))
        const y = bandTop + groupPad / 2 + sIdx * (barH + barGap)
        const { pct, pctContext } = computePct(val, rIdx, sIdx)
        const isNeg = val < 0

        bars.push({
          id: `hbar-${rIdx}-${sIdx}`,
          x,
          y,
          w,
          h: barH,
          rx: Math.min(4, barH / 3),
          color: colors[sIdx % colors.length],
          seriesIdx: sIdx,
          rowIdx: rIdx,
          seriesName: sName,
          rowLabel: rLabel,
          value: val,
          pct,
          pctContext,
          valueLabelX: isNeg ? x - 6 : x + w + 6,
          valueLabelY: y + barH / 2 + 4,
          valueLabelAnchor: isNeg ? 'end' : 'start',
          valueLabelText: formatValueWithUnits(val, config.unitPrefix, config.unitSuffix, true),
          tooltipX: isNeg ? x : x + w,
          tooltipY: y + barH / 2,
        })
      })
    })

    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: {
        kind: 'horizontal-bar',
        plot,
        ticks,
        zeroX,
        categories,
        bars,
      },
    }
  }

  // CARTESIAN CHARTS: Vertical Bar, Stacked Bar, Line/Area
  let domainMin = 0
  let domainMax = 0
  if (config.chartType === 'stacked-bar') {
    for (let r = 0; r < rowCount; r++) {
      let posSum = 0
      let negSum = 0
      for (let s = 0; s < seriesCount; s++) {
        const v = matrix[r][s]
        if (v >= 0) posSum = addFinite(posSum, v)
        else negSum = addFinite(negSum, v)
      }
      if (posSum > domainMax) domainMax = posSum
      if (negSum < domainMin) domainMin = negSum
    }
  } else {
    const allVals = matrix.flat()
    domainMin = Math.min(...allVals)
    domainMax = Math.max(...allVals)
  }

  const scale = computeNiceScale(domainMin, domainMax, 5, true)

  const tickStrings = scale.ticks.map((v) =>
    formatValueWithUnits(v, config.unitPrefix, config.unitSuffix, true),
  )
  const maxTickChars = Math.max(3, ...tickStrings.map((t) => t.length))
  const leftMargin = Math.max(60, maxTickChars * 7.6 + 24) + (yAxisLabel ? 22 : 0)
  const rightMargin = 28
  const xAxisExtra = xAxisLabel ? 24 : 0
  const plotTop = topCursor + (config.showValueLabels ? 22 : 12)
  const plotBottom = height - bottomPadding - 26 - xAxisExtra
  const plot = {
    x: leftMargin,
    y: plotTop,
    w: Math.max(120, width - leftMargin - rightMargin),
    h: Math.max(120, plotBottom - plotTop),
  }

  const toY = (v: number) => plot.y + plot.h - normalizeInScale(v, scale.min, scale.max) * plot.h
  const zeroY = toY(0)
  const ticks: TickItem[] = scale.ticks.map((v, i) => ({
    value: v,
    label: tickStrings[i],
    pos: toY(v),
  }))

  const maxCatChars = rowCount > 8 ? 8 : rowCount > 5 ? 12 : 16

  if (config.chartType === 'bar') {
    const bandW = plot.w / rowCount
    const groupPad = Math.min(28, bandW * 0.24)
    const innerW = Math.max(12, bandW - groupPad)
    const barGap = seriesCount > 1 ? Math.min(5, innerW * 0.08) : 0
    const barW = Math.max(4, (innerW - barGap * (seriesCount - 1)) / seriesCount)

    const categories: Array<{ label: string; x: number }> = []
    const bars: BarGeometry[] = []

    rowLabels.forEach((rLabel, rIdx) => {
      const bandLeft = plot.x + rIdx * bandW
      categories.push({
        label: truncateText(rLabel, maxCatChars),
        x: bandLeft + bandW / 2,
      })

      seriesNames.forEach((sName, sIdx) => {
        const val = matrix[rIdx][sIdx]
        const yVal = toY(val)
        const y = Math.min(zeroY, yVal)
        const h = Math.max(1.5, Math.abs(yVal - zeroY))
        const x = bandLeft + groupPad / 2 + sIdx * (barW + barGap)
        const { pct, pctContext } = computePct(val, rIdx, sIdx)
        const isNeg = val < 0

        bars.push({
          id: `vbar-${rIdx}-${sIdx}`,
          x,
          y,
          w: barW,
          h,
          rx: Math.min(4, barW / 3),
          color: colors[sIdx % colors.length],
          seriesIdx: sIdx,
          rowIdx: rIdx,
          seriesName: sName,
          rowLabel: rLabel,
          value: val,
          pct,
          pctContext,
          valueLabelX: x + barW / 2,
          valueLabelY: isNeg ? y + h + 13 : y - 6,
          valueLabelAnchor: 'middle',
          valueLabelText: formatValueWithUnits(val, config.unitPrefix, config.unitSuffix, true),
          tooltipX: x + barW / 2,
          tooltipY: isNeg ? y + h : y,
        })
      })
    })

    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: {
        kind: 'vertical-bar',
        plot,
        ticks,
        zeroY,
        categories,
        bars,
      },
    }
  }

  if (config.chartType === 'stacked-bar') {
    const bandW = plot.w / rowCount
    const barW = Math.max(14, Math.min(72, bandW * 0.56))
    const categories: Array<{ label: string; x: number }> = []
    const segments: StackedSegmentGeometry[] = []
    const totals: StackTotalLabel[] = []

    rowLabels.forEach((rLabel, rIdx) => {
      const centerX = plot.x + rIdx * bandW + bandW / 2
      const barX = centerX - barW / 2
      categories.push({
        label: truncateText(rLabel, maxCatChars),
        x: centerX,
      })

      let posAcc = 0
      let negAcc = 0
      let hasPos = false
      let hasNeg = false

      seriesNames.forEach((sName, sIdx) => {
        const val = matrix[rIdx][sIdx]
        if (val === 0) return
        const isPos = val > 0
        const base = isPos ? posAcc : negAcc
        const next = addFinite(base, val)
        if (isPos) {
          posAcc = next
          hasPos = true
        } else {
          negAcc = next
          hasNeg = true
        }

        const y1 = toY(base)
        const y2 = toY(next)
        const y = Math.min(y1, y2)
        const h = Math.max(1.5, Math.abs(y2 - y1))
        const { pct, pctContext } = computePct(val, rIdx, sIdx)

        segments.push({
          id: `sbar-${rIdx}-${sIdx}`,
          x: barX,
          y,
          w: barW,
          h,
          color: colors[sIdx % colors.length],
          seriesIdx: sIdx,
          rowIdx: rIdx,
          seriesName: sName,
          rowLabel: rLabel,
          value: val,
          pct,
          pctContext,
          centerX,
          centerY: y + h / 2,
          insideLabel:
            h >= 18 && barW >= 28
              ? formatValueWithUnits(val, config.unitPrefix, config.unitSuffix, true)
              : null,
          tooltipX: centerX,
          tooltipY: y + h / 2,
        })
      })

      if (hasPos) {
        totals.push({
          x: centerX,
          y: toY(posAcc) - 6,
          text: formatValueWithUnits(posAcc, config.unitPrefix, config.unitSuffix, true),
        })
      }
      if (hasNeg) {
        totals.push({
          x: centerX,
          y: toY(negAcc) + 14,
          text: formatValueWithUnits(negAcc, config.unitPrefix, config.unitSuffix, true),
        })
      }
    })

    return {
      width,
      height,
      surface,
      title,
      subtitle,
      titleY,
      subtitleY,
      xAxisLabel,
      yAxisLabel,
      showGridlines: config.showGridlines,
      showValueLabels: config.showValueLabels,
      legendPosition: config.legendPosition,
      legendItems,
      legendY,
      body: {
        kind: 'stacked-bar',
        plot,
        ticks,
        zeroY,
        categories,
        segments,
        totals,
      },
    }
  }

  // LINE / SMOOTH AREA
  const xPad = rowCount === 1 ? plot.w / 2 : Math.min(34, plot.w / (rowCount * 2.4))
  const usableW = Math.max(1, plot.w - xPad * 2)
  const getPointX = (rIdx: number) =>
    rowCount === 1 ? plot.x + plot.w / 2 : plot.x + xPad + (rIdx / (rowCount - 1)) * usableW

  const categories = rowLabels.map((label, rIdx) => ({
    label: truncateText(label, maxCatChars),
    x: getPointX(rIdx),
  }))

  const seriesLines: LineSeriesGeometry[] = seriesNames.map((sName, sIdx) => {
    const color = colors[sIdx % colors.length]
    const points: LinePointGeometry[] = rowLabels.map((rLabel, rIdx) => {
      const val = matrix[rIdx][sIdx]
      const x = getPointX(rIdx)
      const y = toY(val)
      const { pct, pctContext } = computePct(val, rIdx, sIdx)
      return {
        id: `line-${sIdx}-${rIdx}`,
        x,
        y,
        rowIdx: rIdx,
        rowLabel: rLabel,
        seriesIdx: sIdx,
        seriesName: sName,
        color,
        value: val,
        pct,
        pctContext,
        valueLabelY: y - 10,
        valueLabelText: formatValueWithUnits(val, config.unitPrefix, config.unitSuffix, true),
      }
    })

    const strokePath = config.smoothLine
      ? buildMonotoneCubicPath(points)
      : buildPolylinePath(points)

    const areaPath =
      config.areaFill && points.length >= 2
        ? `${strokePath} L ${fmt(points[points.length - 1].x)} ${fmt(zeroY)} L ${fmt(points[0].x)} ${fmt(zeroY)} Z`
        : null

    return {
      seriesIdx: sIdx,
      seriesName: sName,
      color,
      strokePath,
      areaPath,
      points,
    }
  })

  return {
    width,
    height,
    surface,
    title,
    subtitle,
    titleY,
    subtitleY,
    xAxisLabel,
    yAxisLabel,
    showGridlines: config.showGridlines,
    showValueLabels: config.showValueLabels,
    legendPosition: config.legendPosition,
    legendItems,
    legendY,
    body: {
      kind: 'line',
      plot,
      ticks,
      zeroY,
      categories,
      seriesLines,
      showDots: config.showDots,
      areaFill: config.areaFill,
    },
  }
}

function computeLegendRows(
  items: LegendItem[],
  canvasWidth: number,
): Array<Array<{ color: string; label: string; width: number }>> {
  if (items.length === 0) return []
  const maxRowW = Math.max(240, canvasWidth - 56)
  const measured = items.map((item) => {
    const text = truncateText(item.label, 18)
    const width = 18 + text.length * 7.2 + 16
    return { color: item.color, label: text, width }
  })
  const rows: Array<Array<{ color: string; label: string; width: number }>> = []
  let current: Array<{ color: string; label: string; width: number }> = []
  let currentW = 0
  for (const m of measured) {
    if (current.length > 0 && currentW + m.width - 16 > maxRowW) {
      rows.push(current)
      current = [m]
      currentW = m.width
    } else {
      current.push(m)
      currentW += m.width
    }
  }
  if (current.length > 0) rows.push(current)
  return rows
}

function computeLegendLayout(
  items: LegendItem[],
  canvasWidth: number,
  startY: number,
): Array<{ x: number; y: number; color: string; label: string; width: number }> {
  const rows = computeLegendRows(items, canvasWidth)
  const result: Array<{ x: number; y: number; color: string; label: string; width: number }> = []
  rows.forEach((row, rIdx) => {
    const rowW = row.reduce((acc, m) => acc + m.width, 0) - 16
    let cursorX = Math.max(24, (canvasWidth - rowW) / 2)
    const y = startY + rIdx * 20
    for (const m of row) {
      result.push({ x: cursorX, y, color: m.color, label: m.label, width: m.width })
      cursorX += m.width
    }
  })
  return result
}

function serializeChartSceneToSvg(scene: ChartScene): string {
  const { width, height, surface, body } = scene
  const parts: string[] = []

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(scene.title || 'Chart')}">`,
  )
  parts.push(`<defs><style>${SVG_FONT_STYLE}</style>`)

  if (body.kind === 'line' && body.areaFill) {
    body.seriesLines.forEach((s) => {
      parts.push(
        `<linearGradient id="area-grad-${s.seriesIdx}" x1="0" y1="0" x2="0" y2="1">` +
          `<stop offset="0%" stop-color="${s.color}" stop-opacity="0.32"/>` +
          `<stop offset="100%" stop-color="${s.color}" stop-opacity="0.02"/>` +
          `</linearGradient>`,
      )
    })
  }
  parts.push('</defs>')

  if (surface.bgFill) {
    parts.push(
      `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${surface.bgFill}" stroke="${surface.bgStroke ?? 'none'}" stroke-width="1"/>`,
    )
  }

  if (scene.title) {
    parts.push(
      `<text x="${width / 2}" y="${fmt(scene.titleY)}" text-anchor="middle" fill="${surface.titleColor}" font-size="20" class="pt-c-title">${escapeXml(scene.title)}</text>`,
    )
  }
  if (scene.subtitle) {
    parts.push(
      `<text x="${width / 2}" y="${fmt(scene.subtitleY)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="12.5" class="pt-c-sub">${escapeXml(scene.subtitle)}</text>`,
    )
  }

  if (scene.legendPosition !== 'hidden' && scene.legendItems.length > 0) {
    const layout = computeLegendLayout(scene.legendItems, width, scene.legendY)
    parts.push('<g class="pt-legend">')
    for (const item of layout) {
      parts.push(
        `<rect x="${fmt(item.x)}" y="${fmt(item.y - 9)}" width="10" height="10" rx="2.5" fill="${item.color}"/>`,
      )
      parts.push(
        `<text x="${fmt(item.x + 15)}" y="${fmt(item.y)}" fill="${surface.labelColor}" font-size="11.5" class="pt-c-label">${escapeXml(item.label)}</text>`,
      )
    }
    parts.push('</g>')
  }

  if (body.kind === 'empty') {
    parts.push(
      `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="14" class="pt-c-sub">${escapeXml(body.message)}</text>`,
    )
  } else if (body.kind === 'vertical-bar' || body.kind === 'stacked-bar' || body.kind === 'line') {
    const { plot, ticks, zeroY, categories } = body
    for (const tick of ticks) {
      if (scene.showGridlines) {
        const isZero = tick.value === 0
        parts.push(
          `<line x1="${fmt(plot.x)}" y1="${fmt(tick.pos)}" x2="${fmt(plot.x + plot.w)}" y2="${fmt(tick.pos)}" stroke="${isZero ? surface.zeroLineColor : surface.gridColor}" stroke-width="${isZero ? '1.2' : '1'}" ${isZero ? '' : 'stroke-dasharray="3 3"'}/>`,
        )
      }
      parts.push(
        `<text x="${fmt(plot.x - 10)}" y="${fmt(tick.pos + 4)}" text-anchor="end" fill="${surface.tickColor}" font-size="11" class="pt-c-num">${escapeXml(tick.label)}</text>`,
      )
    }
    parts.push(
      `<line x1="${fmt(plot.x)}" y1="${fmt(zeroY)}" x2="${fmt(plot.x + plot.w)}" y2="${fmt(zeroY)}" stroke="${surface.axisColor}" stroke-width="1.25"/>`,
    )

    for (const cat of categories) {
      parts.push(
        `<text x="${fmt(cat.x)}" y="${fmt(plot.y + plot.h + 18)}" text-anchor="middle" fill="${surface.labelColor}" font-size="11.5" class="pt-c-label">${escapeXml(cat.label)}</text>`,
      )
    }

    if (scene.xAxisLabel) {
      parts.push(
        `<text x="${fmt(plot.x + plot.w / 2)}" y="${fmt(plot.y + plot.h + 40)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="11.5" class="pt-c-label">${escapeXml(scene.xAxisLabel)}</text>`,
      )
    }
    if (scene.yAxisLabel) {
      const yx = 18
      const yy = plot.y + plot.h / 2
      parts.push(
        `<text x="${yx}" y="${fmt(yy)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="11.5" class="pt-c-label" transform="rotate(-90 ${yx} ${fmt(yy)})">${escapeXml(scene.yAxisLabel)}</text>`,
      )
    }

    if (body.kind === 'vertical-bar') {
      for (const bar of body.bars) {
        parts.push(
          `<rect x="${fmt(bar.x)}" y="${fmt(bar.y)}" width="${fmt(bar.w)}" height="${fmt(bar.h)}" rx="${fmt(bar.rx)}" fill="${bar.color}"/>`,
        )
        if (scene.showValueLabels) {
          parts.push(
            `<text x="${fmt(bar.valueLabelX)}" y="${fmt(bar.valueLabelY)}" text-anchor="${bar.valueLabelAnchor}" fill="${surface.valueLabelColor}" font-size="10.5" class="pt-c-num">${escapeXml(bar.valueLabelText)}</text>`,
          )
        }
      }
    } else if (body.kind === 'stacked-bar') {
      for (const seg of body.segments) {
        parts.push(
          `<rect x="${fmt(seg.x)}" y="${fmt(seg.y)}" width="${fmt(seg.w)}" height="${fmt(seg.h)}" fill="${seg.color}" stroke="${surface.sliceStroke}" stroke-width="0.75"/>`,
        )
        if (scene.showValueLabels && seg.insideLabel) {
          parts.push(
            `<text x="${fmt(seg.centerX)}" y="${fmt(seg.centerY + 4)}" text-anchor="middle" fill="#FFFFFF" font-size="10" class="pt-c-num">${escapeXml(seg.insideLabel)}</text>`,
          )
        }
      }
      if (scene.showValueLabels) {
        for (const t of body.totals) {
          parts.push(
            `<text x="${fmt(t.x)}" y="${fmt(t.y)}" text-anchor="middle" fill="${surface.valueLabelColor}" font-size="10.5" class="pt-c-num">${escapeXml(t.text)}</text>`,
          )
        }
      }
    } else {
      for (const s of body.seriesLines) {
        if (s.areaPath) {
          parts.push(`<path d="${s.areaPath}" fill="url(#area-grad-${s.seriesIdx})"/>`)
        }
        parts.push(
          `<path d="${s.strokePath}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        for (const pt of s.points) {
          if (body.showDots) {
            parts.push(
              `<circle cx="${fmt(pt.x)}" cy="${fmt(pt.y)}" r="4.2" fill="${surface.bgFill ?? '#FFFFFF'}" stroke="${s.color}" stroke-width="2.4"/>`,
            )
          }
          if (scene.showValueLabels) {
            parts.push(
              `<text x="${fmt(pt.x)}" y="${fmt(pt.valueLabelY)}" text-anchor="middle" fill="${surface.valueLabelColor}" font-size="10.5" class="pt-c-num">${escapeXml(pt.valueLabelText)}</text>`,
            )
          }
        }
      }
    }
  } else if (body.kind === 'horizontal-bar') {
    const { plot, ticks, zeroX, categories, bars } = body
    for (const tick of ticks) {
      if (scene.showGridlines) {
        const isZero = tick.value === 0
        parts.push(
          `<line x1="${fmt(tick.pos)}" y1="${fmt(plot.y)}" x2="${fmt(tick.pos)}" y2="${fmt(plot.y + plot.h)}" stroke="${isZero ? surface.zeroLineColor : surface.gridColor}" stroke-width="${isZero ? '1.2' : '1'}" ${isZero ? '' : 'stroke-dasharray="3 3"'}/>`,
        )
      }
      parts.push(
        `<text x="${fmt(tick.pos)}" y="${fmt(plot.y + plot.h + 18)}" text-anchor="middle" fill="${surface.tickColor}" font-size="11" class="pt-c-num">${escapeXml(tick.label)}</text>`,
      )
    }
    parts.push(
      `<line x1="${fmt(zeroX)}" y1="${fmt(plot.y)}" x2="${fmt(zeroX)}" y2="${fmt(plot.y + plot.h)}" stroke="${surface.axisColor}" stroke-width="1.25"/>`,
    )
    for (const cat of categories) {
      parts.push(
        `<text x="${fmt(plot.x - 10)}" y="${fmt(cat.y + 4)}" text-anchor="end" fill="${surface.labelColor}" font-size="11.5" class="pt-c-label">${escapeXml(cat.label)}</text>`,
      )
    }
    if (scene.xAxisLabel) {
      parts.push(
        `<text x="${fmt(plot.x + plot.w / 2)}" y="${fmt(plot.y + plot.h + 40)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="11.5" class="pt-c-label">${escapeXml(scene.xAxisLabel)}</text>`,
      )
    }
    if (scene.yAxisLabel) {
      const yx = 18
      const yy = plot.y + plot.h / 2
      parts.push(
        `<text x="${yx}" y="${fmt(yy)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="11.5" class="pt-c-label" transform="rotate(-90 ${yx} ${fmt(yy)})">${escapeXml(scene.yAxisLabel)}</text>`,
      )
    }
    for (const bar of bars) {
      parts.push(
        `<rect x="${fmt(bar.x)}" y="${fmt(bar.y)}" width="${fmt(bar.w)}" height="${fmt(bar.h)}" rx="${fmt(bar.rx)}" fill="${bar.color}"/>`,
      )
      if (scene.showValueLabels) {
        parts.push(
          `<text x="${fmt(bar.valueLabelX)}" y="${fmt(bar.valueLabelY)}" text-anchor="${bar.valueLabelAnchor}" fill="${surface.valueLabelColor}" font-size="10.5" class="pt-c-num">${escapeXml(bar.valueLabelText)}</text>`,
        )
      }
    }
  } else if (body.kind === 'pie') {
    for (const s of body.slices) {
      parts.push(
        `<path d="${s.path}" fill="${s.color}" fill-rule="evenodd" stroke="${surface.sliceStroke}" stroke-width="${s.isFullCircle ? '0' : '1.8'}"/>`,
      )
      if (scene.showValueLabels && s.showInsidePct) {
        parts.push(
          `<text x="${fmt(s.insideX)}" y="${fmt(s.insideY + 4)}" text-anchor="middle" fill="#FFFFFF" font-size="11" class="pt-c-num">${s.pct.toFixed(1)}%</text>`,
        )
      }
      if (scene.showValueLabels && s.showCallout && s.calloutPoints) {
        parts.push(
          `<polyline points="${s.calloutPoints}" fill="none" stroke="${surface.axisColor}" stroke-width="1"/>`,
        )
        parts.push(
          `<text x="${fmt(s.labelX)}" y="${fmt(s.labelY + 4)}" text-anchor="${s.labelAnchor}" fill="${surface.labelColor}" font-size="11" class="pt-c-label">${escapeXml(s.calloutText)}</text>`,
        )
      }
    }
    if (body.innerR >= body.outerR * 0.34) {
      parts.push(
        `<text x="${fmt(body.cx)}" y="${fmt(body.cy - 2)}" text-anchor="middle" fill="${surface.titleColor}" font-size="18" class="pt-c-num">${escapeXml(body.totalFormatted)}</text>`,
      )
      parts.push(
        `<text x="${fmt(body.cx)}" y="${fmt(body.cy + 16)}" text-anchor="middle" fill="${surface.subtitleColor}" font-size="10" letter-spacing="1.2" class="pt-c-label">${escapeXml(body.totalLabel)}</text>`,
      )
    }
  } else if (body.kind === 'radar') {
    if (scene.showGridlines) {
      for (const polyPts of body.ringPolygons) {
        parts.push(
          `<polygon points="${polyPts}" fill="none" stroke="${surface.gridColor}" stroke-width="1"/>`,
        )
      }
      for (const axis of body.axes) {
        parts.push(
          `<line x1="${fmt(body.cx)}" y1="${fmt(body.cy)}" x2="${fmt(axis.x2)}" y2="${fmt(axis.y2)}" stroke="${surface.gridColor}" stroke-width="1"/>`,
        )
      }
      for (const rl of body.ringLabels) {
        parts.push(
          `<text x="${fmt(rl.x)}" y="${fmt(rl.y)}" fill="${surface.tickColor}" font-size="9.5" class="pt-c-num">${escapeXml(rl.text)}</text>`,
        )
      }
    }
    for (const axis of body.axes) {
      parts.push(
        `<text x="${fmt(axis.labelX)}" y="${fmt(axis.labelY)}" text-anchor="${axis.anchor}" dominant-baseline="${axis.baseline}" fill="${surface.labelColor}" font-size="11.5" class="pt-c-label">${escapeXml(axis.label)}</text>`,
      )
    }
    for (const poly of body.polygons) {
      parts.push(
        `<polygon points="${poly.pointsAttr}" fill="${body.radarFill ? poly.color : 'none'}" fill-opacity="${body.radarFill ? '0.18' : '0'}" stroke="${poly.color}" stroke-width="2.4" stroke-linejoin="round"/>`,
      )
      for (const v of poly.vertices) {
        if (body.showDots) {
          parts.push(
            `<circle cx="${fmt(v.x)}" cy="${fmt(v.y)}" r="4" fill="${surface.bgFill ?? '#FFFFFF'}" stroke="${poly.color}" stroke-width="2.2"/>`,
          )
        }
        if (scene.showValueLabels) {
          parts.push(
            `<text x="${fmt(v.x)}" y="${fmt(v.y - 8)}" text-anchor="middle" fill="${surface.valueLabelColor}" font-size="9.5" class="pt-c-num">${escapeXml(v.valueLabelText)}</text>`,
          )
        }
      }
    }
  }

  parts.push('</svg>')
  return parts.join('\n')
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function makeSlugFilename(title: string, ext: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff\u3040-\u30ff]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42)
  return `${base || 'quick-chart'}.${ext}`
}

export function ChartMakerQuickTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [activePreset, setActivePreset] = useState<PresetId>('revenue')
  const [table, setTable] = useState<ChartTableData>(() => buildPreset('revenue', 'en').table)
  const [config, setConfig] = useState<ChartConfig>(() => {
    const initial = buildPreset('revenue', 'en').configPatch
    return {
      chartType: initial.chartType ?? 'bar',
      title: initial.title ?? 'Quarterly Revenue vs Costs',
      subtitle: initial.subtitle ?? 'FY 2026 Performance · USD Thousands',
      xAxisLabel: initial.xAxisLabel ?? 'Quarter',
      yAxisLabel: initial.yAxisLabel ?? 'Amount ($k)',
      unitPrefix: initial.unitPrefix ?? '$',
      unitSuffix: initial.unitSuffix ?? 'k',
      paletteId: initial.paletteId ?? 'editorial',
      bgMode: 'light',
      showGridlines: true,
      showValueLabels: true,
      legendPosition: 'top',
      aspectRatio: '16:9',
      smoothLine: true,
      areaFill: true,
      showDots: true,
      donutHoleRatio: 0.56,
      pieSeriesIndex: 0,
      radarFill: true,
    }
  })

  const [dataTab, setDataTab] = useState<DataInputTab>('table')
  const [csvDraft, setCsvDraft] = useState<string>(() =>
    serializeTableToCsv(buildPreset('revenue', 'en').table, 'Category'),
  )
  const [csvStatus, setCsvStatus] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  )
  const [exportStatus, setExportStatus] = useState<{
    tone: 'success' | 'danger'
    text: string
  } | null>(null)
  const [statsSeriesScope, setStatsSeriesScope] = useState<'all' | number>('all')
  const [hovered, setHovered] = useState<HoverInfo | null>(null)
  const [rowCounter, setRowCounter] = useState(10)

  // Keep exportStatus ephemeral
  useEffect(() => {
    if (!exportStatus) return
    const timer = window.setTimeout(() => setExportStatus(null), 2400)
    return () => window.clearTimeout(timer)
  }, [exportStatus])

  // Keep csvStatus ephemeral
  useEffect(() => {
    if (!csvStatus) return
    const timer = window.setTimeout(() => setCsvStatus(null), 2400)
    return () => window.clearTimeout(timer)
  }, [csvStatus])

  const updateTable = useCallback(
    (next: ChartTableData) => {
      setTable(next)
      setCsvDraft(serializeTableToCsv(next, copy.categoryCol))
      setConfig((prev) => ({
        ...prev,
        pieSeriesIndex: Math.min(prev.pieSeriesIndex, Math.max(0, next.series.length - 1)),
      }))
      setStatsSeriesScope((prev) =>
        typeof prev === 'number' && prev >= next.series.length ? 'all' : prev,
      )
    },
    [copy.categoryCol],
  )

  const handleLoadPreset = (presetId: PresetId) => {
    const payload = buildPreset(presetId, locale)
    setActivePreset(presetId)
    setTable(payload.table)
    setCsvDraft(serializeTableToCsv(payload.table, copy.categoryCol))
    setConfig((prev) => ({
      ...prev,
      ...payload.configPatch,
    }))
    setStatsSeriesScope('all')
    setHovered(null)
  }

  const scene = useMemo(() => computeChartScene(table, config, copy), [table, config, copy])
  const svgMarkup = useMemo(() => serializeChartSceneToSvg(scene), [scene])
  const activeColors = useMemo(
    () => getPaletteColors(config.paletteId, config.bgMode),
    [config.paletteId, config.bgMode],
  )

  // Summary statistics
  const stats = useMemo(() => {
    const seriesIndices =
      config.chartType === 'pie'
        ? [Math.min(config.pieSeriesIndex, Math.max(0, table.series.length - 1))]
        : statsSeriesScope === 'all'
          ? table.series.map((_, idx) => idx)
          : [Math.min(statsSeriesScope, Math.max(0, table.series.length - 1))]

    const entries: Array<{ value: number; rowLabel: string; seriesName: string }> = []
    for (const row of table.rows) {
      for (const sIdx of seriesIndices) {
        const value = parseNumericCell(row.values[sIdx])
        entries.push({
          value,
          rowLabel: row.label.trim() || '—',
          seriesName: table.series[sIdx]?.trim() || '—',
        })
      }
    }

    if (entries.length === 0) {
      return {
        total: 0,
        average: 0,
        min: 0,
        max: 0,
        minSub: '—',
        maxSub: '—',
        count: 0,
        seriesCount: 0,
      }
    }

    let rawTotal = 0
    let minEntry = entries[0]
    let maxEntry = entries[0]
    for (const item of entries) {
      rawTotal += item.value
      if (item.value < minEntry.value) minEntry = item
      if (item.value > maxEntry.value) maxEntry = item
    }

    const average = Number.isFinite(rawTotal)
      ? rawTotal / entries.length
      : entries.reduce((acc, item) => acc + item.value / entries.length, 0)
    const total = Number.isFinite(rawTotal)
      ? rawTotal
      : addFinite(0, average * entries.length)

    const formatLoc = (entry: { rowLabel: string; seriesName: string }) =>
      seriesIndices.length > 1 ? `${entry.rowLabel} · ${entry.seriesName}` : entry.rowLabel

    return {
      total,
      average: Number.isFinite(average) ? average : 0,
      min: minEntry.value,
      max: maxEntry.value,
      minSub: formatLoc(minEntry),
      maxSub: formatLoc(maxEntry),
      count: entries.length,
      seriesCount: seriesIndices.length,
    }
  }, [table, config.chartType, config.pieSeriesIndex, statsSeriesScope])

  const csvPreviewInfo = useMemo(() => {
    const parsed = parseDelimitedText(csvDraft)
    const delimName =
      parsed.delimiter === '\t'
        ? copy.delimTab
        : parsed.delimiter === ';'
          ? copy.delimSemicolon
          : copy.delimComma
    return {
      delimName,
      rows: parsed.table?.rows.length ?? 0,
      series: parsed.table?.series.length ?? 0,
      valid: Boolean(parsed.table),
    }
  }, [csvDraft, copy.delimComma, copy.delimSemicolon, copy.delimTab])

  // Table mutations
  const handleAddRow = () => {
    const nextIdx = rowCounter + 1
    setRowCounter(nextIdx)
    const newRow: DataRow = {
      id: `row-${nextIdx}`,
      label: `${copy.rowPrefix} ${table.rows.length + 1}`,
      values: table.series.map(() => '0'),
    }
    updateTable({ ...table, rows: [...table.rows, newRow] })
  }

  const handleRemoveRow = (rowIdx: number) => {
    if (table.rows.length <= 1) return
    updateTable({
      ...table,
      rows: table.rows.filter((_, idx) => idx !== rowIdx),
    })
  }

  const handleAddSeries = () => {
    const nextSeries = [...table.series, `${copy.seriesPrefix} ${table.series.length + 1}`]
    const nextRows = table.rows.map((row) => ({
      ...row,
      values: [...row.values, '0'],
    }))
    updateTable({ series: nextSeries, rows: nextRows })
  }

  const handleRemoveSeries = (sIdx: number) => {
    if (table.series.length <= 1) return
    updateTable({
      series: table.series.filter((_, idx) => idx !== sIdx),
      rows: table.rows.map((row) => ({
        ...row,
        values: row.values.filter((_, idx) => idx !== sIdx),
      })),
    })
  }

  const handleSeriesNameChange = (sIdx: number, name: string) => {
    const nextSeries = table.series.map((s, idx) => (idx === sIdx ? name : s))
    updateTable({ ...table, series: nextSeries })
  }

  const handleRowLabelChange = (rIdx: number, label: string) => {
    const nextRows = table.rows.map((row, idx) => (idx === rIdx ? { ...row, label } : row))
    updateTable({ ...table, rows: nextRows })
  }

  const handleCellChange = (rIdx: number, sIdx: number, raw: string) => {
    const nextRows = table.rows.map((row, idx) => {
      if (idx !== rIdx) return row
      const values = [...row.values]
      values[sIdx] = raw
      return { ...row, values }
    })
    updateTable({ ...table, rows: nextRows })
  }

  const handleTranspose = () => {
    if (table.rows.length === 0 || table.series.length === 0) return
    const nextSeries = table.rows.map((r, i) => r.label.trim() || `${copy.rowPrefix} ${i + 1}`)
    const nextRows: DataRow[] = table.series.map((sName, sIdx) => ({
      id: `tr-${sIdx}-${Date.now().toString(36)}`,
      label: sName.trim() || `${copy.seriesPrefix} ${sIdx + 1}`,
      values: table.rows.map((r) => r.values[sIdx] ?? '0'),
    }))
    updateTable({ series: nextSeries, rows: nextRows })
  }

  const handleSort = (direction: 'asc' | 'desc') => {
    const sortIdx =
      config.chartType === 'pie'
        ? Math.min(config.pieSeriesIndex, Math.max(0, table.series.length - 1))
        : typeof statsSeriesScope === 'number'
          ? Math.min(statsSeriesScope, Math.max(0, table.series.length - 1))
          : 0
    const sorted = [...table.rows].sort((a, b) => {
      const av = parseNumericCell(a.values[sortIdx])
      const bv = parseNumericCell(b.values[sortIdx])
      return direction === 'asc' ? av - bv : bv - av
    })
    updateTable({ ...table, rows: sorted })
  }

  const handleApplyCsv = () => {
    const parsed = parseDelimitedText(csvDraft)
    if (!parsed.table) {
      setCsvStatus({ tone: 'danger', text: copy.csvEmptyError })
      return
    }
    setTable(parsed.table)
    setConfig((prev) => ({
      ...prev,
      pieSeriesIndex: Math.min(
        prev.pieSeriesIndex,
        Math.max(0, (parsed.table?.series.length ?? 1) - 1),
      ),
    }))
    setStatsSeriesScope('all')
    setCsvStatus({ tone: 'success', text: copy.csvApplied })
  }

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    triggerBlobDownload(blob, makeSlugFilename(config.title, 'svg'))
    setExportStatus({ tone: 'success', text: copy.svgSaved })
  }

  const handleDownloadCsv = () => {
    const csvContent = serializeTableToCsv(table, copy.categoryCol)
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8' })
    triggerBlobDownload(blob, makeSlugFilename(config.title, 'csv'))
    setExportStatus({ tone: 'success', text: copy.csvSaved })
  }

  const handleDownloadPng2x = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)
    const img = new window.Image()
    img.onload = () => {
      try {
        const scaleFactor = 2
        const canvas = document.createElement('canvas')
        canvas.width = scene.width * scaleFactor
        canvas.height = scene.height * scaleFactor
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          URL.revokeObjectURL(url)
          setExportStatus({ tone: 'danger', text: copy.pngError })
          return
        }
        ctx.scale(scaleFactor, scaleFactor)
        ctx.drawImage(img, 0, 0, scene.width, scene.height)
        canvas.toBlob(
          (pngBlob) => {
            URL.revokeObjectURL(url)
            if (!pngBlob) {
              setExportStatus({ tone: 'danger', text: copy.pngError })
              return
            }
            triggerBlobDownload(pngBlob, makeSlugFilename(config.title, 'png'))
            setExportStatus({ tone: 'success', text: copy.pngSaved })
          },
          'image/png',
        )
      } catch {
        URL.revokeObjectURL(url)
        setExportStatus({ tone: 'danger', text: copy.pngError })
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      setExportStatus({ tone: 'danger', text: copy.pngError })
    }
    img.src = url
  }

  const chartTypeButtons: Array<{ id: ChartType; icon: typeof BarChart3 }> = [
    { id: 'bar', icon: BarChart3 },
    { id: 'stacked-bar', icon: Layers },
    { id: 'horizontal-bar', icon: BarChartHorizontal },
    { id: 'line', icon: TrendingUp },
    { id: 'pie', icon: PieChart },
    { id: 'radar', icon: Radar },
  ]

  const isCartesian =
    config.chartType === 'bar' ||
    config.chartType === 'stacked-bar' ||
    config.chartType === 'horizontal-bar' ||
    config.chartType === 'line'

  return (
    <div className="space-y-5">
      {/* Top Bar: Presets + Chart Type Selector */}
      <ToolPanel className="p-3.5 sm:p-4">
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label mr-1 inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                {copy.presetsLabel}
              </span>
              {(['revenue', 'mau', 'skills', 'market'] as PresetId[]).map((pid) => {
                const presetMeta = copy.presets[pid]
                const isSelected = activePreset === pid
                return (
                  <ToolButton
                    key={pid}
                    variant={isSelected ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => handleLoadPreset(pid)}
                  >
                    <span>{presetMeta.name}</span>
                    <span className="opacity-70">· {presetMeta.tag}</span>
                  </ToolButton>
                )
              })}
            </div>
            {exportStatus && (
              <ToolBadge tone={exportStatus.tone === 'success' ? 'success' : 'danger'}>
                {exportStatus.tone === 'success' && <Check className="h-3 w-3" />}
                {exportStatus.text}
              </ToolBadge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {chartTypeButtons.map(({ id, icon: Icon }) => {
              const active = config.chartType === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setConfig((prev) => ({ ...prev, chartType: id }))
                    setHovered(null)
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold transition-colors',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{copy.chartTypes[id]}</span>
                </button>
              )
            })}
          </div>
        </div>
      </ToolPanel>

      {/* Main Workspace: Preview + Stats + Data (Left) & Style Controls (Right) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left / Primary Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Live Chart Canvas Panel */}
          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {(['16:9', '4:3', '1:1'] as AspectRatioId[]).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, aspectRatio: ratio }))}
                      className={cn(
                        'cursor-pointer px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                        config.aspectRatio === ratio
                          ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadSvg}>
                  <FileCode2 className="h-3.5 w-3.5" />
                  {copy.exportSvg}
                </ToolButton>
                <ToolButton variant="primary" size="sm" onClick={handleDownloadPng2x}>
                  <ImageIcon className="h-3.5 w-3.5" />
                  {copy.exportPng}
                </ToolButton>
                <CopyButton value={svgMarkup} label={copy.copySvg} />
              </div>
            }
          >
            {/* Interactive Preview Stage */}
            <div
              className="relative w-full overflow-hidden border border-[var(--pt-border)]"
              style={
                config.bgMode === 'transparent'
                  ? {
                      backgroundColor: '#f8fafc',
                      backgroundImage:
                        'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                    }
                  : {
                      backgroundColor:
                        config.bgMode === 'dark' ? '#111318' : '#FAF8F4',
                    }
              }
              onMouseLeave={() => setHovered(null)}
            >
              <ChartSvgCanvas
                scene={scene}
                hoveredId={hovered?.id ?? null}
                onHover={setHovered}
              />

              {/* Floating Interactive Hover Tooltip */}
              {hovered && (
                <div
                  className="pointer-events-none absolute z-20 min-w-[156px] border border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs shadow-lg"
                  style={{
                    left: `${Math.min(96, Math.max(4, (hovered.x / scene.width) * 100))}%`,
                    top: `${Math.min(92, Math.max(8, (hovered.y / scene.height) * 100))}%`,
                    transform: `translate(${hovered.x / scene.width > 0.68 ? '-106%' : hovered.x / scene.width < 0.25 ? '8%' : '-50%'}, ${hovered.y / scene.height < 0.24 ? '14%' : '-114%'})`,
                  }}
                >
                  <div className="mb-1 flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: hovered.color }}
                    />
                    <span className="font-semibold text-[var(--pt-ink)]">
                      {hovered.rowLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-xs text-[var(--pt-ink-muted)]">
                    <span>{hovered.seriesName}</span>
                    <span className="pt-mono font-bold text-[var(--pt-ink)]">
                      {formatValueWithUnits(
                        hovered.value,
                        config.unitPrefix,
                        config.unitSuffix,
                      )}
                    </span>
                  </div>
                  {hovered.pct !== null && (
                    <div className="mt-0.5 flex items-baseline justify-between gap-3 text-xs text-[var(--pt-ink-muted)]">
                      <span>
                        {hovered.pctContext === 'pie'
                          ? copy.tooltipSharePie
                          : hovered.pctContext === 'row'
                            ? copy.tooltipShareRow
                            : copy.tooltipShareSeries}
                      </span>
                      <span className="pt-mono font-semibold text-[var(--pt-accent)]">
                        {hovered.pct.toFixed(1)}%
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Chart-Type Specific Quick Controls */}
            {config.chartType === 'line' && (
              <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
                <ToolToggle
                  checked={config.smoothLine}
                  onChange={(v) => setConfig((prev) => ({ ...prev, smoothLine: v }))}
                  label={copy.lineOptions.smooth}
                />
                <ToolToggle
                  checked={config.areaFill}
                  onChange={(v) => setConfig((prev) => ({ ...prev, areaFill: v }))}
                  label={copy.lineOptions.area}
                />
                <ToolToggle
                  checked={config.showDots}
                  onChange={(v) => setConfig((prev) => ({ ...prev, showDots: v }))}
                  label={copy.lineOptions.dots}
                />
              </div>
            )}

            {config.chartType === 'pie' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-[var(--pt-ink)]">
                    <span className="pt-label">{copy.pieOptions.holeRatio}</span>
                    <input
                      type="range"
                      min={0}
                      max={75}
                      step={5}
                      value={Math.round(config.donutHoleRatio * 100)}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          donutHoleRatio: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-28 accent-[var(--pt-accent)]"
                    />
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {Math.round(config.donutHoleRatio * 100)}% (
                      {config.donutHoleRatio > 0.02
                        ? copy.pieOptions.donutMode
                        : copy.pieOptions.pieMode}
                      )
                    </span>
                  </label>
                  {table.series.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="pt-label">{copy.pieOptions.activeSeries}</span>
                      <ToolSelect
                        value={config.pieSeriesIndex}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            pieSeriesIndex: Number(e.target.value),
                          }))
                        }
                        className="py-1 text-xs"
                      >
                        {table.series.map((sName, idx) => (
                          <option key={idx} value={idx}>
                            {sName || `${copy.seriesPrefix} ${idx + 1}`}
                          </option>
                        ))}
                      </ToolSelect>
                    </div>
                  )}
                </div>
                {scene.body.kind === 'pie' && scene.body.hasNegatives && (
                  <ToolBadge tone="neutral">{copy.pieOptions.negativeNote}</ToolBadge>
                )}
              </div>
            )}

            {config.chartType === 'radar' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-4">
                  <ToolToggle
                    checked={config.radarFill}
                    onChange={(v) => setConfig((prev) => ({ ...prev, radarFill: v }))}
                    label={copy.radarOptions.fill}
                  />
                  <ToolToggle
                    checked={config.showDots}
                    onChange={(v) => setConfig((prev) => ({ ...prev, showDots: v }))}
                    label={copy.radarOptions.dots}
                  />
                </div>
                {scene.body.kind === 'radar' && scene.body.fewAxesWarning && (
                  <ToolBadge tone="neutral">{copy.radarOptions.fewAxesNote}</ToolBadge>
                )}
              </div>
            )}
          </ToolPanel>

          {/* Summary Statistics Bar */}
          <ToolPanel
            eyebrow={copy.statsEyebrow}
            title={copy.statsTitle}
            actions={
              config.chartType !== 'pie' && table.series.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1">
                  <ToolButton
                    variant={statsSeriesScope === 'all' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setStatsSeriesScope('all')}
                  >
                    {copy.statsScopeAll}
                  </ToolButton>
                  {table.series.map((sName, idx) => (
                    <ToolButton
                      key={idx}
                      variant={statsSeriesScope === idx ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setStatsSeriesScope(idx)}
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: activeColors[idx % activeColors.length] }}
                      />
                      {truncateText(sName || `${copy.seriesPrefix} ${idx + 1}`, 12)}
                    </ToolButton>
                  ))}
                </div>
              ) : null
            }
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label={copy.statTotal}
                value={formatValueWithUnits(stats.total, config.unitPrefix, config.unitSuffix)}
                sub={copy.statPointsSub(stats.count, stats.seriesCount)}
              />
              <StatTile
                label={copy.statAverage}
                value={formatValueWithUnits(stats.average, config.unitPrefix, config.unitSuffix)}
                sub={
                  config.chartType === 'pie'
                    ? table.series[config.pieSeriesIndex] || copy.seriesPrefix
                    : statsSeriesScope === 'all'
                      ? copy.statsScopeAll
                      : table.series[statsSeriesScope] || copy.seriesPrefix
                }
              />
              <StatTile
                label={copy.statMin}
                value={formatValueWithUnits(stats.min, config.unitPrefix, config.unitSuffix)}
                sub={truncateText(stats.minSub, 24)}
              />
              <StatTile
                label={copy.statMax}
                value={formatValueWithUnits(stats.max, config.unitPrefix, config.unitSuffix)}
                sub={truncateText(stats.maxSub, 24)}
              />
            </div>
          </ToolPanel>

          {/* Data Studio Panel (Spreadsheet + CSV/TSV Synced) */}
          <ToolPanel
            eyebrow={copy.dataEyebrow}
            title={copy.dataTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={dataTab === 'table' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setDataTab('table')}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {copy.tabTable}
                </ToolButton>
                <ToolButton
                  variant={dataTab === 'csv' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setCsvDraft(serializeTableToCsv(table, copy.categoryCol))
                    setDataTab('csv')
                  }}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {copy.tabCsv}
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadCsv}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.exportCsv}
                </ToolButton>
              </div>
            }
          >
            {dataTab === 'table' ? (
              <div className="space-y-3">
                {/* Table Quick Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton variant="secondary" size="sm" onClick={handleAddRow}>
                      <Plus className="h-3.5 w-3.5" />
                      {copy.addRow}
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={handleAddSeries}>
                      <Plus className="h-3.5 w-3.5" />
                      {copy.addSeries}
                    </ToolButton>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton variant="ghost" size="sm" onClick={handleTranspose}>
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      {copy.transpose}
                    </ToolButton>
                    <ToolButton variant="ghost" size="sm" onClick={() => handleSort('asc')}>
                      <ArrowUp className="h-3.5 w-3.5" />
                      {copy.sortAsc}
                    </ToolButton>
                    <ToolButton variant="ghost" size="sm" onClick={() => handleSort('desc')}>
                      <ArrowDown className="h-3.5 w-3.5" />
                      {copy.sortDesc}
                    </ToolButton>
                  </div>
                </div>

                {/* Editable Spreadsheet Table */}
                <div className="overflow-x-auto border border-[var(--pt-border)]">
                  <table className="w-full min-w-[460px] border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                        <th className="w-40 px-2.5 py-2 text-left font-semibold text-[var(--pt-ink-muted)]">
                          {copy.categoryCol}
                        </th>
                        {table.series.map((sName, sIdx) => (
                          <th key={sIdx} className="min-w-[120px] px-2 py-2 text-left">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                                style={{
                                  backgroundColor:
                                    config.chartType === 'pie'
                                      ? sIdx === config.pieSeriesIndex
                                        ? activeColors[0]
                                        : 'var(--pt-border-strong)'
                                      : activeColors[sIdx % activeColors.length],
                                }}
                              />
                              <ToolInput
                                value={sName}
                                onChange={(e) => handleSeriesNameChange(sIdx, e.target.value)}
                                className="w-full px-2 py-1 text-xs font-semibold"
                                aria-label={`${copy.seriesPrefix} ${sIdx + 1}`}
                              />
                              {table.series.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSeries(sIdx)}
                                  title={copy.removeSeriesTitle}
                                  className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </th>
                        ))}
                        <th className="w-9 px-1.5 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, rIdx) => (
                        <tr
                          key={row.id}
                          className="border-b border-[var(--pt-border-subtle)] last:border-b-0 hover:bg-[var(--pt-surface-alt)]/50"
                        >
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-1.5">
                              {config.chartType === 'pie' && (
                                <span
                                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                                  style={{
                                    backgroundColor: activeColors[rIdx % activeColors.length],
                                  }}
                                />
                              )}
                              <ToolInput
                                value={row.label}
                                onChange={(e) => handleRowLabelChange(rIdx, e.target.value)}
                                className="w-full px-2 py-1 text-xs"
                              />
                            </div>
                          </td>
                          {table.series.map((_, sIdx) => (
                            <td key={sIdx} className="px-2 py-1.5">
                              <ToolInput
                                type="text"
                                inputMode="decimal"
                                value={row.values[sIdx] ?? ''}
                                onChange={(e) => handleCellChange(rIdx, sIdx, e.target.value)}
                                className="pt-mono w-full px-2 py-1 text-right text-xs"
                              />
                            </td>
                          ))}
                          <td className="px-1.5 py-1.5 text-center">
                            <button
                              type="button"
                              disabled={table.rows.length <= 1}
                              onClick={() => handleRemoveRow(rIdx)}
                              title={copy.removeRowTitle}
                              className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.csvHint}</p>
                  <ToolBadge tone={csvPreviewInfo.valid ? 'neutral' : 'danger'}>
                    {csvPreviewInfo.valid
                      ? copy.csvDetected(
                          csvPreviewInfo.delimName,
                          csvPreviewInfo.rows,
                          csvPreviewInfo.series,
                        )
                      : copy.csvEmptyError}
                  </ToolBadge>
                </div>

                <ToolTextarea
                  rows={8}
                  value={csvDraft}
                  onChange={(e) => setCsvDraft(e.target.value)}
                  placeholder={copy.csvPlaceholder}
                  className="pt-mono w-full text-xs leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton variant="primary" size="sm" onClick={handleApplyCsv}>
                      <Check className="h-3.5 w-3.5" />
                      {copy.csvApply}
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setCsvDraft(serializeTableToCsv(table, copy.categoryCol))}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {copy.csvReset}
                    </ToolButton>
                  </div>
                  {csvStatus && (
                    <ToolBadge tone={csvStatus.tone === 'success' ? 'success' : 'danger'}>
                      {csvStatus.text}
                    </ToolBadge>
                  )}
                </div>
              </div>
            )}
          </ToolPanel>
        </div>

        {/* Right / Sidebar Style & Customization Column */}
        <div className="space-y-5 xl:col-span-4">
          <ToolPanel
            eyebrow={copy.designEyebrow}
            title={copy.designTitle}
            actions={<SlidersHorizontal className="h-4 w-4 text-[var(--pt-ink-muted)]" />}
          >
            <div className="space-y-4">
              {/* Titles */}
              <ToolField label={copy.fieldChartTitle}>
                <ToolInput
                  value={config.title}
                  onChange={(e) => setConfig((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder={copy.placeholderTitle}
                />
              </ToolField>

              <ToolField label={copy.fieldSubtitle}>
                <ToolInput
                  value={config.subtitle}
                  onChange={(e) => setConfig((prev) => ({ ...prev, subtitle: e.target.value }))}
                  placeholder={copy.placeholderSubtitle}
                />
              </ToolField>

              {/* Axis Labels */}
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label={copy.fieldXAxis}>
                  <ToolInput
                    value={config.xAxisLabel}
                    disabled={!isCartesian}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, xAxisLabel: e.target.value }))
                    }
                    placeholder={copy.placeholderXAxis}
                    className={!isCartesian ? 'opacity-50' : undefined}
                  />
                </ToolField>
                <ToolField label={copy.fieldYAxis}>
                  <ToolInput
                    value={config.yAxisLabel}
                    disabled={!isCartesian}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, yAxisLabel: e.target.value }))
                    }
                    placeholder={copy.placeholderYAxis}
                    className={!isCartesian ? 'opacity-50' : undefined}
                  />
                </ToolField>
              </div>
              {!isCartesian && (
                <p className="-mt-2 text-xs text-[var(--pt-ink-muted)]">
                  {copy.axisUnusedHint}
                </p>
              )}

              {/* Unit Prefix / Suffix */}
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label={copy.fieldPrefix} hint="$, ¥, €">
                  <ToolInput
                    value={config.unitPrefix}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, unitPrefix: e.target.value }))
                    }
                    placeholder="$"
                    className="pt-mono"
                  />
                </ToolField>
                <ToolField label={copy.fieldSuffix} hint="%, k, M">
                  <ToolInput
                    value={config.unitSuffix}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, unitSuffix: e.target.value }))
                    }
                    placeholder="k"
                    className="pt-mono"
                  />
                </ToolField>
              </div>

              {/* Color Palettes */}
              <ToolField
                label={copy.fieldPalette}
                actions={<Palette className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />}
              >
                <div className="grid grid-cols-2 gap-2">
                  {PALETTES.map((palette) => {
                    const selected = config.paletteId === palette.id
                    const previewSwatches =
                      config.bgMode === 'dark' && palette.darkColors
                        ? palette.darkColors
                        : palette.colors
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, paletteId: palette.id }))}
                        className={cn(
                          'flex cursor-pointer flex-col gap-1.5 border p-2 text-left transition-colors',
                          selected
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]',
                        )}
                      >
                        <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {copy.palettes[palette.id]}
                        </span>
                        <div className="flex items-center gap-1">
                          {previewSwatches.slice(0, 6).map((hex, i) => (
                            <span
                              key={i}
                              className="h-3 flex-1 rounded-xs border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              {/* Background Mode */}
              <ToolField label={copy.fieldBackground}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['transparent', 'light', 'dark'] as BackgroundMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, bgMode: mode }))}
                      className={cn(
                        'cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors',
                        config.bgMode === mode
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                      )}
                    >
                      {copy.backgrounds[mode]}
                    </button>
                  ))}
                </div>
              </ToolField>

              {/* Legend Position */}
              <ToolField label={copy.fieldLegend}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['top', 'bottom', 'hidden'] as LegendPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, legendPosition: pos }))}
                      className={cn(
                        'cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors',
                        config.legendPosition === pos
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                      )}
                    >
                      {copy.legends[pos]}
                    </button>
                  ))}
                </div>
              </ToolField>

              {/* Display Toggles */}
              <div className="flex flex-col gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                <ToolToggle
                  checked={config.showGridlines}
                  onChange={(v) => setConfig((prev) => ({ ...prev, showGridlines: v }))}
                  label={copy.toggleGridlines}
                />
                <ToolToggle
                  checked={config.showValueLabels}
                  onChange={(v) => setConfig((prev) => ({ ...prev, showValueLabels: v }))}
                  label={copy.toggleValueLabels}
                />
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}

function ChartSvgCanvas({
  scene,
  hoveredId,
  onHover,
}: {
  scene: ChartScene
  hoveredId: string | null
  onHover: (info: HoverInfo | null) => void
}) {
  const { width, height, surface, body } = scene
  const legendLayout = useMemo(
    () =>
      scene.legendPosition !== 'hidden'
        ? computeLegendLayout(scene.legendItems, width, scene.legendY)
        : [],
    [scene.legendItems, scene.legendPosition, scene.legendY, width],
  )

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={scene.title || 'Chart Preview'}
    >
      <defs>
        <style>{SVG_FONT_STYLE}</style>
        {body.kind === 'line' &&
          body.areaFill &&
          body.seriesLines.map((s) => (
            <linearGradient
              key={s.seriesIdx}
              id={`preview-area-grad-${s.seriesIdx}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={s.color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
      </defs>

      {surface.bgFill && (
        <rect
          x={0.5}
          y={0.5}
          width={width - 1}
          height={height - 1}
          rx={12}
          fill={surface.bgFill}
          stroke={surface.bgStroke ?? 'none'}
          strokeWidth={1}
        />
      )}

      {scene.title && (
        <text
          x={width / 2}
          y={scene.titleY}
          textAnchor="middle"
          fill={surface.titleColor}
          fontSize={20}
          className="pt-c-title"
        >
          {scene.title}
        </text>
      )}
      {scene.subtitle && (
        <text
          x={width / 2}
          y={scene.subtitleY}
          textAnchor="middle"
          fill={surface.subtitleColor}
          fontSize={12.5}
          className="pt-c-sub"
        >
          {scene.subtitle}
        </text>
      )}

      {legendLayout.length > 0 && (
        <g>
          {legendLayout.map((item, idx) => (
            <g key={idx}>
              <rect
                x={item.x}
                y={item.y - 9}
                width={10}
                height={10}
                rx={2.5}
                fill={item.color}
              />
              <text
                x={item.x + 15}
                y={item.y}
                fill={surface.labelColor}
                fontSize={11.5}
                className="pt-c-label"
              >
                {item.label}
              </text>
            </g>
          ))}
        </g>
      )}

      {body.kind === 'empty' && (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          fill={surface.subtitleColor}
          fontSize={14}
          className="pt-c-sub"
        >
          {body.message}
        </text>
      )}

      {(body.kind === 'vertical-bar' ||
        body.kind === 'stacked-bar' ||
        body.kind === 'line') && (
        <g>
          {body.ticks.map((tick, idx) => {
            const isZero = tick.value === 0
            return (
              <g key={idx}>
                {scene.showGridlines && (
                  <line
                    x1={body.plot.x}
                    y1={tick.pos}
                    x2={body.plot.x + body.plot.w}
                    y2={tick.pos}
                    stroke={isZero ? surface.zeroLineColor : surface.gridColor}
                    strokeWidth={isZero ? 1.2 : 1}
                    strokeDasharray={isZero ? undefined : '3 3'}
                  />
                )}
                <text
                  x={body.plot.x - 10}
                  y={tick.pos + 4}
                  textAnchor="end"
                  fill={surface.tickColor}
                  fontSize={11}
                  className="pt-c-num"
                >
                  {tick.label}
                </text>
              </g>
            )
          })}

          <line
            x1={body.plot.x}
            y1={body.zeroY}
            x2={body.plot.x + body.plot.w}
            y2={body.zeroY}
            stroke={surface.axisColor}
            strokeWidth={1.25}
          />

          {body.categories.map((cat, idx) => (
            <text
              key={idx}
              x={cat.x}
              y={body.plot.y + body.plot.h + 18}
              textAnchor="middle"
              fill={surface.labelColor}
              fontSize={11.5}
              className="pt-c-label"
            >
              {cat.label}
            </text>
          ))}

          {scene.xAxisLabel && (
            <text
              x={body.plot.x + body.plot.w / 2}
              y={body.plot.y + body.plot.h + 40}
              textAnchor="middle"
              fill={surface.subtitleColor}
              fontSize={11.5}
              className="pt-c-label"
            >
              {scene.xAxisLabel}
            </text>
          )}
          {scene.yAxisLabel && (
            <text
              x={18}
              y={body.plot.y + body.plot.h / 2}
              textAnchor="middle"
              fill={surface.subtitleColor}
              fontSize={11.5}
              className="pt-c-label"
              transform={`rotate(-90 18 ${body.plot.y + body.plot.h / 2})`}
            >
              {scene.yAxisLabel}
            </text>
          )}

          {body.kind === 'vertical-bar' &&
            body.bars.map((bar) => {
              const isHovered = hoveredId === bar.id
              const dimmed = hoveredId !== null && !isHovered
              return (
                <g
                  key={bar.id}
                  style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
                  opacity={dimmed ? 0.55 : 1}
                  onMouseEnter={() =>
                    onHover({
                      id: bar.id,
                      x: bar.tooltipX,
                      y: bar.tooltipY,
                      color: bar.color,
                      seriesName: bar.seriesName,
                      rowLabel: bar.rowLabel,
                      value: bar.value,
                      pct: bar.pct,
                      pctContext: bar.pctContext,
                    })
                  }
                >
                  <rect
                    x={bar.x}
                    y={bar.y}
                    width={bar.w}
                    height={bar.h}
                    rx={bar.rx}
                    fill={bar.color}
                    stroke={isHovered ? surface.titleColor : 'none'}
                    strokeWidth={isHovered ? 1.5 : 0}
                  />
                  {scene.showValueLabels && (
                    <text
                      x={bar.valueLabelX}
                      y={bar.valueLabelY}
                      textAnchor={bar.valueLabelAnchor}
                      fill={surface.valueLabelColor}
                      fontSize={10.5}
                      className="pt-c-num"
                    >
                      {bar.valueLabelText}
                    </text>
                  )}
                </g>
              )
            })}

          {body.kind === 'stacked-bar' && (
            <>
              {body.segments.map((seg) => {
                const isHovered = hoveredId === seg.id
                const dimmed = hoveredId !== null && !isHovered
                return (
                  <g
                    key={seg.id}
                    style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
                    opacity={dimmed ? 0.55 : 1}
                    onMouseEnter={() =>
                      onHover({
                        id: seg.id,
                        x: seg.tooltipX,
                        y: seg.tooltipY,
                        color: seg.color,
                        seriesName: seg.seriesName,
                        rowLabel: seg.rowLabel,
                        value: seg.value,
                        pct: seg.pct,
                        pctContext: seg.pctContext,
                      })
                    }
                  >
                    <rect
                      x={seg.x}
                      y={seg.y}
                      width={seg.w}
                      height={seg.h}
                      fill={seg.color}
                      stroke={isHovered ? surface.titleColor : surface.sliceStroke}
                      strokeWidth={isHovered ? 1.6 : 0.75}
                    />
                    {scene.showValueLabels && seg.insideLabel && (
                      <text
                        x={seg.centerX}
                        y={seg.centerY + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={10}
                        className="pt-c-num"
                      >
                        {seg.insideLabel}
                      </text>
                    )}
                  </g>
                )
              })}
              {scene.showValueLabels &&
                body.totals.map((t, idx) => (
                  <text
                    key={idx}
                    x={t.x}
                    y={t.y}
                    textAnchor="middle"
                    fill={surface.valueLabelColor}
                    fontSize={10.5}
                    className="pt-c-num"
                  >
                    {t.text}
                  </text>
                ))}
            </>
          )}

          {body.kind === 'line' &&
            body.seriesLines.map((s) => (
              <g key={s.seriesIdx}>
                {s.areaPath && (
                  <path
                    d={s.areaPath}
                    fill={`url(#preview-area-grad-${s.seriesIdx})`}
                    pointerEvents="none"
                  />
                )}
                <path
                  d={s.strokePath}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
                {s.points.map((pt) => {
                  const isHovered = hoveredId === pt.id
                  return (
                    <g
                      key={pt.id}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() =>
                        onHover({
                          id: pt.id,
                          x: pt.x,
                          y: pt.y,
                          color: pt.color,
                          seriesName: pt.seriesName,
                          rowLabel: pt.rowLabel,
                          value: pt.value,
                          pct: pt.pct,
                          pctContext: pt.pctContext,
                        })
                      }
                    >
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      {(body.showDots || isHovered) && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 6 : 4.2}
                          fill={surface.bgFill ?? '#FFFFFF'}
                          stroke={pt.color}
                          strokeWidth={isHovered ? 3 : 2.4}
                        />
                      )}
                      {scene.showValueLabels && (
                        <text
                          x={pt.x}
                          y={pt.valueLabelY}
                          textAnchor="middle"
                          fill={surface.valueLabelColor}
                          fontSize={10.5}
                          className="pt-c-num"
                          pointerEvents="none"
                        >
                          {pt.valueLabelText}
                        </text>
                      )}
                    </g>
                  )
                })}
              </g>
            ))}
        </g>
      )}

      {body.kind === 'horizontal-bar' && (
        <g>
          {body.ticks.map((tick, idx) => {
            const isZero = tick.value === 0
            return (
              <g key={idx}>
                {scene.showGridlines && (
                  <line
                    x1={tick.pos}
                    y1={body.plot.y}
                    x2={tick.pos}
                    y2={body.plot.y + body.plot.h}
                    stroke={isZero ? surface.zeroLineColor : surface.gridColor}
                    strokeWidth={isZero ? 1.2 : 1}
                    strokeDasharray={isZero ? undefined : '3 3'}
                  />
                )}
                <text
                  x={tick.pos}
                  y={body.plot.y + body.plot.h + 18}
                  textAnchor="middle"
                  fill={surface.tickColor}
                  fontSize={11}
                  className="pt-c-num"
                >
                  {tick.label}
                </text>
              </g>
            )
          })}

          <line
            x1={body.zeroX}
            y1={body.plot.y}
            x2={body.zeroX}
            y2={body.plot.y + body.plot.h}
            stroke={surface.axisColor}
            strokeWidth={1.25}
          />

          {body.categories.map((cat, idx) => (
            <text
              key={idx}
              x={body.plot.x - 10}
              y={cat.y + 4}
              textAnchor="end"
              fill={surface.labelColor}
              fontSize={11.5}
              className="pt-c-label"
            >
              {cat.label}
            </text>
          ))}

          {scene.xAxisLabel && (
            <text
              x={body.plot.x + body.plot.w / 2}
              y={body.plot.y + body.plot.h + 40}
              textAnchor="middle"
              fill={surface.subtitleColor}
              fontSize={11.5}
              className="pt-c-label"
            >
              {scene.xAxisLabel}
            </text>
          )}
          {scene.yAxisLabel && (
            <text
              x={18}
              y={body.plot.y + body.plot.h / 2}
              textAnchor="middle"
              fill={surface.subtitleColor}
              fontSize={11.5}
              className="pt-c-label"
              transform={`rotate(-90 18 ${body.plot.y + body.plot.h / 2})`}
            >
              {scene.yAxisLabel}
            </text>
          )}

          {body.bars.map((bar) => {
            const isHovered = hoveredId === bar.id
            const dimmed = hoveredId !== null && !isHovered
            return (
              <g
                key={bar.id}
                style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
                opacity={dimmed ? 0.55 : 1}
                onMouseEnter={() =>
                  onHover({
                    id: bar.id,
                    x: bar.tooltipX,
                    y: bar.tooltipY,
                    color: bar.color,
                    seriesName: bar.seriesName,
                    rowLabel: bar.rowLabel,
                    value: bar.value,
                    pct: bar.pct,
                    pctContext: bar.pctContext,
                  })
                }
              >
                <rect
                  x={bar.x}
                  y={bar.y}
                  width={bar.w}
                  height={bar.h}
                  rx={bar.rx}
                  fill={bar.color}
                  stroke={isHovered ? surface.titleColor : 'none'}
                  strokeWidth={isHovered ? 1.5 : 0}
                />
                {scene.showValueLabels && (
                  <text
                    x={bar.valueLabelX}
                    y={bar.valueLabelY}
                    textAnchor={bar.valueLabelAnchor}
                    fill={surface.valueLabelColor}
                    fontSize={10.5}
                    className="pt-c-num"
                  >
                    {bar.valueLabelText}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      )}

      {body.kind === 'pie' && (
        <g>
          {body.slices.map((s) => {
            const isHovered = hoveredId === s.id
            const dimmed = hoveredId !== null && !isHovered
            return (
              <g
                key={s.id}
                style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
                opacity={dimmed ? 0.6 : 1}
                onMouseEnter={() =>
                  onHover({
                    id: s.id,
                    x: s.tooltipX,
                    y: s.tooltipY,
                    color: s.color,
                    seriesName: body.activeSeriesName,
                    rowLabel: s.rowLabel,
                    value: s.value,
                    pct: s.pct,
                    pctContext: 'pie',
                  })
                }
              >
                <path
                  d={s.path}
                  fill={s.color}
                  fillRule="evenodd"
                  stroke={isHovered ? surface.titleColor : surface.sliceStroke}
                  strokeWidth={isHovered ? 2.4 : s.isFullCircle ? 0 : 1.8}
                />
                {scene.showValueLabels && s.showInsidePct && (
                  <text
                    x={s.insideX}
                    y={s.insideY + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={11}
                    className="pt-c-num"
                    pointerEvents="none"
                  >
                    {s.pct.toFixed(1)}%
                  </text>
                )}
                {scene.showValueLabels && s.showCallout && s.calloutPoints && (
                  <g pointerEvents="none">
                    <polyline
                      points={s.calloutPoints}
                      fill="none"
                      stroke={surface.axisColor}
                      strokeWidth={1}
                    />
                    <text
                      x={s.labelX}
                      y={s.labelY + 4}
                      textAnchor={s.labelAnchor}
                      fill={surface.labelColor}
                      fontSize={11}
                      className="pt-c-label"
                    >
                      {s.calloutText}
                    </text>
                  </g>
                )}
              </g>
            )
          })}

          {body.innerR >= body.outerR * 0.34 && (
            <g pointerEvents="none">
              <text
                x={body.cx}
                y={body.cy - 2}
                textAnchor="middle"
                fill={surface.titleColor}
                fontSize={18}
                className="pt-c-num"
              >
                {body.totalFormatted}
              </text>
              <text
                x={body.cx}
                y={body.cy + 16}
                textAnchor="middle"
                fill={surface.subtitleColor}
                fontSize={10}
                letterSpacing={1.2}
                className="pt-c-label"
              >
                {body.totalLabel}
              </text>
            </g>
          )}
        </g>
      )}

      {body.kind === 'radar' && (
        <g>
          {scene.showGridlines && (
            <g pointerEvents="none">
              {body.ringPolygons.map((pts, idx) => (
                <polygon
                  key={idx}
                  points={pts}
                  fill="none"
                  stroke={surface.gridColor}
                  strokeWidth={1}
                />
              ))}
              {body.axes.map((axis) => (
                <line
                  key={axis.rowIdx}
                  x1={body.cx}
                  y1={body.cy}
                  x2={axis.x2}
                  y2={axis.y2}
                  stroke={surface.gridColor}
                  strokeWidth={1}
                />
              ))}
              {body.ringLabels.map((rl, idx) => (
                <text
                  key={idx}
                  x={rl.x}
                  y={rl.y}
                  fill={surface.tickColor}
                  fontSize={9.5}
                  className="pt-c-num"
                >
                  {rl.text}
                </text>
              ))}
            </g>
          )}

          {body.axes.map((axis) => (
            <text
              key={axis.rowIdx}
              x={axis.labelX}
              y={axis.labelY}
              textAnchor={axis.anchor}
              dominantBaseline={axis.baseline}
              fill={surface.labelColor}
              fontSize={11.5}
              className="pt-c-label"
            >
              {axis.label}
            </text>
          ))}

          {body.polygons.map((poly) => (
            <g key={poly.seriesIdx}>
              <polygon
                points={poly.pointsAttr}
                fill={body.radarFill ? poly.color : 'none'}
                fillOpacity={body.radarFill ? 0.18 : 0}
                stroke={poly.color}
                strokeWidth={2.4}
                strokeLinejoin="round"
                pointerEvents="none"
              />
              {poly.vertices.map((v) => {
                const isHovered = hoveredId === v.id
                return (
                  <g
                    key={v.id}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() =>
                      onHover({
                        id: v.id,
                        x: v.x,
                        y: v.y,
                        color: v.color,
                        seriesName: v.seriesName,
                        rowLabel: v.rowLabel,
                        value: v.value,
                        pct: v.pct,
                        pctContext: v.pctContext,
                      })
                    }
                  >
                    <circle cx={v.x} cy={v.y} r={14} fill="transparent" />
                    {(body.showDots || isHovered) && (
                      <circle
                        cx={v.x}
                        cy={v.y}
                        r={isHovered ? 6 : 4}
                        fill={surface.bgFill ?? '#FFFFFF'}
                        stroke={v.color}
                        strokeWidth={isHovered ? 2.8 : 2.2}
                      />
                    )}
                    {scene.showValueLabels && (
                      <text
                        x={v.x}
                        y={v.y - 8}
                        textAnchor="middle"
                        fill={surface.valueLabelColor}
                        fontSize={9.5}
                        className="pt-c-num"
                        pointerEvents="none"
                      >
                        {v.valueLabelText}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
