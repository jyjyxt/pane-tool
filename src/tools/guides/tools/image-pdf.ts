import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Free online bidirectional Image ↔ PDF converter. Drop JPG, PNG, or WebP photos to build an A4, US Letter, or fit-size PDF with live sheet preview and reordering, or drop any PDF to extract high-DPI PNG/JPEG/WebP pages in a ZIP archive with no watermark.',
    specs: [
      {
        label: 'Images → PDF',
        value: 'A4, US Letter, or Fit-to-Image pages, auto/portrait/landscape orientation, custom margins & page reorder',
      },
      {
        label: 'PDF → Images',
        value: '1× to 3× DPI render scale, PNG/JPEG/WebP export, single-page download or batch ZIP',
      },
      {
        label: 'Auto-Detection',
        value: 'Single upload/drop zone automatically switches between Images → PDF and PDF → Images',
      },
      {
        label: 'Privacy',
        value: '100% local in-browser processing — ideal for contracts, invoices, and IDs',
      },
    ],
    steps: [
      'Upload, drag & drop, or paste (⌘V / Ctrl+V) multiple images to build a PDF, or drop a PDF to extract images.',
      'In Images → PDF, pick A4/Letter/Fit, adjust margins or orientation, and reorder pages directly in the sheet preview.',
      'In PDF → Images, choose 1×–3× resolution and PNG/JPG/WebP format, then download individual pages or a ZIP.',
    ],
  },
  'zh-CN': {
    summary:
      '免费在线图片与 PDF 双向互转工具：拖入多张图片自动合并为 A4 / Letter / 自适应尺寸 PDF（支持实时纸张预览、边距调整与页序排序），或拖入本地 PDF 逐页高清渲染导出 PNG/JPG/WebP 并一键打包 ZIP，免登录无水印。',
    specs: [
      {
        label: '图片转 PDF',
        value: '支持 A4、Letter、自适应原图尺寸、横竖方向、自定义页边距与实时纸张预览排序',
      },
      {
        label: 'PDF 转图片',
        value: '支持 1×–3× 清晰度倍率、PNG/JPEG/WebP 单页下载或一键 ZIP 打包，并支持接力继续压缩/裁剪',
      },
      {
        label: '自动识别',
        value: '统一拖放入口自动区分图片与 PDF，无需反复切换模式',
      },
      {
        label: '文档隐私',
        value: '100% 本地浏览器渲染，发票、合同与证件文档绝不离开本机',
      },
    ],
    steps: [
      '选择、拖入或按 ⌘V / Ctrl+V 粘贴多张图片（合并 PDF）或本地 PDF 文件（逐页转图）。',
      '图片转 PDF 时可直接在仿真纸张网格中调页序、切换 A4/Letter/自适应与页边距。',
      'PDF 转图时选择 1×–3× 清晰度与图片格式，一键下载单页或全部页面 ZIP 压缩包。',
    ],
  },
  ja: {
    summary:
      '登録不要・透かしなしで使える無料オンライン画像⇔PDF 双方向変換ツール。JPG・PNG・WebP を A4/Letter/原寸 PDF に結合・並び替え、または PDF の全ページを 1×〜3× 高解像度 PNG/JPG/WebP で一括 ZIP 保存できます。',
    specs: [
      {
        label: '画像 → PDF',
        value: 'A4・Letter・画像サイズ合わせ、向き・余白設定、用紙プレビューでのページ並び替え対応',
      },
      {
        label: 'PDF → 画像',
        value: '1×〜3× 解像度倍率、PNG/JPEG/WebP 出力、個別保存または ZIP 一括ダウンロード',
      },
      {
        label: '自動判定',
        value: '画像・PDF を同じエリアにドロップするだけで最適なモードへ自動切替',
      },
      {
        label: 'プライバシー',
        value: '完全ローカル処理 — 契約書・請求書・証明書もブラウザ外に送信されません',
      },
    ],
    steps: [
      '画像（複数可）または PDF ファイルをドロップ、選択、または ⌘V / Ctrl+V で貼り付けます。',
      '画像 → PDF では用紙サイズ・余白・向きとページ順をプレビューで確認して調整します。',
      'PDF → 画像では解像度と形式を選び、各ページ個別保存または全ページ ZIP でダウンロードします。',
    ],
  },
}

export default guide
