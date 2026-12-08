import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Calculate linear fluid typography and spacing CSS clamp() expressions between any minimum and maximum viewport widths. Preview exact rendered font sizes on an interactive viewport slider, switch between accessible rem+vw or px+vw units, and export a full modular --text-* CSS variable scale.',
    specs: [
      {
        label: 'Exact Linear Interpolation',
        value: 'Computes precise clamp(min, intercept + slope*vw, max) formulas with zero manual math',
      },
      {
        label: 'Accessible rem + vw Output',
        value: 'Supports rem-based clamp() that respects user browser zoom and custom root font size (1rem)',
      },
      {
        label: 'Interactive Viewport Simulator',
        value: 'Drag a 320px–1920px viewport slider or tap standard breakpoints to preview live computed pixel sizes',
      },
      {
        label: 'Modular Scale & Tailwind Export',
        value: 'Outputs CSS declarations, Tailwind arbitrary text-[clamp(...)] classes, and full :root --text-* tokens',
      },
    ],
  },
  'zh-CN': {
    summary:
      '流体响应式字体与间距 CSS clamp() 计算器。输入最小/最大视口宽度与尺寸边界，自动推导精确的 clamp(min, preferred, max) 公式，在交互式视口宽度滑块上实时预览缩放效果，并一键导出 CSS、Tailwind 与完整的 :root --text-* 字号阶梯变量。',
    specs: [
      {
        label: '精确线性插值推导',
        value: '自动计算视口区间内的斜率 (vw) 与截距，生成零媒体查询的平滑缩放 clamp() 表达式',
      },
      {
        label: '无障碍 rem + vw 输出',
        value: '支持自定义根字号 (1rem) 并输出尊重浏览器缩放偏好的 rem + vw 单位，也可切换纯 px',
      },
      {
        label: '交互式视口宽度模拟器',
        value: '拖动 320px–1920px 滑块或点击常见断点，实时预览任意屏幕宽度下的实际计算字号',
      },
      {
        label: '完整阶梯变量与 Tailwind',
        value: '同步输出单条 CSS 声明、Tailwind 任意值类以及配套的 --text-xs 至 --text-3xl 响应式变量',
      },
    ],
  },
  ja: {
    summary:
      '最小・最大ビューポート幅に応じた流体タイポグラフィ CSS clamp() 計算ツール。インタラクティブな画面幅スライダーで計算後サイズをリアルタイム確認でき、アクセシブルな rem+vw 形式や Tailwind 任意値、--text-* スケール変数一式を出力します。',
    specs: [
      {
        label: '正確な線形補間計算',
        value: '最小〜最大ビューポート幅の傾き (vw) と切片を自動算出し、メディアクエリ不要の clamp() を生成',
      },
      {
        label: 'rem + vw アクセシビリティ対応',
        value: 'ブラウザのズーム設定を尊重する rem ベース出力に対応し、ルート 1rem の基準値も調整可能',
      },
      {
        label: '画面幅シミュレーター',
        value: '320px〜1920px のスライダーや定番ブレークポイントで実寸のフォントサイズ変化を即時プレビュー',
      },
      {
        label: 'Tailwind & トークン一括出力',
        value: 'CSS 宣言・Tailwind arbitrary クラス・:root の --text-* スケール一式をそのままコピー可能',
      },
    ],
  },
}

export default guide
