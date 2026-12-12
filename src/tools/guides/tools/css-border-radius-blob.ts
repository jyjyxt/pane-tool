import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Design organic CSS 8-point border-radius shapes and smooth Catmull-Rom SVG blobs with live preview, curated presets, custom gradients, CSS Data URI generation, and SVG/PNG download.',
    specs: [
      {
        label: '8-Value Fancy CSS Border-Radius',
        value: 'Sculpt asymmetric organic CSS shapes with 4 linked edge sliders or full independent 8-corner controls and instant CSS copy',
      },
      {
        label: 'Smooth Catmull-Rom SVG Blobs',
        value: 'Tune vertex complexity (3–12), organic irregularity, deterministic seed, and optional dual-layer translucent shadow blobs',
      },
      {
        label: 'Solid & Linear Gradient Styling',
        value: 'Customize dual-stop linear gradients or solid fills directly inside both CSS rules and exported SVG defs',
      },
      {
        label: 'SVG, PNG & CSS Data URI Export',
        value: 'Copy clean `<svg>` markup or ready-to-paste CSS `background-image` Data URIs, or download `.svg` and 800px `.png` files',
      },
    ],
  },
  'zh-CN': {
    summary:
      '集「8 点不规则 CSS border-radius」与「平滑有机 SVG Blob 矢量生成」于一体的创意造型工坊，支持四边联动或 8 角独立微调、渐变配色、双层叠影、CSS Data URI 复制及 SVG / 800px PNG 导出。',
    specs: [
      {
        label: '8 点 CSS 不规则圆角雕塑',
        value: '提供 4 边分割滑块与完整 8 角独立微调双模式，内置 5 款有机预设与随机灵感，一键复制标准 CSS',
      },
      {
        label: '平滑贝塞尔 SVG Blob 生成',
        value: '基于 Catmull-Rom 闭合三次贝塞尔曲线，自由调节顶点数（3–12）、不规则度、随机种子与双层半透明叠加',
      },
      {
        label: '纯色与线性渐变实时联动',
        value: '所选渐变配色自动同步至预览画布、CSS 代码以及导出的 SVG `<linearGradient>` 定义中',
      },
      {
        label: '多格式源码与图片导出',
        value: '一键复制精简 SVG 源码或 CSS `background-image` Data URI，并支持下载 `.svg` 与高清 800px `.png`',
      },
    ],
  },
  ja: {
    summary:
      '8点指定の有機的な CSS `border-radius` シェイプと滑らかな Catmull-Rom SVG Blob をリアルタイム生成。グラデーション配色、2層レイヤー演出、CSS Data URI コピー、SVG / PNG ダウンロードに対応します。',
    specs: [
      {
        label: '8点 CSS Border-Radius 調整',
        value: '4辺分割スライダーと8コーナー独立調整を切替可能。プリセットやランダム生成から即座に CSS をコピー',
      },
      {
        label: '滑らかな有機 SVG Blob 作成',
        value: '頂点数（3〜12）・ゆがみ度・シード値・2層透過レイヤーを組み合わせて無限のベクター図形を生成',
      },
      {
        label: '単色＆線形グラデーション対応',
        value: '選んだ配色を CSS コードと SVG の `<linearGradient>` 定義の両方にそのまま反映',
      },
      {
        label: 'SVG / PNG / Data URI 出力',
        value: '軽量な SVG コードと CSS `background-image` 用 Data URI のコピー、および SVG / 800px PNG 保存に対応',
      },
    ],
  },
}

export default guide
