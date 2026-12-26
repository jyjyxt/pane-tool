import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Batch converts images, SVGs, and iPhone HEIC/HEIF photos between PNG, JPEG, WebP, AVIF, GIF, BMP, and customizable multi-size ICO locally — with live split compare, per-file format overrides, and ZIP or individual export.',
    specs: [
      {
        label: 'Input',
        value: 'PNG, JPEG, WebP, AVIF, GIF, BMP, ICO, SVG, HEIC / HEIF',
      },
      {
        label: 'Output',
        value: 'WebP, PNG, JPEG, AVIF, GIF, BMP, multi-size ICO (16–256px)',
      },
      {
        label: 'Batch & Naming',
        value:
          'Per-file format overrides, scale or max-edge sizing, prefix/suffix & zero-padded numbering, ZIP or individual download',
      },
      {
        label: 'Privacy',
        value: '100% local in browser memory — zero uploads, auto-strips EXIF GPS',
      },
    ],
    steps: [
      'Drop, paste, or select one or more images, SVGs, or iPhone HEIC photos (or open a local folder).',
      'Pick a global target format, quality/ICO sizes, scaling or max edge, and matte color for transparent images — override any individual row if needed.',
      'Click any thumbnail to inspect Original vs. Converted side-by-side, then download directly, bundle as ZIP, copy to clipboard, or save straight to a local folder.',
    ],
    faq: [
      {
        question:
          'Why does converting a transparent PNG or SVG to JPG add a solid background?',
        answer:
          'JPEG and BMP do not support an alpha transparency channel, so transparent pixels must be flattened onto a background matte color. Choose your preferred matte swatch before exporting, or convert to WebP, PNG, or AVIF to keep full transparency.',
      },
      {
        question: 'Can I convert iPhone HEIC photos and SVGs in the same batch?',
        answer:
          'Yes. HEIC/HEIF files are decoded locally via WebAssembly, and SVGs are re-rasterized directly at your chosen scale or max edge so edges stay razor-sharp without blurry upscaling.',
      },
      {
        question:
          'Is there a batch limit or forced ZIP download when converting multiple images?',
        answer:
          'No watermarks and no upload limits. Single files download directly, while multi-file batches give you both one-click ZIP packaging (with automatic collision-safe naming) and an individual-save option.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地批量转换普通图片、SVG 矢量与苹果 HEIC/HEIF 照片为 WebP、PNG、JPEG、AVIF、GIF、BMP 及可自定义尺寸的多帧 ICO，内置原图/结果分割对比、单文件格式覆盖与一键 ZIP / 逐张导出。',
    specs: [
      {
        label: '支持输入',
        value: 'PNG、JPEG、WebP、AVIF、GIF、BMP、ICO、SVG、HEIC / HEIF',
      },
      {
        label: '目标输出',
        value: 'WebP、PNG、JPEG、AVIF、GIF、BMP、多尺寸 ICO（16–256px）',
      },
      {
        label: '批量与命名',
        value:
          '单张独立覆盖目标格式、倍率/最大边缩放、前后缀与补零序号（01_）、ZIP 打包或逐张保存',
      },
      {
        label: '隐私安全',
        value: '100% 浏览器本地内存处理，零上传并自动剥离 EXIF 定位信息',
      },
    ],
    steps: [
      '拖放、粘贴或选择一张或多张图片、SVG 或 iPhone HEIC 照片（也支持直接读取本地文件夹）。',
      '选择全局目标格式、画质或 ICO 尺寸、缩放倍率/最大边及透明底填充色，也可在列表中为单张图片单独指定不同格式。',
      '点击任意缩略图即可展开原图与结果分割对比，确认后可单张下载、打包 ZIP、复制到剪贴板或直写本地文件夹。',
    ],
    faq: [
      {
        question: '透明背景的 PNG / SVG 转成 JPG 为什么会有纯色底？',
        answer:
          'JPEG 和 BMP 格式不支持透明通道，透明像素必须铺底填充。工具会自动检测透明图并提示更换背景色；若既要小体积又要保留透明，建议选择 WebP、PNG 或 AVIF。',
      },
      {
        question: '可以直接拖入 iPhone 拍的 HEIC 照片和 SVG 矢量图一起转吗？',
        answer:
          '可以。HEIC/HEIF 通过本地 WebAssembly 解码，SVG 会按目标倍率或最大边直接重新矢量渲染，放大 2×/4× 依然清晰锐利。',
      },
      {
        question: '批量转换会强制打包 ZIP 或有张数限制吗？',
        answer:
          '无水印、无张数限制。单张图片直接下载；多张图片既支持一键打包 ZIP（自动防重名冲突），也支持「逐张保存」或直接写入本地文件夹。',
      },
    ],
  },
  ja: {
    summary:
      '画像・SVG・iPhone の HEIC/HEIF 写真を WebP・PNG・JPEG・AVIF・GIF・BMP・カスタムサイズ ICO へ完全ローカルで一括変換。変換前後の分割比較、個別形式の上書き、ZIP / 個別保存に対応。',
    specs: [
      {
        label: '入力形式',
        value: 'PNG, JPEG, WebP, AVIF, GIF, BMP, ICO, SVG, HEIC / HEIF',
      },
      {
        label: '出力形式',
        value: 'WebP, PNG, JPEG, AVIF, GIF, BMP, マルチサイズ ICO (16–256px)',
      },
      {
        label: '一括・命名',
        value:
          'ファイル別の出力形式上書き、倍率 / 最大辺指定、接頭辞・接尾辞・ゼロ埋め連番、ZIP / 個別保存',
      },
      {
        label: 'プライバシー',
        value: 'ブラウザ内ローカル処理・サーバー送信ゼロ・EXIF GPS 自動削除',
      },
    ],
    steps: [
      '画像・SVG・HEIC 写真をドロップ、貼り付け、または選択します（ローカルフォルダ読込にも対応）。',
      '出力形式・品質 / ICO サイズ・倍率や最大辺・透過背景色を設定します。必要に応じて行ごとに別形式を上書きできます。',
      'サムネイルをクリックして変換前後を比較し、個別ダウンロード・ZIP 一括保存・クリップボードコピー・フォルダ直接保存を行います。',
    ],
    faq: [
      {
        question: '透過 PNG や SVG を JPG に変換すると背景が塗りつぶされるのはなぜですか？',
        answer:
          'JPEG と BMP は透過チャンネルを持たないため、背景色で塗りつぶされます。背景色は自由に指定でき、透過を維持したい場合は WebP・PNG・AVIF をお選びください。',
      },
      {
        question: 'iPhone の HEIC 写真や SVG もそのまま一括変換できますか？',
        answer:
          'はい。HEIC/HEIF はローカルの WebAssembly でデコードし、SVG は指定した倍率や最大辺でベクターから直接レンダリングするため高精細に出力されます。',
      },
      {
        question: '一括変換は枚数制限や強制 ZIP ダウンロードがありますか？',
        answer:
          '透かしや枚数制限はありません。1 枚なら直接保存、複数枚は衝突回避リネーム付きの ZIP 一括保存と「個別に保存」の両方を選べます。',
      },
    ],
  },
}

export default guide
