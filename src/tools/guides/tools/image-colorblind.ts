import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Color-vision accessibility auditor and tonal analyzer using Machado LMS simulation matrices plus real-time RGB and Luminance histogram diagnostics.",
    "specs": [
      {
        "label": "Vision Modes",
        "value": "Protanopia (red), Deuteranopia (green), Tritanopia (blue), Achromatopsia"
      },
      {
        "label": "View Layouts",
        "value": "4-Up comparison grid or focused single-type preview with PNG export"
      },
      {
        "label": "Histogram Stats",
        "value": "RGB + Luminance curve, mean brightness, contrast std dev, highlight/shadow clipping %"
      }
    ],
    "steps": [
      "Drop a UI mockup, chart, or photograph to inspect.",
      "Review the 4-Up Accessibility Grid to ensure critical distinctions remain readable.",
      "Check the RGB & Luminance histogram below for exposure balance or clipped tones."
    ]
  },
  "zh-CN": {
    "summary": "结合色觉无障碍检查与摄影曝光分析：采用 Machado 色觉矩阵模拟四种常见色盲视角，并同步生成 RGB + 亮度直方图与高光/暗部溢出指标。",
    "specs": [
      {
        "label": "色觉模拟",
        "value": "红色盲（Protanopia）、绿色盲（Deuteranopia）、蓝黄色盲、全色盲"
      },
      {
        "label": "对比视图",
        "value": "四联无障碍总览与单图细看模式，支持导出任意模拟 PNG"
      },
      {
        "label": "直方图诊断",
        "value": "RGB 与亮度曲线、平均亮度、对比度离散度、高光/死黑占比"
      }
    ],
    "steps": [
      "上传 UI 界面截图、数据图表或摄影作品。",
      "在四联视图中检查关键按钮、图表配色在各类色觉下是否清晰可辨。",
      "结合下方 RGB 与亮度直方图检查画面对比度与曝光是否溢出。"
    ]
  },
  "ja": {
    "summary": "カラーユニバーサルデザイン検証と露出解析を同時に行えます。P/D/T型・全色盲シミュレーションとRGB輝度ヒストグラムを表示します。",
    "specs": [
      {
        "label": "シミュレーション",
        "value": "P型（赤）・D型（緑）・T型（青黄）・全色盲"
      },
      {
        "label": "表示モード",
        "value": "4画面一覧比較・単体拡大表示・PNG出力"
      },
      {
        "label": "ヒストグラム",
        "value": "RGB＋輝度分布、平均輝度、コントラスト、白飛び・黒つぶれ率"
      }
    ],
    "steps": [
      "UI画面やグラフ・写真をアップロードします。",
      "4画面グリッドで色の識別しやすさを確認します。",
      "下部のヒストグラムで輝度バランスや白飛びをチェックします。"
    ]
  }
}

export default guide
