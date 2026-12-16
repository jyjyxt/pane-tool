import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive CSS 3D transform and perspective playground. Drag directly on the viewport to orbit Rotate X/Y or fine-tune perspective, 3D translation, rotation, skew, scale, transform-origin, and backface-visibility across a two-sided glass card, 3D cube, or UI tile, then copy clean CSS, Tailwind classes, or hover snippets.',
    specs: [
      {
        label: 'Pointer-Drag 3D Orbit Viewport',
        value: 'Drag directly on the stage to rotate objects in real time across Two-Sided Glass Card (front/back flip), 3D Solid Cube, and UI Tile previews',
      },
      {
        label: 'Complete 3D Transform Controls',
        value: 'Sliders for perspective, rotateX/Y/Z, translate3d X/Y/Z, scale, skewX/Y, transform-origin X/Y, and backface-visibility',
      },
      {
        label: 'One-Click Motion Presets',
        value: 'Jump straight to Hero Tilt, Isometric Tile, 180° Card Flip, Book Spine, or Skewed Banner configurations',
      },
      {
        label: 'CSS, Tailwind & Hover Snippets',
        value: 'Outputs clean standard CSS, Tailwind arbitrary transform classes, and ready-to-use smooth hover card transitions',
      },
    ],
  },
  'zh-CN': {
    summary:
      '交互式 CSS 3D 变换与透视景深可视化实验室：支持鼠标直接拖拽舞台旋转 Rotate X/Y，精细调节 perspective、translate3d、rotateX/Y/Z、scale、skew、transform-origin 与 backface-visibility，内置双面翻转卡片、六面体立方体与 UI 卡片预览，并实时导出标准 CSS、Tailwind 类名与悬浮过渡代码。',
    specs: [
      {
        label: '支持鼠标拖拽的实时 3D 视口',
        value: '按住画布即可直观拖拽旋转，支持切换双面玻璃卡片（可测试 180° 翻转背面）、六面 3D 立方体与 UI 卡片',
      },
      {
        label: '全维度 3D Transform 滑块控制',
        value: '完整覆盖 perspective、rotateX/Y/Z、translate3d、scale、skewX/Y、transform-origin 及 backface-visibility',
      },
      {
        label: '一键常用立体预设',
        value: '内置 Hero 倾斜、等距轴测 Isometric、180° 翻转卡片、书脊透视与倾斜横幅 5 套经典预设',
      },
      {
        label: '标准 CSS / Tailwind / 悬浮交互代码',
        value: '同步输出干净的 CSS 规则、Tailwind 任意值类名以及带缓动曲线的 hover 立体卡片模板',
      },
    ],
  },
  ja: {
    summary:
      '対話型 CSS 3D トランスフォーム＆パースペクティブ設計ラボ。ステージ上のドラッグ操作で Rotate X/Y を直感的に回転でき、両面カード・3D キューブ・UI タイル上で遠近感・回転・移動・傾斜・原点を調整して、標準 CSS・Tailwind クラス・ホバー演出コードを即コピーできます。',
    specs: [
      {
        label: 'ドラッグ操作対応の 3D ビューポート',
        value: 'キャンバス上をドラッグしてリアルタイム回転。表裏反転対応カード・6面 3D キューブ・UI タイルを切替可能',
      },
      {
        label: '完全な 3D Transform パラメータ制御',
        value: 'perspective・rotateX/Y/Z・translate3d・scale・skewX/Y・transform-origin・backface-visibility を自在に調整',
      },
      {
        label: 'ワンクリック立体プリセット',
        value: 'Hero Tilt・Isometric・180° カード反転・ブックカバー・斜めバナーの5種プリセットを搭載',
      },
      {
        label: 'CSS・Tailwind・ホバーコード出力',
        value: '標準 CSS、Tailwind 任意値クラス、イージング付きホバー 3D カード CSS を同時に生成',
      },
    ],
  },
}

export default guide
