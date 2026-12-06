import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Visual regression and quality comparison workspace offering split curtain, red-highlighted pixel Diff Map, onion-skin opacity blend, and exact similarity metrics.",
    "specs": [
      {
        "label": "View Modes",
        "value": "Split Slider, Pixel Diff Map, Onion Overlay, Side-by-Side"
      },
      {
        "label": "Metrics",
        "value": "Pixel similarity %, changed pixel count, sensitivity threshold"
      },
      {
        "label": "Export",
        "value": "Download generated Diff Map as PNG"
      }
    ],
    "steps": [
      "Load Image A (baseline) and Image B (candidate) into the two dropzones.",
      "Switch between Split, Diff Map, Onion, and Side-by-Side views.",
      "Tune the sensitivity threshold to filter minor compression noise and export the Diff Map."
    ]
  },
  "zh-CN": {
    "summary": "面向设计走查、前端 UI 回归测试与修图画质验收的双图对比工作台，支持四种视图模式与像素级差异高亮导出。",
    "specs": [
      {
        "label": "对比模式",
        "value": "卷帘滑块、像素差异高亮图、叠影透明度、左右并排"
      },
      {
        "label": "量化指标",
        "value": "实时计算像素相似度百分比与差异像素总数"
      },
      {
        "label": "阈值调节",
        "value": "自定义容差阈值过滤微小压缩噪点，并可导出差异图"
      }
    ],
    "steps": [
      "分别上传图片 A（基准图）和图片 B（对比图）。",
      "切换卷帘对比、像素差异图或叠影模式查看细节变化。",
      "按需调整差异灵敏度阈值，并导出差异高亮图 PNG。"
    ]
  },
  "ja": {
    "summary": "UIレビューや画質比較に最適な2画像比較ツールです。スプリット・差分マップ・オニオン表示と一致率計測に対応します。",
    "specs": [
      {
        "label": "表示モード",
        "value": "スプリット・ピクセル差分・オニオン・左右並列"
      },
      {
        "label": "計測項目",
        "value": "一致率（%）・差分ピクセル数・しきい値調整"
      },
      {
        "label": "書き出し",
        "value": "差分マップPNGのダウンロード"
      }
    ],
    "steps": [
      "比較元の画像Aと比較先の画像Bを読み込みます。",
      "表示モードを切り替えて差異を確認します。",
      "必要に応じて差分マップをPNG保存します。"
    ]
  }
}

export default guide
