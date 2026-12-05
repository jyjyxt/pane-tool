import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Rotates images by 90° steps or free angles, mirrors horizontally/vertically, rounds corners, and adds padded borders.",
    specs: [
      {
        label: "Orientation",
        value: "90° steps, arbitrary angle, flip H / flip V",
      },
      {
        label: "Styling",
        value: "Rounded corner radius & custom canvas padding",
      },
      {
        label: "Background",
        value: "Transparent PNG or custom solid fill color",
      },
      {
        label: "Privacy",
        value: "100% local rendering — zero server round-trips",
      },
    ],
    steps: [
      "Drop an image into the transform workspace.",
      "Apply rotation, mirror flips, rounded corners, or canvas padding.",
      "Download the transformed image in PNG, JPEG, or WebP.",
    ],
  },
  'zh-CN': {
    summary: "支持 90° 或任意角度旋转、水平/垂直镜像翻转、圆角裁切与自定义画布留白边框。",
    specs: [
      {
        label: "方向变换",
        value: "90° 旋转、任意角度微调、水平/垂直镜像",
      },
      {
        label: "外观修饰",
        value: "可调圆角半径与四周留白内边距",
      },
      {
        label: "背景填充",
        value: "支持透明 PNG 或自定义纯色背景",
      },
      {
        label: "隐私安全",
        value: "100% 本地渲染，无网络传输",
      },
    ],
    steps: [
      "载入需要调整方向或加圆角边框的图片。",
      "组合旋转角度、镜像翻转、圆角半径与留白滑块并实时预览。",
      "导出处理后的 PNG / JPEG / WebP 图片。",
    ],
  },
  ja: {
    summary: "90°刻み・自由角度の回転、左右/上下反転、角丸加工、余白パディング追加をブラウザ内で完結。",
    specs: [
      {
        label: "向き調整",
        value: "90°回転、任意角度、左右反転・上下反転",
      },
      {
        label: "装飾加工",
        value: "角丸半径と周囲パディング幅の調整",
      },
      {
        label: "背景設定",
        value: "透過PNGまたは任意の単色背景",
      },
      {
        label: "プライバシー",
        value: "100% ローカル描画・送信ゼロ",
      },
    ],
    steps: [
      "加工したい画像をドロップします。",
      "回転・反転・角丸・余白スライダーを調整しながらプレビューします。",
      "PNG / JPEG / WebP で書き出します。",
    ],
  },
}

export default guide
