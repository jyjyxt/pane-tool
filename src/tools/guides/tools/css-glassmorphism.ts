import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive CSS glassmorphism studio for crafting frosted translucent surfaces. Tune backdrop blur, saturation, tint color, opacity, border rim, corner radius, and shadow over dark and light scenes, then copy cross-browser CSS or Tailwind classes.',
    specs: [
      {
        label: 'Live Backdrop Scenes',
        value: 'Test glass contrast across Aurora Mesh, Rose Sunset, Dark Hardware, and Ceramic Light backdrops',
      },
      {
        label: 'Optical Controls',
        value: 'Adjust backdrop-filter blur, saturate(), glass tint RGBA, hairline border, radius, and top specular rim',
      },
      {
        label: 'Curated Presets',
        value: 'One-click VisionOS Frost, Smoked Obsidian, Rose Acrylic, and Ceramic Light presets',
      },
      {
        label: 'Dual Code Output',
        value: 'Generates cross-browser CSS (with -webkit-backdrop-filter) and Tailwind arbitrary utility classes',
      },
    ],
  },
  'zh-CN': {
    summary:
      '交互式毛玻璃拟态（Glassmorphism）CSS 可视化生成器。在极光、深色硬件、浅色陶瓷等多场景下实时调节背景模糊、饱和度、玻璃底色透明度、描边与高光内边，一键复制跨浏览器 CSS 与 Tailwind 写法。',
    specs: [
      {
        label: '多场景实时预览',
        value: '内置极光弥散、玫瑰霓虹、深色硬件与浅色陶瓷 4 种背景，直观验证文字对比度与折射效果',
      },
      {
        label: '精细材质参数',
        value: '支持 blur 模糊度、saturate 饱和度、RGBA 底色、描边宽度透明度、圆角、阴影与顶部高光内描边',
      },
      {
        label: '精选预设模板',
        value: '一键套用 VisionOS 磨砂、烟熏黑曜石、玫瑰亚克力与浅色陶瓷预设',
      },
      {
        label: '双代码输出',
        value: '同步输出含 -webkit-backdrop-filter 兼容前缀的纯 CSS 与 Tailwind CSS 工具类',
      },
    ],
  },
  ja: {
    summary:
      'すりガラス質感（グラスモーフィズム）の CSS をリアルタイムに作成できるスタジオ。ぼかし・彩度・透過色・光沢ボーダーを複数背景で確認し、標準 CSS と Tailwind クラスを即座にコピーできます。',
    specs: [
      {
        label: '4 種の背景シーン',
        value: 'オーロラ・サンセット・ダーク・ライト背景で視認性と透過具合を検証可能',
      },
      {
        label: '細かな光学調整',
        value: 'blur・saturate・ガラス色・枠線幅/透明度・角丸・影・上部ハイライト縁取りを調整',
      },
      {
        label: 'プリセット内蔵',
        value: 'VisionOS Frost・Smoked Obsidian・Rose Acrylic・Ceramic Light をワンクリック適用',
      },
      {
        label: 'CSS & Tailwind',
        value: '-webkit-backdrop-filter 付き CSS と Tailwind 任意値クラスを同時生成',
      },
    ],
  },
}

export default guide
