import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Cuts video clips accurately using timeline sliders, playhead In/Out markers, and fast lossless stream copy or frame-accurate re-encode.",
    specs: [
      {
        label: "Timeline",
        value: "Dual-handle range slider + playhead In/Out markers",
      },
      {
        label: "Cut Modes",
        value: "Fast lossless stream copy or frame-accurate re-encode",
      },
      {
        label: "Output",
        value: "MP4, WebM, MOV, or MKV preserving source quality",
      },
      {
        label: "Privacy",
        value: "Processed locally in browser — zero uploads",
      },
    ],
    steps: [
      "Load a video and scrub the preview to find exact In and Out points.",
      "Choose Fast Copy (keyframe-aligned, instant) or Frame-Accurate Re-encode.",
      "Click Trim Video and download the cut segment.",
    ],
  },
  'zh-CN': {
    summary: "借助双滑块时间轴与播放头入点/出点精准裁切视频片段，支持极速无损拷贝或帧级精确重编码。",
    specs: [
      {
        label: "时间轴操控",
        value: "双滑块范围选择 + 播放头快捷设入点/出点",
      },
      {
        label: "剪辑模式",
        value: "极速无损流拷贝或帧级精确重编码",
      },
      {
        label: "输出容器",
        value: "MP4、WebM、MOV、MKV，保留原始画质",
      },
      {
        label: "隐私安全",
        value: "全程浏览器内存处理，零上传",
      },
    ],
    steps: [
      "载入视频并通过预览拖动定位精确的起止画面。",
      "设定入点/出点，按需选择极速无损拷贝或帧级精确重编码。",
      "点击裁剪并直接下载截取好的片段。",
    ],
  },
  ja: {
    summary: "タイムラインスライダーとIN/OUT指定で動画を正確に切り出し。高速無劣化コピーとフレーム正確再エンコードに対応。",
    specs: [
      {
        label: "タイムライン",
        value: "範囲スライダー + 再生ヘッドIN/OUTボタン",
      },
      {
        label: "カット方式",
        value: "高速無劣化ストリームコピーまたはフレーム正確再エンコード",
      },
      {
        label: "出力形式",
        value: "MP4, WebM, MOV, MKV（元品質を維持）",
      },
      {
        label: "プライバシー",
        value: "ブラウザ内完結・アップロード不要",
      },
    ],
    steps: [
      "動画を読み込み、プレビューで開始点と終了点を確認します。",
      "IN/OUT範囲を設定し、高速コピーかフレーム正確モードを選びます。",
      "トリミングを実行して切り出した動画を保存します。",
    ],
  },
}

export default guide
