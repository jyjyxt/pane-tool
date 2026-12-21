import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Compresses PNG, JPEG, and WebP images directly in your browser with manual quality sliders or automatic target-KB fitting.",
    "specs": [
      {
        "label": "Formats",
        "value": "JPEG, WebP, PNG (with live byte savings)"
      },
      {
        "label": "Controls",
        "value": "Quality slider, target KB auto-fit, max width cap"
      },
      {
        "label": "Verification",
        "value": "Interactive before/after split comparison"
      },
      {
        "label": "Privacy",
        "value": "100% local Canvas processing — zero uploads"
      }
    ],
    "steps": [
      "Drop an image (or load the sample) to inspect original dimensions and size.",
      "Pick output format and either drag the quality slider or set an exact Target KB limit.",
      "Verify sharpness with the split preview and download the compressed image."
    ],
    "faq": [
      {
        "question": "Should I choose JPEG, WebP, or AVIF for the smallest file size?",
        "answer": "WebP typically cuts 25–35% off JPEG size while keeping ~97% browser support and transparency. Choose JPEG for legacy compatibility or PNG only for crisp UI screenshots with flat colors."
      },
      {
        "question": "Does compressing an image remove EXIF GPS location and camera metadata?",
        "answer": "Yes. Re-encoding through the browser Canvas strips embedded EXIF GPS coordinates and device tags automatically, making compressed images safer to share online."
      },
      {
        "question": "How do I hit a strict upload limit like 100 KB or 200 KB?",
        "answer": "Use the Target KB mode instead of guessing quality sliders—the compressor binary-searches the highest visual quality that stays under your exact KB cap."
      }
    ]
  },
  "zh-CN": {
    "summary": "在浏览器本地压缩 PNG、JPEG、WebP 图片体积，支持画质滑块或按目标 KB 自动拟合，并提供分屏画质对比。",
    "specs": [
      {
        "label": "支持格式",
        "value": "JPEG、WebP、PNG（实时显示压缩率）"
      },
      {
        "label": "压缩方式",
        "value": "画质滑块、目标 KB 自动拟合、最大宽度限制"
      },
      {
        "label": "画质校验",
        "value": "拖拽式原图 / 压缩后分屏对比"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地 Canvas 处理，零上传"
      }
    ],
    "steps": [
      "拖入本地图片（或点击加载示例图），查看原始尺寸与体积。",
      "选择目标格式，通过画质滑块或输入目标 KB 上限控制输出大小。",
      "用分屏滑块确认细节清晰度后直接下载成品。"
    ],
    "faq": [
      {
        "question": "想把图片体积压到最小，该选 JPEG 还是 WebP？",
        "answer": "WebP 通常比同画质 JPEG 再省 25–35% 体积且支持透明通道，现代浏览器兼容性已超 97%；仅在老旧系统强制要求时选 JPEG。"
      },
      {
        "question": "压缩后的图片会顺带清除 EXIF 拍摄定位信息吗？",
        "answer": "会的。经浏览器 Canvas 重新编码输出的图片会自动剥离原有 EXIF GPS 定位与相机参数，外发更隐私安全。"
      },
      {
        "question": "报名/证件系统限制图片必须小于 100KB 或 200KB 怎么办？",
        "answer": "直接填入「目标 KB 上限」，工具会自动二分拟合在不超过该体积前提下的最高画质，无需反复手动试拖滑块。"
      }
    ]
  },
  "ja": {
    "summary": "PNG・JPEG・WebP画像を品質スライダーまたは目標KB自動調整でブラウザ内圧縮し、分割比較で確認できます。",
    "specs": [
      {
        "label": "対応形式",
        "value": "JPEG, WebP, PNG（削減率を即時表示）"
      },
      {
        "label": "圧縮制御",
        "value": "品質スライダー、目標KB自動調整、最大幅上限"
      },
      {
        "label": "画質確認",
        "value": "ドラッグ式の圧縮前後スプリット比較"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル Canvas 処理・送信ゼロ"
      }
    ],
    "steps": [
      "画像をドロップ（またはサンプル読込）して元サイズを確認します。",
      "出力形式を選び、品質スライダーか目標KB上限を指定します。",
      "分割プレビューで画質を確認して圧縮ファイルを保存します。"
    ],
    "faq": [
      {
        "question": "ファイルサイズを最小にするなら JPEG と WebP のどちらが良いですか？",
        "answer": "WebP は同画質の JPEG より約 25〜35% 軽量で透過にも対応し、主要ブラウザの約 97% で動作します。古い環境との互換性が必要な場合のみ JPEG を選んでください。"
      },
      {
        "question": "圧縮すると写真の位置情報（EXIF GPS）も削除されますか？",
        "answer": "はい。ブラウザの Canvas で再エンコードされるため、EXIF の位置情報やカメラ情報は自動的に除去されます。"
      },
      {
        "question": "100KB 以下など厳密な容量制限に収めるには？",
        "answer": "目標 KB モードに上限値を入力すると、指定容量内に収まる最高品質を自動で探索して書き出します。"
      }
    ]
  }
}

export default guide
