import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Split PDFs and extract individual pages 100% locally in your browser with visual PDF.js page thumbnails — pick pages by clicking or range expressions (1-3, 5, odd, even), split every N pages, or burst every page into a ready-to-download ZIP archive.',
    specs: [
      {
        label: 'Visual Thumbnail Page Picker',
        value: 'Renders page previews via PDF.js so you can visually click pages to include or exclude without guessing page numbers',
      },
      {
        label: 'Three Practical Split Modes',
        value: 'Extract selected pages into a single PDF, split into fixed N-page chunks, or burst every page into separate PDFs',
      },
      {
        label: 'Quick Range Expressions & Filters',
        value: 'Select pages instantly with expressions like 1-3, 5, 8-end plus one-click All, Odd, Even, Clear, and Invert helpers',
      },
      {
        label: 'Local ZIP Bundling & Zero Uploads',
        value: 'Multi-file splits are automatically packaged into a local ZIP archive directly in browser memory with zero server traffic',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 pdf-lib 与 PDF.js 的纯浏览器本地 PDF 拆分与页面提取工具：自动生成逐页缩略图网格，支持点击勾选或页码表达式提取为新 PDF、按每 N 页定长拆分、或逐页拆散并自动打包 ZIP 下载，全程零上传。',
    specs: [
      {
        label: '可视化逐页缩略图勾选',
        value: '通过 PDF.js 实时渲染每页预览缩略图，直观点击勾选或取消页面，告别盲猜页码',
      },
      {
        label: '三种高频拆分模式',
        value: '支持自由提取勾选页为单个 PDF、按每 N 页定长切分、以及逐页拆分为独立 PDF',
      },
      {
        label: '页码表达式与快捷筛选',
        value: '支持输入 1-3, 5, 8-end 一键批量选中，并提供全选、奇数页、偶数页、清空与反选按钮',
      },
      {
        label: '纯本地 ZIP 自动打包',
        value: '产生多份拆分文件时直接在内存中打包为 .zip 下载，敏感合同与文档绝不离开本机',
      },
    ],
  },
  ja: {
    summary:
      'pdf-lib と PDF.js によりブラウザ内だけで PDF を視覚的に分割・ページ抽出。サムネイル一覧からのクリック選択や範囲指定（1-3, 5, odd, even）、Nページごとの分割、全ページ個別化＋ZIP 一括保存に対応します。',
    specs: [
      {
        label: 'サムネイル一覧から直感選択',
        value: 'PDF.js で各ページをプレビュー表示し、必要なページをクリックで簡単にチェック可能',
      },
      {
        label: '3種類の実用分割モード',
        value: '選択ページを1ファイルへ抽出、Nページごとの均等分割、全ページの1頁別分割に対応',
      },
      {
        label: '範囲式＆ワンクリック選択補助',
        value: '1-3, 5 などの範囲指定のほか、全選択・奇数・偶数・反転・解除ボタンを搭載',
      },
      {
        label: '完全ローカル ZIP まとめ保存',
        value: '複数 PDF に分割した場合は自動でローカル ZIP にまとめて即ダウンロード',
      },
    ],
  },
}

export default guide
