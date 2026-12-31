import type { LocaleId } from '#/i18n/types'

export interface WorkflowCopy {
  badge: string
  title: string
  subtitle: string
  shareSettings: string
  sharedSettings: string
  shareTooltip: string
  reset: string
  loadedFromLink: string
  dropTitle: string
  dropHint: (pasteKey: string) => string
  dropOverlay: string
  chooseImages: string
  openFolder: string
  scanningFolder: string
  emptyFolderHint: string
  trySample: string
  loadingSample: string
  presetsTitle: string
  customPreset: string
  activeSummaryPrefix: string
  folderWatchToggle: string
  addImages: string
  addMoreBatch: string
  clearAll: string
  queueCount: (n: number) => string
  queueHint: string
  downloadImage: string
  downloadCurrent: string
  exportZip: (n: number) => string
  exporting: (cur: number, total: number) => string
  folderDrawerBtn: string
  compareOriginal: string
  compareResult: string
  badgeOriginal: string
  badgePreview: string
  processing: string
  savedPct: (pct: string) => string
  largerPct: (pct: string) => string
  step1Title: string
  step2Title: string
  step3Title: string
  step4Title: string
  stepOff: string
  resizeKeepOriginal: string
  resizeFitSummary: (w: number, h: number) => string
  resizeCoverSummary: (w: number, h: number) => string
  modeFit: string
  modeCover: string
  quickSizes: string
  maxWidth: string
  maxHeight: string
  filterNone: string
  filterVivid: string
  filterWarm: string
  filterCool: string
  filterHighContrast: string
  filterGrayscale: string
  brightness: (v: number) => string
  contrast: (v: number) => string
  resetTone: string
  watermarkLabel: string
  watermarkText: string
  watermarkTextPlaceholder: string
  watermarkEmptyBadge: string
  watermarkEmptyHint: string
  watermarkEmptyNudge: string
  watermarkSingle: string
  watermarkTiled: string
  watermarkDensity: (pct: number) => string
  watermarkAngle: (deg: number) => string
  watermarkPos: string
  posTopLeft: string
  posTopRight: string
  posCenter: string
  posBottomLeft: string
  posBottomRight: string
  watermarkOpacity: (pct: number) => string
  watermarkSize: (px: number) => string
  watermarkColor: string
  watermarkQuickSamples: readonly string[]
  watermarkStudioHint: string
  watermarkStudioLink: string
  outputFormat: string
  quality: (q: number) => string
  qualityCompact: string
  qualityBalanced: string
  qualityHigh: string
  filenameSuffix: string
  filenameSuffixPlaceholder: string
  stripExifNote: string
  footerSeoNote: string
}

export const WORKFLOW_COPY: Record<LocaleId, WorkflowCopy> = {
  en: {
    badge: 'Batch Images',
    title: 'Batch Image Processor',
    subtitle:
      'Resize, crop, filter, watermark, strip EXIF, and compress batches of photos in one pass.',
    shareSettings: 'Share Settings',
    sharedSettings: 'Link Copied',
    shareTooltip: 'Copy a link with these exact steps so teammates can reuse them',
    reset: 'Reset',
    loadedFromLink: 'Loaded shared processing settings from link.',
    dropTitle: 'Drop or choose images — single, batch, or folder',
    dropHint: (pasteKey) => `JPG, PNG, WebP, AVIF, SVG · Paste with ${pasteKey}`,
    dropOverlay: 'Release to add images to batch',
    chooseImages: 'Choose Images',
    openFolder: 'Open Folder',
    scanningFolder: 'Scanning…',
    emptyFolderHint: 'No supported images found in that folder.',
    trySample: 'Try Sample Photo',
    loadingSample: 'Loading…',
    presetsTitle: 'Quick Presets',
    customPreset: 'Custom',
    activeSummaryPrefix: 'Active:',
    folderWatchToggle: 'Advanced: Auto-watch a local folder',
    addImages: 'Add Images',
    addMoreBatch: 'Add more for batch',
    clearAll: 'Clear',
    queueCount: (n) => `${n} images queued`,
    queueHint: 'Click any photo to preview — export applies to all',
    downloadImage: 'Download Image',
    downloadCurrent: 'This Photo',
    exportZip: (n) => `Export ZIP (${n})`,
    exporting: (cur, tot) => `Exporting ${cur}/${tot}…`,
    folderDrawerBtn: 'Folder',
    compareOriginal: 'Original',
    compareResult: 'Result',
    badgeOriginal: 'Original',
    badgePreview: 'Preview',
    processing: 'Updating…',
    savedPct: (pct) => `-${pct}%`,
    largerPct: (pct) => `+${pct}%`,
    step1Title: '1. Resize & Crop',
    step2Title: '2. Tone & Filter',
    step3Title: '3. Text Watermark',
    step4Title: '4. Format & Compress',
    stepOff: 'Off',
    resizeKeepOriginal: 'Original size',
    resizeFitSummary: (w, h) => (w === h ? `Fit ≤${w}px` : `Fit ${w}×${h}`),
    resizeCoverSummary: (w, h) => `Crop ${w}×${h}`,
    modeFit: 'Fit (Keep Ratio)',
    modeCover: 'Center Crop',
    quickSizes: 'Common Sizes',
    maxWidth: 'Width (px)',
    maxHeight: 'Height (px)',
    filterNone: 'None',
    filterVivid: 'Vivid',
    filterWarm: 'Warm',
    filterCool: 'Cool',
    filterHighContrast: 'Contrast+',
    filterGrayscale: 'B&W',
    brightness: (v) => `Brightness ${v}%`,
    contrast: (v) => `Contrast ${v}%`,
    resetTone: 'Reset',
    watermarkLabel: 'Watermark',
    watermarkText: 'Watermark Text',
    watermarkTextPlaceholder: 'e.g. © Your Name or DRAFT',
    watermarkEmptyBadge: 'Needs text',
    watermarkEmptyHint: 'Type text below to preview watermark',
    watermarkEmptyNudge: 'Watermark text is empty — add text',
    watermarkSingle: 'Single Corner',
    watermarkTiled: 'Tile Full Image',
    watermarkDensity: (pct) => `Density ${pct}%`,
    watermarkAngle: (deg) => `Angle ${deg}°`,
    watermarkPos: 'Placement',
    posTopLeft: 'Top Left',
    posTopRight: 'Top Right',
    posCenter: 'Center',
    posBottomLeft: 'Bottom Left',
    posBottomRight: 'Bottom Right',
    watermarkOpacity: (pct) => `Opacity ${pct}%`,
    watermarkSize: (px) => `Size ${px}px`,
    watermarkColor: 'Color',
    watermarkQuickSamples: ['© Copyright', 'DRAFT', 'SAMPLE'],
    watermarkStudioHint: 'Need logo stamps, custom fonts, or blend modes?',
    watermarkStudioLink: 'Watermark Studio',
    outputFormat: 'Format',
    quality: (q) => `Quality ${q}%`,
    qualityCompact: 'Compact 70%',
    qualityBalanced: 'Balanced 82%',
    qualityHigh: 'High 92%',
    filenameSuffix: 'Filename Suffix (optional)',
    filenameSuffixPlaceholder: 'e.g. -web',
    stripExifNote: 'EXIF camera & GPS metadata is automatically stripped on export.',
    footerSeoNote:
      'Batch resize, crop, apply color filters, stamp text watermarks, strip EXIF/GPS metadata, and export compressed WebP, JPEG, or PNG archives directly from your browser.',
  },
  'zh-CN': {
    badge: '图片批处理',
    title: '图片批量处理',
    subtitle: '一次把多张图片统一改尺寸、裁切、调色、加水印并压缩去 EXIF。',
    shareSettings: '分享这套参数',
    sharedSettings: '已复制参数链接',
    shareTooltip: '生成包含当前步骤与参数的链接，发给同事或存书签即可直接复用',
    reset: '重置',
    loadedFromLink: '已从分享链接载入处理参数。',
    dropTitle: '选择或拖入图片（支持多张或整个文件夹）',
    dropHint: (pasteKey) => `支持 JPG、PNG、WebP、AVIF、SVG · 可直接 ${pasteKey} 粘贴`,
    dropOverlay: '松手添加到批处理队列',
    chooseImages: '选择图片',
    openFolder: '打开文件夹',
    scanningFolder: '读取中…',
    emptyFolderHint: '该文件夹下未找到支持的图片文件。',
    trySample: '用示例图试一下',
    loadingSample: '加载中…',
    presetsTitle: '常用场景预设',
    customPreset: '自定义',
    activeSummaryPrefix: '当前步骤：',
    folderWatchToggle: '高级：监听本地文件夹（拖入即自动处理）',
    addImages: '添加图片',
    addMoreBatch: '添加更多图片批量处理',
    clearAll: '清空',
    queueCount: (n) => `共 ${n} 张图片`,
    queueHint: '点任意缩略图预览效果，导出将自动应用到全部图片',
    downloadImage: '下载图片',
    downloadCurrent: '仅下当前',
    exportZip: (n) => `批量导出 ZIP（${n} 张）`,
    exporting: (cur, tot) => `正在导出 ${cur}/${tot}…`,
    folderDrawerBtn: '文件夹',
    compareOriginal: '看原图',
    compareResult: '看效果',
    badgeOriginal: '原图',
    badgePreview: '处理效果',
    processing: '更新中…',
    savedPct: (pct) => `减小 ${pct}%`,
    largerPct: (pct) => `增加 ${pct}%`,
    step1Title: '1. 尺寸与裁切',
    step2Title: '2. 滤镜调色',
    step3Title: '3. 文字水印',
    step4Title: '4. 格式与压缩',
    stepOff: '已关闭',
    resizeKeepOriginal: '保持原尺寸',
    resizeFitSummary: (w, h) => (w === h ? `等比 ≤${w}px` : `等比 ${w}×${h}`),
    resizeCoverSummary: (w, h) => `裁切 ${w}×${h}`,
    modeFit: '等比缩放（不裁切）',
    modeCover: '居中裁切（填满尺寸）',
    quickSizes: '常用尺寸',
    maxWidth: '宽度 (px)',
    maxHeight: '高度 (px)',
    filterNone: '原色',
    filterVivid: '色彩提鲜',
    filterWarm: '暖调胶片',
    filterCool: '冷调通透',
    filterHighContrast: '高对比',
    filterGrayscale: '黑白',
    brightness: (v) => `亮度 ${v}%`,
    contrast: (v) => `对比度 ${v}%`,
    resetTone: '复原',
    watermarkLabel: '文字水印',
    watermarkText: '水印文字',
    watermarkTextPlaceholder: '输入文字，例如 © 你的昵称 / 仅供预览',
    watermarkEmptyBadge: '待填文字',
    watermarkEmptyHint: '填写文字后即可实时预览水印效果',
    watermarkEmptyNudge: '水印文字为空 · 点此填写',
    watermarkSingle: '单点位置',
    watermarkTiled: '全图平铺',
    watermarkDensity: (pct) => `密度 ${pct}%`,
    watermarkAngle: (deg) => `角度 ${deg}°`,
    watermarkPos: '位置',
    posTopLeft: '左上',
    posTopRight: '右上',
    posCenter: '居中',
    posBottomLeft: '左下',
    posBottomRight: '右下',
    watermarkOpacity: (pct) => `透明度 ${pct}%`,
    watermarkSize: (px) => `字号 ${px}px`,
    watermarkColor: '颜色',
    watermarkQuickSamples: ['© 版权所有', '仅供预览', '禁止转载'],
    watermarkStudioHint: '需要 Logo 图章、自定义字体或混合模式？',
    watermarkStudioLink: '去水印工坊',
    outputFormat: '输出格式',
    quality: (q) => `压缩质量 ${q}%`,
    qualityCompact: '精简 70%',
    qualityBalanced: '均衡 82%',
    qualityHigh: '高清 92%',
    filenameSuffix: '文件名后缀（可选）',
    filenameSuffixPlaceholder: '例如 -web',
    stripExifNote: '导出时自动移除拍摄设备、GPS 定位等 EXIF 隐私信息。',
    footerSeoNote:
      '支持批量缩放、居中裁切、滤镜调色、文字水印、清除 EXIF/GPS 隐私元数据与 WebP/JPEG/PNG 压缩导出，整批图片或文件夹一键处理。',
  },
  ja: {
    badge: '画像一括処理',
    title: '画像一括処理',
    subtitle:
      'リサイズ・切り抜き・色調補正・透かし・EXIF削除・圧縮をまとめて一括処理。',
    shareSettings: '設定を共有',
    sharedSettings: 'リンクをコピー済み',
    shareTooltip: '現在の手順とパラメータをURLリンクで共有できます',
    reset: 'リセット',
    loadedFromLink: '共有リンクから処理設定を読み込みました。',
    dropTitle: '画像をドロップまたは選択（複数枚・フォルダ対応）',
    dropHint: (pasteKey) => `JPG・PNG・WebP・AVIF・SVG · ${pasteKey} で貼り付け`,
    dropOverlay: 'ドロップしてキューに追加',
    chooseImages: '画像を選択',
    openFolder: 'フォルダを開く',
    scanningFolder: '読み込み中…',
    emptyFolderHint: 'フォルダ内に対応画像が見つかりませんでした。',
    trySample: 'サンプル画像で試す',
    loadingSample: '読み込み中…',
    presetsTitle: '定番プリセット',
    customPreset: 'カスタム',
    activeSummaryPrefix: '適用中：',
    folderWatchToggle: '上級：ローカルフォルダを自動監視',
    addImages: '画像を追加',
    addMoreBatch: '画像を追加して一括処理',
    clearAll: 'クリア',
    queueCount: (n) => `${n} 枚を待機中`,
    queueHint: 'サムネイルでプレビュー切替・書き出しは全画像に適用',
    downloadImage: '画像を保存',
    downloadCurrent: 'この1枚',
    exportZip: (n) => `ZIPで一括保存（${n} 枚）`,
    exporting: (cur, tot) => `書き出し中 ${cur}/${tot}…`,
    folderDrawerBtn: 'フォルダ',
    compareOriginal: '元画像',
    compareResult: '処理後',
    badgeOriginal: '元画像',
    badgePreview: 'プレビュー',
    processing: '更新中…',
    savedPct: (pct) => `-${pct}%`,
    largerPct: (pct) => `+${pct}%`,
    step1Title: '1. リサイズ・切り抜き',
    step2Title: '2. 色調・フィルター',
    step3Title: '3. テキスト透かし',
    step4Title: '4. 形式・圧縮',
    stepOff: 'OFF',
    resizeKeepOriginal: '元サイズ',
    resizeFitSummary: (w, h) => (w === h ? `≤${w}px` : `${w}×${h}`),
    resizeCoverSummary: (w, h) => `切抜 ${w}×${h}`,
    modeFit: '縦横比を維持',
    modeCover: '中央クロップ',
    quickSizes: '定番サイズ',
    maxWidth: '幅 (px)',
    maxHeight: '高さ (px)',
    filterNone: 'なし',
    filterVivid: '鮮やか',
    filterWarm: 'ウォーム',
    filterCool: 'クール',
    filterHighContrast: '高コントラスト',
    filterGrayscale: 'モノクロ',
    brightness: (v) => `明るさ ${v}%`,
    contrast: (v) => `コントラスト ${v}%`,
    resetTone: '戻す',
    watermarkLabel: '透かし',
    watermarkText: '透かしテキスト',
    watermarkTextPlaceholder: '© ブランド名 / SAMPLE など',
    watermarkEmptyBadge: '文字未入力',
    watermarkEmptyHint: '文字を入力すると透かしが表示されます',
    watermarkEmptyNudge: '透かし文字が空です・ここをクリック',
    watermarkSingle: '単一配置',
    watermarkTiled: '全面タイル',
    watermarkDensity: (pct) => `密度 ${pct}%`,
    watermarkAngle: (deg) => `角度 ${deg}°`,
    watermarkPos: '配置',
    posTopLeft: '左上',
    posTopRight: '右上',
    posCenter: '中央',
    posBottomLeft: '左下',
    posBottomRight: '右下',
    watermarkOpacity: (pct) => `不透明度 ${pct}%`,
    watermarkSize: (px) => `サイズ ${px}px`,
    watermarkColor: '文字色',
    watermarkQuickSamples: ['© Copyright', 'SAMPLE', '無断転載禁止'],
    watermarkStudioHint: 'ロゴ透かし・フォント変更・描画モードが必要ですか？',
    watermarkStudioLink: '透かしスタジオへ',
    outputFormat: '形式',
    quality: (q) => `画質 ${q}%`,
    qualityCompact: '軽量 70%',
    qualityBalanced: '標準 82%',
    qualityHigh: '高画質 92%',
    filenameSuffix: 'ファイル名末尾（任意）',
    filenameSuffixPlaceholder: '例: -web',
    stripExifNote: '書き出し時にカメラ EXIF・GPS 位置情報は自動で削除されます。',
    footerSeoNote:
      '複数画像のリサイズ・中央クロップ・フィルター・テキスト透かし・EXIF削除・WebP/JPEG/PNG 圧縮をまとめて一括処理できます。',
  },
}
