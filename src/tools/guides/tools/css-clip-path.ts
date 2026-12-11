import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactively sculpt CSS clip-path shapes by dragging polygon vertices on a live canvas, inserting new vertices on edges, or configuring circle(), ellipse(), and inset() masks, then copy ready-to-use CSS and Tailwind utilities.',
    specs: [
      {
        label: 'Direct Vertex Manipulation',
        value: 'Drag numbered handles with pointer capture, click edge midpoints (+) to insert points, delete points, or flip horizontally and vertically',
      },
      {
        label: '4 CSS Clip-Path Functions',
        value: 'Switch cleanly between polygon(), circle(), ellipse(), and inset() with rounded corners',
      },
      {
        label: '14 Built-in Presets & Grid Snap',
        value: 'Start from Hexagon, Star, Speech Bubble, Chevron, Bevel Card, or Diagonal Hero with optional 1% / 5% / 10% snapping',
      },
      {
        label: 'Custom Image Preview & Export',
        value: 'Test masks against curated gradients or your own local image and copy standard CSS plus Tailwind arbitrary classes',
      },
    ],
  },
  'zh-CN': {
    summary:
      'CSS Clip-Path 可视化多边形与形状裁切编辑器。在实时画布上拖拽顶点、点击边中点新增顶点或切换 circle()/ellipse()/inset() 模式，支持上传本地预览图并一键复制标准 CSS 与 Tailwind 类名。',
    specs: [
      {
        label: '所见即所得顶点交互',
        value: '支持鼠标/触屏流畅拖拽编号顶点、点击边线中点（+）插点、删除顶点与水平/垂直镜像翻转',
      },
      {
        label: '四大裁切函数全支持',
        value: '完整覆盖 polygon() 多边形、circle() 圆形、ellipse() 椭圆与带圆角的 inset() 矩形内缩',
      },
      {
        label: '14 款高频形状预设与吸附',
        value: '内置六边形、五角星、对话框、斜切 Banner、切角卡片等预设，支持 1% / 5% / 10% 网格吸附',
      },
      {
        label: '自定义图片预览与双格式导出',
        value: '可上传本地图片验证实际裁切效果，同步生成带 -webkit- 前缀的 CSS 与 Tailwind 任意值类名',
      },
    ],
  },
  ja: {
    summary:
      'ライブキャンバス上で頂点をドラッグして CSS clip-path を直感的に作成できるエディタです。polygon()・circle()・ellipse()・inset() に対応し、標準 CSS と Tailwind クラスを即座に出力します。',
    specs: [
      {
        label: '直感的な頂点ドラッグ編集',
        value: '頂点ハンドルのドラッグ移動、辺の中点（+）クリックによる頂点追加、削除、左右・上下反転に対応',
      },
      {
        label: '4種のシェイプ関数を網羅',
        value: 'polygon() に加え、circle()・ellipse()・角丸対応 inset() をスライダーで細かく調整可能',
      },
      {
        label: '14種のプリセット＆グリッド吸着',
        value: '六角形・星形・吹き出し・シェブロン・斜めカット等をワンクリック読込、1%/5%/10% スナップに対応',
      },
      {
        label: '画像プレビュー＆コード出力',
        value: '手元の画像をローカル表示して切り抜き確認でき、ベンダープレフィックス付き CSS と Tailwind クラスを即コピー',
      },
    ],
  },
}

export default guide
