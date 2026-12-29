import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Free online image compressor for JPG, PNG, WebP, and AVIF. Shrink photos with quality sliders, hit exact Target KB caps (50 KB–1 MB), inspect 100% sharpness side-by-side, or batch export ZIP with no watermark.",
    "specs": [
      {
        "label": "Formats",
        "value": "Keep Original, WebP, JPEG, PNG, and AVIF (when browser-supported)"
      },
      {
        "label": "Controls",
        "value": "Quality presets, Target KB chips (50 KB–1 MB), auto-downscale & custom max edge"
      },
      {
        "label": "Verification",
        "value": "Draggable split compare, 100% pixel zoom, hold-to-view original"
      },
      {
        "label": "Safeguards & Privacy",
        "value": "Keep-original-if-larger protection, batch ZIP/folder, local EXIF stripping"
      }
    ],
    "steps": [
      "Drop, paste (⌘V / Ctrl+V), or batch-select images to inspect dimensions and file size.",
      "Pick Original, WebP, JPEG, PNG, or AVIF, then tune quality or click a Target KB cap (such as 200 KB).",
      "Drag directly on the preview or switch to 100% Detail to verify sharpness, then download or export ZIP."
    ],
    "note": "PNG is lossless, so re-encoding alone rarely shrinks file size—switch to WebP for transparent images or enable a max edge / Target KB cap.",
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
    "summary": "免费在线图片压缩工具，支持 JPG、PNG、WebP 与 AVIF 单张及多图批量 ZIP 压缩。可一键压到 50KB/100KB/200KB 指定体积上限，支持 100% 细节分屏对比，免登录无水印。",
    "specs": [
      {
        "label": "输出格式",
        "value": "保持原格式、WebP、JPEG、PNG、AVIF（浏览器支持时自动开启）"
      },
      {
        "label": "压缩控制",
        "value": "画质滑块与档位、50KB–1MB 快捷目标上限、自动缩尺寸与自定义最大边长"
      },
      {
        "label": "画质验收",
        "value": "图片上直接拖拽分屏、100% 原像素细节查看、按住对比原图"
      },
      {
        "label": "保护与隐私",
        "value": "变大自动保留原图、多图 ZIP/本地文件夹监听，重编码自动清除 EXIF"
      }
    ],
    "steps": [
      "拖入、粘贴（⌘V / Ctrl+V）或批量选择图片，查看原始分辨率与体积。",
      "选择原格式或 WebP / JPEG / PNG / AVIF，调节画质或点选目标 KB 上限（如 200 KB）。",
      "在预览图上直接拖动分割线或切到 100% 细节确认清晰度，单张下载或批量导出 ZIP。"
    ],
    "note": "PNG 属于无损格式，单纯重新编码通常缩幅有限；如需大幅瘦身且保留透明背景，建议改选 WebP 或搭配最大边长 / 目标体积上限。",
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
    "summary": "登録不要・透かしなしで使える無料オンライン画像圧縮ツール。JPG・PNG・WebP・AVIF の単体・一括 ZIP 圧縮、100KB/200KB 以下の目標サイズ自動調整、100% 等倍分割比較に対応します。",
    "specs": [
      {
        "label": "出力形式",
        "value": "元の形式を維持、WebP、JPEG、PNG、AVIF（対応ブラウザ時）"
      },
      {
        "label": "圧縮制御",
        "value": "品質プリセット、50KB〜1MB 目標チップ、自動縮小、カスタム最大辺"
      },
      {
        "label": "画質確認",
        "value": "画像上の直接ドラッグ分割、100% 等倍表示、長押しで元画像比較"
      },
      {
        "label": "保護とプライバシー",
        "value": "容量増時は元画像維持、ZIP/フォルダ監視、再エンコードで EXIF 自動除去"
      }
    ],
    "steps": [
      "画像をドロップ・貼り付け（⌘V / Ctrl+V）・複数選択して元サイズを確認します。",
      "元の形式や WebP / JPEG / PNG / AVIF を選び、品質または目標 KB 上限（例: 200 KB）を指定します。",
      "画像上の分割線をドラッグまたは 100% 等倍で画質を確認し、単体保存や ZIP 書き出しを行います。"
    ],
    "note": "PNG は可逆圧縮のため再エンコードだけでは容量が減りにくい形式です。透過を保ったまま軽量化したい場合は WebP への切替や最大辺の制限がおすすめです。",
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
