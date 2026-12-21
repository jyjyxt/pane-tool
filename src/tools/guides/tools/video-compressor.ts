import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local 8mb.video alternative that shrinks screen recordings and clips under Discord (8 MB / 10 MB), Slack (15 MB), Gmail (25 MB), or Discord Nitro (50 MB) limits with one-click bitrate auto-fit and zero uploads.',
    specs: [
      {
        label: '1-Click Platform Presets',
        value: 'Discord 8 MB, Discord 10 MB, Slack 15 MB, Gmail 25 MB, Discord Nitro 50 MB, or custom MB',
      },
      {
        label: 'Smart Bitrate & Scale Cap',
        value: 'Auto-calculates video & audio bitrate with container headroom, plus 720p/480p and 30/24 FPS caps',
      },
      {
        label: 'Auto Cap Check & Retry',
        value: 'Verifies final file size against your platform cap and offers 1-click tighter re-compression if needed',
      },
      {
        label: 'Privacy',
        value: '100% local WebCodecs / FFmpeg.wasm encoding — no server queues or upload size caps',
      },
    ],
    steps: [
      'Pick a 1-click platform preset on the first screen (Discord 8 MB, Discord 10 MB, Slack 15 MB, or Gmail 25 MB).',
      'Drop any video clip to inspect duration, source bitrate, and automatically computed target video bitrate.',
      'Click Compress Video locally, verify the green "Fits under limit" check, and download immediately.',
    ],
    note: 'Each platform preset automatically reserves container/muxing headroom (e.g., targeting 7.5 MB for an 8 MB cap or 9.4 MB for Discord 10 MB) so your exported MP4 does not land at 10.1 MB.',
    faq: [
      {
        question: 'How does this compare to 8mb.video for Discord 8 MB / 10 MB compression?',
        answer:
          'Unlike cloud compressors, PaneTool runs 100% inside your browser using hardware-accelerated WebCodecs (with FFmpeg.wasm fallback). There is no waiting in server queues, no 100 MB upload limit, and your private screen recordings never leave your device.',
      },
      {
        question: 'How do I keep a 2-minute clip sharp under Discord 10 MB or Gmail 25 MB?',
        answer:
          'The Discord 8 MB / 10 MB presets automatically cap resolution to 720p at 30 FPS; for longer clips, click the built-in "Apply 480p · 24 FPS" suggestion or mute audio to dedicate more bits per pixel.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '8mb.video 纯本地免上传平替：首屏一键选择 Discord 8MB / 10MB、Slack 15MB、Gmail 25MB 或 Nitro 50MB 体积预设，按时长自动预留封装余量并反算最佳码率与分辨率上限。',
    specs: [
      {
        label: '首屏一键平台预设',
        value: 'Discord 8 MB、Discord 10 MB、Slack 15 MB、Gmail 25 MB、Discord Nitro 50 MB 或自定义 MB',
      },
      {
        label: '智能码率与分辨率控制',
        value: '自动预留 MP4/WebM 封装开销反算音视频码率，配合 720p/480p 与 30/24 FPS 保持清晰度',
      },
      {
        label: '达标核验与一键收紧',
        value: '压制完成后自动校验是否低于目标上限，若轻微超出可一键自动收紧码率重压',
      },
      {
        label: '隐私与零限制',
        value: '100% 本地 WebCodecs / FFmpeg.wasm 编码，无云端排队与上传大小限制',
      },
    ],
    steps: [
      '在首屏直接点击目标平台上限（如 Discord 8 MB、Discord 10 MB、Slack 15 MB 或 Gmail 25 MB）。',
      '拖入录屏或视频片段，查看自动反算出的目标码率与长视频降分辨率建议。',
      '点击开始压缩，完成后确认绿色达标提示即可直接下载上传。',
    ],
    note: '所有平台预设都会自动预留约 6%–10% 容器封装余量（例如 10 MB 预设按 9.4 MB 计算码率），避免压出 10.1 MB 导致平台拒收。',
    faq: [
      {
        question: '和 8mb.video 等在线压缩网站有什么区别？',
        answer:
          '全程通过浏览器本地 WebCodecs 硬件加速与 FFmpeg.wasm 压制，不用把私密录屏上传到第三方服务器，也没有云端排队和原文件体积上限。',
      },
      {
        question: '怎么把较长的录屏稳压在 Discord 10 MB 或邮件 25 MB 以内且不糊？',
        answer:
          '点选 Discord 8/10 MB 预设时会自动建议 720p · 30 FPS；若视频较长，页面会自动提示一键切到 480p · 24 FPS，比硬压 1080p 低码率画面清晰得多。',
      },
    ],
  },
  ja: {
    summary:
      '8mb.video のローカル代替ツール。Discord 8MB / 10MB・Slack 15MB・Gmail 25MB・Nitro 50MB のワンクリック上限プリセットを備え、再生時間からビットレートを自動逆算してブラウザ内で圧縮します。',
    specs: [
      {
        label: 'プラットフォーム上限プリセット',
        value: 'Discord 8 MB / 10 MB・Slack 15 MB・Gmail 25 MB・Discord Nitro 50 MB・任意 MB',
      },
      {
        label: '自動ビットレート＆解像度制御',
        value: 'コンテナ容量を考慮した安全マージン付きビットレート計算＋720p/480p・30/24 FPS 上限',
      },
      {
        label: '上限チェック＆ワンクリック再圧縮',
        value: '書き出し後に上限内かを自動判定し、わずかに超過した場合はワンクリックで再圧縮可能',
      },
      {
        label: 'プライバシー',
        value: '100% ローカル処理（WebCodecs / FFmpeg.wasm）・アップロード不要',
      },
    ],
    steps: [
      '上部プリセットから Discord 8MB / 10MB・Slack 15MB・Gmail 25MB などを選択します。',
      '動画をドロップして元ビットレートと自動計算された目標ビットレートを確認します。',
      '圧縮を実行し、上限クリア表示を確認してダウンロードします。',
    ],
    note: '各プリセットは MP4/WebM のコンテナ増加分を見込んで安全マージン（例: 10MB 上限なら 9.4MB 目標）を設定するため、上限をわずかに超える失敗を防ぎます。',
  },
}

export default guide
