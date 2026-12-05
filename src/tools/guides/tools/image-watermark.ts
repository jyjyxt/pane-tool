import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Stamps custom text or logo watermarks with 9-point placement or diagonal full-frame tiling and adjustable opacity.",
    specs: [
      {
        label: "Watermark Types",
        value: "Custom text stamp or transparent PNG/SVG logo",
      },
      {
        label: "Layout",
        value: "9-point anchor grid or diagonal full-frame tile",
      },
      {
        label: "Controls",
        value: "Opacity, scale, angle, spacing & ink color",
      },
      {
        label: "Privacy",
        value: "Stamps locally in browser — originals stay private",
      },
    ],
    steps: [
      "Load the image you want to brand or protect.",
      "Configure text or logo watermark, placement/tiling mode, opacity, and angle.",
      "Confirm placement in the live preview and download the result.",
    ],
  },
  'zh-CN': {
    summary: "为图片添加自定义文字或 Logo 水印，支持九宫格锚点定位与全图斜向平铺防盗，灵活调节透明度与角度。",
    specs: [
      {
        label: "水印类型",
        value: "自定义文字印章或透明 PNG/SVG Logo",
      },
      {
        label: "排布方式",
        value: "九宫格定点放置或全画幅斜向平铺",
      },
      {
        label: "精细调节",
        value: "透明度、字号/缩放、旋转角度、间距与颜色",
      },
      {
        label: "隐私安全",
        value: "本地加盖水印，原始素材绝不外传",
      },
    ],
    steps: [
      "上传需要加水印保护或品牌标注的原图。",
      "输入水印文字（或上传 Logo），配置定位/平铺方式、透明度与角度。",
      "在预览确认效果后下载带水印图片。",
    ],
  },
  ja: {
    summary: "文字やロゴの透かしを9点配置または斜め全面タイルで合成。透明度・角度・間隔を自在に制御できます。",
    specs: [
      {
        label: "透かし種別",
        value: "テキストスタンプまたは透過PNG/SVGロゴ",
      },
      {
        label: "配置モード",
        value: "9点アンカー配置または全面斜めタイリング",
      },
      {
        label: "詳細調整",
        value: "不透明度、サイズ、角度、間隔、配色",
      },
      {
        label: "プライバシー",
        value: "端末内で合成するため元画像は外部送信されません",
      },
    ],
    steps: [
      "透かしを入れたい元画像を読み込みます。",
      "テキストまたはロゴを設定し、配置・タイル・不透明度を調整します。",
      "プレビューを確認して透かし入り画像を保存します。",
    ],
  },
}

export default guide
