import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Audit an entire design system palette at once with an interactive N×N contrast matrix showing both WCAG 2.1 ratios (AA Large / AA / AAA) and APCA perceptual Lc scores, live typography inspection, and accessible pairing export.',
    specs: [
      {
        label: 'Dual WCAG 2.1 & APCA Scoring',
        value: 'Computes both WCAG 2.1 contrast ratios (3:1, 4.5:1, 7:1) and APCA Lc polarity-aware perceptual contrast for every text-on-background pair',
      },
      {
        label: 'Bulk HEX & CSS Variable Import',
        value: 'Paste a list of HEX codes or CSS custom properties (--token: #hex) or tweak swatches interactively with native color pickers',
      },
      {
        label: 'Threshold Filtering & Live Preview',
        value: 'Dim failing combinations below AA Large, AA, or AAA, and click any matrix cell to inspect heading and body legibility live',
      },
      {
        label: 'Structured Export for Design Tokens',
        value: 'Copy CSS color pairs directly or export all passing combinations with WCAG grades and APCA scores as JSON',
      },
    ],
  },
  'zh-CN': {
    summary:
      '多色系 WCAG 2.1 与 APCA 无障碍对比度矩阵检测工具。一键粘贴整套设计系统色板或 CSS 变量，自动生成 N×N 文字/背景两两组合矩阵，按 AA/AAA 门槛高亮合格配对并支持实时排版预览与 JSON 导出。',
    specs: [
      {
        label: 'WCAG 2.1 + APCA 双标准计算',
        value: '同步展示传统 WCAG 对比度与等级（AA Large / AA / AAA）以及现代感知对比度 APCA Lc 分值',
      },
      {
        label: '支持批量粘贴 HEX 与 CSS 变量',
        value: '可直接导入 --color-xxx: #HEX 代码块或使用取色器增删微调最多 16 个主题色块',
      },
      {
        label: '门槛筛选与实时文字预览',
        value: '一键过滤未达 AA/AAA 的弱对比组合，点击任意矩阵格子即可实时查看标题与正文可读性并复制 CSS',
      },
      {
        label: '合格配对一键导出 JSON',
        value: '汇总所有通过无障碍门槛的前景/背景色对及其分值，方便沉淀至设计系统 Token 文档',
      },
    ],
  },
  ja: {
    summary:
      'デザインシステムのカラーパレット全体を N×N マトリクスで一括検査できるコントラストチェッカー。WCAG 2.1 比率（AA / AAA）と APCA Lc 知覚コントラストを同時算出し、合格ペアの絞り込みと JSON 出力に対応します。',
    specs: [
      {
        label: 'WCAG 2.1 ＆ APCA のデュアル評価',
        value: '全文字色×背景色の組み合わせに対し、WCAG 2.1 比率と APCA Lc スコアをリアルタイム算出',
      },
      {
        label: 'HEX・CSS 変数の一括読み込み',
        value: 'カラーピッカーでの編集に加え、HEX リストや CSS カスタムプロパティ（--token: #hex）の貼り付けに対応',
      },
      {
        label: '基準フィルタ＆実表示プレビュー',
        value: 'AA Large / AA / AAA 基準での絞り込み表示と、任意のセル選択による見出し・本文の可読性確認が可能',
      },
      {
        label: '合格ペアの CSS / JSON 出力',
        value: '選択ペアの CSS コピーや、基準を満たす配色組み合わせ一覧の JSON エクスポートをサポート',
      },
    ],
  },
}

export default guide
