import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visually reorder, rotate (90°/180°/270°), duplicate, and delete PDF pages 100% locally in your browser with PDF.js page thumbnails, batch parity actions, and lossless pdf-lib export.',
    specs: [
      {
        label: 'Drag-and-Drop Visual Page Grid',
        value: 'Renders crisp page thumbnails via PDF.js so you can drag cards or use quick arrows to rearrange page order',
      },
      {
        label: 'Per-Page & Batch Rotation',
        value: 'Rotate individual landscape pages or the entire document in ±90° steps while preserving native PDF vector sharpness',
      },
      {
        label: 'Duplicate, Reverse & Parity Cleanup',
        value: 'Duplicate pages, reverse the full deck, remove odd/even pages in one click, or reset to the original order anytime',
      },
      {
        label: '100% Private Local Export',
        value: 'Rebuilds the final PDF directly in browser memory via pdf-lib with zero server uploads or watermarks',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 PDF 页面整理工具：支持 PDF.js 实时缩略图拖拽排序、单页或全页 90°/180°/270° 旋转、页面复制、倒序与奇偶删页，通过 pdf-lib 无损导出新文档。',
    specs: [
      {
        label: '可视化缩略图拖拽排序',
        value: '本地渲染每一页预览图，直接拖动页面卡片或使用快捷按钮精确调整页序',
      },
      {
        label: '单页与批量 90° 旋转',
        value: '轻松纠正扫描歪斜或横竖混排页面，保持矢量文字清晰度不重新栅格化',
      },
      {
        label: '复制页、整本倒序与奇偶删页',
        value: '一键整本倒序、删除奇数页或偶数页、复制特定页面，随时一键恢复原始顺序',
      },
      {
        label: '合同文档绝不上传',
        value: '全程在本地浏览器内存中由 pdf-lib 重组导出，无水印、无页数限制、隐私可控',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内だけで PDF ページの並び替え・90°回転・複製・削除を直感的に実行。PDF.js サムネイル表示と一括操作（全頁回転・逆順・奇偶削除）に対応し、pdf-lib で無劣化保存します。',
    specs: [
      {
        label: 'ドラッグ＆ドロップ並び替え',
        value: 'PDF.js で各ページをサムネイル表示し、カードのドラッグまたは矢印ボタンで自由に順序変更',
      },
      {
        label: '個別・一括 90° 回転',
        value: '横向きスキャンページだけ回転したり、文書全体を一括 ±90° 回転して向きを統一',
      },
      {
        label: '複製・逆順・奇数/偶数ページ削除',
        value: '不要ページ削除やページ複製、逆順ソートをワンクリックで処理し、リセットも可能',
      },
      {
        label: '完全ローカル＆送信ゼロ',
        value: '機密 PDF も外部サーバーへ送らずブラウザメモリ内で pdf-lib 書き出しを完結',
      },
    ],
  },
}

export default guide
