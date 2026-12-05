import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Builds real multi-size favicon.ico binaries and Apple/PWA PNG icons from logos, text monograms, or emoji, plus HTML link tags.",
    specs: [
      {
        label: "Sources",
        value: "Uploaded image/SVG, monogram text, or emoji",
      },
      {
        label: "Outputs",
        value: "Multi-size favicon.ico, 180px Apple Touch & PWA PNGs",
      },
      {
        label: "Code Snippet",
        value: "Copy-ready HTML <link> tags included",
      },
      {
        label: "Privacy",
        value: "Packed locally in binary ICO/PNG — zero uploads",
      },
    ],
    steps: [
      "Upload a square logo or switch to text/emoji mode with custom colors and padding.",
      "Check legibility across 16px, 32px, 180px, and 512px previews.",
      "Download favicon.ico / PNG icons and copy the HTML head tags.",
    ],
  },
  'zh-CN': {
    summary: "从 Logo、字母徽章或 Emoji 生成标准多尺寸 favicon.ico 及 Apple/PWA 图标，并附带可直接复制的 HTML 标签。",
    specs: [
      {
        label: "素材来源",
        value: "本地图片/SVG、自定义文字或 Emoji",
      },
      {
        label: "导出文件",
        value: "多尺寸 favicon.ico、180px Apple Touch 与 PWA PNG",
      },
      {
        label: "代码片段",
        value: "自动生成可复制的 HTML <link> 引入代码",
      },
      {
        label: "隐私安全",
        value: "本地直接打包二进制 ICO/PNG，零上传",
      },
    ],
    steps: [
      "上传方形 Logo，或切换文字/Emoji 模式并设置配色与边距。",
      "在 16px / 32px / 180px / 512px 多尺寸预览中检查清晰度。",
      "下载 favicon.ico 及 PNG 图标，并复制生成的 HTML 头部标签。",
    ],
  },
  ja: {
    summary: "ロゴ・文字・絵文字からマルチサイズ favicon.ico と Apple/PWA アイコンおよび HTML タグを一括生成。",
    specs: [
      {
        label: "元データ",
        value: "画像/SVGアップロード、文字モノグラム、絵文字",
      },
      {
        label: "出力ファイル",
        value: "マルチサイズ favicon.ico, 180px Apple Touch, PWA PNG",
      },
      {
        label: "HTMLコード",
        value: "コピー可能な <link> タグを自動生成",
      },
      {
        label: "プライバシー",
        value: "バイナリICO/PNGをローカル生成・送信ゼロ",
      },
    ],
    steps: [
      "正方形ロゴを読み込むか、文字/絵文字モードで配色と余白を設定します。",
      "16px〜512px の各サイズプレビューで視認性を確認します。",
      "favicon.ico と PNG を保存し、HTML タグをコピーします。",
    ],
  },
}

export default guide
