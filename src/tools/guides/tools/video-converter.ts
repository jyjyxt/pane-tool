import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts videos between MP4, WebM, MOV, and MKV locally using hardware-accelerated WebCodecs with automatic FFmpeg.wasm fallback.",
    specs: [
      {
        label: "Containers",
        value: "MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV",
      },
      {
        label: "Modes",
        value: "Smart Remux (fast stream copy) or full re-encode",
      },
      {
        label: "Engine",
        value: "WebCodecs (Mediabunny) + FFmpeg.wasm fallback",
      },
      {
        label: "Privacy",
        value: "100% in-browser — zero uploads or server queues",
      },
    ],
    steps: [
      "Drop a video file (MP4, WebM, MOV, MKV, AVI) or load the sample clip.",
      "Choose target container, quality preset, FPS, and Smart Remux or Always Re-encode.",
      "Run local conversion and download the output video.",
    ],
    note: "Choose Smart Remux when only swapping containers (e.g. MOV/MKV to MP4) for near-instant, lossless stream copying.",
  },
  'zh-CN': {
    summary: "在浏览器本地完成 MP4、WebM、MOV、MKV 视频格式互转，优先 WebCodecs 硬件加速并自动回退 FFmpeg.wasm。",
    specs: [
      {
        label: "支持容器",
        value: "MP4（H.264/AAC）、WebM（VP9/Opus）、MOV、MKV",
      },
      {
        label: "转换策略",
        value: "智能转封装（极速无损拷贝）或强制重新编码",
      },
      {
        label: "双引擎",
        value: "WebCodecs（Mediabunny）+ FFmpeg.wasm 自动兜底",
      },
      {
        label: "隐私安全",
        value: "100% 本地浏览器转码，零上传、无排队",
      },
    ],
    steps: [
      "拖入视频文件（支持 MP4/WebM/MOV/MKV/AVI）或加载内置示例视频。",
      "选择目标封装格式、画质档位、帧率，以及智能转封装或强制重编码策略。",
      "点击开始转换，本地完成后直接下载输出视频。",
    ],
    note: "仅需更换容器（如 MOV/MKV 转 MP4）时优先用「智能转封装」，可直接拷贝音视频流，接近瞬间完成且无画质损耗。",
  },
  ja: {
    summary: "MP4・WebM・MOV・MKVをWebCodecs高速処理とFFmpeg.wasm自動フォールバックでブラウザ内変換します。",
    specs: [
      {
        label: "対応コンテナ",
        value: "MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV",
      },
      {
        label: "変換モード",
        value: "スマート変換（高速リマックス）または再エンコード",
      },
      {
        label: "処理エンジン",
        value: "WebCodecs (Mediabunny) + FFmpeg.wasm フォールバック",
      },
      {
        label: "プライバシー",
        value: "100% ブラウザ内完結・アップロード不要",
      },
    ],
    steps: [
      "動画ファイル（MP4/WebM/MOV/MKV/AVI）をドロップまたはサンプルを読み込みます。",
      "出力コンテナ・画質・FPS・スマート変換または再エンコードを選択します。",
      "変換を実行し、処理完了後にローカルから保存します。",
    ],
    note: "コンテナ形式だけを変更したい場合（例：MOV/MKV → MP4）はスマート変換を選ぶと無劣化・超高速でリマックスされます。",
  },
}

export default guide
