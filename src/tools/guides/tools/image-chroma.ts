import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Zero-model instant background transparency and color replacement using contiguous flood-fill or global Euclidean color matching with soft edge feathering.",
    "specs": [
      {
        "label": "Selection",
        "value": "Contiguous Magic Wand click-to-fill or global image match"
      },
      {
        "label": "Refinement",
        "value": "Adjustable RGB tolerance, edge feathering, 4-corner auto-seed"
      },
      {
        "label": "Best For",
        "value": "Logos, scanned signatures, stamps, icons, flat graphics"
      }
    ],
    "steps": [
      "Upload a logo, signature, or white-background graphic (corners are auto-sampled).",
      "Click any additional background regions to add Magic Wand seed points.",
      "Fine-tune Tolerance and Feathering sliders, then export as transparent PNG."
    ]
  },
  "zh-CN": {
    "summary": "无需下载任何 AI 模型，使用连续泛洪填充（魔棒）或全局同色匹配，毫秒级去除白底/纯色背景或替换目标颜色。",
    "specs": [
      {
        "label": "选区模式",
        "value": "连续魔棒点击去背、全图同色匹配、自动四角采样"
      },
      {
        "label": "边缘优化",
        "value": "可调颜色容差与边缘羽化平滑，避免锯齿白边"
      },
      {
        "label": "适用素材",
        "value": "Logo、手写电子签名、红章印章、白底简笔画与图标"
      }
    ],
    "steps": [
      "上传白底或纯色背景图片（默认自动采样四角底色）。",
      "点击图中任意残留的封闭背景区域即可追加魔棒锚点。",
      "微调容差与羽化值后，导出透明 PNG 或替换后的新配色图。"
    ]
  },
  "ja": {
    "summary": "AIモデル不要で即座に動作する単色背景透過・色置換ツールです。ロゴや手書き署名、白背景アイコンの透過に最適です。",
    "specs": [
      {
        "label": "抽出方式",
        "value": "隣接マジックワンド・全体同色マッチ・四隅自動選択"
      },
      {
        "label": "境界調整",
        "value": "許容値スライダー・エッジフェザー"
      },
      {
        "label": "出力",
        "value": "透過PNG書き出し／指定色への置換"
      }
    ],
    "steps": [
      "白背景や単色背景の画像をアップロードします。",
      "透過したい箇所をクリックして選択点を追加します。",
      "許容値とフェザーを調整して透過PNGを保存します。"
    ]
  }
}

export default guide
