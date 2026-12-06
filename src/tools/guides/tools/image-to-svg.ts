import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Vectorizes raster images locally using K-means color quantization, boundary contour extraction, and quadratic Bezier smoothing.",
    "specs": [
      {
        "label": "Presets",
        "value": "Logo / Flat Graphic, B&W Line Art, Color Posterize, Crisp Pixel Vector"
      },
      {
        "label": "Controls",
        "value": "Palette color count (2–16), monochrome threshold, smoothing & speckle filter"
      },
      {
        "label": "Output",
        "value": "Clean multi-layer <svg> with copyable code and direct download"
      }
    ],
    "steps": [
      "Drop a logo, sketch, stamp, or illustration onto the dropzone.",
      "Pick a tracing preset (Logo, Line Art, Poster, or Crisp) and adjust color count or smoothing.",
      "Click Trace to SVG, inspect the scalable preview, and download the .svg file."
    ]
  },
  "zh-CN": {
    "summary": "通过 K-means 色彩聚类、连通边界追踪与二次贝塞尔平滑算法，在浏览器本地将位图转换为可无限缩放的轻量级矢量 SVG。",
    "specs": [
      {
        "label": "内置预设",
        "value": "Logo 扁平图标、黑白线稿印章、彩色海报风、锐利像素矢量"
      },
      {
        "label": "精细参数",
        "value": "2–16 矢量色阶、黑白阈值、采样精度、平滑等级与噪点过滤"
      },
      {
        "label": "导出交付",
        "value": "支持一键复制 SVG 源码、查看提取色板并下载 .svg 文件"
      }
    ],
    "steps": [
      "上传 Logo、手绘线稿或扁平插画图片。",
      "选择一个预设并按需调节矢量色数、曲线平滑度与背景过滤。",
      "确认矢量预览无误后复制代码或下载 .svg。"
    ]
  },
  "ja": {
    "summary": "K-means減色と輪郭トレース・曲線スムージングにより、ビットマップ画像をスケーラブルなSVGへローカル変換します。",
    "specs": [
      {
        "label": "プリセット",
        "value": "ロゴ・白黒線画・カラーポスター・ドットベクター"
      },
      {
        "label": "調整パラメータ",
        "value": "色数（2〜16）・しきい値・解像度・曲線平滑化・ノイズ除去"
      },
      {
        "label": "出力",
        "value": "SVGコードコピー・.svgファイル保存"
      }
    ],
    "steps": [
      "ロゴや線画画像をドロップします。",
      "プリセットまたは色数・スムージングを調整してトレースを実行します。",
      "プレビューを確認しSVGをコピーまたは保存します。"
    ]
  }
}

export default guide
