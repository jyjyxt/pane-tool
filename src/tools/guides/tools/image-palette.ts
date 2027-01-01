import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Extracts perceptual OKLab color palettes with interactive image pins, region highlighting, swatch locking, live image recoloring, and CSS/Tailwind/JSON token export.',
    specs: [
      {
        label: 'Extraction',
        value: 'OKLab K-Means++ clustering with draggable anchor pins & pixel eyedropper',
      },
      {
        label: 'Live Recolor',
        value: 'Swatch-by-swatch color shift, mood presets, hue rotation & swatch locking',
      },
      {
        label: 'Export',
        value: 'Full-resolution recolored PNG, CSS variables, Tailwind config, and JSON',
      },
      {
        label: 'Privacy',
        value: 'All pixel clustering and 3D LUT recoloring run locally in Canvas',
      },
    ],
    steps: [
      'Drop an image, paste from clipboard, or load the sample artwork.',
      'Hover any swatch (or click its target button) to spotlight where that color lives on the image, or drag numbered pins to re-sample.',
      'Lock colors you want to keep untouched, then shift individual swatches or apply batch mood/hue transforms and download the recolored PNG or code tokens.',
    ],
  },
  'zh-CN': {
    summary:
      '基于 OKLab 感知色彩空间提取图片主色调色板，支持图上可拖拽色点定位、悬停高亮颜色分布、锁色保护、实时全图换色预览以及无损 PNG 与代码片段导出。',
    specs: [
      {
        label: '提取与定位',
        value: 'OKLab K-Means++ 主色聚类 + 可拖拽编号锚点 + 像素级吸管',
      },
      {
        label: '实时换色',
        value: '单色实时偏移、暖/冷/鲜艳/柔粉/互补/随机调色预设与锁色保护',
      },
      {
        label: '导出方式',
        value: '原分辨率换色 PNG、CSS 变量、Tailwind 配置与 JSON 色板',
      },
      {
        label: '隐私安全',
        value: '主色聚类与 3D LUT 像素重映射完全在本地 Canvas 完成',
      },
    ],
    steps: [
      '拖入图片、粘贴剪贴板截图或加载示例图。',
      '悬停任意色块（或点定位图标）即可高亮该颜色在画面中的分布，拖动编号锚点可重新取样。',
      '锁定想保留的颜色后，点击色块微调或一键切换色调风格，按住对比原图并导出换色 PNG 或代码变量。',
    ],
  },
  ja: {
    summary:
      'OKLab 知覚色空間で画像から主要カラーを抽出し、画像上のピン配置・色分布ハイライト・スウォッチロック・リアルタイム再配色・PNG/CSS/Tailwind/JSON 書き出しに対応します。',
    specs: [
      {
        label: '抽出と位置確認',
        value: 'OKLab K-Means++ クラスタリング＋ドラッグ可能なアンカーピン＆スポイト',
      },
      {
        label: 'リアルタイム再配色',
        value: 'スウォッチ単位の色変更、ムード変換、色相回転、スウォッチ固定機能',
      },
      {
        label: '書き出し',
        value: '元解像度の再配色 PNG、CSS 変数、Tailwind 設定、JSON',
      },
      {
        label: 'プライバシー',
        value: '色解析と 3D LUT 再配色はすべてローカル Canvas で完結',
      },
    ],
    steps: [
      '画像をドロップ・貼り付けするか、サンプルアートを読み込みます。',
      'スウォッチにカーソルを合わせて画像上の色分布を確認し、必要に応じて番号ピンをドラッグして再サンプリングします。',
      '維持したい色をロックしてから個別色変更や一括シフトを行い、元画像と比較しながら再配色 PNG やコードを書き出します。',
    ],
  },
}

export default guide
