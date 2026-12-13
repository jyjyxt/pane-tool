import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build and audit colorblind-safe palettes for charts and dashboards — explore Okabe-Ito, Paul Tol, IBM Safe, Viridis, Cividis, and PuOr palettes, simulate Protanopia/Deuteranopia/Tritanopia/Achromatopsia live on charts, measure CIE Lab ΔE separation, and export code.',
    specs: [
      {
        label: '7 Scientifically Validated Presets',
        value: 'Includes categorical Okabe-Ito, Paul Tol Bright/High-Contrast, IBM Safe, plus interpolated Viridis, Cividis, and PuOr scales',
      },
      {
        label: 'Real-Time 5-Vision CVD Simulator',
        value: 'Applies linear-RGB Viénot/Machado matrices for Normal, Deuteranopia, Protanopia, Tritanopia, and Achromatopsia simultaneously',
      },
      {
        label: 'Perceptual ΔE Audit & Live Chart Preview',
        value: 'Calculates minimum pairwise CIE Lab ΔE under normal and red-green CVD vision and renders an interactive chart preview',
      },
      {
        label: 'Multi-Target Code & SVG Export',
        value: 'Export ready-to-use CSS variables, Tailwind config colors, JSON arrays, Python Matplotlib lists, or downloadable SVG swatches',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向数据可视化与设计系统的色盲友好配色工作台：内置 Okabe-Ito、Paul Tol、IBM、Viridis、Cividis、PuOr 等科学验证色板，支持实时模拟红/绿/蓝/全色盲视角下的图表可读性、计算 CIE Lab 最小色差 ΔE 并一键导出多格式代码。',
    specs: [
      {
        label: '7 套科学验证的无障碍色板',
        value: '涵盖分类色板（Okabe-Ito、Paul Tol、IBM）以及支持 3–10 阶插值的 Viridis、Cividis、PuOr 连续/发散色带',
      },
      {
        label: '五种色觉实时矩阵模拟',
        value: '基于线性 RGB 感知矩阵同步预览正常、绿色盲、红色盲、蓝黄色盲与全色盲视觉效果',
      },
      {
        label: 'ΔE 色差审计与图表实时预览',
        value: '自动计算正常与绿色盲视角下的最小两两色差 ΔE 评级，并在柱状图上实时验证区分度',
      },
      {
        label: 'CSS / Tailwind / Python / SVG 导出',
        value: '支持一键复制 CSS 变量、Tailwind 配置、JSON 数组、Matplotlib 列表或下载 SVG 色卡',
      },
    ],
  },
  ja: {
    summary:
      'Okabe-Ito・Paul Tol・IBM Safe・Viridis・Cividis・PuOr など科学的に検証された色覚バリアフリー配色を作成・検証。1型/2型/3型色覚・グレースケールでのグラフ実視認プレビュー、CIE Lab ΔE 評価、各種コード出力に対応します。',
    specs: [
      {
        label: '科学的検証済みの7種プリセット',
        value: 'カテゴリ配色（Okabe-Ito / Paul Tol / IBM）に加え、3〜10段補間対応の Viridis・Cividis・PuOr を収録',
      },
      {
        label: '5種の色覚リアルタイムシミュレーション',
        value: '線形 RGB マトリクスにより一般・D型・P型・T型・全色盲での見え方を同時比較',
      },
      {
        label: 'ΔE 色差監査＆ライブグラフ確認',
        value: '一般および2型色覚時の最小ペア間 ΔE を自動算出し、棒グラフ上で識別性を直接チェック',
      },
      {
        label: 'CSS / Tailwind / Python / SVG 出力',
        value: 'CSS 変数・Tailwind 設定・JSON・Matplotlib リストのコピーと SVG スウォッチ保存に対応',
      },
    ],
  },
}

export default guide
