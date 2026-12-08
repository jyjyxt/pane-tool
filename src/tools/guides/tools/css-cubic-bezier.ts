import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive CSS cubic-bezier easing curve editor and live animation lab. Drag control handles P1 and P2 directly on the SVG canvas—including spring overshoot beyond 0 and 1—compare translate, scale, rotation, and opacity motion against any reference curve, and export CSS, Tailwind, and Web Animations snippets.',
    specs: [
      {
        label: 'Draggable SVG Canvas',
        value: 'Drag Rose (P1) and Violet (P2) handles with overshoot support (-0.6 to 1.6) or fine-tune numeric x1/y1/x2/y2 coordinates',
      },
      {
        label: 'Multi-Track Live Preview',
        value: 'Race your custom curve side-by-side against linear or any preset across translate, scale, rotate, and fade-lift previews',
      },
      {
        label: '14 Curated Presets',
        value: 'Includes CSS ease, Cubic/Expo/Quart curves, Material Standard, Apple Fluid, Tactile Spring, and Back/Anticipate curves',
      },
      {
        label: 'Ready-to-Paste Exports',
        value: 'Generates CSS transition, custom property, Tailwind arbitrary ease-[cubic-bezier(...)], and Web Animations API snippets',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 CSS cubic-bezier 缓动曲线编辑器与动效对比实验室。在 SVG 画布上直接拖拽 P1/P2 控制手柄（支持拖出边界形成弹性回弹过冲），在位移、缩放、旋转与渐显上浮轨道中与参照曲线同台对比，一键复制 CSS、Tailwind 与 Web Animations API 代码。',
    specs: [
      {
        label: '可拖拽 SVG 曲线画布',
        value: '直接拖动玫红 (P1) 与紫罗兰 (P2) 手柄，支持 -0.6~1.6 过冲回弹区间与 x1/y1/x2/y2 数值微调',
      },
      {
        label: '多维度动效实时对比',
        value: '同步演示水平位移赛跑、弹性缩放、180° 旋转与渐显上浮，并可任选一条参照曲线同台对比',
      },
      {
        label: '14 套精选缓动预设',
        value: '内置 CSS 标准缓动、Cubic/Expo/Quart、Material Standard、Apple Fluid、Tactile Spring 与 Back 回弹曲线',
      },
      {
        label: '多框架代码一键导出',
        value: '自动输出 CSS transition、CSS 变量、Tailwind ease-[cubic-bezier(...)] 以及 Web Animations API 代码',
      },
    ],
  },
  ja: {
    summary:
      'SVG キャンバス上で制御点 P1・P2 を直接ドラッグできる CSS cubic-bezier イージング編集ラボ。0〜1 の枠外オーバーシュート（バネ効果）にも対応し、移動・拡大・回転・フェードの比較プレビューと CSS / Tailwind / Web Animations API コード出力を行えます。',
    specs: [
      {
        label: 'ドラッグ可能な曲線キャンバス',
        value: 'P1 / P2 ハンドルを直感的に操作でき、オーバーシュート領域（-0.6〜1.6）や数値微調整にも対応',
      },
      {
        label: '複数トラックのリアルタイム比較',
        value: '移動・スケール・回転・フェード上昇のアニメーションを比較対象カーブと同時に再生チェック可能',
      },
      {
        label: '14種の厳選プリセット',
        value: 'CSS標準・Cubic/Expo・Material Standard・Apple Fluid・Tactile Spring・Back 系イージングを収録',
      },
      {
        label: 'そのまま使えるコード出力',
        value: 'CSS transition・カスタムプロパティ・Tailwind 任意値・Web Animations API スニペットを一括生成',
      },
    ],
  },
}

export default guide
