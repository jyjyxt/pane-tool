import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-based fullscreen video teleprompter with pixel-smooth scrolling, beam-splitter horizontal/vertical mirroring, adjustable typography and margins, reading focus guide, 3-second countdown, speaking duration estimate, and keyboard controls.',
    specs: [
      {
        label: 'Smooth Auto-Scroll & Shortcuts',
        value: '60fps requestAnimationFrame scrolling with Space to play/pause, Up/Down arrows for live speed tuning, and R to restart',
      },
      {
        label: 'Hardware Mirror Modes',
        value: 'One-click horizontal mirror (X) and vertical flip (Y) designed for physical beam-splitter teleprompter glass',
      },
      {
        label: 'Fullscreen & Focus Line',
        value: 'Distraction-free fullscreen mode with optional 3-second countdown, customizable side margins, and reading focus indicator',
      },
      {
        label: 'Speaking Time Estimator',
        value: 'Automatically calculates CJK character + English word counts and estimated delivery time locally without uploading scripts',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地全屏口播提词器。提供 60fps 丝滑滚屏、字号/行高/安全边距实时调节、水平与垂直镜像翻转（适配实体分光玻璃提词器）、3 秒起播倒计时、视线聚焦线与全套键盘快捷键。',
    specs: [
      {
        label: '丝滑滚屏与快捷控速',
        value: '基于 requestAnimationFrame 的像素级平滑滚动，支持 Space 暂停/继续、↑/↓ 实时变速与 R 一键回顶',
      },
      {
        label: '分光玻璃镜像翻转',
        value: '一键切换水平镜像（X）与垂直翻转（Y），完美适配实体提词器反射镜面与手机/平板支架',
      },
      {
        label: '全屏模式与视线聚焦线',
        value: '支持浏览器原生全屏提词、3 秒起播倒计时与红色视线定位线，录播更自然不飘眼',
      },
      {
        label: '智能口播时长预估',
        value: '实时统计中文字数与英文词数并估算口播时长，文稿 100% 留存本地不上传',
      },
    ],
  },
  ja: {
    summary:
      '滑らかな自動スクロール、ハーフミラー対応の左右・上下反転、文字サイズ・余白調整、3秒カウントダウン、視線ガイドライン、キーボード操作を備えた完全ローカルの全画面テレプロンプターです。',
    specs: [
      {
        label: '滑らかなスクロール＆操作',
        value: 'Space で再生/一時停止、↑/↓ キーでリアルタイム速度変更、R キーで先頭復帰が可能',
      },
      {
        label: 'ハーフミラー反転対応',
        value: '物理テレプロンプター用ガラスに対応したワンクリック左右反転（X）・上下反転（Y）を搭載',
      },
      {
        label: '全画面＆視線ガイドライン',
        value: '集中収録向けの全画面表示、3秒カウントダウン、視線ライン表示をカスタマイズ可能',
      },
      {
        label: '読み上げ所要時間の自動試算',
        value: '日本語・中国語文字数と英単語数から動画尺の目安をローカルで即座に算出',
      },
    ],
  },
}

export default guide
