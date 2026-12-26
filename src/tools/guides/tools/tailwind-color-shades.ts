import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate perceptually uniform Tailwind CSS 50–950 color scales from any brand color using OKLCH color math. Inspect WCAG contrast against white and black, preview real UI tokens, and export Tailwind v4 @theme, Tailwind v3 config, CSS variables, JSON, or an SVG swatch strip.',
    specs: [
      {
        label: 'OKLCH Scale Engine',
        value: 'Computes 11 balanced shades (50–950) in OKLCH with binary-search sRGB gamut clamping',
      },
      {
        label: 'Anchor Locking & Drift',
        value:
          'Lock the exact input hex to the auto-matched or chosen shade slot with smooth lightness adaptation, gamut-aware chroma intensity, and anchor-pivoted hue drift sliders',
      },
      {
        label: 'WCAG Contrast Check',
        value: 'Live white/black contrast ratios on every swatch plus AA-compliant slot summary',
      },
      {
        label: 'Multi-Format Export',
        value: 'Copy Tailwind v4 @theme, Tailwind v3 config, CSS custom properties, JSON, or download SVG',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 OKLCH 感知均匀色彩空间，从任意品牌主色自动生成 50–950 完整 11 级 Tailwind 色阶。实时查看每一档黑白底 WCAG 对比度与真实 UI 组件效果，一键导出 Tailwind v4 @theme、Tailwind v3 配置、CSS 变量、JSON 或 SVG 色卡。',
    specs: [
      {
        label: 'OKLCH 色阶引擎',
        value: '在 OKLCH 空间按感知亮度生成 50–950 共 11 级色阶，并通过二分色域裁剪避免发灰断层',
      },
      {
        label: '主色锁定与微调',
        value: '支持将输入原色精确锁定到自动匹配或指定色阶并平滑衔接亮度曲线，可调节色度增益与以锚点为中心的冷暖色相偏移',
      },
      {
        label: 'WCAG 无障碍检验',
        value: '每个色块实时显示白底/黑底对比度，并汇总符合 AA 标准的可用色阶区间',
      },
      {
        label: '多格式一键导出',
        value: '支持导出 Tailwind v4 @theme、v3 配置、CSS 变量、JSON 及 SVG 色卡文件',
      },
    ],
  },
  ja: {
    summary:
      '任意のブランドカラーから OKLCH 知覚均等色空間で Tailwind CSS 50–950 の 11 段階スケールを生成。白/黒背景との WCAG コントラストや UI プレビューを確認し、Tailwind v4/v3・CSS 変数・JSON・SVG で出力できます。',
    specs: [
      {
        label: 'OKLCH スケール生成',
        value: 'OKLCH ベースで 50–950 の 11 段階を算出し、sRGB 色域内へ滑らかにクランプ',
      },
      {
        label: '基準色ロック & 調整',
        value:
          '入力 HEX を自動または指定スロットに厳密固定しつつ明度カーブを滑らかに補正。色域対応の彩度倍率と基準色中心の色相シフトを調整可能',
      },
      {
        label: 'WCAG コントラスト',
        value: '全スウォッチで白/黒背景比を表示し、AA 適合スロットを自動集計',
      },
      {
        label: '多彩なエクスポート',
        value: 'Tailwind v4 @theme・v3 config・CSS 変数・JSON・SVG スウォッチに対応',
      },
    ],
  },
}

export default guide
