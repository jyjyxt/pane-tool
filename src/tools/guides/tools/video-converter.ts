import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Converts videos between MP4, WebM, MOV, and MKV locally using hardware-accelerated WebCodecs with automatic FFmpeg.wasm fallback.",
    "specs": [
      {
        "label": "Containers",
        "value": "MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV"
      },
      {
        "label": "Modes",
        "value": "Smart Remux (fast stream copy) or full re-encode"
      },
      {
        "label": "Engine",
        "value": "WebCodecs (Mediabunny) + FFmpeg.wasm fallback"
      },
      {
        "label": "Privacy",
        "value": "100% in-browser — zero uploads or server queues"
      }
    ],
    "steps": [
      "Drop a video file (MP4, WebM, MOV, MKV, AVI) or load the sample clip.",
      "Choose target container, quality preset, FPS, and Smart Remux or Always Re-encode.",
      "Run local conversion and download the output video."
    ],
    "note": "Choose Smart Remux when only swapping containers (e.g. MOV/MKV to MP4) for near-instant, lossless stream copying.",
    "faq": [
      {
        "question": "When should I pick Smart Remux instead of full re-encoding?",
        "answer": "Use Smart Remux whenever your video already uses compatible codecs (e.g. H.264/AAC inside MKV or MOV) and you only need an MP4 container. It copies streams losslessly in seconds."
      },
      {
        "question": "Why do some files convert much faster than others?",
        "answer": "Modern MP4/WebM files use browser WebCodecs hardware acceleration at near-native speed, while uncommon containers like AVI or legacy codecs automatically fall back to in-browser FFmpeg.wasm."
      },
      {
        "question": "How large of a video file can be converted locally?",
        "answer": "Because nothing is uploaded, size is only bounded by your device RAM—clips up to ~1–2 GB convert smoothly on modern desktop browsers."
      }
    ]
  },
  "zh-CN": {
    "summary": "在浏览器本地完成 MP4、WebM、MOV、MKV 视频格式互转，优先 WebCodecs 硬件加速并自动回退 FFmpeg.wasm。",
    "specs": [
      {
        "label": "支持容器",
        "value": "MP4（H.264/AAC）、WebM（VP9/Opus）、MOV、MKV"
      },
      {
        "label": "转换策略",
        "value": "智能转封装（极速无损拷贝）或强制重新编码"
      },
      {
        "label": "双引擎",
        "value": "WebCodecs（Mediabunny）+ FFmpeg.wasm 自动兜底"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地浏览器转码，零上传、无排队"
      }
    ],
    "steps": [
      "拖入视频文件（支持 MP4/WebM/MOV/MKV/AVI）或加载内置示例视频。",
      "选择目标封装格式、画质档位、帧率，以及智能转封装或强制重编码策略。",
      "点击开始转换，本地完成后直接下载输出视频。"
    ],
    "note": "仅需更换容器（如 MOV/MKV 转 MP4）时优先用「智能转封装」，可直接拷贝音视频流，接近瞬间完成且无画质损耗。",
    "faq": [
      {
        "question": "什么时候该用「智能转封装（Smart Remux）」而不是重新编码？",
        "answer": "当原视频本身已是兼容编码（例如 MKV/MOV 里装的 H.264+AAC），只是需要换成 MP4 容器时，选智能转封装可秒级无损拷贝流，几乎不掉画质也不吃 CPU。"
      },
      {
        "question": "为什么不同视频的转换速度差异很大？",
        "answer": "常规 MP4/WebM 会优先走浏览器 WebCodecs 硬件加速，速度接近原生软件；遇到 AVI 等冷门封装或特殊编码时会自动回退到纯前端 FFmpeg.wasm 软解转码。"
      },
      {
        "question": "浏览器本地转换支持多大的视频文件？",
        "answer": "因完全不上传服务器，仅受设备可用内存限制，桌面端现代浏览器通常可顺畅处理 1–2 GB 以内的视频。"
      }
    ]
  },
  "ja": {
    "summary": "MP4・WebM・MOV・MKVをWebCodecs高速処理とFFmpeg.wasm自動フォールバックでブラウザ内変換します。",
    "specs": [
      {
        "label": "対応コンテナ",
        "value": "MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV"
      },
      {
        "label": "変換モード",
        "value": "スマート変換（高速リマックス）または再エンコード"
      },
      {
        "label": "処理エンジン",
        "value": "WebCodecs (Mediabunny) + FFmpeg.wasm フォールバック"
      },
      {
        "label": "プライバシー",
        "value": "100% ブラウザ内完結・アップロード不要"
      }
    ],
    "steps": [
      "動画ファイル（MP4/WebM/MOV/MKV/AVI）をドロップまたはサンプルを読み込みます。",
      "出力コンテナ・画質・FPS・スマート変換または再エンコードを選択します。",
      "変換を実行し、処理完了後にローカルから保存します。"
    ],
    "note": "コンテナ形式だけを変更したい場合（例：MOV/MKV → MP4）はスマート変換を選ぶと無劣化・超高速でリマックスされます。",
    "faq": [
      {
        "question": "スマート変換（リマックス）と再エンコードはどう使い分けますか？",
        "answer": "MOV や MKV の中身がすでに H.264/AAC などでコンテナだけ MP4 に変えたい場合はスマート変換を選ぶと、無劣化かつ数秒で完了します。"
      },
      {
        "question": "ファイルによって変換速度が大きく違うのはなぜですか？",
        "answer": "一般的な MP4/WebM は WebCodecs ハードウェア支援で高速処理されますが、AVI や特殊なコーデックは自動的にブラウザ内 FFmpeg.wasm へフォールバックするためです。"
      },
      {
        "question": "どのくらいの動画サイズまで変換できますか？",
        "answer": "外部アップロードがないため端末の空きメモリのみに依存し、PC ブラウザなら 1〜2 GB 程度まで安定して処理できます。"
      }
    ]
  }
}

export default guide
