import {
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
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
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'
import {
  DEFAULT_PERMISSIONS,
  PdfDecryptError,
  decryptPdfBytesLossless,
  encryptPdfBytes,
  inspectPdfSecurity,
  type PdfPermissions,
  type PdfSecurityInfo,
} from '#/tools/pdf/pdfCryptoEngine'
import { formatPdfBytes, loadPdfJsLib, stripPdfExt } from '#/tools/pdf/pdfSharedUtils'

type SecurityMode = 'protect' | 'unlock'

function readInitialMode(): SecurityMode {
  if (typeof window === 'undefined') return 'protect'
  return new URLSearchParams(window.location.search).get('m') === 'unlock' ? 'unlock' : 'protect'
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    modeProtect: string
    modeUnlock: string
    statStatus: string
    statAlgo: string
    statSize: string
    statOpenPwd: string
    statusLocked: string
    statusOpen: string
    yes: string
    no: string
    userPwdLabel: string
    userPwdPlaceholder: string
    ownerPwdLabel: string
    ownerPwdPlaceholder: string
    permissionsTitle: string
    permPrint: string
    permHighRes: string
    permCopy: string
    permModify: string
    permAnnotate: string
    encryptBtn: string
    encrypting: string
    unlockPwdLabel: string
    unlockPwdPlaceholder: string
    unlockNoPwdHint: string
    unlockBtn: string
    unlocking: string
    aes256Note: string
    doneEncrypted: (sz: string) => string
    doneUnlocked: (sz: string) => string
    doneUnlockedRaster: (sz: string) => string
    errNeedPwd: string
    errWrongPwd: string
    errAlreadyEncrypted: string
    errNotEncrypted: string
    errGeneric: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF to encrypt with AES-128 or unlock password & restrictions',
    dropSub: 'Auto-detects encryption state: add open/owner passwords & permissions, or remove passwords and copy/print restrictions.',
    pickPdf: 'Choose PDF File',
    loadDemo: 'Load Sample PDF',
    modeProtect: 'Protect / Encrypt',
    modeUnlock: 'Unlock / Decrypt',
    statStatus: 'Security Status',
    statAlgo: 'Encryption',
    statSize: 'File Size',
    statOpenPwd: 'Open Password',
    statusLocked: 'Encrypted',
    statusOpen: 'Unencrypted',
    yes: 'Required',
    no: 'None',
    userPwdLabel: 'Open Password (User)',
    userPwdPlaceholder: 'Password required to open PDF…',
    ownerPwdLabel: 'Permissions Password (Owner, optional)',
    ownerPwdPlaceholder: 'Optional separate owner password…',
    permissionsTitle: 'Document Permissions',
    permPrint: 'Allow printing',
    permHighRes: 'Allow high-resolution printing',
    permCopy: 'Allow copying text & graphics',
    permModify: 'Allow modifying document',
    permAnnotate: 'Allow comments & filling forms',
    encryptBtn: 'Encrypt & Download PDF',
    encrypting: 'Encrypting (AES-128)…',
    unlockPwdLabel: 'Current Password',
    unlockPwdPlaceholder: 'Enter password (leave blank if only restricted)…',
    unlockNoPwdHint: 'Only permission restrictions detected — you can unlock directly without a password.',
    unlockBtn: 'Unlock & Download Clean PDF',
    unlocking: 'Unlocking…',
    aes256Note: 'AES-256 detected — will verify password and export clean unlocked pages via PDF.js.',
    doneEncrypted: (sz) => `Encrypted with AES-128-CBC (${sz}).`,
    doneUnlocked: (sz) => `Unlocked losslessly into a clean vector PDF (${sz}).`,
    doneUnlockedRaster: (sz) => `Verified password and exported unlocked PDF (${sz}).`,
    errNeedPwd: 'Enter at least an Open Password or an Owner Password.',
    errWrongPwd: 'Incorrect password. Check your password and try again.',
    errAlreadyEncrypted: 'This PDF is already encrypted. Switch to Unlock first to re-encrypt.',
    errNotEncrypted: 'This PDF is not encrypted.',
    errGeneric: 'Could not process this PDF file.',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF，设置 AES-128 密码保护或解除密码/打印复制限制',
    dropSub: '自动识别加密状态：为 PDF 添加打开密码与权限控制，或无损解除现有密码与只读限制。',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载示例 PDF',
    modeProtect: '加密保护',
    modeUnlock: '解密 / 去限制',
    statStatus: '加密状态',
    statAlgo: '加密算法',
    statSize: '文件大小',
    statOpenPwd: '打开密码',
    statusLocked: '已加密',
    statusOpen: '未加密',
    yes: '需要密码',
    no: '无需密码',
    userPwdLabel: '打开密码 (User Password)',
    userPwdPlaceholder: '输入打开文档所需密码…',
    ownerPwdLabel: '权限密码 (Owner Password，可选)',
    ownerPwdPlaceholder: '留空则自动生成独立权限密码…',
    permissionsTitle: '文档权限控制',
    permPrint: '允许打印',
    permHighRes: '允许高分辨率打印',
    permCopy: '允许复制文本与图片',
    permModify: '允许修改文档内容',
    permAnnotate: '允许批注与填写表单',
    encryptBtn: 'AES-128 加密并下载',
    encrypting: '正在加密 (AES-128)…',
    unlockPwdLabel: '当前文档密码',
    unlockPwdPlaceholder: '输入密码（若仅有限制权限可留空）…',
    unlockNoPwdHint: '检测到此文件仅设置了只读/禁打印权限，无需密码即可直接解锁。',
    unlockBtn: '解除保护并下载纯净 PDF',
    unlocking: '正在解锁…',
    aes256Note: '检测到 AES-256 加密：验证密码后将通过 PDF.js 导出无保护版本。',
    doneEncrypted: (sz) => `已完成 AES-128-CBC 加密（${sz}）。`,
    doneUnlocked: (sz) => `已无损解除保护，导出纯净矢量 PDF（${sz}）。`,
    doneUnlockedRaster: (sz) => `密码验证通过，已导出无保护 PDF（${sz}）。`,
    errNeedPwd: '请至少填写打开密码或权限密码。',
    errWrongPwd: '密码不正确，请核对后重试。',
    errAlreadyEncrypted: '该文件已经加密，请先切换到「解密」解除后再重新加密。',
    errNotEncrypted: '该 PDF 未加密，无需解锁。',
    errGeneric: '无法解析或处理此 PDF 文件。',
  },
  ja: {
    dropTitle: 'PDF をドロップして AES-128 暗号化、またはパスワード・制限解除',
    dropSub: '暗号化状態を自動判定。閲覧パスワードや印刷/コピー権限の設定、または保護解除を行えます。',
    pickPdf: 'PDF を選択',
    loadDemo: 'サンプル PDF 読込',
    modeProtect: '暗号化・保護',
    modeUnlock: 'ロック解除・復号',
    statStatus: '保護状態',
    statAlgo: '暗号方式',
    statSize: 'サイズ',
    statOpenPwd: '閲覧パスワード',
    statusLocked: '暗号化済',
    statusOpen: '未保護',
    yes: '必要',
    no: 'なし',
    userPwdLabel: '閲覧パスワード (User)',
    userPwdPlaceholder: 'PDF を開くためのパスワード…',
    ownerPwdLabel: '権限パスワード (Owner・任意)',
    ownerPwdPlaceholder: '未入力の場合は自動生成…',
    permissionsTitle: 'ドキュメント権限',
    permPrint: '印刷を許可',
    permHighRes: '高解像度印刷を許可',
    permCopy: 'テキスト・画像のコピーを許可',
    permModify: '文書の編集を許可',
    permAnnotate: '注釈・フォーム入力を許可',
    encryptBtn: 'AES-128 で暗号化して保存',
    encrypting: '暗号化中…',
    unlockPwdLabel: '現在のパスワード',
    unlockPwdPlaceholder: 'パスワード入力（権限制限のみなら空欄可）…',
    unlockNoPwdHint: '閲覧パスワードなし（権限制限のみ）のため、空欄のまま解除できます。',
    unlockBtn: '保護を解除して保存',
    unlocking: '解除中…',
    aes256Note: 'AES-256 形式のため、パスワード検証後に PDF.js 経由で保護なし PDF を生成します。',
    doneEncrypted: (sz) => `AES-128-CBC で暗号化しました（${sz}）。`,
    doneUnlocked: (sz) => `ベクター品質のまま保護を解除しました（${sz}）。`,
    doneUnlockedRaster: (sz) => `パスワードを検証し、保護なし PDF（${sz}）を書き出しました。`,
    errNeedPwd: '閲覧パスワードまたは権限パスワードを入力してください。',
    errWrongPwd: 'パスワードが正しくありません。',
    errAlreadyEncrypted: 'すでに暗号化されています。先にロック解除してください。',
    errNotEncrypted: 'この PDF は暗号化されていません。',
    errGeneric: 'PDF の処理に失敗しました。',
  },
}

async function generateSecurityDemoPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([595.28, 841.89])
  page.drawRectangle({ x: 0, y: 740, width: 595.28, height: 101.89, color: rgb(0.12, 0.22, 0.38) })
  page.drawText('CONFIDENTIAL BOARD BRIEFING', {
    x: 48,
    y: 794,
    size: 20,
    font: bold,
    color: rgb(1, 1, 1),
  })
  page.drawText('Try encrypting this PDF with AES-128-CBC, then drop the protected file back to unlock it.', {
    x: 48,
    y: 766,
    size: 11,
    font: reg,
    color: rgb(0.82, 0.88, 0.96),
  })
  page.drawText('Item 1: Q4 Financial Forecast — Strictly Internal Distribution', {
    x: 48,
    y: 680,
    size: 13,
    font: bold,
    color: rgb(0.15, 0.17, 0.22),
  })
  page.drawText('Item 2: Strategic Roadmap & Vendor Pricing Schedule', {
    x: 48,
    y: 646,
    size: 13,
    font: reg,
    color: rgb(0.22, 0.24, 0.3),
  })
  return doc.save()
}

async function unlockAes256ViaPdfJs(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const pdfjs = await loadPdfJsLib()
  const task = pdfjs.getDocument({ data: bytes.slice(), password })
  const pdf = await task.promise
  try {
    const { PDFDocument } = await import('@cantoo/pdf-lib')
    const outDoc = await PDFDocument.create()
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const vp1 = page.getViewport({ scale: 1 })
      const scale = Math.min(2.5, 2800 / Math.max(1, vp1.width), 2800 / Math.max(1, vp1.height))
      const vp = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) continue
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92),
      )
      if (!blob) continue
      const img = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      const outPage = outDoc.addPage([vp1.width, vp1.height])
      outPage.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height })
    }
    return outDoc.save({ useObjectStreams: true })
  } finally {
    await task.destroy()
  }
}

export function PdfSecurityTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)

  const [mode, setMode] = useState<SecurityMode>(readInitialMode)
  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [info, setInfo] = useState<PdfSecurityInfo | null>(null)

  const [userPassword, setUserPassword] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [permissions, setPermissions] = useState<PdfPermissions>(DEFAULT_PERMISSIONS)
  const [unlockPassword, setUnlockPassword] = useState('')

  const [busy, setBusy] = useState(false)
  const [lastUnlockedBytes, setLastUnlockedBytes] = useState<Uint8Array | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const switchMode = (next: SecurityMode) => {
    setMode(next)
    setErrorMsg(null)
    setStatusMsg(null)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('m', next)
      window.history.replaceState(null, '', url.toString())
    }
  }

  const loadBuffer = async (name: string, bytes: Uint8Array) => {
    setErrorMsg(null)
    setStatusMsg(null)
    setLastUnlockedBytes(null)
    setUnlockPassword('')
    try {
      const sec = await inspectPdfSecurity(bytes)
      setFileName(name)
      setPdfBytes(bytes)
      setInfo(sec)
      switchMode(sec.encrypted ? 'unlock' : 'protect')
    } catch {
      setErrorMsg(c.errGeneric)
    }
  }

  const handleFile = async (file: File) => {
    await loadBuffer(file.name, new Uint8Array(await file.arrayBuffer()))
  }

  const handleFileRef = useRef(handleFile)
  handleFileRef.current = handleFile

  useRelayedFiles('pdf-security', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) void handleFileRef.current(f)
  })

  const handleEncrypt = async () => {
    if (!pdfBytes || !info || busy) return
    if (info.encrypted) {
      setErrorMsg(c.errAlreadyEncrypted)
      return
    }
    if (!userPassword && !ownerPassword) {
      setErrorMsg(c.errNeedPwd)
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const out = await encryptPdfBytes(pdfBytes, {
        userPassword,
        ownerPassword,
        permissions,
      })
      const outName = `${stripPdfExt(fileName)}-protected.pdf`
      downloadBlob(new Blob([new Uint8Array(out)], { type: 'application/pdf' }), outName)
      setStatusMsg(c.doneEncrypted(formatPdfBytes(out.byteLength)))
    } catch {
      setErrorMsg(c.errGeneric)
    } finally {
      setBusy(false)
    }
  }

  const handleUnlock = async () => {
    if (!pdfBytes || !info || busy) return
    if (!info.encrypted) {
      setErrorMsg(c.errNotEncrypted)
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      let out: Uint8Array
      let usedRaster = false
      if (info.canDecryptLossless) {
        out = await decryptPdfBytesLossless(pdfBytes, unlockPassword)
      } else {
        out = await unlockAes256ViaPdfJs(pdfBytes, unlockPassword)
        usedRaster = true
      }
      setLastUnlockedBytes(out)
      const outName = `${stripPdfExt(fileName)}-unlocked.pdf`
      downloadBlob(new Blob([new Uint8Array(out)], { type: 'application/pdf' }), outName)
      setStatusMsg(
        usedRaster
          ? c.doneUnlockedRaster(formatPdfBytes(out.byteLength))
          : c.doneUnlocked(formatPdfBytes(out.byteLength)),
      )
    } catch (err) {
      if (
        err instanceof PdfDecryptError &&
        err.code === 'WRONG_PASSWORD'
      ) {
        setErrorMsg(c.errWrongPwd)
      } else if (
        err &&
        typeof err === 'object' &&
        'name' in err &&
        (err as { name?: string }).name === 'PasswordException'
      ) {
        setErrorMsg(c.errWrongPwd)
      } else {
        setErrorMsg(c.errGeneric)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (file) void handleFile(file)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleFile(f)
          e.currentTarget.value = ''
        }}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Lock className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold text-[var(--pt-ink)]">{c.dropTitle}</div>
        </div>
      )}

      {/* EMPTY LANDING DECK */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  PDF SECURITY VAULT
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  AES-128-CBC · UNLOCK
                </span>
              </div>
              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="my-auto flex items-center justify-center gap-5">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]">
                    <Lock className="h-6 w-6" />
                  </div>
                  <div className="h-px w-10 border-t border-dashed border-[var(--pt-border-strong)]" />
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-success)]">
                    <Unlock className="h-6 w-6" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span className="truncate">{c.dropTitle}</span>
                  <span className="shrink-0 font-semibold text-[var(--pt-accent)]">{c.pickPdf} →</span>
                </div>
              </div>
            </button>

            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <KeyRound className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold uppercase text-[var(--pt-ink-soft)]">
                {mode}
              </span>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'protect', label: c.modeProtect, icon: Lock },
                    { id: 'unlock', label: c.modeUnlock, icon: Unlock },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchMode(id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-[var(--pt-radius-input)] border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      mode === id
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                ISO 32000-1 STANDARD SECURITY
              </div>
            </div>
          </div>

          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Lock className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{c.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{c.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{c.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() =>
                void generateSecurityDemoPdf().then((b) => loadBuffer('board-briefing-demo.pdf', b))
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.loadDemo}</span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* ACTIVE WORKSPACE */}
      {pdfBytes && info && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</span>
                  <ToolBadge tone={info.encrypted ? 'danger' : 'accent'}>
                    {info.encrypted ? c.statusLocked : c.statusOpen}
                  </ToolBadge>
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {formatPdfBytes(pdfBytes.byteLength)} · {info.algorithm}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                size="sm"
                variant={mode === 'protect' ? 'primary' : 'secondary'}
                onClick={() => switchMode('protect')}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{c.modeProtect}</span>
              </ToolButton>
              <ToolButton
                size="sm"
                variant={mode === 'unlock' ? 'primary' : 'secondary'}
                onClick={() => switchMode('unlock')}
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{c.modeUnlock}</span>
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statStatus} value={info.encrypted ? c.statusLocked : c.statusOpen} />
            <StatTile label={c.statAlgo} value={info.algorithm} />
            <StatTile label={c.statOpenPwd} value={info.requiresUserPassword ? c.yes : c.no} />
            <StatTile label={c.statSize} value={formatPdfBytes(pdfBytes.byteLength)} />
          </div>

          {mode === 'protect' ? (
            <ToolPanel>
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <ToolField label={c.userPwdLabel}>
                    <ToolInput
                      type="password"
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                      placeholder={c.userPwdPlaceholder}
                    />
                  </ToolField>
                  <ToolField label={c.ownerPwdLabel}>
                    <ToolInput
                      type="password"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      placeholder={c.ownerPwdPlaceholder}
                    />
                  </ToolField>
                </div>

                <div className="space-y-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
                  <div className="pt-label">{c.permissionsTitle}</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <ToolToggle
                      checked={permissions.allowPrint}
                      onChange={(v) => setPermissions((p) => ({ ...p, allowPrint: v }))}
                      label={c.permPrint}
                    />
                    <ToolToggle
                      checked={permissions.allowHighResPrint}
                      onChange={(v) => setPermissions((p) => ({ ...p, allowHighResPrint: v }))}
                      label={c.permHighRes}
                    />
                    <ToolToggle
                      checked={permissions.allowCopy}
                      onChange={(v) => setPermissions((p) => ({ ...p, allowCopy: v }))}
                      label={c.permCopy}
                    />
                    <ToolToggle
                      checked={permissions.allowModify}
                      onChange={(v) => setPermissions((p) => ({ ...p, allowModify: v }))}
                      label={c.permModify}
                    />
                    <ToolToggle
                      checked={permissions.allowAnnotate}
                      onChange={(v) =>
                        setPermissions((p) => ({ ...p, allowAnnotate: v, allowFillForms: v }))
                      }
                      label={c.permAnnotate}
                    />
                  </div>
                </div>

                <ToolButton
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleEncrypt()}
                >
                  <Lock className="h-4 w-4" />
                  <span>{busy ? c.encrypting : c.encryptBtn}</span>
                </ToolButton>

                {statusMsg && (
                  <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    <span>{statusMsg}</span>
                  </div>
                )}
                {errorMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
                    {errorMsg}
                  </div>
                )}
              </div>
            </ToolPanel>
          ) : (
            <ToolPanel>
              <div className="space-y-4">
                {info.encrypted && !info.requiresUserPassword && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-accent)]/40 bg-[var(--pt-accent-soft)] px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                    {c.unlockNoPwdHint}
                  </div>
                )}
                {info.encrypted && !info.canDecryptLossless && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--pt-ink-muted)]">
                    {c.aes256Note}
                  </div>
                )}

                <ToolField label={c.unlockPwdLabel}>
                  <ToolInput
                    type="password"
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder={c.unlockPwdPlaceholder}
                    className="max-w-md"
                  />
                </ToolField>

                <ToolButton
                  variant="primary"
                  disabled={busy || !info.encrypted}
                  onClick={() => void handleUnlock()}
                >
                  <Download className="h-4 w-4" />
                  <span>{busy ? c.unlocking : c.unlockBtn}</span>
                </ToolButton>

                {statusMsg && (
                  <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    <span>{statusMsg}</span>
                  </div>
                )}
                {errorMsg && (
                  <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
                    {errorMsg}
                  </div>
                )}
              </div>
            </ToolPanel>
          )}

          {(lastUnlockedBytes || !info.encrypted) && (
            <PdfRelayBar
              currentToolId="pdf-security"
              getPdfFile={() => {
                if (lastUnlockedBytes) {
                  return createPdfFileFromBytes(
                    lastUnlockedBytes,
                    `${stripPdfExt(fileName)}-unlocked.pdf`,
                  )
                }
                return !info.encrypted
                  ? createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf')
                  : null
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
