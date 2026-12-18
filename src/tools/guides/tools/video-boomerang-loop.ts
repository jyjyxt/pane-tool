import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn any local video clip or the built-in 3-second procedural kinetic demo into seamless Boomerang, Reverse, Ping-Pong, or Crossfade loops directly in your browser. Fine-tune trim windows, turnaround pause frames, speed curves, and output specs, then preview frame-by-frame and export to Animated GIF, WebM video, or a Contact Strip PNG with zero server uploads.',
    specs: [
      {
        label: '4 Loop Modes & Seamless Crossfade',
        value: 'Create Forward → Reverse boomerangs (with 0–6 turnaround pause frames), full Reverse playback, 2× Ping-Pong bounces, or alpha-blended Crossfade Loops across 4–20 frames to erase loop seams',
      },
      {
        label: 'Speed Curves & Per-Frame Timing',
        value: 'Switch between Linear (1×), Ease-In-Out turnaround slowdown, Fast (1.5×), and Slow (0.65×) curves with per-frame millisecond timing preserved in preview, GIF, and WebM outputs',
      },
      {
        label: 'Frame-Accurate Preview & Procedural Demo',
        value: 'Extract up to 10-second trimmed segments from MP4/WebM/MOV files or launch the instant 3-second geometric kinetic demo with play/pause, frame stepping, timeline scrubbing, and FWD/REV/XFADE phase badges',
      },
      {
        label: '3 Local Exports (GIF, WebM, Contact Strip)',
        value: 'Export 64/128/256-color GIFs via gifenc, 1× or 2× cycle WebM videos via captureStream + MediaRecorder, or a horizontally tiled up-to-12-frame PNG keyframe contact strip completely offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的视频回旋（Boomerang）、倒放与无缝循环工作室。支持导入本地 MP4/WebM/MOV 片段或一键载入内置 3 秒几何动态演示，灵活配置裁剪区间、转折停顿帧、速度曲线与输出分辨率，实时逐帧预览后本地导出 GIF 动图、WebM 视频或关键帧拼条 PNG。',
    specs: [
      {
        label: '4 种循环模式与无缝淡入淡出衔接',
        value: '支持回旋（正放→倒放，含 0–6 帧转折停顿）、全片倒放、双倍乒乓往返以及 4–20 帧线性透明混合的无缝循环（Crossfade），消除首尾跳变接缝',
      },
      {
        label: '速度曲线与逐帧毫秒级节奏控制',
        value: '内置匀速 1×、转折缓入缓出（Ease-In-Out）、加速 1.5× 与慢放 0.65× 四档曲线，并把每帧精确延时同步保留到实时预览、GIF 与 WebM 导出中',
      },
      {
        label: '逐帧交互预览与内置程序化演示',
        value: '支持最长 10 秒片段裁剪提取或零上传启动 3 秒程序化几何动画，提供播放/暂停、前后单帧步进、进度条拖拽及 FWD/REV/XFADE 阶段标识',
      },
      {
        label: '三种本地导出（GIF / WebM / 关键帧拼条）',
        value: '基于 gifenc 量化导出 64/128/256 色 GIF，通过 captureStream + MediaRecorder 录制 1–2 个循环周期的 WebM，或一键生成最多 12 帧横向 PNG 关键帧拼条',
      },
    ],
  },
  ja: {
    summary:
      'ローカル動画や内蔵の3秒プロシージャル幾何学デモから、ブーメラン・逆再生・ピンポン・シームレスクロスフェードのループをブラウザ内だけで制作できます。トリミング範囲、折り返し停止フレーム、速度カーブ、解像度を調整し、リアルタイム再生後に GIF・WebM・コンタクトストリップ PNG としてローカル出力できます。',
    specs: [
      {
        label: '4種のループモード＆シームレスクロスフェード',
        value: '折り返し停止（0〜6フレーム）付きブーメラン、完全逆再生、2往復ピンポン、さらに末尾と先頭4〜20フレームを線形ブレンドして繋ぎ目を消すクロスフェードに対応',
      },
      {
        label: '速度カーブ＆フレーム単位のタイミング制御',
        value: 'リニア（1×）、折り返し減速のイーズインアウト、高速（1.5×）、スロー（0.65×）を切り替え、各フレームの遅延時間をプレビュー・GIF・WebM 出力へ正確に反映',
      },
      {
        label: 'インタラクティブプレビュー＆内蔵デモアニメ',
        value: 'MP4/WebM/MOV から最大10秒区間を抽出、またはアップロード不要の3秒幾何学キネティックデモを即座に生成し、再生/一時停止・コマ送り・シーク・FWD/REV/XFADE 表示で確認',
      },
      {
        label: '3種類のローカル書き出し（GIF・WebM・PNG帯）',
        value: 'gifenc による 64/128/256 色アニメーション GIF、captureStream + MediaRecorder の 1〜2 周期 WebM、最大12フレーム横並びの PNG コンタクトストリップを完全ローカル生成',
      },
    ],
  },
}

export default guide
