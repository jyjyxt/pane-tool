import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Harmonious random color palette generator with 7 color theory rules, per-swatch locking, Spacebar refresh, HEX/RGB/HSL readouts, and instant export to CSS variables, Tailwind, or JSON.',
    specs: [
      { label: 'Harmony Rules', value: 'Balanced, Analogous, Complementary, Triadic, Monochromatic, Pastel & Earthy' },
      { label: 'Swatch Locking', value: 'Lock favorite swatches while regenerating the remaining palette' },
      { label: 'Code Export', value: 'Copy ready-to-paste CSS :root variables, Tailwind colors, JSON, or HEX list' },
      { label: 'Workflow', value: '3–8 customizable swatches with Spacebar shortcut for rapid exploration' },
    ],
    note: 'Press Space to shuffle unlocked colors while keeping locked swatches intact.',
  },
  'zh-CN': {
    summary:
      '基于色彩和谐理论的随机配色方案生成器，内置 7 种配色规则，支持锁定满意色块、空格键快速刷新，并一键导出 CSS 变量、Tailwind 配置或 JSON。',
    specs: [
      { label: '和谐规则', value: '均衡随机、类似色、互补色、三角色、单色阶、马卡龙与大地印刷风' },
      { label: '局部锁定', value: '固定心仪的颜色块，仅对未锁定的色块继续随机探索' },
      { label: '开发导出', value: '一键生成 CSS :root 变量、Tailwind 主题色、JSON 与 HEX 列表' },
      { label: '高效操作', value: '支持 3–8 色自由调节，按空格键即可瞬时换一批配色' },
    ],
    note: '按空格键刷新未锁定的色块。',
  },
  ja: {
    summary:
      '7種の配色理論に対応したランダムカラーパレット生成器。気に入った色を固定しながら Space キーで再生成し、CSS 変数・Tailwind・JSON 形式で即座に書き出せます。',
    specs: [
      { label: '配色ルール', value: 'バランス・類似色・補色・トライアド・モノクロ・パステル・アース調' },
      { label: 'スウォッチ固定', value: '好みの色をロックして残りの色だけを何度でも再生成' },
      { label: 'コード出力', value: 'CSS 変数、Tailwind colors、JSON、HEX 一覧をワンクリックコピー' },
      { label: '操作性', value: '3〜8色を選択可能、Space キーによる高速探索に対応' },
    ],
    note: 'Space キーでロックされていないスウォッチだけを再生成できます。',
  },
}

export default guide
