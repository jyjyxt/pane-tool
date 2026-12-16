import {
  Download,
  FileText,
  Sparkles,
  Stamp,
  Upload,
} from 'lucide-react'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type StampPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

type FontChoice = 'Helvetica' | 'TimesRoman' | 'Courier'

const COPY: Record<
  LocaleId,
  {
    eyebrowUpload: string
    titleUpload: string
    eyebrowConfig: string
    titleConfig: string
    eyebrowPreview: string
    titlePreview: string
    dropTitle: string
    dropSub: string
    choosePdf: string
    loadDemoPdf: string
    loadError: string
    statFile: string
    statPages: string
    statStamped: string
    statSample: string
    templateLabel: string
    templateHint: string
    positionLabel: string
    fontLabel: string
    fontSizeLabel: string
    marginLabel: string
    startPageLabel: string
    startNumLabel: string
    colorLabel: string
    opacityLabel: string
    headerRuleLabel: string
    presetPageOf: string
    presetSlash: string
    presetBates: string
    presetRoman: string
    downloadBtn: string
    processing: string
    posTopLeft: string
    posTopCenter: string
    posTopRight: string
    posBottomLeft: string
    posBottomCenter: string
    posBottomRight: string
    previewNote: string
  }
> = {
  en: {
    eyebrowUpload: 'Local PDF Input',
    titleUpload: 'Drop PDF Document to Stamp Page Numbers or Bates IDs',
    eyebrowConfig: 'Numbering & Bates Configuration',
    titleConfig: 'Template, Placement, Typography & Range',
    eyebrowPreview: 'Visual Placement Preview',
    titlePreview: 'Live Page Sheet Preview',
    dropTitle: 'Drop any .pdf file here',
    dropSub: 'Processed 100% locally via pdf-lib in browser memory — confidential PDFs never leave your device',
    choosePdf: 'Select PDF File',
    loadDemoPdf: 'Generate 4-Page Sample PDF',
    loadError: 'Could not read this PDF. Make sure it is a valid unencrypted PDF file.',
    statFile: 'Loaded PDF',
    statPages: 'Total Pages',
    statStamped: 'Pages to Stamp',
    statSample: 'First Stamp',
    templateLabel: 'Stamp Template',
    templateHint: 'Tokens: {n} number, {n4} 4-digit Bates, {total} total pages, {roman} Roman numeral',
    positionLabel: 'Placement',
    fontLabel: 'Standard PDF Font',
    fontSizeLabel: 'Font Size (pt)',
    marginLabel: 'Edge Margin (pt)',
    startPageLabel: 'Begin on Page # (skip cover = 2)',
    startNumLabel: 'Starting Number',
    colorLabel: 'Ink Color',
    opacityLabel: 'Opacity',
    headerRuleLabel: 'Add thin horizontal rule beside stamp',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: 'Bates ID',
    presetRoman: 'Roman (i, ii)',
    downloadBtn: 'Stamp & Download PDF',
    processing: 'Stamping PDF…',
    posTopLeft: 'Top Left',
    posTopCenter: 'Top Center',
    posTopRight: 'Top Right',
    posBottomLeft: 'Bottom Left',
    posBottomCenter: 'Bottom Center',
    posBottomRight: 'Bottom Right',
    previewNote: 'Schematic preview of page placement; output preserves exact original page dimensions.',
  },
  'zh-CN': {
    eyebrowUpload: '本地 PDF 文档输入',
    titleUpload: '拖入 PDF 批量添加页码、页眉页脚或 Bates 编号',
    eyebrowConfig: '编号与样式设置',
    titleConfig: '模板占位符、位置、字体与起始页',
    eyebrowPreview: '版面位置预览',
    titlePreview: '单页实时位置示意',
    dropTitle: '将任意 .pdf 文件拖放到此处',
    dropSub: '基于 pdf-lib 100% 浏览器本地处理，合同、论文与机密文档绝不上传服务器',
    choosePdf: '选择 PDF 文件',
    loadDemoPdf: '生成 4 页测试 PDF',
    loadError: '无法解析该 PDF，请确认文件未损坏且未设置打开密码。',
    statFile: '当前文档',
    statPages: '总页数',
    statStamped: '加印页数',
    statSample: '首印样例',
    templateLabel: '页码 / Bates 模板',
    templateHint: '支持占位符：{n} 页码、{n4} 四位补零 Bates 编号、{total} 总页数、{roman} 罗马数字',
    positionLabel: '放置位置',
    fontLabel: '标准 PDF 字体',
    fontSizeLabel: '字号 (pt)',
    marginLabel: '页边距 (pt)',
    startPageLabel: '起始加印页（跳过封面填 2）',
    startNumLabel: '起始编号数值',
    colorLabel: '文字颜色',
    opacityLabel: '不透明度',
    headerRuleLabel: '在页码旁绘制细分隔横线',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: '法律 Bates 码',
    presetRoman: '罗马数字 (i, ii)',
    downloadBtn: '生成并下载带页码 PDF',
    processing: '正在写入页码…',
    posTopLeft: '页眉左侧',
    posTopCenter: '页眉居中',
    posTopRight: '页眉右侧',
    posBottomLeft: '页脚左侧',
    posBottomCenter: '页脚居中',
    posBottomRight: '页脚右侧',
    previewNote: '此为版面位置示意图；导出时自动适配每一页的真实 PDF 尺寸与方向。',
  },
  ja: {
    eyebrowUpload: 'ローカル PDF 入力',
    titleUpload: 'PDF にページ番号・Bates 番号をローカル一括印字',
    eyebrowConfig: '番号・レイアウト設定',
    titleConfig: 'テンプレート・配置・フォント・開始ページ',
    eyebrowPreview: '配置プレビュー',
    titlePreview: 'ページ位置シミュレーション',
    dropTitle: '.pdf ファイルをここにドロップ',
    dropSub: 'pdf-lib によりブラウザ内で完全ローカル処理 — 機密 PDF も外部送信ゼロ',
    choosePdf: 'PDF ファイルを選択',
    loadDemoPdf: '4ページデモ PDF を作成',
    loadError: 'PDF を読み込めませんでした。暗号化されていない有効な PDF かご確認ください。',
    statFile: '読込ファイル',
    statPages: '総ページ数',
    statStamped: '印字対象ページ',
    statSample: '最初の印字例',
    templateLabel: 'スタンプ書式テンプレート',
    templateHint: '変数: {n} 連番, {n4} 4桁Bates番号, {total} 総数, {roman} ローマ数字',
    positionLabel: '配置位置',
    fontLabel: '標準 PDF フォント',
    fontSizeLabel: '文字サイズ (pt)',
    marginLabel: '余白 (pt)',
    startPageLabel: '印字開始ページ（表紙除外=2）',
    startNumLabel: '開始番号',
    colorLabel: '文字色',
    opacityLabel: '不透明度',
    headerRuleLabel: 'スタンプ近くに細い罫線を引く',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: 'Bates 番号',
    presetRoman: 'ローマ数字',
    downloadBtn: '番号入り PDF を保存',
    processing: '印字処理中…',
    posTopLeft: '左上',
    posTopCenter: '上中央',
    posTopRight: '右上',
    posBottomLeft: '左下',
    posBottomCenter: '下中央',
    posBottomRight: '右下',
    previewNote: '配置の視覚プレビューです。書き出し時は各ページの実際の寸法に自動対応します。',
  },
}

function toRoman(num: number): string {
  if (num <= 0 || num > 3999) return String(num)
  const pairs: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let n = num
  let out = ''
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym
      n -= val
    }
  }
  return out
}

function formatStampText(template: string, n: number, total: number): string {
  return template
    .replaceAll('{n4}', String(n).padStart(4, '0'))
    .replaceAll('{n6}', String(n).padStart(6, '0'))
    .replaceAll('{roman}', toRoman(n))
    .replaceAll('{ROMAN}', toRoman(n).toUpperCase())
    .replaceAll('{n}', String(n))
    .replaceAll('{total}', String(total))
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0
  return [r / 255, g / 255, b / 255]
}

export function PdfPageNumbererTool() {
  const t = useLocalizedCopy(COPY)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [fileName, setFileName] = useState('')
  const [pageCount, setPageCount] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [template, setTemplate] = useState('Page {n} of {total}')
  const [position, setPosition] = useState<StampPosition>('bottom-right')
  const [fontChoice, setFontChoice] = useState<FontChoice>('Helvetica')
  const [fontSize, setFontSize] = useState(10)
  const [margin, setMargin] = useState(28)
  const [startPage, setStartPage] = useState(1)
  const [startNum, setStartNum] = useState(1)
  const [colorHex, setColorHex] = useState('#334155')
  const [opacity, setOpacity] = useState(0.85)
  const [drawRule, setDrawRule] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadBytes = useCallback(
    async (bytes: Uint8Array, name: string) => {
      setError('')
      try {
        const doc = await PDFDocument.load(bytes)
        setPdfBytes(bytes)
        setFileName(name)
        setPageCount(doc.getPageCount())
      } catch {
        setError(t.loadError)
      }
    },
    [t.loadError],
  )

  const generateSamplePdf = useCallback(async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    for (let i = 1; i <= 4; i++) {
      const page = doc.addPage([595.28, 841.89]) // A4
      page.drawText(`Sample Document — Section ${i}`, {
        x: 64,
        y: 740,
        size: 18,
        font,
        color: rgb(0.12, 0.14, 0.18),
      })
      page.drawText('Generated locally in PaneTool to preview page numbers and Bates stamps.', {
        x: 64,
        y: 710,
        size: 11,
        font,
        color: rgb(0.42, 0.45, 0.5),
      })
    }
    const bytes = await doc.save()
    await loadBytes(bytes, 'sample-4-pages.pdf')
  }, [loadBytes])

  const stampedPagesCount = useMemo(
    () => Math.max(0, pageCount - Math.max(1, startPage) + 1),
    [pageCount, startPage],
  )

  const previewSample = useMemo(
    () => formatStampText(template, startNum, Math.max(1, stampedPagesCount || 4)),
    [template, startNum, stampedPagesCount],
  )

  const stampAndDownload = async () => {
    if (!pdfBytes) return
    setBusy(true)
    setError('')
    try {
      const doc = await PDFDocument.load(pdfBytes)
      const stdFont =
        fontChoice === 'TimesRoman'
          ? StandardFonts.TimesRoman
          : fontChoice === 'Courier'
            ? StandardFonts.Courier
            : StandardFonts.Helvetica
      const font = await doc.embedFont(stdFont)
      const [r, g, b] = hexToRgbTuple(colorHex)
      const pages = doc.getPages()
      const firstIdx = Math.max(0, startPage - 1)
      const totalNumbered = Math.max(1, pages.length - firstIdx)

      for (let i = firstIdx; i < pages.length; i++) {
        const page = pages[i]
        const { width, height } = page.getSize()
        const num = startNum + (i - firstIdx)
        const text = formatStampText(template, num, totalNumbered)
        const textWidth = font.widthOfTextAtSize(text, fontSize)

        const isTop = position.startsWith('top')
        const y = isTop ? height - margin - fontSize : margin
        let x = margin
        if (position.endsWith('center')) x = (width - textWidth) / 2
        else if (position.endsWith('right')) x = width - margin - textWidth

        page.drawText(text, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(r, g, b),
          opacity,
        })

        if (drawRule) {
          const ruleY = isTop ? y - 6 : y + fontSize + 5
          page.drawLine({
            start: { x: margin, y: ruleY },
            end: { x: width - margin, y: ruleY },
            thickness: 0.6,
            color: rgb(r, g, b),
            opacity: opacity * 0.45,
          })
        }
      }

      const outBytes = await doc.save()
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      a.href = url
      a.download = `${base}-numbered.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      setError(t.loadError)
    } finally {
      setBusy(false)
    }
  }

  const alignPosClass: Record<StampPosition, string> = {
    'top-left': 'top-4 left-4 text-left',
    'top-center': 'top-4 left-1/2 -translate-x-1/2 text-center',
    'top-right': 'top-4 right-4 text-right',
    'bottom-left': 'bottom-4 left-4 text-left',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 text-center',
    'bottom-right': 'bottom-4 right-4 text-right',
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={t.eyebrowUpload}
        title={t.titleUpload}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={() => void generateSamplePdf()}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.loadDemoPdf}</span>
          </ToolButton>
        }
      >
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f) void f.arrayBuffer().then((ab) => loadBytes(new Uint8Array(ab), f.name))
          }}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
        >
          <Upload className="h-6 w-6 text-[var(--pt-accent)]" />
          <div className="text-sm font-semibold text-[var(--pt-ink)]">{t.dropTitle}</div>
          <div className="text-xs text-[var(--pt-ink-muted)]">{t.dropSub}</div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void f.arrayBuffer().then((ab) => loadBytes(new Uint8Array(ab), f.name))
            }}
          />
          <ToolButton
            variant="primary"
            size="sm"
            className="mt-1"
            onClick={() => fileInputRef.current?.click()}
          >
            {t.choosePdf}
          </ToolButton>
          {error && <p className="mt-1 text-xs text-[var(--pt-danger)]">{error}</p>}
        </div>
      </ToolPanel>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statFile} value={fileName || '—'} />
        <StatTile label={t.statPages} value={pageCount || '—'} />
        <StatTile label={t.statStamped} value={pageCount ? stampedPagesCount : '—'} />
        <StatTile label={t.statSample} value={previewSample} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={t.eyebrowConfig}
          title={t.titleConfig}
          actions={
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => void stampAndDownload()}
              disabled={!pdfBytes || busy}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{busy ? t.processing : t.downloadBtn}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setTemplate('Page {n} of {total}')}
              >
                {t.presetPageOf}
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => setTemplate('{n} / {total}')}>
                {t.presetSlash}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setTemplate('CONFIDENTIAL-{n4}')}
              >
                {t.presetBates}
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => setTemplate('- {roman} -')}>
                {t.presetRoman}
              </ToolButton>
            </div>

            <ToolField label={t.templateLabel} hint={t.templateHint}>
              <ToolInput
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.positionLabel}>
                <ToolSelect
                  value={position}
                  onChange={(e) => setPosition(e.target.value as StampPosition)}
                >
                  <option value="top-left">{t.posTopLeft}</option>
                  <option value="top-center">{t.posTopCenter}</option>
                  <option value="top-right">{t.posTopRight}</option>
                  <option value="bottom-left">{t.posBottomLeft}</option>
                  <option value="bottom-center">{t.posBottomCenter}</option>
                  <option value="bottom-right">{t.posBottomRight}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={t.fontLabel}>
                <ToolSelect
                  value={fontChoice}
                  onChange={(e) => setFontChoice(e.target.value as FontChoice)}
                >
                  <option value="Helvetica">Helvetica (Sans-Serif)</option>
                  <option value="TimesRoman">Times Roman (Serif)</option>
                  <option value="Courier">Courier (Monospace / Bates)</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <ToolField label={t.fontSizeLabel}>
                <ToolInput
                  type="number"
                  min={6}
                  max={36}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value) || 10)}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={t.marginLabel}>
                <ToolInput
                  type="number"
                  min={10}
                  max={100}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value) || 28)}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={t.startPageLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={Math.max(1, pageCount || 999)}
                  value={startPage}
                  onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={t.startNumLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={startNum}
                  onChange={(e) => setStartNum(Math.max(0, Number(e.target.value) || 0))}
                  className="pt-mono"
                />
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.colorLabel}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                  />
                  <ToolInput
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="pt-mono flex-1 text-xs"
                  />
                </div>
              </ToolField>

              <ToolField label={`${t.opacityLabel}: ${Math.round(opacity * 100)}%`}>
                <ToolInput
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                />
              </ToolField>
            </div>

            <ToolToggle checked={drawRule} onChange={setDrawRule} label={t.headerRuleLabel} />
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={t.eyebrowPreview}
          title={t.titlePreview}
          actions={
            <ToolBadge tone="neutral">
              <Stamp className="h-3 w-3" />
              <span>{position}</span>
            </ToolBadge>
          }
        >
          <div className="flex flex-col items-center gap-3">
            <div className="relative aspect-[1/1.414] w-56 rounded-lg border border-[var(--pt-border-strong)] bg-white p-6 shadow-md">
              {/* Mock page lines */}
              <div className="mt-6 space-y-2.5 opacity-25">
                <div className="h-2.5 w-3/4 rounded bg-slate-800" />
                <div className="h-2 w-full rounded bg-slate-500" />
                <div className="h-2 w-11/12 rounded bg-slate-500" />
                <div className="h-2 w-5/6 rounded bg-slate-500" />
                <div className="h-2 w-full rounded bg-slate-500" />
                <div className="mt-4 h-2 w-2/3 rounded bg-slate-500" />
                <div className="h-2 w-full rounded bg-slate-500" />
                <div className="h-2 w-4/5 rounded bg-slate-500" />
              </div>

              {drawRule && (
                <div
                  className={`absolute left-4 right-4 h-px ${
                    position.startsWith('top') ? 'top-9' : 'bottom-9'
                  }`}
                  style={{ backgroundColor: colorHex, opacity: opacity * 0.5 }}
                />
              )}

              <div
                className={`absolute whitespace-nowrap font-medium ${alignPosClass[position]}`}
                style={{
                  color: colorHex,
                  opacity,
                  fontSize: `${Math.max(8, Math.min(14, fontSize))}px`,
                  fontFamily:
                    fontChoice === 'Courier'
                      ? 'ui-monospace, monospace'
                      : fontChoice === 'TimesRoman'
                        ? 'Georgia, serif'
                        : 'sans-serif',
                }}
              >
                {previewSample}
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-center text-[11px] text-[var(--pt-ink-muted)]">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>{t.previewNote}</span>
            </p>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
