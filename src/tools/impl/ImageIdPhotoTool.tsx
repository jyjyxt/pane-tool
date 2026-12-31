import { AlertTriangle, Check, Download, Grid3X3, Printer, Scissors, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { applyChromaKey } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

interface IdPreset {
  id: string
  mmW: number
  mmH: number
  pxW: number // 300 DPI
  pxH: number
  recommendedBg: string
  shortEn: string
  shortZh: string
  shortJa: string
  labelEn: string
  labelZh: string
  labelJa: string
  specNoteEn: string
  specNoteZh: string
  specNoteJa: string
}

type SheetFormatId = '4x6' | 'l-size'
type CutGuideStyle = 'dashed' | 'solid' | 'none'

interface SheetFormat {
  id: SheetFormatId
  pxW: number // 300 DPI landscape
  pxH: number
  labelEn: string
  labelZh: string
  labelJa: string
}

const SHEET_FORMATS: readonly SheetFormat[] = [
  {
    id: '4x6',
    pxW: 1800,
    pxH: 1200,
    labelEn: '4×6" / 10×15 cm (CVS · Walgreens · Walmart · Boots · DM)',
    labelZh: '6 寸标准相纸 4×6 英寸（10×15 cm · 照相馆 / CVS / Walgreens）',
    labelJa: 'KG / 4×6インチ（102×152 mm・海外/一般写真プリント）',
  },
  {
    id: 'l-size',
    pxW: 1500,
    pxH: 1051,
    labelEn: 'Japan L-Size 89×127 mm (7-Eleven / Lawson / FamilyMart)',
    labelZh: '日本 L 判 89×127 mm（日本便利店自助打印）',
    labelJa: 'L判 89×127 mm（セブン / ローソン / ファミマ対応）',
  },
]

const ID_PRESETS: readonly IdPreset[] = [
  {
    id: 'us-pass',
    mmW: 51,
    mmH: 51,
    pxW: 600,
    pxH: 600,
    recommendedBg: '#ffffff',
    shortEn: 'US 2×2"',
    shortZh: '美国 2×2"',
    shortJa: '米国 2×2"',
    labelEn: 'US Passport / Visa / Green Card (2×2 in · 51×51 mm)',
    labelZh: '美国护照 / 美签 / 绿卡 / 印度签（2×2 英寸 · 51×51 mm）',
    labelJa: '米国パスポート・ビザ（2×2インチ・51×51 mm）',
    specNoteEn: 'Plain white background · Head 1–1⅜ in (50–69%) · 6 copies per 4×6" sheet',
    specNoteZh: '纯白底 · 头部占画面 50–69% · 4×6 英寸六寸相纸正好排满 6 张（3×2）',
    specNoteJa: '白背景・顔の高さ 50〜69%・4×6 シートにちょうど 6 面（3×2）配置',
  },
  {
    id: 'uk-pass',
    mmW: 35,
    mmH: 45,
    pxW: 413,
    pxH: 531,
    recommendedBg: '#e5e7eb',
    shortEn: 'UK 35×45',
    shortZh: '英国 35×45',
    shortJa: '英国 35×45',
    labelEn: 'UK Passport / Visa (35×45 mm)',
    labelZh: '英国护照 / 英签（35×45 mm）',
    labelJa: '英国パスポート・ビザ（35×45 mm）',
    specNoteEn: 'Light grey or cream background · Head 29–34 mm · 8 copies per 4×6" sheet',
    specNoteZh: '浅灰或米白纯色底 · 头部 29–34 mm · 4×6 英寸相纸排 8 张（4×2）',
    specNoteJa: '薄グレー/クリーム背景・頭頂〜顎 29〜34 mm・4×6 シートに 8 面配置',
  },
  {
    id: 'eu-schengen',
    mmW: 35,
    mmH: 45,
    pxW: 413,
    pxH: 531,
    recommendedBg: '#f3f4f6',
    shortEn: 'EU / Schengen',
    shortZh: '欧盟 / 申根',
    shortJa: 'EU・シェンゲン',
    labelEn: 'EU / Schengen / AU / SG Passport (35×45 mm)',
    labelZh: '欧盟 / 申根签证 / 澳洲 / 新加坡护照（35×45 mm）',
    labelJa: 'EU・シェンゲン・豪州・シンガポール（35×45 mm）',
    specNoteEn: 'Light neutral / white background · Face 70–80% · 8 copies per 4×6" sheet',
    specNoteZh: '浅灰或纯白底 · 头部占 70–80% · 4×6 英寸相纸排 8 张（4×2）',
    specNoteJa: '明色無地/白背景・顔比率 70〜80%・4×6 シートに 8 面配置',
  },
  {
    id: 'jp-pass',
    mmW: 35,
    mmH: 45,
    pxW: 413,
    pxH: 531,
    recommendedBg: '#ffffff',
    shortEn: 'JP Passport',
    shortZh: '日本护照',
    shortJa: '日本パスポート',
    labelEn: 'Japan Passport / My Number Card (35×45 mm)',
    labelZh: '日本护照 / 个人番号卡 My Number（35×45 mm）',
    labelJa: '日本パスポート・マイナンバー（35×45 mm）',
    specNoteEn: 'Plain white/light background · Head 32–36 mm · Fits 4×6" (8×) or L-size (4×)',
    specNoteZh: '纯白/浅色无影底 · 头部 32–36 mm · 六寸排 8 张 / 日本 L 判排 4 张',
    specNoteJa: '無地白/薄色背景・顔 34±2 mm・L判に 4 面 / 4×6 に 8 面配置',
  },
  {
    id: 'jp-resume',
    mmW: 30,
    mmH: 40,
    pxW: 354,
    pxH: 472,
    recommendedBg: '#ffffff',
    shortEn: 'JP Resume',
    shortZh: '日本履历书',
    shortJa: '履歴書 30×40',
    labelEn: 'Japan Resume / Rirekisho (30×40 mm)',
    labelZh: '日本履历书 / 就职证件照（30×40 mm）',
    labelJa: '履歴書・就活証明写真（30×40 mm）',
    specNoteEn: 'White or soft blue background · Fits L-size (8 copies) or 4×6" (10 copies)',
    specNoteZh: '纯白或淡蓝底 · 日本 L 判排 8 张 / 4×6 六寸排 10 张',
    specNoteJa: '白または水色背景・L判に 8 面 / 4×6 シートに 10 面配置',
  },
  {
    id: 'ca-pass',
    mmW: 50,
    mmH: 70,
    pxW: 591,
    pxH: 827,
    recommendedBg: '#ffffff',
    shortEn: 'CA 50×70',
    shortZh: '加拿大 50×70',
    shortJa: 'カナダ 50×70',
    labelEn: 'Canada Passport / PR Card (50×70 mm)',
    labelZh: '加拿大护照 / 枫叶卡（50×70 mm）',
    labelJa: 'カナダパスポート・PR（50×70 mm）',
    specNoteEn: 'Plain white background · Head 31–36 mm · 4 copies per 4×6" sheet',
    specNoteZh: '纯白底 · 头部 31–36 mm · 4×6 英寸相纸排 4 张（2×2）',
    specNoteJa: '白背景・頭頂〜顎 31〜36 mm・4×6 シートに 4 面（2×2）配置',
  },
  {
    id: 'cn-1in',
    mmW: 25,
    mmH: 35,
    pxW: 295,
    pxH: 413,
    recommendedBg: '#438edb',
    shortEn: 'CN 1-Inch',
    shortZh: '中国一寸',
    shortJa: '中国1インチ',
    labelEn: 'China 1-Inch ID (25×35 mm)',
    labelZh: '一寸标准证件照（25×35 mm）',
    labelJa: '中国1インチ証明写真（25×35 mm）',
    specNoteEn: 'Blue / White / Red background · Up to 16 copies per 4×6" sheet',
    specNoteZh: '蓝/白/红底通用 · 4×6 六寸相纸最多自动排 16 张',
    specNoteJa: '青・白・赤背景・4×6 シートに最大 16 面配置',
  },
  {
    id: 'cn-s2in',
    mmW: 33,
    mmH: 48,
    pxW: 390,
    pxH: 567,
    recommendedBg: '#ffffff',
    shortEn: 'CN Passport',
    shortZh: '小二寸/护照',
    shortJa: '中国パスポート',
    labelEn: 'China Passport / Small 2-Inch (33×48 mm)',
    labelZh: '小二寸 / 中国护照与签证（33×48 mm）',
    labelJa: '中国パスポート・ビザ（33×48 mm）',
    specNoteEn: 'Pure white background · 9 copies per 4×6" sheet',
    specNoteZh: '纯白底 · 4×6 六寸相纸自动排 9 张（3×3）',
    specNoteJa: '白背景・4×6 シートに 9 面（3×3）配置',
  },
  {
    id: 'cn-2in',
    mmW: 35,
    mmH: 49,
    pxW: 413,
    pxH: 579,
    recommendedBg: '#438edb',
    shortEn: 'CN 2-Inch',
    shortZh: '中国二寸',
    shortJa: '中国2インチ',
    labelEn: 'China 2-Inch ID (35×49 mm)',
    labelZh: '二寸标准证件照（35×49 mm）',
    labelJa: '中国2インチ証明写真（35×49 mm）',
    specNoteEn: 'White / Blue / Red background · 8 copies per 4×6" sheet',
    specNoteZh: '白/蓝/红底通用 · 4×6 六寸相纸自动排 8 张（4×2）',
    specNoteJa: '白・青・赤背景・4×6 シートに 8 面（4×2）配置',
  },
]

const BG_SWATCHES = [
  { id: 'white', hex: '#ffffff', en: 'White', zh: '纯白底', ja: '白' },
  { id: 'light-gray', hex: '#e5e7eb', en: 'UK Light Gray', zh: '英签浅灰', ja: '薄グレー' },
  { id: 'blue', hex: '#438edb', en: 'ID Blue', zh: '证件蓝', ja: '証明青' },
  { id: 'red', hex: '#d92626', en: 'ID Red', zh: '证件红', ja: '証明赤' },
]

interface IdCopy {
  loadError: string
  quickBarTitle: string
  quickBarBadge: string
  controlsEyebrow: string
  controlsTitle: string
  presetLabel: string
  sheetFormatLabel: string
  cutLineLabel: string
  cutLineDashed: string
  cutLineSolid: string
  cutLineNone: string
  bgLabel: string
  applyOfficialBg: string
  keepOriginalBg: string
  aiCutoutBtn: string
  aiRunning: (pct: number) => string
  fastChromaBtn: string
  zoomLabel: (v: number) => string
  offsetXLabel: (v: number) => string
  offsetYLabel: (v: number) => string
  showGuide: string
  downloadSingle: string
  downloadSheet: (paper: string, count: number) => string
  previewSingleTitle: (w: number, h: number) => string
  previewSheetTitle: (count: number, w: number, h: number) => string
  aiFailed: string
  printAlertTitle: string
  printAlertBody: string
  printChecklist: readonly string[]
}

const COPY: Record<LocaleId, IdCopy> = {
  en: {
    loadError: 'Unable to load portrait image',
    quickBarTitle: 'Quick Passport & Visa Spec (300 DPI)',
    quickBarBadge: 'DIY 4×6" Print ≈ $0.35 vs $17 Store',
    controlsEyebrow: '300 DPI Standard',
    controlsTitle: 'Passport & ID Photo Controls',
    presetLabel: 'Country / ID Specification',
    sheetFormatLabel: 'Photo Paper Size',
    cutLineLabel: 'Scissors Cut Lines',
    cutLineDashed: 'Light Dashed Cut Lines + Crop Marks (Recommended)',
    cutLineSolid: 'Thin Hairline Border',
    cutLineNone: 'None (Borderless)',
    bgLabel: 'Background Color',
    applyOfficialBg: 'Match official bg',
    keepOriginalBg: 'Keep Original Photo Background',
    aiCutoutBtn: 'AI Auto Cutout (Swap BG)',
    aiRunning: (p) => `AI Segmenting ${p}%…`,
    fastChromaBtn: 'Fast Corner Key (Offline)',
    zoomLabel: (v) => `Zoom (${v}%)`,
    offsetXLabel: (v) => `Horizontal Shift (${v}%)`,
    offsetYLabel: (v) => `Vertical Shift (${v}%)`,
    showGuide: 'Show head & eye compliance guide (preview only)',
    downloadSingle: 'Download Single Photo (300 DPI JPG)',
    downloadSheet: (paper, count) => `Download ${paper} Sheet (${count} Copies)`,
    previewSingleTitle: (w, h) => `Single Photo (${w} × ${h} px @ 300 DPI)`,
    previewSheetTitle: (n, w, h) => `Printable Sheet — ${n} Exact-Scale Copies (${w} × ${h} px)`,
    aiFailed: 'AI model unavailable; try Fast Corner Key or keep original background.',
    printAlertTitle: 'IMPORTANT: Print at 100% / Actual Size — Do NOT Scale or Auto-Crop',
    printAlertBody:
      'CVS, Walgreens, Walmart, Boots, and home printer drivers often turn on "Fit to Page" or "Auto-Crop", which shrinks every photo and causes passport rejections.',
    printChecklist: [
      'Select exact 4×6" (10×15 cm) glossy or matte photo paper (or L-size in Japan).',
      'Set scaling to 100% / Actual Size and disable "Fit to Page" or kiosk "Auto-Fill/Crop".',
      'Trim cleanly along the faint grey cut lines — every tile is locked to exact 300 DPI physical mm.',
    ],
  },
  'zh-CN': {
    loadError: '无法读取人像照片',
    quickBarTitle: '常用国内外护照 / 签证 / 证件照规格（300 DPI）',
    quickBarBadge: '4×6 冲印 ≈ ¥1 / $0.35 · 告别高价照相馆',
    controlsEyebrow: '300 DPI 标准冲印',
    controlsTitle: '证件照与六寸排版控制',
    presetLabel: '国家 / 证件照规格',
    sheetFormatLabel: '冲印相纸尺寸',
    cutLineLabel: '裁剪辅助线',
    cutLineDashed: '淡色虚线裁切线 + 四角对位标记（白底强烈推荐）',
    cutLineSolid: '极细实线边框',
    cutLineNone: '无裁切线',
    bgLabel: '底色选择',
    applyOfficialBg: '套用官方底色',
    keepOriginalBg: '保留原图背景（仅裁切排版）',
    aiCutoutBtn: 'AI 智能抠图换底',
    aiRunning: (p) => `AI 抠图中 ${p}%…`,
    fastChromaBtn: '纯色背景快速换底（离线）',
    zoomLabel: (v) => `画面缩放（${v}%）`,
    offsetXLabel: (v) => `左右微调（${v}%）`,
    offsetYLabel: (v) => `上下微调（${v}%）`,
    showGuide: '显示头肩与眼线构图参考（导出不含）',
    downloadSingle: '下载单张电子版（300 DPI）',
    downloadSheet: (paper, count) => `下载 ${paper} 冲印排版照（含 ${count} 张）`,
    previewSingleTitle: (w, h) => `单张电子版（${w} × ${h} px · 300 DPI）`,
    previewSheetTitle: (n, w, h) => `冲印排版预览 — 等比排布 ${n} 张（${w} × ${h} px）`,
    aiFailed: 'AI 模型加载失败，可先使用「纯色背景快速换底」或直接裁切排版。',
    printAlertTitle: '冲印强提醒：打印请务必选「100% 原始尺寸 / 勿缩放」',
    printAlertBody:
      'CVS / Walgreens / 便利店自助机及家用打印机常默认勾选「适应页面」或「自动裁边」，会导致每张照片被等比缩小、护照或签证审核直接拒收！',
    printChecklist: [
      '选择 6 寸（4×6 英寸 / 10×15 cm）相纸（日本便利店选 L 判），关闭自动缩放与智能裁切。',
      '电脑或打印机驱动内选择「100% 实际大小 / Do Not Scale / 原尺寸无边距」。',
      '沿浅灰色虚线裁切线剪开即可，每张成品均严格锁定 300 DPI 实体毫米尺寸。',
    ],
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    quickBarTitle: '主要パスポート・ビザ・履歴書サイズ（300 DPI）',
    quickBarBadge: 'コンビニ / 4×6 印刷で大幅節約',
    controlsEyebrow: '300 DPI 印刷対応',
    controlsTitle: '証明写真・プリント面付け設定',
    presetLabel: '証明写真サイズ規格',
    sheetFormatLabel: 'プリント用紙サイズ',
    cutLineLabel: 'カットガイド線',
    cutLineDashed: '薄い破線カットライン＋角トンボ（白背景に推奨）',
    cutLineSolid: '細い実線枠',
    cutLineNone: 'ガイド線なし',
    bgLabel: '背景色',
    applyOfficialBg: '推奨背景に合わせる',
    keepOriginalBg: '元の背景をそのまま使用',
    aiCutoutBtn: 'AI自動切り抜きで背景変更',
    aiRunning: (p) => `AI処理中 ${p}%…`,
    fastChromaBtn: '単色背景を高速置換（オフライン）',
    zoomLabel: (v) => `拡大縮小（${v}%）`,
    offsetXLabel: (v) => `左右調整（${v}%）`,
    offsetYLabel: (v) => `上下調整（${v}%）`,
    showGuide: '顔位置・目線ガイドを表示（保存時は非表示）',
    downloadSingle: '単体データを保存（300 DPI JPG）',
    downloadSheet: (paper, count) => `${paper} シートを保存（${count} 面）`,
    previewSingleTitle: (w, h) => `単体プレビュー（${w} × ${h} px・300 DPI）`,
    previewSheetTitle: (n, w, h) => `プリントシート（実寸 ${n} 面・${w} × ${h} px）`,
    aiFailed: 'AIモデルの読み込みに失敗しました。高速置換をお試しください。',
    printAlertTitle: '印刷時の重要注意：「100%（実寸・拡大縮小なし）」で印刷してください',
    printAlertBody:
      '写真プリント機や自宅プリンタで「用紙に合わせる」「自動トリミング」が有効だと、証明写真が縮小されパスポート・ビザ申請で却下される原因になります。',
    printChecklist: [
      '用紙は L判（89×127 mm）または 4×6インチ（KG判）を指定してください。',
      '印刷設定で必ず「100% / 実寸 / フチなし補正オフ（拡大縮小なし）」を選択してください。',
      '薄いグレーの破線カットラインに沿ってハサミまたはカッターで切り離してください。',
    ],
  },
}

function getPresetLabel(p: IdPreset, locale: LocaleId): string {
  if (locale === 'zh-CN') return p.labelZh
  if (locale === 'ja') return p.labelJa
  return p.labelEn
}

function getPresetShort(p: IdPreset, locale: LocaleId): string {
  if (locale === 'zh-CN') return p.shortZh
  if (locale === 'ja') return p.shortJa
  return p.shortEn
}

function getPresetSpecNote(p: IdPreset, locale: LocaleId): string {
  if (locale === 'zh-CN') return p.specNoteZh
  if (locale === 'ja') return p.specNoteJa
  return p.specNoteEn
}

function getSheetLabel(s: SheetFormat, locale: LocaleId): string {
  if (locale === 'zh-CN') return s.labelZh
  if (locale === 'ja') return s.labelJa
  return s.labelEn
}

/**
 * Computes exact 300-DPI tile layout on the target sheet without ever scaling individual photo pixels.
 * Guarantees exact 6 copies (3x2) for US 2x2" on 4x6", 8 copies (4x2) for 35x45mm, etc.
 */
function computeOptimalSheetGrid(
  sheetW: number,
  sheetH: number,
  pw: number,
  ph: number,
) {
  const colsNormal = Math.floor(sheetW / pw)
  const rowsNormal = Math.floor(sheetH / ph)
  const totalNormal = colsNormal * rowsNormal

  const colsRot = Math.floor(sheetW / ph)
  const rowsRot = Math.floor(sheetH / pw)
  const totalRot = colsRot * rowsRot

  const rotateTile = totalRot > totalNormal
  const cols = Math.max(1, rotateTile ? colsRot : colsNormal)
  const rows = Math.max(1, rotateTile ? rowsRot : rowsNormal)
  const cellW = rotateTile ? ph : pw
  const cellH = rotateTile ? pw : ph

  const remX = Math.max(0, sheetW - cols * cellW)
  const remY = Math.max(0, sheetH - rows * cellH)

  // Distribute leftover space evenly between gutters and margins (max 24px gap)
  const gapX =
    cols > 1 ? Math.min(24, Math.floor(remX / (cols + 1))) : 0
  const gapY =
    rows > 1 ? Math.min(24, Math.floor(remY / (rows + 1))) : 0

  const gridW = cols * cellW + (cols - 1) * gapX
  const gridH = rows * cellH + (rows - 1) * gapY
  const startX = Math.round((sheetW - gridW) / 2)
  const startY = Math.round((sheetH - gridH) / 2)

  return {
    rotateTile,
    cols,
    rows,
    cellW,
    cellH,
    gapX,
    gapY,
    startX,
    startY,
    total: cols * rows,
  }
}

/**
 * Patches (or inserts after SOI 0xFFD8) a JFIF APP0 header so JPEG viewers,
 * print kiosks, and OS print dialogs recognize exact 300 DPI physical sizing.
 */
async function setJpegDpi(blob: Blob, dpi = 300): Promise<Blob> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return blob
  }
  const clampedDpi = Math.max(1, Math.min(65535, Math.round(dpi)))
  const dpiHi = (clampedDpi >> 8) & 0xff
  const dpiLo = clampedDpi & 0xff

  if (
    bytes.length >= 18 &&
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    bytes[6] === 0x4a &&
    bytes[7] === 0x46 &&
    bytes[8] === 0x49 &&
    bytes[9] === 0x46 &&
    bytes[10] === 0x00
  ) {
    const patched = new Uint8Array(bytes)
    patched[13] = 1
    patched[14] = dpiHi
    patched[15] = dpiLo
    patched[16] = dpiHi
    patched[17] = dpiLo
    return new Blob([patched], { type: 'image/jpeg' })
  }

  const jfifApp0 = new Uint8Array([
    0xff, 0xe0, // APP0 marker
    0x00, 0x10, // length = 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // version 1.01
    0x01, // density units = pixels per inch
    dpiHi, dpiLo, // Xdensity
    dpiHi, dpiLo, // Ydensity
    0x00, 0x00, // thumbnail 0x0
  ])
  const merged = new Uint8Array(bytes.length + jfifApp0.length)
  merged[0] = 0xff
  merged[1] = 0xd8
  merged.set(jfifApp0, 2)
  merged.set(bytes.subarray(2), 2 + jfifApp0.length)
  return new Blob([merged], { type: 'image/jpeg' })
}

export function ImageIdPhotoTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [cutoutEl, setCutoutEl] = useState<HTMLImageElement | HTMLCanvasElement | null>(null)
  const [presetId, setPresetId] = useState<string>('us-pass')
  const [sheetFormatId, setSheetFormatId] = useState<SheetFormatId>('4x6')
  const [cutGuideStyle, setCutGuideStyle] = useState<CutGuideStyle>('dashed')
  const [bgColor, setBgColor] = useState('#ffffff')
  const [useCutout, setUseCutout] = useState(false)
  const [zoom, setZoom] = useState(110)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [showGuide, setShowGuide] = useState(true)
  const [aiPct, setAiPct] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sheetCount, setSheetCount] = useState(0)

  const singleCanvasRef = useRef<HTMLCanvasElement>(null)
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null)
  const cutoutJobIdRef = useRef(0)
  const cutoutUrlRef = useRef<string | null>(null)

  const preset = ID_PRESETS.find((p) => p.id === presetId) ?? ID_PRESETS[0]
  const sheetFormat =
    SHEET_FORMATS.find((s) => s.id === sheetFormatId) ?? SHEET_FORMATS[0]

  const revokeCutoutUrl = useCallback(() => {
    if (cutoutUrlRef.current) {
      URL.revokeObjectURL(cutoutUrlRef.current)
      cutoutUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  useEffect(() => {
    return () => {
      cutoutJobIdRef.current += 1
      revokeCutoutUrl()
    }
  }, [revokeCutoutUrl])

  const selectPreset = useCallback((nextId: string) => {
    const found = ID_PRESETS.find((p) => p.id === nextId)
    setPresetId(nextId)
    if (found) {
      setBgColor(found.recommendedBg)
    }
  }, [])

  const handleFiles = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      cutoutJobIdRef.current += 1
      const jobId = cutoutJobIdRef.current
      setAiPct(null)
      try {
        setError(null)
        const loaded = await loadImageFromFile(file)
        if (cutoutJobIdRef.current !== jobId) {
          revokeLoadedImage(loaded)
          return
        }
        revokeCutoutUrl()
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setCutoutEl(null)
        setUseCutout(false)
        setZoom(110)
        setOffsetX(0)
        setOffsetY(0)
      } catch {
        if (cutoutJobIdRef.current === jobId) {
          setError(copy.loadError)
        }
      }
    },
    [copy.loadError, revokeCutoutUrl],
  )

  const renderSinglePhoto = useCallback(
    (target: HTMLCanvasElement, includeGuide: boolean) => {
      if (!image) return
      const w = preset.pxW
      const h = preset.pxH
      target.width = w
      target.height = h
      const ctx = target.getContext('2d')
      if (!ctx) return

      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, w, h)

      const src = useCutout && cutoutEl ? cutoutEl : image.element
      const srcW =
        src instanceof HTMLImageElement ? src.naturalWidth || image.width : src.width
      const srcH =
        src instanceof HTMLImageElement ? src.naturalHeight || image.height : src.height

      const baseScale = Math.max(w / Math.max(1, srcW), h / Math.max(1, srcH))
      const scale = baseScale * (zoom / 100)
      const dw = srcW * scale
      const dh = srcH * scale
      const dx = (w - dw) / 2 + (offsetX / 100) * w * 0.5
      const dy = (h - dh) / 2 + (offsetY / 100) * h * 0.5
      ctx.drawImage(src, dx, dy, dw, dh)

      if (includeGuide) {
        ctx.save()
        // Dual-stroke guide so it stays visible on both white and dark backgrounds
        const drawGuides = () => {
          // Crown top & chin bottom band (50-69% US / 70-80% EU zone)
          const topY = h * 0.12
          const chinY = h * 0.72
          const eyeY = h * 0.43
          ctx.beginPath()
          ctx.ellipse(
            w * 0.5,
            (topY + chinY) / 2,
            w * 0.24,
            (chinY - topY) / 2,
            0,
            0,
            Math.PI * 2,
          )
          ctx.stroke()

          // Eye level horizontal line
          ctx.beginPath()
          ctx.moveTo(w * 0.12, eyeY)
          ctx.lineTo(w * 0.88, eyeY)
          ctx.stroke()

          // Center vertical symmetry axis
          ctx.beginPath()
          ctx.moveTo(w * 0.5, h * 0.06)
          ctx.lineTo(w * 0.5, h * 0.86)
          ctx.stroke()
        }

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'
        ctx.lineWidth = 3
        ctx.setLineDash([8, 5])
        drawGuides()

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([8, 5])
        drawGuides()
        ctx.restore()
      }
    },
    [image, preset, bgColor, useCutout, cutoutEl, zoom, offsetX, offsetY],
  )

  const renderPrintSheet = useCallback(
    (singleClean: HTMLCanvasElement, target: HTMLCanvasElement): number => {
      const sheetW = sheetFormat.pxW
      const sheetH = sheetFormat.pxH
      target.width = sheetW
      target.height = sheetH
      const ctx = target.getContext('2d')
      if (!ctx) return 0

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, sheetW, sheetH)

      const pw = preset.pxW
      const ph = preset.pxH
      const grid = computeOptimalSheetGrid(sheetW, sheetH, pw, ph)

      for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
          const x = grid.startX + c * (grid.cellW + grid.gapX)
          const y = grid.startY + r * (grid.cellH + grid.gapY)

          if (grid.rotateTile) {
            ctx.save()
            ctx.translate(x + grid.cellW / 2, y + grid.cellH / 2)
            ctx.rotate(Math.PI / 2)
            ctx.drawImage(singleClean, -pw / 2, -ph / 2, pw, ph)
            ctx.restore()
          } else {
            ctx.drawImage(singleClean, x, y, grid.cellW, grid.cellH)
          }

          // Light cut guides for white-bg scissors trimming
          if (cutGuideStyle === 'dashed') {
            ctx.save()
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)'
            ctx.lineWidth = 1.5
            ctx.setLineDash([8, 6])
            ctx.strokeRect(x + 0.5, y + 0.5, grid.cellW - 1, grid.cellH - 1)
            ctx.restore()
          } else if (cutGuideStyle === 'solid') {
            ctx.save()
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)'
            ctx.lineWidth = 1.25
            ctx.strokeRect(x + 0.5, y + 0.5, grid.cellW - 1, grid.cellH - 1)
            ctx.restore()
          }
        }
      }

      // Draw crisp exterior crop ticks into margins/gutters when dashed mode is active
      if (cutGuideStyle === 'dashed') {
        ctx.save()
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.7)'
        ctx.lineWidth = 1.5
        const tick = 14
        const xEdges = new Set<number>()
        const yEdges = new Set<number>()
        for (let c = 0; c < grid.cols; c++) {
          const x = grid.startX + c * (grid.cellW + grid.gapX)
          xEdges.add(x)
          xEdges.add(x + grid.cellW)
        }
        for (let r = 0; r < grid.rows; r++) {
          const y = grid.startY + r * (grid.cellH + grid.gapY)
          yEdges.add(y)
          yEdges.add(y + grid.cellH)
        }

        // Top & bottom margin ticks
        if (grid.startY >= 10) {
          for (const ex of xEdges) {
            ctx.beginPath()
            ctx.moveTo(ex, Math.max(0, grid.startY - tick))
            ctx.lineTo(ex, Math.max(0, grid.startY - 3))
            ctx.moveTo(ex, Math.min(sheetH, sheetH - grid.startY + 3))
            ctx.lineTo(ex, Math.min(sheetH, sheetH - grid.startY + tick))
            ctx.stroke()
          }
        }
        // Left & right margin ticks
        if (grid.startX >= 10) {
          for (const ey of yEdges) {
            ctx.beginPath()
            ctx.moveTo(Math.max(0, grid.startX - tick), ey)
            ctx.lineTo(Math.max(0, grid.startX - 3), ey)
            ctx.moveTo(Math.min(sheetW, sheetW - grid.startX + 3), ey)
            ctx.lineTo(Math.min(sheetW, sheetW - grid.startX + tick), ey)
            ctx.stroke()
          }
        }

        // Edge-to-edge full-span subtle divider lines (e.g. 3x2 US 2x2" on 4x6")
        if (grid.gapX === 0 && grid.cols > 1) {
          ctx.setLineDash([10, 8])
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)'
          for (let c = 1; c < grid.cols; c++) {
            const x = grid.startX + c * grid.cellW
            ctx.beginPath()
            ctx.moveTo(x, 0)
            ctx.lineTo(x, sheetH)
            ctx.stroke()
          }
        }
        if (grid.gapY === 0 && grid.rows > 1) {
          ctx.setLineDash([10, 8])
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)'
          for (let r = 1; r < grid.rows; r++) {
            const y = grid.startY + r * grid.cellH
            ctx.beginPath()
            ctx.moveTo(0, y)
            ctx.lineTo(sheetW, y)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      return grid.total
    },
    [preset, sheetFormat, cutGuideStyle],
  )

  useEffect(() => {
    if (!image || !singleCanvasRef.current || !sheetCanvasRef.current) return
    renderSinglePhoto(singleCanvasRef.current, showGuide)
    const clean = document.createElement('canvas')
    renderSinglePhoto(clean, false)
    const count = renderPrintSheet(clean, sheetCanvasRef.current)
    setSheetCount(count)
  }, [image, showGuide, renderSinglePhoto, renderPrintSheet])

  const handleAiCutout = async () => {
    if (!image) return
    cutoutJobIdRef.current += 1
    const jobId = cutoutJobIdRef.current
    const targetFile = image.file
    setError(null)
    setAiPct(5)
    try {
      const { removeBackground } = await import('@imgly/background-removal')
      if (cutoutJobIdRef.current !== jobId) return
      const blob = await removeBackground(targetFile, {
        model: 'isnet_quint8',
        progress: (_k: string, cur: number, tot: number) => {
          if (cutoutJobIdRef.current !== jobId) return
          if (tot > 0) setAiPct(Math.min(99, Math.round((cur / tot) * 100)))
        },
        output: { format: 'image/png', quality: 1 },
      })
      if (cutoutJobIdRef.current !== jobId) return
      const url = URL.createObjectURL(blob)
      let el: HTMLImageElement
      try {
        el = await new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image()
          i.onload = () => res(i)
          i.onerror = rej
          i.src = url
        })
      } catch (err) {
        URL.revokeObjectURL(url)
        throw err
      }
      if (cutoutJobIdRef.current !== jobId) {
        URL.revokeObjectURL(url)
        return
      }
      revokeCutoutUrl()
      cutoutUrlRef.current = url
      setCutoutEl(el)
      setUseCutout(true)
    } catch {
      if (cutoutJobIdRef.current === jobId) {
        setError(copy.aiFailed)
      }
    } finally {
      if (cutoutJobIdRef.current === jobId) {
        setAiPct(null)
      }
    }
  }

  const handleFastChroma = () => {
    if (!image) return
    cutoutJobIdRef.current += 1
    setAiPct(null)
    setError(null)
    const c = document.createElement('canvas')
    c.width = image.width
    c.height = image.height
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(image.element, 0, 0)
    const imgData = ctx.getImageData(0, 0, image.width, image.height)
    const targetColor = { r: imgData.data[0], g: imgData.data[1], b: imgData.data[2] }
    const keyed = applyChromaKey(imgData, {
      targetColor,
      tolerance: 34,
      feather: 10,
      contiguous: true,
      seeds: [
        { x: 0, y: 0 },
        { x: image.width - 1, y: 0 },
      ],
      mode: 'transparent',
    })
    ctx.putImageData(keyed, 0, 0)
    revokeCutoutUrl()
    setCutoutEl(c)
    setUseCutout(true)
  }

  const handleDownloadSingle = async () => {
    if (!image) return
    const clean = document.createElement('canvas')
    renderSinglePhoto(clean, false)
    const rawBlob = await canvasToBlob(clean, 'image/jpeg', 0.96)
    const blob = await setJpegDpi(rawBlob, 300)
    downloadBlob(blob, `id-photo-${preset.id}-${preset.pxW}x${preset.pxH}-300dpi.jpg`, {
      brand: true,
    })
  }

  const handleDownloadSheet = async () => {
    if (!sheetCanvasRef.current) return
    const rawBlob = await canvasToBlob(sheetCanvasRef.current, 'image/jpeg', 0.96)
    const blob = await setJpegDpi(rawBlob, 300)
    const paperSlug = sheetFormat.id === '4x6' ? '4x6in' : 'jp-Lsize'
    downloadBlob(blob, `passport-sheet-${paperSlug}-${preset.id}-print-100pct.jpg`, {
      brand: true,
    })
  }

  const previewGrid = computeOptimalSheetGrid(
    sheetFormat.pxW,
    sheetFormat.pxH,
    preset.pxW,
    preset.pxH,
  )
  const previewGridCount = previewGrid.total
  const paperShort = sheetFormat.id === '4x6' ? '4×6"' : 'L-Size'

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/demo/tools/id-photo-portrait.webp',
  })

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Printer className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — 300 DPI Passport & ID Photo Studio Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Single + Sheet 300 DPI Spec Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Printer className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  300 DPI PRINT PREVIEW
                </span>
                <ToolBadge tone="accent">{copy.quickBarBadge}</ToolBadge>
              </div>

              <div
                className="flex aspect-[16/10] w-full items-center justify-center gap-5 border border-[var(--pt-border)] bg-[#1b1f29] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Miniature Single ID Frame */}
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className="relative flex items-center justify-center overflow-hidden border border-white/25 shadow-md transition-all"
                    style={{
                      width: `${Math.round((preset.mmW / Math.max(preset.mmW, preset.mmH)) * 84)}px`,
                      height: `${Math.round((preset.mmH / Math.max(preset.mmW, preset.mmH)) * 84)}px`,
                      backgroundColor: bgColor,
                    }}
                  >
                    <img
                      src="/demo/tools/id-photo-portrait.webp"
                      alt=""
                      className="h-full w-full object-cover object-top"
                      style={{
                        mixBlendMode: bgColor.toLowerCase() === '#ffffff' ? 'normal' : 'multiply',
                      }}
                    />
                    <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-white/60" />
                  </div>
                  <span className="pt-mono text-[0.75rem] text-white/75">
                    {preset.mmW}×{preset.mmH} mm
                  </span>
                </div>

                {/* Miniature Printable Sheet Grid */}
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className="grid gap-1 rounded-[2px] bg-white p-2 shadow-lg"
                    style={{
                      width: '156px',
                      height: '104px',
                      gridTemplateColumns: `repeat(${previewGrid.cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${previewGrid.rows}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: previewGridCount }).map((_, idx) => (
                      <div
                        key={idx}
                        className={
                          cutGuideStyle === 'dashed'
                            ? 'overflow-hidden border border-dashed border-slate-400'
                            : cutGuideStyle === 'solid'
                              ? 'overflow-hidden border border-slate-400'
                              : 'overflow-hidden'
                        }
                        style={{ backgroundColor: bgColor }}
                      >
                        <img
                          src="/demo/tools/id-photo-portrait.webp"
                          alt=""
                          className="h-full w-full object-cover object-top"
                          style={{
                            mixBlendMode:
                              bgColor.toLowerCase() === '#ffffff' ? 'normal' : 'multiply',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <span className="pt-mono text-[0.75rem] text-white/75">
                    {paperShort} · {previewGridCount}× ({previewGrid.cols}×{previewGrid.rows})
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{getPresetSpecNote(preset, locale)}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Grid3X3 className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {previewGridCount}× · {paperShort}
              </span>
            </div>

            {/* RIGHT CARD — Passport / Visa Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.quickBarTitle}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {ID_PRESETS.map((p) => {
                    const active = p.id === preset.id
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectPreset(p.id)}
                        className={`cursor-pointer truncate border px-2 py-1.5 pt-mono text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {getPresetShort(p, locale)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.sheetFormatLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHEET_FORMATS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSheetFormatId(s.id)}
                        className={`cursor-pointer border py-1.5 pt-mono text-xs font-bold transition-colors ${
                          sheetFormatId === s.id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {s.id === '4x6' ? '4×6"' : 'L-Size'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.bgLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {BG_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setBgColor(sw.hex)}
                        className={`h-7 w-7 cursor-pointer border ${
                          bgColor.toLowerCase() === sw.hex.toLowerCase()
                            ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1'
                            : 'border-[var(--pt-border)]'
                        }`}
                        style={{ backgroundColor: sw.hex, borderRadius: 'var(--pt-radius-input)' }}
                        title={locale === 'zh-CN' ? sw.zh : locale === 'ja' ? sw.ja : sw.en}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>
                  {preset.pxW}×{preset.pxH} px @ 300 DPI
                </span>
                <span>{stage.stageCopy.dropOrPasteHint}</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Printer className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {preset.mmW}×{preset.mmH} mm · {previewGridCount}× on {paperShort}
              </span>
            </button>
            <div className="flex flex-wrap gap-1.5">
              {ID_PRESETS.slice(0, 6).map((p) => (
                <ToolButton
                  key={p.id}
                  size="sm"
                  variant={p.id === preset.id ? 'primary' : 'secondary'}
                  onClick={() => selectPreset(p.id)}
                >
                  {getPresetShort(p, locale)}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Portrait Passport Studio */}
      {image && (
        <>
          <ToolPanel>
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">{copy.quickBarTitle}</span>
                <ToolBadge tone="accent">
                  <Printer className="h-3 w-3" />
                  {copy.quickBarBadge}
                </ToolBadge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ID_PRESETS.map((p) => {
                  const active = p.id === preset.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPreset(p.id)}
                      className={`cursor-pointer border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {getPresetShort(p, locale)}
                    </button>
                  )
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span>
                  <strong className="text-[var(--pt-ink)]">
                    {preset.mmW}×{preset.mmH} mm
                  </strong>{' '}
                  ({preset.pxW}×{preset.pxH} px @ 300 DPI) · {getPresetSpecNote(preset, locale)}
                </span>
              </div>
            </div>
          </ToolPanel>

          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/demo/tools/id-photo-portrait.webp"
            currentImage={image}
            onClear={() => {
              cutoutJobIdRef.current += 1
              revokeCutoutUrl()
              revokeLoadedImage(image)
              setImage(null)
              setCutoutEl(null)
              setUseCutout(false)
              setAiPct(null)
              setError(null)
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[336px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.presetLabel}>
                    <ToolSelect
                      size="sm"
                      value={presetId}
                      onChange={(e) => selectPreset(e.target.value)}
                    >
                      {ID_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getPresetLabel(p, locale)}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.sheetFormatLabel}>
                    <ToolSelect
                      size="sm"
                      value={sheetFormatId}
                      onChange={(e) => setSheetFormatId(e.target.value as SheetFormatId)}
                    >
                      {SHEET_FORMATS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {getSheetLabel(s, locale)}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.cutLineLabel}>
                    <ToolSelect
                      size="sm"
                      value={cutGuideStyle}
                      onChange={(e) => setCutGuideStyle(e.target.value as CutGuideStyle)}
                    >
                      <option value="dashed">{copy.cutLineDashed}</option>
                      <option value="solid">{copy.cutLineSolid}</option>
                      <option value="none">{copy.cutLineNone}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField
                    label={copy.bgLabel}
                    actions={
                      bgColor.toLowerCase() !== preset.recommendedBg.toLowerCase() ? (
                        <button
                          type="button"
                          onClick={() => setBgColor(preset.recommendedBg)}
                          className="cursor-pointer text-xs font-semibold text-[var(--pt-accent)] hover:underline"
                        >
                          {copy.applyOfficialBg}
                        </button>
                      ) : undefined
                    }
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {BG_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setBgColor(sw.hex)}
                          className={`h-8 w-8 cursor-pointer border ${bgColor.toLowerCase() === sw.hex.toLowerCase() ? 'ring-2 ring-[var(--pt-accent)] ring-offset-1' : 'border-[var(--pt-border)]'}`}
                          style={{ backgroundColor: sw.hex, borderRadius: 'var(--pt-radius-input)' }}
                          title={locale === 'zh-CN' ? sw.zh : locale === 'ja' ? sw.ja : sw.en}
                        />
                      ))}
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="h-8 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                    </div>
                  </ToolField>

                  <div className="space-y-1.5">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      disabled={aiPct !== null}
                      onClick={handleAiCutout}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{aiPct !== null ? copy.aiRunning(aiPct) : copy.aiCutoutBtn}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={handleFastChroma}
                    >
                      {copy.fastChromaBtn}
                    </ToolButton>
                    {cutoutEl && (
                      <label className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={!useCutout}
                          onChange={(e) => setUseCutout(!e.target.checked)}
                          className="accent-[var(--pt-accent)]"
                        />
                        <span>{copy.keepOriginalBg}</span>
                      </label>
                    )}
                  </div>

                  <ToolField label={copy.zoomLabel(zoom)}>
                    <input
                      type="range"
                      min={60}
                      max={220}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.offsetXLabel(offsetX)}>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.offsetYLabel(offsetY)}>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={showGuide}
                      onChange={(e) => setShowGuide(e.target.checked)}
                      className="accent-[var(--pt-accent)]"
                    />
                    <span>{copy.showGuide}</span>
                  </label>

                  <div className="space-y-2 pt-1">
                    <ToolButton
                      variant="primary"
                      className="w-full"
                      onClick={handleDownloadSheet}
                    >
                      <Grid3X3 className="h-4 w-4" />
                      <span>{copy.downloadSheet(paperShort, sheetCount || previewGridCount)}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={handleDownloadSingle}
                    >
                      <Download className="h-4 w-4" />
                      <span>{copy.downloadSingle}</span>
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>
            </div>

            <div className="space-y-4">
              <ToolPanel title={copy.previewSingleTitle(preset.pxW, preset.pxH)}>
                <CheckerboardStage className="min-h-[260px]">
                  <canvas
                    ref={singleCanvasRef}
                    className="max-h-[340px] max-w-full border border-[var(--pt-border)] shadow-sm"
                  />
                </CheckerboardStage>
              </ToolPanel>

              <ToolPanel
                title={copy.previewSheetTitle(
                  sheetCount || previewGridCount,
                  sheetFormat.pxW,
                  sheetFormat.pxH,
                )}
                actions={
                  <ToolBadge tone="neutral">
                    <Scissors className="h-3 w-3" />
                    {preset.mmW}×{preset.mmH} mm × {sheetCount || previewGridCount}
                  </ToolBadge>
                }
              >
                <div className="space-y-3">
                  <CheckerboardStage className="min-h-[220px]">
                    <canvas
                      ref={sheetCanvasRef}
                      className="max-h-[340px] max-w-full border border-[var(--pt-border)] bg-white shadow-sm"
                    />
                  </CheckerboardStage>

                  {/* Prominent 100% Actual Size / Do Not Scale Print Kiosk Callout */}
                  <div
                    className="border-2 border-amber-500/70 bg-amber-500/10 p-3.5 text-xs"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <div className="space-y-1.5">
                        <div className="font-bold text-[var(--pt-ink)]">
                          {copy.printAlertTitle}
                        </div>
                        <p className="leading-relaxed text-[var(--pt-ink-muted)]">
                          {copy.printAlertBody}
                        </p>
                        <ul className="space-y-1 pt-0.5 text-[var(--pt-ink)]">
                          {copy.printChecklist.map((item) => (
                            <li key={item} className="flex items-start gap-1.5">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
