import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visually author CSS @keyframes animations on an interactive 0%–100% timeline with 10 production presets, live GPU preview with speed scrubbing, prefers-reduced-motion accessibility guard, and Pure CSS / Tailwind v4 / v3 code export.',
    specs: [
      {
        label: 'Interactive 0%–100% Keyframe Timeline',
        value: 'Add, select, reposition, or delete stops and fine-tune translateX/Y, scale, rotate, skewX, opacity, and border-radius per frame',
      },
      {
        label: 'Live GPU Preview Stage & Slow-Mo',
        value: 'Test animations on UI cards, pill buttons, icon badges, or alert chips with Play/Pause/Replay and 0.25×–2× playback speed',
      },
      {
        label: '10 Production Motion Presets',
        value: 'Includes Bounce Pop, Gentle Float, Pulse Breathe, Shake Alert, Rubber Band, Twist Flip, Slide Fade, Heartbeat, Swing, and Elastic Spin',
      },
      {
        label: 'Pure CSS, Tailwind v4 & v3 Export',
        value: 'Outputs clean @keyframes + utility classes, Tailwind v4 @theme tokens, or Tailwind v3 config with optional prefers-reduced-motion protection',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 CSS @keyframes 关键帧动画工坊：在 0%–100% 时间轴上自由增删与精调每一帧的位移、缩放、旋转、倾斜、透明度与圆角，内置 10 套精选动效预设与慢放舞台，一键导出原生 CSS、Tailwind v4 与 v3 配置。',
    specs: [
      {
        label: '可视化 0%–100% 关键帧时间轴',
        value: '自由添加、删除与定位关键帧节点，逐帧微调 translate3d、scale、rotate、skewX、opacity 与 border-radius',
      },
      {
        label: '实时 GPU 动画舞台与慢放检视',
        value: '支持在卡片、胶囊按钮、图标圆章与提示条 4 种载体上实时预览，提供 0.25×–2× 变速慢放与单步重播',
      },
      {
        label: '10 套高频 UI 动效预设',
        value: '涵盖弹性跳动、悬浮漂浮、呼吸脉冲、错误抖动、橡皮筋、翻转变形、上滑渐入、心跳、钟摆与弹性旋转',
      },
      {
        label: '原生 CSS / Tailwind v4 & v3 导出',
        value: '一键复制标准 @keyframes、Tailwind v4 @theme 变量或 v3 配置文件，并自动附带 prefers-reduced-motion 无障碍保护',
      },
    ],
  },
  ja: {
    summary:
      '0%〜100% のインタラクティブタイムラインで CSS @keyframes アニメーションを視覚的に作成。10 種の定番プリセット、スロー再生対応ライブステージ、prefers-reduced-motion 対応付き CSS / Tailwind v4・v3 コード出力に対応します。',
    specs: [
      {
        label: '0%〜100% キーフレームタイムライン',
        value: 'ストップを自由に追加・削除し、translate3d・scale・rotate・skewX・opacity・border-radius を直感的に調整',
      },
      {
        label: 'リアルタイム GPU プレビュー＆スロー再生',
        value: 'カード・ボタン・丸アイコン・バッジの 4 種ターゲットで再生・一時停止・リプレイ・0.25×〜2× 速度変更が可能',
      },
      {
        label: '10 種の即戦力モーションプリセット',
        value: 'バウンス、浮遊、パルス、エラーシェイク、ラバーバンド、フリップ、スライドフェード、ハートビート等を収録',
      },
      {
        label: '標準 CSS / Tailwind v4・v3 エクスポート',
        value: '@keyframes とユーティリティクラス、Tailwind v4 @theme、v3 設定を prefers-reduced-motion 保護付きで即生成',
      },
    ],
  },
}

export default guide
