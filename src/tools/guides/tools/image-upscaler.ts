import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Enhances and enlarges low-resolution photos, UI graphics, and pixel sprites locally up to 4× using progressive Lanczos-3 resampling, Contrast Adaptive Sharpening (CAS), and EPX Scale2x.",
    "specs": [
      {
        "label": "Scale Factors",
        "value": "2×, 3×, 4× (capped at 4096px for responsive memory use)"
      },
      {
        "label": "Engines",
        "value": "Progressive Detail SR, Fast Lanczos-3 + CAS, Pixel-Art EPX / Scale2x"
      },
      {
        "label": "Inspection",
        "value": "Interactive split-screen before/after sharpness comparison"
      }
    ],
    "steps": [
      "Drop a small or soft image to upscale.",
      "Pick 2×, 3×, or 4× and choose Detail SR, Fast Lanczos+CAS, or Pixel-Art EPX.",
      "Slide the before/after divider to verify crispness and download the enhanced file."
    ]
  },
  "zh-CN": {
    "summary": "通过渐进 Lanczos-3 重采样、保边降噪、AMD CAS 自适应锐化与 EPX 像素画算法，在浏览器本地将低清小图清晰放大 2×–4×。",
    "specs": [
      {
        "label": "放大倍率",
        "value": "2× / 3× / 4×（单边上限 4096 px 保障流畅度）"
      },
      {
        "label": "算法引擎",
        "value": "细节超分增强、高速 Lanczos-3 + CAS、像素画 EPX / Scale2x"
      },
      {
        "label": "画质验收",
        "value": "拖拽式原图 / 放大后分屏对比，零上传极速出图"
      }
    ],
    "steps": [
      "拖入需要放大或变清晰的小图。",
      "选择 2×/3×/4× 倍率与算法引擎，按需调节锐化与降噪强度。",
      "拖动分屏滑块对比边缘清晰度后下载高清成品。"
    ]
  },
  "ja": {
    "summary": "Lanczos-3リサンプリング・コントラスト適応シャープ化（CAS）・ドット絵向けEPXアルゴリズムで画像を最大4倍へ鮮明に拡大します。",
    "specs": [
      {
        "label": "拡大倍率",
        "value": "2×・3×・4×（最大4096px）"
      },
      {
        "label": "エンジン",
        "value": "ディテール強調SR・高速Lanczos+CAS・ドット絵EPX"
      },
      {
        "label": "比較確認",
        "value": "拡大前後の分割スライダー比較"
      }
    ],
    "steps": [
      "拡大したい画像をドロップします。",
      "倍率とアルゴリズムを選び、シャープ・ノイズ除去を調整します。",
      "分割プレビューで鮮明さを確認して保存します。"
    ]
  }
}

export default guide
