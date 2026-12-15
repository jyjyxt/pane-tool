import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Offline SVG status badge and README shield generator with zero third-party rate limits. Design flat, flat-square, plastic, and for-the-badge shields with icons, light/dark GitHub preview, multi-badge row composition, inline SVG/Data URI export, and @2× PNG download.',
    specs: [
      {
        label: 'Four Classic Shield Styles',
        value: 'Render crisp vector badges in flat, flat-square, plastic, and for-the-badge styles with automatic WCAG text contrast',
      },
      {
        label: 'GitHub Light & Dark Live Preview',
        value: 'Inspect badge legibility simultaneously on GitHub Light (#fff) and GitHub Dark (#0d1117) canvases before embedding',
      },
      {
        label: 'Multi-Badge README Row Builder',
        value: 'Assemble an entire repository header strip of badges and copy ready-to-paste HTML in one click',
      },
      {
        label: 'Zero-Dependency Vector & @2× PNG',
        value: 'Export self-contained inline SVG, Data URI, HTML <img> snippets, downloadable .svg files, or crisp retina PNG images',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地离线 SVG 状态徽章与 README Shield 生成器，无需依赖外部服务：支持 flat、flat-square、plastic 与 for-the-badge 四种风格、自定义图标配色、GitHub 浅/深色双背景预览、多徽章排布栏及 .SVG / 2× PNG 导出。',
    specs: [
      {
        label: '4 种经典开源徽章样式',
        value: '原生生成 flat、flat-square、plastic、for-the-badge 矢量徽章，并根据背景明度自动切换黑白对比文字',
      },
      {
        label: 'GitHub 浅色 / 深色双背景预览',
        value: '同步在亮色与暗色 README 背景下校验清晰度与尺寸，所见即所得',
      },
      {
        label: '多徽章 README 排布栏组合',
        value: '可将多个徽章加入排布栏自由增删，一键复制整行嵌入 HTML 代码',
      },
      {
        label: '零外链依赖多格式导出',
        value: '支持内联 SVG、Data URI、HTML <img> 代码复制，以及 .svg 矢量文件与 2× 高清 PNG 下载',
      },
    ],
  },
  ja: {
    summary:
      '外部サービス不要・完全オフラインの SVG ステータスバッジ＆README シールド生成ツール。flat / flat-square / plastic / for-the-badge に対応し、GitHub ライト＆ダーク同時プレビュー、複数バッジ行ビルダー、SVG・2× PNG 書き出しを備えます。',
    specs: [
      {
        label: '4種類の定番シールドスタイル',
        value: 'flat・flat-square・plastic・for-the-badge をベクター生成し、背景輝度に応じて文字色を自動最適化',
      },
      {
        label: 'GitHub ライト＆ダーク同時プレビュー',
        value: 'ライトモードとダークモードの README 上での視認性をリアルタイムに並列確認可能',
      },
      {
        label: '複数バッジ行ビルダー',
        value: '複数バッジを並べてヘッダーストリップを構成し、そのまま貼り付けられる HTML を一括コピー',
      },
      {
        label: 'SVG / Data URI / 2× PNG 書き出し',
        value: 'インライン SVG・Data URI・HTML <img> タグのコピーに加え、.svg と高解像度 2× PNG の保存に対応',
      },
    ],
  },
}

export default guide
