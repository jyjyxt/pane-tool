import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Batch convert multiple SVG icons and vector graphics into crisp @1x/@2x/@3x/@4x or fixed-width PNG and WebP images right in your browser, with optional background fill, padding, and one-click ZIP packaging.',
    specs: [
      {
        label: 'Multi-Scale & Fixed Pixel Presets',
        value: 'Export @1x/@2x/@3x/@4x retina assets or 32px–1024px fixed widths plus any custom target pixel width',
      },
      {
        label: 'Batch Queue & Raw SVG Paste',
        value: 'Drop dozens of .svg files at once or paste raw SVG markup directly with automatic viewBox dimension detection',
      },
      {
        label: 'PNG & WebP with Transparency Control',
        value: 'Render lossless PNG or compact WebP with transparent checkerboard preview, custom solid background, and inner padding',
      },
      {
        label: 'Instant Local ZIP Bundling',
        value: 'Download individual raster sizes or package every generated icon asset into a single ZIP archive 100% locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '在浏览器本地批量将 SVG 图标与矢量图形渲染为高清 @1x/@2x/@3x/@4x 或自定义像素宽度的 PNG / WebP 资源，支持透明或自定义底色、内边距留白及一键打包 ZIP 下载。',
    specs: [
      {
        label: '多倍率与固定宽度双模式',
        value: '支持 iOS/Android 常用的 @1x/@2x/@3x/@4x 倍率，或 32px–1024px 及任意自定义像素宽度按比例导出',
      },
      {
        label: '批量拖入与源码直粘',
        value: '支持一次导入多个 .svg 文件或粘贴原始 SVG 代码，自动解析 viewBox 基准尺寸并实时预览',
      },
      {
        label: 'PNG / WebP 与背景留白',
        value: '自由切换无损 PNG 或高压缩 WebP，可调节内边距像素、透明通道或纯色背景填充',
      },
      {
        label: '纯本地一键打包 ZIP',
        value: '支持单张按需下载或将全部生成的不同规格切图瞬时打包为 ZIP 压缩包，零上传泄露风险',
      },
    ],
  },
  ja: {
    summary:
      '複数の SVG アイコンやベクター画像をブラウザ内で @1x/@2x/@3x/@4x または指定ピクセル幅の PNG / WebP へ一括書き出し。透過・背景色・余白設定と ZIP まとめダウンロードに対応します。',
    specs: [
      {
        label: '倍率＆固定ピクセル両対応',
        value: '@1x〜@4x の高解像度アセットや 32px〜1024px・任意カスタム幅での一括書き出しに対応',
      },
      {
        label: '複数ドロップ＆コード貼り付け',
        value: '複数 .svg ファイルのドラッグ＆ドロップや SVG コード直貼りに対応し viewBox 寸法を自動検出',
      },
      {
        label: 'PNG / WebP 出力と背景制御',
        value: '可逆 PNG と軽量 WebP を切替可能。透過チェッカープレビュー・背景色・内側余白を自由に調整',
      },
      {
        label: 'ローカル完結の ZIP 一括保存',
        value: '個別ダウンロードに加えて全スケール画像を1つの ZIP に即座にまとめて保存できます',
      },
    ],
  },
}

export default guide
