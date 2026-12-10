import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate crisp, lightweight seamless SVG geometric background patterns locally. Choose from 9 vector tiles including dots, grid, diagonal hatch, checkerboard, Swiss plus, honeycomb hex, isometric cubes, waves, and Seigaiha arcs, and export CSS Data URI, raw SVG, or PNG.',
    specs: [
      {
        label: '9 Seamless Geometric Tiles',
        value: 'Polka dots, graph grid, 45° hatch, checkerboard, Swiss plus, honeycomb hex, isometric cubes, sine waves, and Seigaiha',
      },
      {
        label: 'Live Tile Customization',
        value: 'Fine-tune tile scale, stroke/dot weight, rotation angle, foreground/background colors, and opacity in real time',
      },
      {
        label: 'Ultra-Compact CSS Data URI',
        value: 'Outputs URL-encoded inline SVG background-image CSS with zero external image requests and razor-sharp HiDPI rendering',
      },
      {
        label: 'SVG & 1200×800 PNG Export',
        value: 'Download the standalone tile SVG or render a 1200×800 tiled PNG wallpaper directly in your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 CSS / SVG 几何无缝底纹生成器。内置波尔卡圆点、方格网、45° 斜线排线、棋盘格、十字星、蜂窝六边形、等距立方体、波浪与青海波 9 种无缝矢量纹理，实时调参并导出轻量 CSS Data URI、原始 SVG 与高清 PNG。',
    specs: [
      {
        label: '9 种精选无缝矢量底纹',
        value: '覆盖圆点、网格、斜纹、棋盘、十字星、蜂窝六边形、等距立方体、波浪与传统青海波同心弧',
      },
      {
        label: '实时尺寸与配色精调',
        value: '自由调节平铺单元大小、线宽/点径、旋转角度、不透明度及前背景配色，支持随机灵感生成',
      },
      {
        label: '超轻量 CSS Data URI',
        value: '直接生成免额外 HTTP 请求的内联 SVG CSS 背景代码，任意分辨率与 Retina 屏幕下无损锐利',
      },
      {
        label: '支持 SVG 与高清 PNG 下载',
        value: '一键保存矢量 SVG 单元文件或本地渲染导出 1200×800 无缝平铺 PNG 背景图',
      },
    ],
  },
  ja: {
    summary:
      'ドット・方眼・斜めハッチ・市松・クロス・ハニカム・等角キューブ・ウェーブ・青海波の9種のシームレス幾何学パターンをローカル生成。サイズ・線幅・角度・配色をリアルタイム調整し CSS Data URI / SVG / PNG で書き出せます。',
    specs: [
      {
        label: '9種のシームレス幾何学模様',
        value: 'ドット・グリッド・斜線・市松・プラス・ハニカム・等角キューブ・波・青海波を標準収録',
      },
      {
        label: 'リアルタイム調整＆配色',
        value: 'タイルサイズ・線幅・回転角・不透明度・前景/背景色をスライダーで即座にカスタマイズ',
      },
      {
        label: '軽量 CSS Data URI 生成',
        value: '外部画像リクエスト不要のインライン SVG background-image CSS を高精細表示のままコピー',
      },
      {
        label: 'SVG＆PNG 書き出し',
        value: '単体ベクター SVG の保存および 1200×800px のタイル PNG 壁紙のローカル出力に対応',
      },
    ],
  },
}

export default guide
