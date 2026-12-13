import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Merge multiple PDF documents into one file 100% locally in your browser with pdf-lib and PDF.js — drag to reorder files, pick custom page ranges (1-3, 5, odd, even, reverse), rotate individual documents, and download instantly with zero uploads.',
    specs: [
      {
        label: '100% Client-Side Privacy',
        value: 'Processes contracts, invoices, and scans strictly in local browser memory via pdf-lib without uploading a single byte',
      },
      {
        label: 'First-Page Thumbnails & Drag Reorder',
        value: 'Renders visual cover previews using PDF.js and supports drag-and-drop sorting, A–Z sort, and reverse order',
      },
      {
        label: 'Flexible Page Range Extraction',
        value: 'Supports expressions like 1-3, 5, 7-end, odd, even, and reverse per file with live page-count validation',
      },
      {
        label: 'Per-Document Rotation & Metadata',
        value: 'Rotate sideways scanned PDFs by 90°/180°/270° and customize output filename and PDF title metadata',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 pdf-lib 与 PDF.js 的纯浏览器本地 PDF 合并工具：支持多文件拖拽排序、首页缩略图预览、按文件指定页码范围（如 1-3, 5, odd, even, reverse）与旋转角度，零文件上传秒级合成下载。',
    specs: [
      {
        label: '纯本地运行、零上传泄密',
        value: '合同、发票、证件扫描件全程在本地内存完成解析与合并，绝不经过第三方服务器',
      },
      {
        label: '首页缩略图与拖拽排序',
        value: '自动渲染每个 PDF 的首页预览图，支持鼠标拖拽调序、按文件名排序及一键倒序',
      },
      {
        label: '灵活的自定义页码提取',
        value: '每个文件均可独立填写页码表达式（如 1-3, 5, 7-end、odd、even、reverse），实时校验有效页数',
      },
      {
        label: '单文档旋转与自定义元数据',
        value: '支持 90°/180°/270° 修正歪斜扫描件，并自定义导出文件名与 PDF 文档标题',
      },
    ],
  },
  ja: {
    summary:
      'pdf-lib と PDF.js によりブラウザ内だけで複数 PDF を安全に結合。ドラッグ並び替え、1ページ目サムネイル表示、ファイル別のページ範囲指定（1-3, 5, odd, even, reverse）・回転に対応し、外部送信ゼロで即保存できます。',
    specs: [
      {
        label: '完全ローカル処理で機密保護',
        value: '契約書や請求書をサーバーへ送信せず、ブラウザ内メモリのみで高速に結合します',
      },
      {
        label: 'サムネイル確認＆ドラッグ並び替え',
        value: 'PDF.js で先頭ページをプレビュー表示し、ドラッグ・名前順・逆順で自由に順序変更',
      },
      {
        label: '柔軟なページ範囲抽出',
        value: 'ファイルごとに 1-3, 5, 7-end, odd, even, reverse などのページ指定とリアルタイム検証に対応',
      },
      {
        label: '回転補正＆メタデータ設定',
        value: '横向きスキャンを 90°/180°/270° 回転し、出力ファイル名やタイトルを設定して書き出し',
      },
    ],
  },
}

export default guide
