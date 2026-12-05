import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Probes video container metadata, codecs, bitrate, FPS, color space, and audio streams, and generates downloadable thumbnail contact sheets.",
    specs: [
      {
        label: "Stream Probe",
        value: "Container, duration, bitrate, video/audio codecs, FPS",
      },
      {
        label: "Track Details",
        value: "Resolution, rotation, color space, channels, sample rate",
      },
      {
        label: "Contact Sheet",
        value: "Configurable N×M thumbnail grid with timestamps",
      },
      {
        label: "Privacy",
        value: "Parsed locally in browser — zero file uploads",
      },
    ],
    steps: [
      "Drop any video file to inspect container metadata and track streams immediately.",
      "Review codec details, WebCodecs decodability, and embedded container tags.",
      "Optionally set grid rows/columns and export a timestamped thumbnail contact sheet.",
    ],
  },
  'zh-CN': {
    summary: "深度探测视频容器与音视频轨道编码、码率、帧率、色彩空间等参数，并可一键生成带时间戳的缩略图拼图。",
    specs: [
      {
        label: "流媒体探测",
        value: "容器格式、时长、总码率、音视频编码与帧率",
      },
      {
        label: "轨道参数",
        value: "分辨率、旋转角度、色彩空间、声道与采样率",
      },
      {
        label: "缩略图拼图",
        value: "自定义行列网格，支持叠加时间戳与文件头",
      },
      {
        label: "隐私安全",
        value: "纯浏览器本地解析，无需上传视频",
      },
    ],
    steps: [
      "拖入任意视频立即解析容器元信息与音视频流详情。",
      "查看编码格式、WebCodecs 硬件解码支持度及内嵌标签。",
      "按需配置网格行列数与单图宽度，生成并下载缩略图拼图。",
    ],
  },
  ja: {
    summary: "動画のコーデック・ビットレート・FPS・色空間・音声ストリームを解析し、タイムスタンプ付きサムネイル一覧画像を生成します。",
    specs: [
      {
        label: "ストリーム解析",
        value: "コンテナ、長さ、総ビットレート、映像/音声コーデック、FPS",
      },
      {
        label: "詳細情報",
        value: "解像度、回転、色空間、チャンネル数、サンプルレート",
      },
      {
        label: "コンタクトシート",
        value: "列×行を指定してタイムスタンプ付きグリッド画像を書き出し",
      },
      {
        label: "プライバシー",
        value: "ブラウザ内ローカル解析・送信ゼロ",
      },
    ],
    steps: [
      "動画ファイルをドロップするとコンテナとトラック詳細を即座に解析します。",
      "コーデック情報・WebCodecs対応状況・埋め込みタグを確認します。",
      "必要に応じてグリッド行列数を設定し、サムネイル一覧画像を生成・保存します。",
    ],
  },
}

export default guide
