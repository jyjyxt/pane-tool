import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Free online image watermark maker for JPG, PNG, and WebP. Stamp custom multi-line text or PNG/SVG logos with 1-click presets, drag-to-place positioning, diagonal full-frame tiling, blend modes, and batch ZIP export locally in your browser.',
    specs: [
      {
        label: 'Watermark Types',
        value: 'Multi-line text (5 font styles) or transparent PNG/SVG logo',
      },
      {
        label: 'Layout & Tiling',
        value: 'Drag-to-place, 9-point anchor, or staggered/grid full-frame diagonal tiling',
      },
      {
        label: 'Controls & Batch',
        value: 'Repeat density, rotation (-90°–90°), opacity, blend modes, outline/backdrop pill & batch ZIP',
      },
      {
        label: 'Privacy',
        value: '100% client-side — photos, proofs, and ID copies never leave your browser',
      },
    ],
    steps: [
      'Upload, drag & drop, or paste (⌘V / Ctrl+V) one or multiple photos to watermark.',
      'Type watermark text or upload a logo in the floating dock, switch Single or Tiled mode, or pick a 1-click preset.',
      'Drag directly on the canvas to fine-tune placement, hold to compare with original, and copy or download.',
    ],
  },
  'zh-CN': {
    summary:
      '免费在线图片加水印与批量版权保护工具，支持多行文字或透明 PNG/SVG Logo 水印、全图交错/网格防盗平铺、画布直接拖拽定位、混合模式与描边底框，纯本地处理并支持批量打包 ZIP。',
    specs: [
      {
        label: '水印类型',
        value: '多行文字（5 种字体风格）或透明 PNG / SVG Logo',
      },
      {
        label: '排布与平铺',
        value: '画布拖拽自由定位、九宫格锚点，或全画幅斜向交错/网格平铺',
      },
      {
        label: '精细调节与批量',
        value: '重复密度、旋转角度、透明度、混合模式、描边/半透底框与多图批量 ZIP',
      },
      {
        label: '隐私安全',
        value: '100% 本地浏览器合成，身份证件与原始作品绝不上传服务器',
      },
    ],
    steps: [
      '选择、拖入或按 ⌘V / Ctrl+V 粘贴单张或多张图片（横竖图混排自动按画幅等比缩放）。',
      '在底部悬浮控制条直接输入水印文字或上传 Logo，切换单印章/全图平铺，或展开样式抽屉精调细节。',
      '单印章模式下可直接拖拽画布微调位置，按住看原图确认后复制图片或下载成品。',
    ],
  },
  ja: {
    summary:
      '登録不要・無料で使えるオンライン画像透かし（ウォーターマーク）作成ツール。複数行テキストや PNG/SVG ロゴ透かし、全面斜めタイル保護、ドラッグ自由配置、一括 ZIP 書き出しをブラウザ内で完結できます。',
    specs: [
      {
        label: '透かし種別',
        value: '複数行テキスト（5種フォント）または透過 PNG / SVG ロゴ',
      },
      {
        label: '配置とタイル',
        value: 'ドラッグ自由配置、9点アンカー、全面千鳥/格子タイリング',
      },
      {
        label: '詳細調整・一括',
        value: '繰り返し密度、回転角度、不透明度、描画モード、縁取り・背景バッジ、一括 ZIP',
      },
      {
        label: 'プライバシー',
        value: '完全ローカル処理 — 元画像や証明書が外部送信されることはありません',
      },
    ],
    steps: [
      '画像をドロップ、選択、または ⌘V / Ctrl+V で貼り付けます（複数可）。',
      '下部ドックで透かし文字入力・ロゴ選択、単一/タイル切替を行い、詳細設定でスタイルを整えます。',
      'プレビュー上でドラッグ微調整・元画像比較を行い、コピーまたは保存します。',
    ],
  },
}

export default guide
