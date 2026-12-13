import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visualize, inspect, and transform SVG path d strings interactively — break down every M/L/H/V/C/S/Q/T/A/Z command with anchor points and Bézier control handles, convert Absolute ↔ Relative, scale, translate, flip, or normalize to 100×100.',
    specs: [
      {
        label: 'Full SVG Path Command Parser',
        value: 'Parses and inspects all standard commands (M, L, H, V, C, S, Q, T, A, Z) in both absolute and relative notation',
      },
      {
        label: 'Interactive Grid & Bézier Handles',
        value: 'Renders anchor nodes and cubic/quadratic tangent control handles on a dark grid; hover any command row to highlight it',
      },
      {
        label: 'Geometry Transforms & Normalization',
        value: 'Scale, translate X/Y, flip horizontally or vertically, normalize to a clean 100×100 viewBox, and round decimal precision',
      },
      {
        label: 'Absolute ↔ Relative & SVG Export',
        value: 'Toggle absolute vs compact relative output and copy either the raw d string or a ready-to-use <svg> snippet',
      },
    ],
  },
  'zh-CN': {
    summary:
      'SVG Path (`d`) 路径命令可视化解析与几何变换器：逐条拆解 M/L/H/V/C/S/Q/T/A/Z 全部路径指令，在坐标网格中直观展示锚点与贝塞尔控制柄，支持绝对/相对坐标互转、缩放、平移、翻转、归一化至 100×100 与小数精简。',
    specs: [
      {
        label: '全量 SVG Path 命令解析',
        value: '完整支持 M、L、H、V、C、S、Q、T、A、Z 绝对与相对路径指令逐条拆解与终点坐标追踪',
      },
      {
        label: '交互坐标网格与贝塞尔控制柄',
        value: '直观绘制锚点圆点与二次/三次贝塞尔切线控制柄，悬停或点击表格行即可高亮定位',
      },
      {
        label: '一键几何变换与归一化',
        value: '支持比例缩放、XY 平移、水平/垂直翻转、一键归一化到 100×100 视口及保留小数位数调节',
      },
      {
        label: '绝对/相对坐标互转与代码复制',
        value: '实时对比优化前后字符数，一键复制精简后的 d 属性或完整 <svg> 矢量代码',
      },
    ],
  },
  ja: {
    summary:
      'SVG Path (d) の全コマンド（M/L/H/V/C/S/Q/T/A/Z）を分解可視化し、アンカー点やベジェ制御ハンドルを座標グリッド上で確認。絶対↔相対座標変換、拡大縮小、反転、100×100 正規化に対応します。',
    specs: [
      {
        label: 'SVG Path 全コマンド対応パーサー',
        value: 'M / L / H / V / C / S / Q / T / A / Z の絶対・相対コマンドを1命令ずつ分解表示',
      },
      {
        label: 'ベジェ制御ハンドル付きグリッド表示',
        value: 'アンカーと制御点の接線を可視化し、テーブル行ホバーで該当セグメントをハイライト',
      },
      {
        label: '幾何変換＆100×100 正規化',
        value: '拡大縮小・平行移動・左右/上下反転・100×100 viewBox へのワンクリック正規化と桁丸めに対応',
      },
      {
        label: '絶対↔相対切替＆SVG コピー',
        value: '最適化後の d 文字列または完全な <svg> マークアップを即コピー可能',
      },
    ],
  },
}

export default guide
