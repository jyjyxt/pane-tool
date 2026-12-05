import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Applies real-time photo adjustments and tone presets including brightness, contrast, saturation, hue, sepia, blur, and vignette.",
    specs: [
      {
        label: "Adjustments",
        value: "Brightness, contrast, saturation, hue, blur, sepia",
      },
      {
        label: "Effects",
        value: "Grayscale, invert, vignette & one-click presets",
      },
      {
        label: "Preview",
        value: "Real-time Canvas rendering with instant reset",
      },
      {
        label: "Privacy",
        value: "100% browser-side — zero uploads",
      },
    ],
    steps: [
      "Drop a photo or load the sample image.",
      "Apply a tone preset or fine-tune individual color and vignette sliders.",
      "Download the graded image at full resolution.",
    ],
  },
  'zh-CN': {
    summary: "实时无损调色与滤镜工作台，支持亮度、对比度、饱和度、色相、复古褐色、模糊与暗角及一键预设。",
    specs: [
      {
        label: "核心调色",
        value: "亮度、对比度、饱和度、色相、模糊、褐色",
      },
      {
        label: "风格特效",
        value: "黑白灰度、反色、暗角及多款快速预设",
      },
      {
        label: "实时预览",
        value: "Canvas 毫秒级响应，支持一键还原",
      },
      {
        label: "隐私安全",
        value: "100% 浏览器本地渲染，零上传",
      },
    ],
    steps: [
      "拖入照片或加载示例图。",
      "选用内置色调预设或精细调节亮度、对比度、饱和度与暗角。",
      "以原始清晰度下载调色后的成品图。",
    ],
  },
  ja: {
    summary: "明るさ・コントラスト・彩度・色相・セピア・ぼかし・周辺減光とワンクリックプリセットをリアルタイム適用。",
    specs: [
      {
        label: "色調補正",
        value: "明るさ、コントラスト、彩度、色相、ぼかし、セピア",
      },
      {
        label: "エフェクト",
        value: "モノクロ、階調反転、ビネット、プリセット",
      },
      {
        label: "プレビュー",
        value: "リアルタイム Canvas 反映・即時リセット対応",
      },
      {
        label: "プライバシー",
        value: "100% ブラウザ処理・送信ゼロ",
      },
    ],
    steps: [
      "写真を読み込むかサンプル画像を開きます。",
      "プリセットを選択するか各スライダーで色味を微調整します。",
      "元解像度のまま補正済み画像をダウンロードします。",
    ],
  },
}

export default guide
