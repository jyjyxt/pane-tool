import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Compresses PNG, JPEG, and WebP images directly in your browser with manual quality sliders or automatic target-KB fitting.",
    specs: [
      {
        label: "Formats",
        value: "JPEG, WebP, PNG (with live byte savings)",
      },
      {
        label: "Controls",
        value: "Quality slider, target KB auto-fit, max width cap",
      },
      {
        label: "Verification",
        value: "Interactive before/after split comparison",
      },
      {
        label: "Privacy",
        value: "100% local Canvas processing — zero uploads",
      },
    ],
    steps: [
      "Drop an image (or load the sample) to inspect original dimensions and size.",
      "Pick output format and either drag the quality slider or set an exact Target KB limit.",
      "Verify sharpness with the split preview and download the compressed image.",
    ],
  },
  'zh-CN': {
    summary: "在浏览器本地压缩 PNG、JPEG、WebP 图片体积，支持画质滑块或按目标 KB 自动拟合，并提供分屏画质对比。",
    specs: [
      {
        label: "支持格式",
        value: "JPEG、WebP、PNG（实时显示压缩率）",
      },
      {
        label: "压缩方式",
        value: "画质滑块、目标 KB 自动拟合、最大宽度限制",
      },
      {
        label: "画质校验",
        value: "拖拽式原图 / 压缩后分屏对比",
      },
      {
        label: "隐私安全",
        value: "100% 本地 Canvas 处理，零上传",
      },
    ],
    steps: [
      "拖入本地图片（或点击加载示例图），查看原始尺寸与体积。",
      "选择目标格式，通过画质滑块或输入目标 KB 上限控制输出大小。",
      "用分屏滑块确认细节清晰度后直接下载成品。",
    ],
  },
  ja: {
    summary: "PNG・JPEG・WebP画像を品質スライダーまたは目標KB自動調整でブラウザ内圧縮し、分割比較で確認できます。",
    specs: [
      {
        label: "対応形式",
        value: "JPEG, WebP, PNG（削減率を即時表示）",
      },
      {
        label: "圧縮制御",
        value: "品質スライダー、目標KB自動調整、最大幅上限",
      },
      {
        label: "画質確認",
        value: "ドラッグ式の圧縮前後スプリット比較",
      },
      {
        label: "プライバシー",
        value: "100% ローカル Canvas 処理・送信ゼロ",
      },
    ],
    steps: [
      "画像をドロップ（またはサンプル読込）して元サイズを確認します。",
      "出力形式を選び、品質スライダーか目標KB上限を指定します。",
      "分割プレビューで画質を確認して圧縮ファイルを保存します。",
    ],
  },
}

export default guide
