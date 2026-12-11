import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Record webcam videos and capture crisp PNG snapshots directly in your browser with mirror preview, selectable resolutions, microphone audio metering, pause/resume, start countdown, and instant local WebM/MP4 download.',
    specs: [
      {
        label: '100% Local MediaRecorder Capture',
        value: 'Uses native getUserMedia and MediaRecorder APIs so video and audio stay strictly in local browser memory with zero uploads',
      },
      {
        label: 'Flexible Camera & Audio Controls',
        value: 'Switch between multiple cameras and microphones, pick 480p / 720p / 1080p / 1:1 square resolution, and monitor live mic input level',
      },
      {
        label: 'Selfie Mirror & Countdown Timer',
        value: 'Toggle horizontal mirror mode (applied to both preview and PNG snapshots) and choose a 0s, 3s, or 5s countdown before recording',
      },
      {
        label: 'Pause/Resume & Instant Playback',
        value: 'Pause and resume recordings seamlessly, review clips in-page, and download videos or PNG photos with one click',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地摄像头录像与自拍拍照工具。支持多摄像头/麦克风切换、480p/720p/1080p/方形分辨率、水平镜像翻转、开录倒计时、实时音量电平条、暂停继续录制及一键导出视频与 PNG 快照。',
    specs: [
      {
        label: '纯本地媒体流录制',
        value: '基于浏览器原生 getUserMedia 与 MediaRecorder API，全程本地录制与保存，绝不上传任何画面与声音',
      },
      {
        label: '灵活设备与分辨率选择',
        value: '自由切换前置/外接摄像头和麦克风设备，支持 1080p、720p、480p 及 1:1 方形画面，附实时麦克风电平指示',
      },
      {
        label: '镜像自拍与开录倒计时',
        value: '一键开关水平镜像翻转（同步作用于预览与拍照截图），可选 0/3/5 秒倒计时从容开拍',
      },
      {
        label: '暂停续录与即时回放导出',
        value: '支持录制中途暂停/继续，完成后可直接在页面内回放并一键下载 WebM/MP4 视频或 PNG 照片',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザだけでローカル完結の Web カメラ録画＆写真撮影ができるツール。ミラー反転、解像度選択、カウントダウン開始、一時停止・再開、マイク音量メーター、WebM/MP4 ＆ PNG 即時保存に対応します。',
    specs: [
      {
        label: '100% ローカル録画・撮影',
        value: 'ネイティブの getUserMedia / MediaRecorder を使用し、映像・音声を外部サーバーへ一切送信せずブラウザ内で保存',
      },
      {
        label: 'デバイス選択＆解像度切替',
        value: '複数カメラ・マイクの切替、480p / 720p / 1080p / 1:1 正方形の目標解像度設定、リアルタイム音量バーを搭載',
      },
      {
        label: '自撮りミラー＆カウントダウン',
        value: '左右反転（プレビューと撮影画像の両方に適用）および 0 / 3 / 5 秒の録画開始カウントダウンを選択可能',
      },
      {
        label: '一時停止＆即座に再生・保存',
        value: '録画中の一時停止・再開に対応し、録画済みクリップやスナップショットをその場で確認・ダウンロード可能',
      },
    ],
  },
}

export default guide
