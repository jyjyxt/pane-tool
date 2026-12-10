import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactively design CSS Flexbox layouts by adjusting container direction, wrapping, alignment, and gap alongside per-item flex-grow, flex-shrink, flex-basis, order, and align-self overrides, then copy clean CSS and Tailwind classes.',
    specs: [
      {
        label: 'Complete Container & Item Controls',
        value: 'Configure flex-direction, flex-wrap, justify-content, align-items, align-content, gap, and per-child flex/order/align-self',
      },
      {
        label: 'Responsive Stage Width Simulator',
        value: 'Drag the live stage width slider (40%–100%) to verify wrapping, shrinking, and space distribution across screen sizes',
      },
      {
        label: 'Practical Layout Presets',
        value: 'Start from Navigation Bar, Responsive Wrap Cards, Sidebar + Fluid Main, Perfect Center, or 3 Equal Columns in one click',
      },
      {
        label: 'Clean CSS & Tailwind Export',
        value: 'Generates minimal, production-ready CSS rules (omitting default child overrides) plus equivalent Tailwind utility classes',
      },
    ],
  },
  'zh-CN': {
    summary:
      'CSS Flexbox 可视化交互布局生成器。实时调节父容器主轴方向、换行、对齐方式与间距，点击任意子项单独配置 flex-grow/shrink/basis、order 与 align-self，并同步输出精简 CSS 代码与 Tailwind 类名。',
    specs: [
      {
        label: '容器 + 子项全属性覆盖',
        value: '完整支持 flex-direction、flex-wrap、justify-content、align-items、align-content、gap 及子项 flex/order/align-self 覆写',
      },
      {
        label: '容器宽度实时拖拽模拟',
        value: '拖动 40%–100% 舞台宽度滑块，直观验证折行、压缩比例与弹性空白分配效果',
      },
      {
        label: '高频实战布局预设',
        value: '内置顶部导航栏、响应式卡片折行、侧边栏+自适应主区、水平垂直居中与三栏等宽五大常用布局',
      },
      {
        label: '精简 CSS 与 Tailwind 双格式导出',
        value: '自动省略默认子项样式保持 CSS 简洁可读，同时生成可直接粘贴的 Tailwind 容器类名',
      },
    ],
  },
  ja: {
    summary:
      'CSS Flexbox の親コンテナ設定と子要素の個別オーバーライド（flex-grow / shrink / basis / order / align-self）を視覚的に操作しながら、そのまま使える CSS と Tailwind クラスを生成できるプレイグラウンドです。',
    specs: [
      {
        label: '親・子プロパティを完全網羅',
        value: 'direction・wrap・justify-content・align-items・align-content・gap と各子アイテムの個別設定に対応',
      },
      {
        label: 'レスポンシブ幅シミュレーター',
        value: 'プレビュー幅スライダー（40%〜100%）で折り返しや縮小の挙動をリアルタイム確認',
      },
      {
        label: '定番レイアウトプリセット',
        value: 'ナビバー・折り返しカード・サイドバー＋メイン・中央配置・3カラム均等をワンクリック読込',
      },
      {
        label: 'CSS & Tailwind 同時出力',
        value: '必要なルールだけを整理したクリーンな CSS と対応する Tailwind ユーティリティクラスを即コピー可能',
      },
    ],
  },
}

export default guide
