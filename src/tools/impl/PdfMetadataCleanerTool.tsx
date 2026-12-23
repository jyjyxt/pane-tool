import {
  AlertTriangle,
  Download,
  Eraser,
  FileCheck2,
  FileText,
  Info,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface PdfMetaFields {
  title: string
  author: string
  subject: string
  keywords: string
  creator: string
  producer: string
  creationDate: string
  modificationDate: string
}

interface PageDimSummary {
  label: string
  widthPt: number
  heightPt: number
  count: number
}

interface PdfInspection {
  fileName: string
  fileSize: number
  pageCount: number
  isEncrypted: boolean
  pdfHeaderVersion: string
  hasXmpMetadata: boolean
  formFieldCount: number
  embeddedFileHint: boolean
  pageDims: PageDimSummary[]
  initialMeta: PdfMetaFields
}

const EMPTY_META: PdfMetaFields = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: '',
  producer: '',
  creationDate: '',
  modificationDate: '',
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function toDatetimeLocal(date: Date | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function detectPdfHeaderVersion(bytes: Uint8Array): string {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 32))
  const m = head.match(/%PDF-(\d+\.\d+)/)
  return m ? `PDF ${m[1]}` : 'PDF 1.x'
}

function detectRawMarkers(bytes: Uint8Array): { hasXmp: boolean; hasEmbedded: boolean } {
  // Scan bounded text representation without decoding huge binary streams as UTF-8
  const sampleLimit = Math.min(bytes.length, 4 * 1024 * 1024)
  const text = new TextDecoder('latin1').decode(bytes.subarray(0, sampleLimit))
  return {
    hasXmp: text.includes('<x:xmpmeta') || text.includes('/Metadata'),
    hasEmbedded: text.includes('/EmbeddedFiles') || text.includes('/Filespec'),
  }
}

function classifyPageSize(w: number, h: number): string {
  const minD = Math.min(w, h)
  const maxD = Math.max(w, h)
  const orient = w > h ? 'Landscape' : 'Portrait'
  const near = (a: number, b: number) => Math.abs(a - b) <= 6
  if (near(minD, 595) && near(maxD, 842)) return `A4 ${orient}`
  if (near(minD, 612) && near(maxD, 792)) return `US Letter ${orient}`
  if (near(minD, 612) && near(maxD, 1008)) return `US Legal ${orient}`
  if (near(minD, 420) && near(maxD, 595)) return `A5 ${orient}`
  if (near(minD, 842) && near(maxD, 1191)) return `A3 ${orient}`
  return `${Math.round(w)}×${Math.round(h)} pt`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

const COPY: Record<
  LocaleId,
  {
    uploadEyebrow: string
    uploadTitle: string
    dropTitle: string
    dropSub: string
    pickBtn: string
    demoBtn: string
    loading: string
    errLoad: string
    errSave: string
    errEncryptedExport: string
    statPages: string
    statSize: string
    statVersion: string
    statRisks: string
    auditEyebrow: string
    auditTitle: string
    riskClean: string
    riskFound: (n: number) => string
    xmpDetected: string
    xmpClear: string
    formsLabel: (n: number) => string
    embeddedDetected: string
    embeddedNone: string
    pageDimsLabel: string
    editorEyebrow: string
    editorTitle: string
    scrubAllBtn: string
    resetBtn: string
    stripXmpToggle: string
    stripXmpHint: string
    exportCleanBtn: string
    exportingBtn: string
    copyJsonBtn: string
    savedMsg: (name: string, size: string) => string
    fields: {
      title: string
      author: string
      subject: string
      keywords: string
      creator: string
      producer: string
      creationDate: string
      modificationDate: string
    }
    placeholders: {
      title: string
      author: string
      subject: string
      keywords: string
      creator: string
      producer: string
    }
    privacyFlagsTitle: string
    noLeakHint: string
    leakedFields: (list: string) => string
  }
> = {
  en: {
    uploadEyebrow: 'PDF Source · 100% Local',
    uploadTitle: 'Load PDF to Inspect & Clean Metadata',
    dropTitle: 'Drop any PDF file here or click to browse',
    dropSub: 'Inspect hidden Author, Creator software, timestamps, XMP packets, and page dimensions — zero server uploads.',
    pickBtn: 'Select PDF File',
    demoBtn: 'Load Sample PDF with Hidden Metadata',
    loading: 'Inspecting PDF structure...',
    errLoad: 'Could not parse this PDF. It may be corrupted or password-locked.',
    errSave: 'Failed to rebuild the PDF. Please try another file.',
    errEncryptedExport:
      'This PDF is encrypted. Encrypted PDFs cannot be modified or re-saved without decrypting them first.',
    statPages: 'Pages',
    statSize: 'File Size',
    statVersion: 'Format',
    statRisks: 'Populated Fields',
    auditEyebrow: 'Privacy & Structure Audit',
    auditTitle: 'Document Fingerprint Summary',
    riskClean: 'Clean — No identifying fields',
    riskFound: (n) => `${n} metadata field(s) populated`,
    xmpDetected: 'XMP / Metadata stream detected',
    xmpClear: 'No XMP packet detected',
    formsLabel: (n) => (n > 0 ? `${n} interactive form field(s)` : 'No interactive AcroForm fields'),
    embeddedDetected: 'Embedded file / Filespec marker found',
    embeddedNone: 'No embedded file attachments detected',
    pageDimsLabel: 'Page Geometry Breakdown',
    editorEyebrow: 'Metadata Editor & Scrubber',
    editorTitle: 'Edit Properties or Scrub Everything',
    scrubAllBtn: 'Scrub All Metadata',
    resetBtn: 'Restore Original',
    stripXmpToggle: 'Also remove embedded XMP /Metadata XML stream on export',
    stripXmpHint: 'Recommended for maximum privacy — strips Adobe/Word XML history blocks.',
    exportCleanBtn: 'Download Cleaned PDF',
    exportingBtn: 'Rebuilding PDF...',
    copyJsonBtn: 'Copy JSON Report',
    savedMsg: (name, size) => `Saved ${name} (${size}) locally.`,
    fields: {
      title: 'Title',
      author: 'Author',
      subject: 'Subject',
      keywords: 'Keywords (comma-separated)',
      creator: 'Creator Application',
      producer: 'PDF Producer Library',
      creationDate: 'Creation Date',
      modificationDate: 'Modification Date',
    },
    placeholders: {
      title: 'Document title (leave blank to clear)',
      author: 'Person or organization name',
      subject: 'Short document description',
      keywords: 'invoice, draft, internal',
      creator: 'e.g. Microsoft Word, Figma, Acrobat',
      producer: 'e.g. macOS Quartz PDFContext',
    },
    privacyFlagsTitle: 'Privacy Notice',
    noLeakHint: 'All standard Info dictionary fields are currently empty.',
    leakedFields: (list) => `Currently exposed fields: ${list}`,
  },
  'zh-CN': {
    uploadEyebrow: 'PDF 源文件 · 纯本地解析',
    uploadTitle: '载入 PDF 检查并清理隐藏元数据',
    dropTitle: '拖拽任意 PDF 到此处，或点击选择文件',
    dropSub: '本地深度查看隐藏的作者、导出软件、创建/修改时间、XMP xml 数据包与页面尺寸，文件全程不上传服务器。',
    pickBtn: '选择 PDF 文件',
    demoBtn: '加载含隐藏信息的示例 PDF',
    loading: '正在解析 PDF 内部结构...',
    errLoad: '无法解析该 PDF，可能文件已损坏或受密码加密保护。',
    errSave: '重新封装 PDF 失败，请更换文件重试。',
    errEncryptedExport: '该 PDF 已加密。加密文档无法直接修改或重新保存，请先解密后再清理元数据。',
    statPages: '总页数',
    statSize: '文件体积',
    statVersion: '文档版本',
    statRisks: '已填充字段',
    auditEyebrow: '隐私与结构体检',
    auditTitle: '文档指纹与隐藏数据报告',
    riskClean: '干净 — 无敏感身份字段',
    riskFound: (n) => `检测到 ${n} 项已填充元数据`,
    xmpDetected: '检测到 XMP /Metadata XML 流',
    xmpClear: '未检测到 XMP 数据包',
    formsLabel: (n) => (n > 0 ? `含 ${n} 个交互表单字段 (AcroForm)` : '不含交互表单字段'),
    embeddedDetected: '检测到内嵌附件 (/EmbeddedFiles) 标记',
    embeddedNone: '未检测到内嵌附件',
    pageDimsLabel: '页面规格分布',
    editorEyebrow: '元数据编辑与一键脱敏',
    editorTitle: '逐项编辑或一键清空所有身份痕迹',
    scrubAllBtn: '一键清空全部元数据',
    resetBtn: '还原原始信息',
    stripXmpToggle: '导出时同步剥离内嵌 XMP /Metadata XML 流',
    stripXmpHint: '强烈建议开启，可清除 Word / Acrobat / Illustrator 写入的 XML 编辑历史。',
    exportCleanBtn: '导出清理后的 PDF',
    exportingBtn: '正在重构 PDF...',
    copyJsonBtn: '复制 JSON 体检报告',
    savedMsg: (name, size) => `已在本地导出 ${name}（${size}）。`,
    fields: {
      title: '文档标题 (Title)',
      author: '作者 (Author)',
      subject: '主题摘要 (Subject)',
      keywords: '关键词 (Keywords，逗号分隔)',
      creator: '创建软件 (Creator)',
      producer: 'PDF 生成引擎 (Producer)',
      creationDate: '创建时间 (CreationDate)',
      modificationDate: '修改时间 (ModDate)',
    },
    placeholders: {
      title: '文档标题（留空即清除）',
      author: '作者姓名或机构',
      subject: '文档主题说明',
      keywords: '合同, 内部, 终稿',
      creator: '例如 Microsoft Word、WPS、Figma',
      producer: '例如 macOS Quartz PDFContext',
    },
    privacyFlagsTitle: '隐私泄露提示',
    noLeakHint: '当前所有标准 Info 字典字段均已清空。',
    leakedFields: (list) => `当前暴露字段：${list}`,
  },
  ja: {
    uploadEyebrow: 'PDF ソース · 完全ローカル',
    uploadTitle: 'PDF メタデータの検査とプライバシー削除',
    dropTitle: 'PDF ファイルをドラッグ＆ドロップ、またはクリックして選択',
    dropSub: '作成者・使用ソフト・作成日時・XMP XML・ページ寸法をブラウザ内だけで解析。外部送信は一切ありません。',
    pickBtn: 'PDF ファイルを選択',
    demoBtn: 'メタデータ入りサンプル PDF を読み込む',
    loading: 'PDF 構造を解析中...',
    errLoad: 'PDF を読み込めませんでした。破損しているかパスワード保護されている可能性があります。',
    errSave: 'PDF の再構築に失敗しました。別のファイルをお試しください。',
    errEncryptedExport:
      'この PDF は暗号化されています。暗号化された PDF は復号するまで変更・再保存できません。',
    statPages: 'ページ数',
    statSize: 'ファイルサイズ',
    statVersion: '形式',
    statRisks: '検出フィールド',
    auditEyebrow: 'プライバシー＆構造診断',
    auditTitle: 'ドキュメント指紋サマリー',
    riskClean: 'クリーン — 識別情報なし',
    riskFound: (n) => `${n} 件のメタデータ項目が設定済み`,
    xmpDetected: 'XMP /Metadata ストリームを検出',
    xmpClear: 'XMP パケットは未検出',
    formsLabel: (n) => (n > 0 ? `${n} 個のフォーム項目 (AcroForm)` : 'フォーム項目なし'),
    embeddedDetected: '埋め込みファイル (/EmbeddedFiles) を検出',
    embeddedNone: '埋め込み添付ファイルなし',
    pageDimsLabel: 'ページ寸法の内訳',
    editorEyebrow: 'メタデータ編集＆一括消去',
    editorTitle: 'プロパティを編集または完全匿名化',
    scrubAllBtn: '全メタデータを一括消去',
    resetBtn: '元の値に戻す',
    stripXmpToggle: '書き出し時に埋め込み XMP /Metadata XML も削除する',
    stripXmpHint: 'Word や Acrobat が残す XML 履歴を消すためオンを推奨します。',
    exportCleanBtn: 'クリーン済み PDF を保存',
    exportingBtn: 'PDF を再構築中...',
    copyJsonBtn: 'JSON レポートをコピー',
    savedMsg: (name, size) => `${name} (${size}) をローカル保存しました。`,
    fields: {
      title: 'タイトル (Title)',
      author: '作成者 (Author)',
      subject: 'サブタイトル (Subject)',
      keywords: 'キーワード (カンマ区切り)',
      creator: '作成アプリ (Creator)',
      producer: 'PDF 変換エンジン (Producer)',
      creationDate: '作成日時 (CreationDate)',
      modificationDate: '更新日時 (ModDate)',
    },
    placeholders: {
      title: '文書タイトル（空欄で削除）',
      author: '氏名または組織名',
      subject: '文書の概要',
      keywords: '請求書, 社外秘, ドラフト',
      creator: '例: Microsoft Word, Figma',
      producer: '例: macOS Quartz PDFContext',
    },
    privacyFlagsTitle: 'プライバシー診断',
    noLeakHint: '現在、標準 Info 辞書のメタデータはすべて空です。',
    leakedFields: (list) => `現在含まれている項目: ${list}`,
  },
}

export function PdfMetadataCleanerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [inspection, setInspection] = useState<PdfInspection | null>(null)
  const [meta, setMeta] = useState<PdfMetaFields>(EMPTY_META)
  const [stripXmp, setStripXmp] = useState(true)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const loadPdfBytes = async (bytes: Uint8Array, name: string) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      })

      const pages = doc.getPages()
      const dimMap = new Map<string, PageDimSummary>()
      for (const pg of pages) {
        const { width, height } = pg.getSize()
        const label = classifyPageSize(width, height)
        const existing = dimMap.get(label)
        if (existing) {
          existing.count += 1
        } else {
          dimMap.set(label, {
            label,
            widthPt: Math.round(width),
            heightPt: Math.round(height),
            count: 1,
          })
        }
      }

      let formFieldCount = 0
      try {
        formFieldCount = doc.getForm().getFields().length
      } catch {
        formFieldCount = 0
      }

      const rawMarkers = detectRawMarkers(bytes)
      const initialMeta: PdfMetaFields = {
        title: doc.getTitle() ?? '',
        author: doc.getAuthor() ?? '',
        subject: doc.getSubject() ?? '',
        keywords: doc.getKeywords() ?? '',
        creator: doc.getCreator() ?? '',
        producer: doc.getProducer() ?? '',
        creationDate: toDatetimeLocal(doc.getCreationDate()),
        modificationDate: toDatetimeLocal(doc.getModificationDate()),
      }

      setPdfBytes(bytes)
      setInspection({
        fileName: name,
        fileSize: bytes.byteLength,
        pageCount: pages.length,
        isEncrypted: doc.isEncrypted,
        pdfHeaderVersion: detectPdfHeaderVersion(bytes),
        hasXmpMetadata: rawMarkers.hasXmp,
        formFieldCount,
        embeddedFileHint: rawMarkers.hasEmbedded,
        pageDims: Array.from(dimMap.values()),
        initialMeta,
      })
      setMeta(initialMeta)
    } catch {
      setErrorMsg(copy.errLoad)
    } finally {
      setBusy(false)
    }
  }

  const handleFilePick = async (file: File) => {
    const ab = await file.arrayBuffer()
    await loadPdfBytes(new Uint8Array(ab), file.name)
  }

  const loadSamplePdf = async () => {
    setBusy(true)
    setErrorMsg(null)
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
      const doc = await PDFDocument.create()
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const bold = await doc.embedFont(StandardFonts.HelveticaBold)

      const page1 = doc.addPage([595.28, 841.89])
      page1.drawText('Q4 Confidential Budget Draft', {
        x: 54,
        y: 760,
        size: 22,
        font: bold,
        color: rgb(0.1, 0.12, 0.18),
      })
      page1.drawText(
        'Sample PDF generated locally with hidden Author, Creator, Producer, and timestamp fields.',
        {
          x: 54,
          y: 726,
          size: 11,
          font,
          color: rgb(0.32, 0.35, 0.42),
        },
      )
      page1.drawText(
        'Use "Scrub All Metadata" and export to verify all identifying fields are removed.',
        {
          x: 54,
          y: 706,
          size: 11,
          font,
          color: rgb(0.32, 0.35, 0.42),
        },
      )

      const page2 = doc.addPage([841.89, 595.28])
      page2.drawText('Appendix — Landscape Sheet (A4)', {
        x: 54,
        y: 520,
        size: 18,
        font: bold,
        color: rgb(0.1, 0.12, 0.18),
      })

      doc.setTitle('Q4 Confidential Budget Draft - Internal Only')
      doc.setAuthor('Alex Rivera (alex.rivera@corp-internal.example)')
      doc.setSubject('FY2026 Compensation & Vendor Pricing Breakdown')
      doc.setKeywords(['confidential', 'budget', 'internal-draft', 'salary'])
      doc.setCreator('Microsoft Word 16.88 on macOS 15.2 (MacBookPro-Alex)')
      doc.setProducer('Adobe Acrobat Pro DC 24.3.20112')
      doc.setCreationDate(new Date('2026-02-14T09:30:00Z'))
      doc.setModificationDate(new Date('2026-03-08T18:45:00Z'))

      const bytes = await doc.save({ useObjectStreams: false })
      await loadPdfBytes(bytes, 'sample-confidential-draft.pdf')
    } catch {
      setErrorMsg(copy.errLoad)
      setBusy(false)
    }
  }

  const populatedList = useMemo(() => {
    const entries: Array<[keyof PdfMetaFields, string]> = [
      ['title', copy.fields.title],
      ['author', copy.fields.author],
      ['subject', copy.fields.subject],
      ['keywords', copy.fields.keywords],
      ['creator', copy.fields.creator],
      ['producer', copy.fields.producer],
      ['creationDate', copy.fields.creationDate],
      ['modificationDate', copy.fields.modificationDate],
    ]
    return entries.filter(([k]) => meta[k].trim().length > 0).map(([, label]) => label)
  }, [meta, copy.fields])

  const jsonReport = useMemo(() => {
    if (!inspection) return ''
    return JSON.stringify(
      {
        fileName: inspection.fileName,
        fileSizeBytes: inspection.fileSize,
        pdfVersion: inspection.pdfHeaderVersion,
        pageCount: inspection.pageCount,
        isEncrypted: inspection.isEncrypted,
        hasXmpMetadata: inspection.hasXmpMetadata,
        formFieldCount: inspection.formFieldCount,
        embeddedFileHint: inspection.embeddedFileHint,
        pageGeometry: inspection.pageDims,
        metadata: meta,
      },
      null,
      2,
    )
  }, [inspection, meta])

  const handleScrubAll = () => {
    setMeta(EMPTY_META)
    setStatusMsg(null)
  }

  const handleReset = () => {
    if (inspection) setMeta(inspection.initialMeta)
    setStatusMsg(null)
  }

  const handleExport = async () => {
    if (!pdfBytes || !inspection) return
    if (inspection.isEncrypted) {
      setErrorMsg(copy.errEncryptedExport)
      setStatusMsg(null)
      return
    }
    setExporting(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFStream } = await import('pdf-lib')
      const doc = await PDFDocument.load(pdfBytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      })
      if (doc.isEncrypted) {
        setErrorMsg(copy.errEncryptedExport)
        return
      }

      doc.setTitle(meta.title.trim())
      doc.setAuthor(meta.author.trim())
      doc.setSubject(meta.subject.trim())
      const kwList = meta.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
      doc.setKeywords(kwList)
      doc.setCreator(meta.creator.trim())
      doc.setProducer(meta.producer.trim())

      if (meta.creationDate.trim()) {
        const d = new Date(meta.creationDate)
        if (!Number.isNaN(d.getTime())) doc.setCreationDate(d)
      } else {
        // Clear CreationDate from Info dict directly
        const infoDict = doc.context.lookup(doc.context.trailerInfo.Info)
        if (infoDict && 'delete' in infoDict && typeof infoDict.delete === 'function') {
          infoDict.delete(PDFName.of('CreationDate'))
        }
      }

      if (meta.modificationDate.trim()) {
        const d = new Date(meta.modificationDate)
        if (!Number.isNaN(d.getTime())) doc.setModificationDate(d)
      } else {
        const infoDict = doc.context.lookup(doc.context.trailerInfo.Info)
        if (infoDict && 'delete' in infoDict && typeof infoDict.delete === 'function') {
          infoDict.delete(PDFName.of('ModDate'))
        }
      }

      // If every Info field is blank, remove empty string entries cleanly
      const infoDict = doc.context.lookup(doc.context.trailerInfo.Info)
      if (infoDict && 'delete' in infoDict && typeof infoDict.delete === 'function') {
        const mapKeys: Array<[keyof PdfMetaFields, string]> = [
          ['title', 'Title'],
          ['author', 'Author'],
          ['subject', 'Subject'],
          ['keywords', 'Keywords'],
          ['creator', 'Creator'],
          ['producer', 'Producer'],
        ]
        for (const [fieldKey, pdfKey] of mapKeys) {
          if (!meta[fieldKey].trim()) {
            infoDict.delete(PDFName.of(pdfKey))
          }
        }
      }

      if (stripXmp) {
        const metadataKey = PDFName.of('Metadata')
        const typeKey = PDFName.of('Type')
        const refsToDelete = new Set<ReturnType<typeof PDFRef.of>>()
        const visited = new Set<unknown>()

        const stripInlineMetadata = (node: unknown) => {
          if (!node || visited.has(node)) return
          visited.add(node)
          if (node instanceof PDFDict) {
            const metaVal = node.get(metadataKey)
            if (metaVal instanceof PDFRef) refsToDelete.add(metaVal)
            if (metaVal !== undefined) node.delete(metadataKey)
            for (const [, val] of node.entries()) {
              if (val instanceof PDFDict || val instanceof PDFArray) {
                stripInlineMetadata(val)
              }
            }
          } else if (node instanceof PDFArray) {
            for (let i = 0; i < node.size(); i++) {
              const item = node.get(i)
              if (item instanceof PDFDict || item instanceof PDFArray) {
                stripInlineMetadata(item)
              }
            }
          }
        }

        stripInlineMetadata(doc.catalog)

        for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
          if (obj instanceof PDFDict) {
            stripInlineMetadata(obj)
          } else if (obj instanceof PDFArray) {
            stripInlineMetadata(obj)
          } else if (obj instanceof PDFStream) {
            if (obj.dict.get(typeKey) === metadataKey) {
              refsToDelete.add(ref)
            } else {
              stripInlineMetadata(obj.dict)
            }
          }
        }

        for (const ref of refsToDelete) {
          doc.context.delete(ref)
        }
      }

      const outBytes = await doc.save({ updateFieldAppearances: false })
      const base = inspection.fileName.replace(/\.pdf$/i, '')
      const outName = `${base}-cleaned.pdf`
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      downloadBlob(blob, outName)
      setStatusMsg(copy.savedMsg(outName, formatBytes(outBytes.byteLength)))
    } catch {
      setErrorMsg(copy.errSave)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow={copy.uploadEyebrow} title={copy.uploadTitle}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleFilePick(file)
            e.target.value = ''
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            const file = e.dataTransfer.files?.[0]
            if (file) void handleFilePick(file)
          }}
          className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors"
          style={{
            borderColor: dragOver ? 'var(--pt-accent)' : 'var(--pt-border)',
            background: dragOver ? 'var(--pt-surface-elevated)' : 'var(--pt-surface-alt)',
          }}
        >
          <FileText className="h-9 w-9 text-[var(--pt-accent)]" />
          <div>
            <div className="text-sm font-semibold text-[var(--pt-ink)]">{copy.dropTitle}</div>
            <p className="mt-1 max-w-xl text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton onClick={() => fileInputRef.current?.click()} disabled={busy}>
              <Upload className="h-3.5 w-3.5" />
              <span>{busy ? copy.loading : copy.pickBtn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={() => void loadSamplePdf()} disabled={busy}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.demoBtn}</span>
            </ToolButton>
          </div>
          {errorMsg && (
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[var(--pt-danger)]">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </ToolPanel>

      {inspection && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statPages} value={inspection.pageCount} sub={inspection.fileName} />
            <StatTile label={copy.statSize} value={formatBytes(inspection.fileSize)} />
            <StatTile
              label={copy.statVersion}
              value={inspection.pdfHeaderVersion}
              sub={inspection.isEncrypted ? 'Encrypted' : 'Unencrypted'}
            />
            <StatTile
              label={copy.statRisks}
              value={`${populatedList.length} / 8`}
              sub={populatedList.length === 0 ? copy.riskClean : copy.riskFound(populatedList.length)}
            />
          </div>

          <ToolPanel
            eyebrow={copy.auditEyebrow}
            title={copy.auditTitle}
            actions={<CopyButton value={jsonReport} label={copy.copyJsonBtn} />}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <ToolBadge tone={populatedList.length === 0 ? 'success' : 'accent'}>
                  {populatedList.length === 0 ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  <span>
                    {populatedList.length === 0
                      ? copy.riskClean
                      : copy.riskFound(populatedList.length)}
                  </span>
                </ToolBadge>
                <ToolBadge tone={inspection.hasXmpMetadata ? 'accent2' : 'neutral'}>
                  <Info className="h-3 w-3" />
                  <span>{inspection.hasXmpMetadata ? copy.xmpDetected : copy.xmpClear}</span>
                </ToolBadge>
                <ToolBadge tone="neutral">{copy.formsLabel(inspection.formFieldCount)}</ToolBadge>
                <ToolBadge tone={inspection.embeddedFileHint ? 'danger' : 'neutral'}>
                  {inspection.embeddedFileHint ? copy.embeddedDetected : copy.embeddedNone}
                </ToolBadge>
              </div>

              <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs">
                <div className="font-semibold text-[var(--pt-ink)]">{copy.privacyFlagsTitle}</div>
                <p className="mt-0.5 text-[var(--pt-ink-soft)]">
                  {populatedList.length === 0
                    ? copy.noLeakHint
                    : copy.leakedFields(populatedList.join(', '))}
                </p>
              </div>

              {inspection.pageDims.length > 0 && (
                <div>
                  <div className="pt-label mb-1.5">{copy.pageDimsLabel}</div>
                  <div className="flex flex-wrap gap-2">
                    {inspection.pageDims.map((d) => (
                      <span
                        key={d.label}
                        className="rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs text-[var(--pt-ink)]"
                      >
                        {d.label} · {d.widthPt}×{d.heightPt} pt × {d.count}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.editorEyebrow}
            title={copy.editorTitle}
            actions={
              <>
                <ToolButton variant="secondary" size="sm" onClick={handleScrubAll}>
                  <Eraser className="h-3.5 w-3.5" />
                  <span>{copy.scrubAllBtn}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetBtn}</span>
                </ToolButton>
              </>
            }
          >
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <ToolField label={copy.fields.title}>
                <ToolInput
                  value={meta.title}
                  onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))}
                  placeholder={copy.placeholders.title}
                />
              </ToolField>
              <ToolField label={copy.fields.author}>
                <ToolInput
                  value={meta.author}
                  onChange={(e) => setMeta((m) => ({ ...m, author: e.target.value }))}
                  placeholder={copy.placeholders.author}
                />
              </ToolField>
              <ToolField label={copy.fields.subject}>
                <ToolInput
                  value={meta.subject}
                  onChange={(e) => setMeta((m) => ({ ...m, subject: e.target.value }))}
                  placeholder={copy.placeholders.subject}
                />
              </ToolField>
              <ToolField label={copy.fields.keywords}>
                <ToolInput
                  value={meta.keywords}
                  onChange={(e) => setMeta((m) => ({ ...m, keywords: e.target.value }))}
                  placeholder={copy.placeholders.keywords}
                />
              </ToolField>
              <ToolField label={copy.fields.creator}>
                <ToolInput
                  value={meta.creator}
                  onChange={(e) => setMeta((m) => ({ ...m, creator: e.target.value }))}
                  placeholder={copy.placeholders.creator}
                />
              </ToolField>
              <ToolField label={copy.fields.producer}>
                <ToolInput
                  value={meta.producer}
                  onChange={(e) => setMeta((m) => ({ ...m, producer: e.target.value }))}
                  placeholder={copy.placeholders.producer}
                />
              </ToolField>
              <ToolField label={copy.fields.creationDate}>
                <ToolInput
                  type="datetime-local"
                  value={meta.creationDate}
                  onChange={(e) => setMeta((m) => ({ ...m, creationDate: e.target.value }))}
                />
              </ToolField>
              <ToolField label={copy.fields.modificationDate}>
                <ToolInput
                  type="datetime-local"
                  value={meta.modificationDate}
                  onChange={(e) => setMeta((m) => ({ ...m, modificationDate: e.target.value }))}
                />
              </ToolField>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-[var(--pt-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <ToolToggle
                  checked={stripXmp}
                  onChange={setStripXmp}
                  label={copy.stripXmpToggle}
                />
                <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">{copy.stripXmpHint}</p>
              </div>
              <ToolButton
                onClick={() => void handleExport()}
                disabled={exporting || inspection.isEncrypted}
              >
                <Download className="h-4 w-4" />
                <span>{exporting ? copy.exportingBtn : copy.exportCleanBtn}</span>
              </ToolButton>
            </div>

            {inspection.isEncrypted && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--pt-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{copy.errEncryptedExport}</span>
              </div>
            )}

            {errorMsg && !inspection.isEncrypted && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--pt-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {statusMsg && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--pt-success)]">
                <FileCheck2 className="h-4 w-4" />
                <span>{statusMsg}</span>
              </div>
            )}
          </ToolPanel>
        </>
      )}
    </div>
  )
}
