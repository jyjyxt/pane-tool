import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Runs an ONNX ISNet segmentation model directly inside your browser to cleanly separate foreground subjects without uploading private portraits or product photos.",
    "specs": [
      {
        "label": "AI Models",
        "value": "ISNet Q8 (fast lightweight) & ISNet FP16 (fine hair/edges)"
      },
      {
        "label": "Backdrops",
        "value": "Alpha transparent, studio solid colors, custom gradients"
      },
      {
        "label": "Privacy",
        "value": "Model weights cache locally; your photos never leave your device"
      }
    ],
    "steps": [
      "Drop a portrait, pet, or product photo.",
      "Select Fast Q8 or High Precision FP16 and click \"Remove Background Locally\".",
      "Verify edges on the split comparison slider, choose a new backdrop if needed, and download."
    ]
  },
  "zh-CN": {
    "summary": "在浏览器内运行 ISNet ONNX/WASM 分割模型，无需注册登录、无需上传隐私照片，即可完成发丝级人像/商品抠图与换背景。",
    "specs": [
      {
        "label": "AI 引擎",
        "value": "ISNet Q8 极速量化版与 ISNet FP16 高精度发丝版"
      },
      {
        "label": "背景合成",
        "value": "透明背景（PNG/WebP）、影棚纯色背景、双色渐变背景"
      },
      {
        "label": "隐私架构",
        "value": "模型权重首次按需缓存于浏览器本地，图片零上传"
      }
    ],
    "steps": [
      "上传人像、宠物或电商商品照片。",
      "选择模型精度后点击「一键本地 AI 抠图」。",
      "拖动原图/抠图对比滑块检查边缘，选好背景样式后下载成品。"
    ]
  },
  "ja": {
    "summary": "ブラウザ内で ISNet AIモデルを実行し、画像を外部送信せずに人物や商品を自動で背景切り抜きできます。",
    "specs": [
      {
        "label": "AIモデル",
        "value": "ISNet Q8（高速軽量）・ISNet FP16（高精度エッジ）"
      },
      {
        "label": "背景設定",
        "value": "透過・単色スタジオ背景・グラデーション背景"
      },
      {
        "label": "プライバシー",
        "value": "モデルは初回キャッシュのみ・画像は完全ローカル処理"
      }
    ],
    "steps": [
      "人物や商品の画像をアップロードします。",
      "モデル精度を選んで「ローカルAIで背景を切り抜く」を実行します。",
      "分割スライダーで確認し、背景を選んで保存します。"
    ]
  }
}

export default guide
