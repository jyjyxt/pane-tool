import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Design responsive, multi-layered SVG wave, mountain peak, arc, and diagonal tilt section dividers for landing pages. Tune layer count, wave complexity, amplitude, gradient colors, and vertical orientation with live backdrop preview, then export clean SVG markup, CSS data-URI backgrounds, React JSX, or download .svg.',
    specs: [
      {
        label: '4 Divider Geometries',
        value: 'Switch between Smooth Organic Wave, Layered Mountain Peaks, Clean Arc, and Diagonal Tilt with deterministic seed randomization',
      },
      {
        label: 'Multi-Layer Depth & Gradients',
        value: 'Stack 1–4 translucent SVG layers with custom linear gradients or solid fills over any preview backdrop color',
      },
      {
        label: 'Top & Bottom Flip Support',
        value: 'Flip vertically in one click to transition either the top or bottom edge of any hero or footer section',
      },
      {
        label: 'SVG / CSS / React JSX Export',
        value: 'Copy raw SVG, URL-encoded CSS background-image, camelCased JSX, or download a lightweight .svg file',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 SVG 波浪与页面分区分割线生成器。支持平滑有机波浪、多层山峰、拱形弧线与斜切边四种造型，自由调节叠加层数、波峰密度、振幅、渐变配色与上下翻转，一键导出标准 SVG、CSS Data URI 背景、React JSX 或直接下载 .svg 文件。',
    specs: [
      {
        label: '四种主流分区造型',
        value: '覆盖平滑波浪、折线山峰、柔和弧线与斜切边，支持一键随机切换波纹种子探索构图',
      },
      {
        label: '多层半透明与线性渐变',
        value: '支持 1–4 层半透明波浪叠加，内置 5 套精选配色并支持自定义起止渐变色与预览背景',
      },
      {
        label: '顶底双向过渡支持',
        value: '一键垂直翻转适配页面顶部 Hero 或底部 Footer 衔接，自动生成 preserveAspectRatio="none" 自适应代码',
      },
      {
        label: '多格式即拷即用',
        value: '支持导出原生 SVG、CSS background-image、React JSX（已转换驼峰属性）或下载 .svg 文件',
      },
    ],
  },
  ja: {
    summary:
      'ランディングページ向けの多層 SVG ウェーブ・山脈ピーク・アーチ・斜めティルト区切り線ジェネレーター。レイヤー数・波の複雑さ・振幅・グラデーションをリアルタイム調整し、SVG / CSS Data URI / React JSX のコピーや .svg 保存が行えます。',
    specs: [
      {
        label: '4種類の区切りスタイル',
        value: 'なめらかウェーブ・山脈ピーク・アーチ・斜めティルトをシードランダム化で自在に生成',
      },
      {
        label: '多層レイヤー＆グラデーション',
        value: '1〜4層の半透明レイヤーと線形グラデーションを任意の背景色上でプレビュー可能',
      },
      {
        label: '上下反転でヘッダー・フッター対応',
        value: '垂直反転トグルでセクションの上辺・下辺どちらのトランジションにも対応',
      },
      {
        label: 'SVG / CSS / JSX 出力',
        value: 'SVG マークアップ・CSS background-image・React JSX 変換コードと .svg ダウンロードに対応',
      },
    ],
  },
}

export default guide
