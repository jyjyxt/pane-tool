import type { LocalizedToolGuide } from '../types'

const squoosh = { name: 'Squoosh.app', href: 'https://squoosh.app/' }

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'PaneTool Image Compressor is a free Squoosh alternative for batch image compression. Choose PaneTool to target 200 KB per photo and download the batch as a ZIP. Choose Squoosh to compare two encoders on the same photo side by side.',
    specs: [
      { label: 'Output formats', value: 'JPG (MozJPEG), PNG (OxiPNG), WebP and AVIF' },
      { label: 'Target size', value: '50, 100, 200 or 500 KB, 1 MB or a custom value in KB' },
      { label: 'Quality check', value: 'Drag the split view, zoom to 100% or hold to see the original' },
      { label: 'Export', value: 'Single file, batch ZIP or a watched folder in supported browsers' },
    ],
    steps: [
      'Drop one or more images into the compressor, paste an image or try the sample photo.',
      'Choose the required format. Set a target in KB for an upload limit, or leave it blank to adjust quality manually.',
      'Select each thumbnail to check the file size and compare details. Download one image or choose Batch Export ZIP.',
    ],
    note:
      'If a form requires JPG, turn off “Keep original file if output is larger”. Otherwise a smaller source file may keep its original format.',
    comparison: {
      title: 'PaneTool vs Squoosh for image compression',
      headers: ['Task', 'PaneTool', 'Squoosh'],
      rows: [
        ['Batch compression', 'Apply the same settings to multiple images.', 'Open one image at a time.'],
        ['200 KB limit', 'Adjust quality automatically and optionally reduce dimensions.', 'Adjust quality or resize manually and check the file size.'],
        ['Compare quality', 'Inspect the original and compressed image at 100% zoom.', 'Compare two encoders side by side, such as MozJPEG and WebP.'],
        ['Download', 'Save one image or the whole batch as a ZIP.', 'Download either side separately.'],
      ],
      source: { ...squoosh, label: 'Web app features checked December 31, 2026 ·' },
    },
    faq: [
      {
        question: 'Can Squoosh compress multiple images at once?',
        answer:
          'The Squoosh web app works on one image at a time. For a batch, drop all the images into PaneTool, choose a format and select Batch Export ZIP. A size target applies to each image individually, so the ZIP can be larger.',
      },
      {
        question: 'How do I compress a JPG to under 100 KB or 200 KB?',
        answer:
          'Choose JPEG and set the target to 100 KB or 200 KB. PaneTool tries lower quality settings first, then reduces dimensions if allowed. Check the output size before submitting. For a strict 200,000-byte limit, use 195 KB because PaneTool counts 1 KB as 1,024 bytes.',
      },
      {
        question: 'How can I compress a PNG without losing quality?',
        answer:
          'Choose PNG, clear the size target, keep the original dimensions and set quality to 100% for lossless OxiPNG compression. Lower quality settings can reduce the number of colors and change gradients.',
      },
      {
        question: 'Do PaneTool and Squoosh upload my photos?',
        answer:
          'Both compress images locally in your browser. PaneTool removes EXIF location and camera data when it re-encodes a photo. If it keeps the original file, the original metadata stays with it.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '需要批量压缩图片时，可以用 PaneTool 免费替代 Squoosh。比如一组报名照片要求每张不超过 200KB，只需设一次目标大小，PaneTool 就会逐张调整画质。导出前可放大到 100% 检查细节，再打包下载 ZIP。',
    specs: [
      { label: '输出格式', value: 'JPG（MozJPEG）、PNG（OxiPNG）、WebP 和 AVIF' },
      { label: '目标大小', value: '预设 50、100、200、500 KB 和 1 MB，也可自定义 KB 数值' },
      { label: '画质对比', value: '拖动分割线，放大到 100% 查看细节，或按住查看原图' },
      { label: '导出方式', value: '单张下载、批量导出 ZIP，支持的浏览器还可监听本地文件夹' },
    ],
    steps: [
      '拖入一张或多张图片，粘贴剪贴板里的图片，也可以先试用示例照片。',
      '选择要求的输出格式。有上传限制时设置目标 KB，想手动调整画质时留空。',
      '点击缩略图逐张检查文件大小和画质，确认后单张下载或选择「批量导出 ZIP」。',
    ],
    note:
      '如果报名系统只收 JPG，请取消勾选「压缩后变大时保留原图」，否则体积更小的原文件可能会保留原格式。',
    comparison: {
      title: 'PaneTool 和 Squoosh，压缩图片怎么选？',
      headers: ['需求', 'PaneTool', 'Squoosh'],
      rows: [
        ['批量压缩', '同一组设置应用到多张图片。', '一次编辑一张图片。'],
        ['每张限 200KB', '自动调整画质，必要时可缩小尺寸。', '手动调节画质或尺寸，查看输出大小。'],
        ['对比画质', '分屏对比原图和压缩图，可按 100% 查看细节。', '左右两侧可分别选择编码器，如 MozJPEG 和 WebP。'],
        ['下载结果', '单张保存或整批打包下载 ZIP。', '可分别下载左右两侧的结果。'],
      ],
      source: { ...squoosh, label: '网页版功能核对日期为 2026 年 12 月 31 日 ·' },
    },
    faq: [
      {
        question: 'Squoosh 可以批量压缩图片吗？',
        answer:
          'Squoosh 网页版一次处理一张图片。需要批量处理时，把多张图片一起拖入 PaneTool，选好格式后点击「批量导出 ZIP」。目标大小对每张图片单独生效，ZIP 总大小可能超过这个数值。',
      },
      {
        question: '怎么把 JPG 证件照压缩到 100KB 或 200KB 以内？',
        answer:
          '选择 JPEG，把目标体积上限设为 100KB 或 200KB。PaneTool 会先调画质，必要时按设置缩小尺寸。提交前请核对实际大小。工具按 1KB 等于 1024 字节计算，若网站严格限制 200,000 字节，建议设为 195KB。',
      },
      {
        question: 'PNG 怎么无损压缩？',
        answer:
          '选择 PNG，清空目标大小，保留原始尺寸，把画质调到 100% 即可使用 OxiPNG 无损压缩。降低画质可能会减少颜色数量，让渐变出现色带。',
      },
      {
        question: 'PaneTool 和 Squoosh 会上传照片吗？',
        answer:
          '两款工具都在浏览器本地压缩图片。PaneTool 重新编码照片时会清除 EXIF 定位和相机信息。如果保留了原文件，原有的拍摄信息也会保留。',
      },
    ],
  },
  ja: {
    summary:
      'PaneTool は画像を一括圧縮できる無料の Squoosh 代替ツールです。1枚あたりの目標サイズを 200 KB などに設定すると、画像ごとに画質を自動調整します。等倍表示で細部を確認し、まとめて ZIP で保存できます。',
    specs: [
      { label: '出力形式', value: 'JPG（MozJPEG）、PNG（OxiPNG）、WebP、AVIF' },
      { label: '目標サイズ', value: '50・100・200・500 KB、1 MB のほか、KB 単位で直接指定可能' },
      { label: '画質の確認', value: '分割表示、等倍表示、長押しで元画像を表示' },
      { label: '保存方法', value: '個別保存、ZIP での一括保存、対応ブラウザでのフォルダ監視' },
    ],
    steps: [
      '画像を1枚または複数ドロップします。貼り付けやサンプル写真でも試せます。',
      '出力形式を選び、容量制限があれば目標サイズを KB 単位で指定します。画質を手動で調整する場合は空欄にします。',
      'サムネイルを選んで容量と画質を確認し、個別に保存するか「ZIPで一括書き出し」を選びます。',
    ],
    note:
      '提出先が JPG のみを受け付ける場合は「圧縮後に大きくなる場合は元画像を維持」をオフにしてください。元画像の方が小さいと、元の形式のまま保存されることがあります。',
    comparison: {
      title: 'PaneTool と Squoosh の画像圧縮機能を比較',
      headers: ['用途', 'PaneTool', 'Squoosh'],
      rows: [
        ['一括圧縮', '複数の画像に同じ設定を適用。', '1枚ずつ編集。'],
        ['1枚 200 KB まで', '画質を自動調整し、設定に応じて画像を縮小。', '画質や寸法を手動で調整し、容量を確認。'],
        ['画質比較', '元画像と圧縮後の画像を等倍で比較。', '左右で異なるエンコーダーを選択し、MozJPEG と WebP などを比較。'],
        ['保存', '個別保存または ZIP で一括保存。', '左右の結果を個別に保存。'],
      ],
      source: { ...squoosh, label: 'ブラウザ版の機能を2026年12月31日に確認 ·' },
    },
    faq: [
      {
        question: 'Squoosh で複数の画像を一括圧縮できますか？',
        answer:
          'Squoosh のブラウザ版では1枚ずつ処理します。まとめて圧縮するには、PaneTool に複数の画像をドロップし、形式を選んで「ZIPで一括書き出し」を押します。目標サイズは各画像に適用されるため、ZIP 全体はそれより大きくなることがあります。',
      },
      {
        question: 'JPG を 100 KB や 200 KB 以下に圧縮するには？',
        answer:
          'JPEG を選び、目標サイズを 100 KB または 200 KB に設定します。まず画質を調整し、必要に応じて縮小します。提出前に実際の容量を確認してください。PaneTool は 1 KB を 1,024 バイトとして扱うため、上限が 200,000 バイトなら 195 KB が目安です。',
      },
      {
        question: 'PNG を画質を落とさずに圧縮するには？',
        answer:
          'PNG を選び、目標サイズを空欄にして元の寸法を維持し、画質を 100% にすると OxiPNG で可逆圧縮できます。画質を下げると色数が減り、グラデーションに縞が出ることがあります。',
      },
      {
        question: 'PaneTool や Squoosh に写真がアップロードされますか？',
        answer:
          'どちらもブラウザ内で画像を圧縮します。PaneTool で再エンコードすると EXIF の位置情報やカメラ情報が削除されます。元ファイルをそのまま保存した場合は撮影情報も残ります。',
      },
    ],
  },
}

export default guide
