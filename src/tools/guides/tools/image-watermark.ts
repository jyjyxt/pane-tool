import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Stamps multi-line text or logo watermarks with 1-click presets, drag-to-place positioning, staggered or grid full-frame tiling, repeat density, blend modes, outline strokes, and contrast backdrops.',
    specs: [
      {
        label: 'Watermark Types',
        value: 'Multi-line text (5 font styles) or transparent PNG/SVG logo',
      },
      {
        label: 'Layout & Tiling',
        value: '9-point anchor, drag-to-place, or staggered/grid full-frame tile',
      },
      {
        label: 'Controls',
        value: 'Repeat density, angle (-90°–90°), opacity, blend mode, outline & backdrop pill',
      },
      {
        label: 'Privacy',
        value: 'Stamps locally in browser with batch ZIP export — originals stay private',
      },
    ],
    steps: [
      'Drop one or multiple images (supports mixed landscape/portrait batch scaling).',
      'Pick a 1-click preset or customize text/logo, repeat tiling density, rotation angle, blend mode, and contrast effects.',
      'Drag directly on the preview to fine-tune placement, hold to compare with original, and copy or download.',
    ],
  },
  'zh-CN': {
    summary:
      '为图片添加多行文字或 Logo 水印，内置一键预设、预览图直接拖拽定位、全图交错/网格平铺、重复密度、旋转角度、混合模式、高对比描边与半透明底框。',
    specs: [
      {
        label: '水印类型',
        value: '多行文字（5 种字体风格）或透明 PNG/SVG Logo',
      },
      {
        label: '排布与平铺',
        value: '九宫格锚点、拖拽自由定位，或全画幅交错/网格平铺',
      },
      {
        label: '精细调节',
        value: '重复密度、旋转角度、透明度、混合模式、描边与半透底框',
      },
      {
        label: '隐私安全',
        value: '纯本地处理并支持批量 ZIP 导出，原始素材绝不外传',
      },
    ],
    steps: [
      '拖入单张或多张图片（横竖图混排自动按画幅自适应缩放）。',
      '点选一键风格预设，或自定义文字/Logo、全图平铺密度、旋转角度、混合模式与描边/底框。',
      '单印章模式可直接拖拽预览图微调位置，按住对比原图后复制或下载结果。',
    ],
  },
  ja: {
    summary:
      '複数行テキストやロゴ透かしをワンクリックプリセット、ドラッグ配置、千鳥/格子全面タイリング、繰り返し密度、描画モード、縁取り・背景バッジで自在に合成します。',
    specs: [
      {
        label: '透かし種別',
        value: '複数行テキスト（5種フォント）または透過PNG/SVGロゴ',
      },
      {
        label: '配置とタイル',
        value: '9点アンカー・ドラッグ自由配置、または全面千鳥/格子タイル',
      },
      {
        label: '詳細調整',
        value: '繰り返し密度、回転角度、不透明度、描画モード、縁取り、背景バッジ',
      },
      {
        label: 'プライバシー',
        value: '端末内完結＆一括ZIP書き出し対応で元画像は外部送信されません',
      },
    ],
    steps: [
      '透かしを入れたい画像を1枚または複数読み込みます。',
      'プリセットまたはテキスト/ロゴ・タイル密度・角度・描画モード・縁取りを調整します。',
      'プレビュー上でドラッグ微調整・長押し比較し、コピーまたは保存します。',
    ],
  },
}

export default guide
