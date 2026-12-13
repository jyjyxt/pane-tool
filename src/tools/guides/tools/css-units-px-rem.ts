import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert seamlessly between CSS px, rem, em, vw, vh, pt, %, mm, and cm with customizable root font-size and viewport presets, preview sizes live, browse a Tailwind-aligned scale table, and batch-convert entire CSS/SCSS snippets.',
    specs: [
      {
        label: '9-Unit Live Bidirectional Matrix',
        value: 'Edit any field (px, rem, em, vw, vh, pt, %, mm, cm) to recalculate all others simultaneously with one-click copy',
      },
      {
        label: 'Design System & Viewport Context',
        value: 'Quick presets for 10px/16px root font sizes and Mobile (375px), Tablet (768px), Desktop (1440px), and FHD (1920px) viewports',
      },
      {
        label: 'Batch CSS / SCSS Code Converter',
        value: 'Convert px → rem, rem → px, or px → vw across pasted stylesheets while preserving small hairline borders (configurable min-px)',
      },
      {
        label: 'Live Visual Preview & Quick Scale',
        value: 'See real rendered box and typography size plus a clickable 4px–96px Tailwind spacing & type reference table',
      },
    ],
  },
  'zh-CN': {
    summary:
      '支持 CSS px、rem、em、vw、vh、pt、%、mm、cm 九大单位双向实时换算，自定义根字号与设计稿视口宽（375/768/1440/1920px），内置字号尺寸实时预览、Tailwind 速查表及 CSS/SCSS 代码批量转换器。',
    specs: [
      {
        label: '9 种 CSS 单位双向实时联动',
        value: '修改 px / rem / em / vw / vh / pt / % / mm / cm 中任意一项，其余 8 项同步刷新并支持一键复制',
      },
      {
        label: '根字号与设计稿视口预设',
        value: '一键切换 10px/16px 根字号以及移动端 375px、平板 768px、桌面 1440px、1920px 基准视口',
      },
      {
        label: 'CSS / SCSS 样式表批量转换',
        value: '支持整段代码一键 px → rem、rem → px 或 px → vw，可配置最小像素阈值（自动保留 1px 细边框）',
      },
      {
        label: '实时可视化预览与常用速查表',
        value: '直观展示真实像素方块与字号效果，附带 4px–96px 常用间距与 Tailwind 对照表',
      },
    ],
  },
  ja: {
    summary:
      'CSS の px・rem・em・vw・vh・pt・%・mm・cm をリアルタイム双方向変換。ルート文字サイズやデザイン基準幅（375/768/1440/1920px）を設定でき、ライブサイズ確認・早見表・CSS/SCSS 一括変換まで完結します。',
    specs: [
      {
        label: '9単位リアルタイム双方向マトリクス',
        value: 'どの単位を編集しても残り8単位が即座に同期し、ワンクリックで単位付きコピーが可能',
      },
      {
        label: 'ルート文字サイズ＆ビューポートプリセット',
        value: '10px / 16px などのルート指定やモバイル 375px・デスクトップ 1440px プリセットを即切替',
      },
      {
        label: 'CSS / SCSS 一括ユニット変換',
        value: '貼り付けた CSS 内の px → rem、rem → px、px → vw を一括置換（1px 枠線保護の最小値フィルタ付）',
      },
      {
        label: 'ライブプレビュー＆Tailwind 早見表',
        value: '実寸ボックス・フォント確認に加え、4px〜96px の早見表からクリックで値を反映',
      },
    ],
  },
}

export default guide
