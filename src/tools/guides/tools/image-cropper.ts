import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Crops images interactively with locked aspect ratios, exact pixel coordinates, and optional circular avatar PNG cutout.",
    specs: [
      {
        label: "Aspect Ratios",
        value: "Free, 1:1, 16:9, 4:3, 3:2, 9:16, 4:5",
      },
      {
        label: "Precision",
        value: "Draggable frame + exact X/Y/W/H coordinate inputs",
      },
      {
        label: "Masks",
        value: "Rectangular crop or transparent circular avatar",
      },
      {
        label: "Privacy",
        value: "Processed locally on Canvas — zero uploads",
      },
    ],
    steps: [
      "Load an image into the interactive crop frame.",
      "Pick an aspect ratio preset (or circular avatar mask) and position the selection.",
      "Export the cropped PNG, JPEG, or WebP directly to disk.",
    ],
  },
  'zh-CN': {
    summary: "交互式图片裁剪工具，支持常见比例锁定、精确像素坐标控制及透明圆形头像裁切。",
    specs: [
      {
        label: "比例预设",
        value: "自由、1:1、16:9、4:3、3:2、9:16、4:5",
      },
      {
        label: "精准控制",
        value: "画布拖拽框选 + 精确 X/Y/宽/高数值输入",
      },
      {
        label: "形状遮罩",
        value: "常规矩形裁剪或透明底圆形头像 PNG",
      },
      {
        label: "隐私安全",
        value: "本地 Canvas 实时裁切，零上传",
      },
    ],
    steps: [
      "拖入需要裁剪的图片进入交互画布。",
      "选择目标纵横比（或开启圆形头像遮罩）并调整选区位置。",
      "选择输出格式并直接下载裁剪结果。",
    ],
  },
  ja: {
    summary: "比率固定・正確なピクセル座標指定・円形アバター切り抜きに対応したインタラクティブ画像トリミング。",
    specs: [
      {
        label: "比率プリセット",
        value: "自由, 1:1, 16:9, 4:3, 3:2, 9:16, 4:5",
      },
      {
        label: "位置調整",
        value: "ドラッグ枠操作 + X/Y/幅/高さの数値指定",
      },
      {
        label: "マスク",
        value: "矩形クロップまたは透過円形アバターPNG",
      },
      {
        label: "プライバシー",
        value: "Canvas上でローカル処理・送信ゼロ",
      },
    ],
    steps: [
      "トリミングしたい画像をキャンバスに読み込みます。",
      "比率プリセットまたは円形アバターモードを選び範囲を調整します。",
      "希望形式で切り抜き画像を保存します。",
    ],
  },
}

export default guide
