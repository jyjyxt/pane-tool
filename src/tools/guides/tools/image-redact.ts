import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Redacts sensitive regions of screenshots and photos locally using pixelate mosaic, Gaussian blur, or solid blackout bars with full undo/redo.",
    "specs": [
      {
        "label": "Selection Modes",
        "value": "Rectangle box drag & freehand brush stroke"
      },
      {
        "label": "Mask Effects",
        "value": "Pixelate mosaic, Gaussian blur, solid blackout bar"
      },
      {
        "label": "Safety",
        "value": "Hold-to-compare original, undo/redo history, zero uploads"
      }
    ],
    "steps": [
      "Drop or paste (⌘V / Ctrl+V) a screenshot or photo into the canvas.",
      "Pick Rectangle or Brush mode and choose Mosaic, Blur, or Solid Redact.",
      "Drag over sensitive details, verify with Hold Original, and export."
    ]
  },
  "zh-CN": {
    "summary": "在浏览器本地对截图与照片中的敏感区域精准打马赛克、高斯模糊或涂黑，支持框选与画笔涂抹及多步撤销。",
    "specs": [
      {
        "label": "选区方式",
        "value": "矩形框选拖拽与自由画笔涂抹"
      },
      {
        "label": "脱敏效果",
        "value": "像素马赛克、局部高斯模糊、纯色遮挡条"
      },
      {
        "label": "隐私保障",
        "value": "按住对比原图、撤销重做、100% 本地零上传"
      }
    ],
    "steps": [
      "拖入或粘贴（⌘V / Ctrl+V）需要脱敏的聊天记录或照片。",
      "选择「矩形框选」或「画笔涂抹」，调节马赛克颗粒或模糊半径。",
      "涂抹覆盖敏感信息，按住对比原图确认无遗漏后导出图片。"
    ]
  },
  "ja": {
    "summary": "写真やスクリーンショットの機密部分をモザイク・ガウスぼかし・黒塗りでローカル保護できるツールです。",
    "specs": [
      {
        "label": "指定方法",
        "value": "矩形ドラッグ選択・フリーハンドブラシ"
      },
      {
        "label": "加工タイプ",
        "value": "モザイク・ガウスぼかし・塗りつぶし"
      },
      {
        "label": "プライバシー",
        "value": "完全ブラウザ内処理・アップロード不要"
      }
    ],
    "steps": [
      "保護したい画像をドロップまたは貼り付けます。",
      "矩形またはブラシと効果（モザイク／ぼかし／黒塗り）を選びます。",
      "隠したい箇所をドラッグで塗りつぶし、加工画像を保存します。"
    ]
  }
}

export default guide
