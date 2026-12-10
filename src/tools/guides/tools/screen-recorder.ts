import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Record your entire screen, an application window, or a single browser tab locally using getDisplayMedia and MediaRecorder, with optional system audio and microphone mixing, pause/resume, and instant WebM/MP4 download.',
    specs: [
      {
        label: 'System & Microphone Mixing',
        value: 'Capture tab/system audio alongside microphone voiceover via Web Audio API mixing without third-party plugins',
      },
      {
        label: 'Flexible Quality & Codec Controls',
        value: 'Choose frame rate (15–60 FPS), video bitrate (2.5–14 Mbps), optional 3-second countdown, and native VP9/VP8/H.264 codecs',
      },
      {
        label: 'Pause, Resume & Multi-Clip History',
        value: 'Pause mid-session, monitor live capture, and keep multiple recorded clips ready for instant playback and download',
      },
      {
        label: '100% Local & Watermark-Free',
        value: 'All video frames stay in local browser memory with zero server uploads, no account required, and no time caps',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地录屏工具，无需安装任何软件即可录制整个屏幕、指定应用窗口或单个标签页。支持系统声音与麦克风解说混音、暂停续录、倒计时开录以及无水印 WebM/MP4 一键导出。',
    specs: [
      {
        label: '系统声音 + 麦克风双轨混音',
        value: '内置 Web Audio 混音管线，可同时采集标签页/系统音频与麦克风画外音，适合教程录制与产品演示',
      },
      {
        label: '帧率、码率与编码自由选择',
        value: '支持 15/24/30/60 FPS、2.5–14 Mbps 多档码率及浏览器原生 VP9/VP8/H.264 编码，并支持 3 秒开录倒计时',
      },
      {
        label: '暂停续录与多片段管理',
        value: '录制中可随时暂停或恢复，结束后片段即时入列供本地回放、检查体积与单键下载',
      },
      {
        label: '纯本地零上传无水印',
        value: '全程基于原生 getDisplayMedia 与 MediaRecorder 在浏览器内存完成，零服务器传输、无水印限制',
      },
    ],
  },
  ja: {
    summary:
      'ソフト不要で画面全体・アプリウィンドウ・ブラウザタブをローカル録画できる画面レコーダーです。システム音声とマイクの同時ミックス、一時停止・再開、WebM/MP4 の即時ダウンロードに対応しています。',
    specs: [
      {
        label: 'システム音声＋マイク同時録音',
        value: 'Web Audio API による音声ミックスで、タブ／システム音声とマイクのナレーションを同時に収録',
      },
      {
        label: '画質・コーデック・カウントダウン設定',
        value: '15〜60 FPS、2.5〜14 Mbps のビットレート、3秒カウントダウン、VP9/VP8/H.264 形式を選択可能',
      },
      {
        label: '一時停止＆複数クリップ管理',
        value: '録画中の一時停止・再開に対応し、録画済みクリップをその場で再生確認・ダウンロード可能',
      },
      {
        label: '完全ローカル＆透かしなし',
        value: 'すべての映像データはブラウザ内メモリのみで処理され、サーバー送信やロゴ透かしは一切ありません',
      },
    ],
  },
}

export default guide
