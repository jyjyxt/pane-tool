import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Batch converts images and SVGs between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO locally.",
    specs: [
      {
        label: "Input",
        value: "PNG, JPEG, WebP, AVIF, GIF, BMP, SVG",
      },
      {
        label: "Output",
        value: "PNG, JPEG, WebP, AVIF, BMP, multi-size ICO",
      },
      {
        label: "Batch Mode",
        value: "Convert multiple files with shared export settings",
      },
      {
        label: "Privacy",
        value: "Runs locally in browser memory — zero uploads",
      },
    ],
    steps: [
      "Drop one or more image/SVG files into the batch queue.",
      "Choose target format, quality, and background fill for transparent images.",
      "Run local conversion and download files individually or together.",
    ],
  },
  'zh-CN': {
    summary: "在本地批量将图片及 SVG 转换为 PNG、JPEG、WebP、AVIF、BMP 或多尺寸 ICO。",
    specs: [
      {
        label: "支持输入",
        value: "PNG、JPEG、WebP、AVIF、GIF、BMP、SVG",
      },
      {
        label: "目标输出",
        value: "PNG、JPEG、WebP、AVIF、BMP、多尺寸 ICO",
      },
      {
        label: "批量能力",
        value: "一次拖入多张图片统一转换导出",
      },
      {
        label: "隐私安全",
        value: "仅在浏览器内存转换，零服务器上传",
      },
    ],
    steps: [
      "向批量区域拖入一张或多张图片 / SVG 文件。",
      "选择目标格式、导出质量以及透明底转 JPEG 时的背景填充色。",
      "本地完成转换后逐张或批量下载。",
    ],
  },
  ja: {
    summary: "画像およびSVGをPNG・JPEG・WebP・AVIF・BMP・マルチサイズICOへブラウザ内で一括変換します。",
    specs: [
      {
        label: "入力形式",
        value: "PNG, JPEG, WebP, AVIF, GIF, BMP, SVG",
      },
      {
        label: "出力形式",
        value: "PNG, JPEG, WebP, AVIF, BMP, マルチサイズ ICO",
      },
      {
        label: "一括処理",
        value: "複数ファイルを同じ設定でまとめて変換",
      },
      {
        label: "プライバシー",
        value: "ブラウザ内メモリで変換・サーバー送信ゼロ",
      },
    ],
    steps: [
      "1枚または複数の画像 / SVG ファイルをドロップします。",
      "出力形式・画質・透過画像の背景色を設定します。",
      "ローカル変換を実行し、個別または一括でダウンロードします。",
    ],
  },
}

export default guide
