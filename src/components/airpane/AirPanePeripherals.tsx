import {
  Archive,
  Camera,
  Check,
  ClipboardCopy,
  Copy,
  Download,
  ExternalLink,
  PenTool,
  ScanLine,
  Send,
  StopCircle,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useAirPane } from '#/store/AirPaneProvider'
import { useWorkbench } from '#/store/WorkbenchProvider'
import type {
  AirPaneBarcodeScan,
  AirPaneSignaturePoint,
  AirPaneSignatureStroke,
} from '#/tools/airpane/airpaneProtocol'

const PAD_WIDTH = 1200
const PAD_HEIGHT = 480

const INK_SWATCHES = [
  { id: 'obsidian', color: '#111827', label: 'Black' },
  { id: 'cobalt', color: '#1d4ed8', label: 'Blue' },
  { id: 'crimson', color: '#dc2626', label: 'Red' },
] as const

const PERIPHERALS_COPY: Record<
  LocaleId,
  {
    signEyebrow: string
    signTitle: string
    signHint: string
    signConnectedLive: string
    signLocalHint: string
    signStrokeWidth: string
    signUndo: string
    signClear: string
    signDownloadPng: string
    signCopyPng: string
    signCopiedPng: string
    signDownloadSvg: string
    signSaveShelf: string
    signSavedShelf: string
    signSendPeer: string
    signSentPeer: string
    signPlaceholder: string
    scanEyebrow: string
    scanTitle: string
    scanHint: string
    scanStartCamera: string
    scanStopCamera: string
    scanFromPhoto: string
    scanManualPlaceholder: string
    scanManualSend: string
    scanCameraError: string
    scanEngineNative: string
    scanEngineJsQr: string
    scanLedgerEyebrow: string
    scanLedgerTitle: string
    scanAutoCopy: string
    scanCopyAll: string
    scanExportCsv: string
    scanClear: string
    scanEmpty: string
    copied: string
    copy: string
    openUrl: string
  }
> = {
  en: {
    signEyebrow: 'Live P2P Signature Pad',
    signTitle: 'Draw on Phone · Crisp Transparent Signature Appears Live on Desktop',
    signHint:
      'Write smoothly with your finger or Apple Pencil on your phone — every stroke mirrors in real time over WebRTC P2P. Export auto-cropped transparent PNG/SVG or copy straight into Word, Docs, or PDF.',
    signConnectedLive: 'LIVE P2P SYNC',
    signLocalHint: 'Pair with your phone above to sign with finger/stylus, or draw directly here.',
    signStrokeWidth: 'Nib',
    signUndo: 'Undo',
    signClear: 'Clear',
    signDownloadPng: 'Transparent PNG',
    signCopyPng: 'Copy PNG',
    signCopiedPng: 'PNG Copied ✓',
    signDownloadSvg: 'Vector SVG',
    signSaveShelf: 'Save to Shelf',
    signSavedShelf: 'Saved to Shelf ✓',
    signSendPeer: 'Send PNG to Inbox',
    signSentPeer: 'Sent PNG ✓',
    signPlaceholder: 'Sign here with finger, stylus, or mouse…',
    scanEyebrow: 'Wireless Barcode & QR Scanner Gun',
    scanTitle: 'Use Phone Camera as a Live Desktop Barcode / QR Scanner',
    scanHint:
      'Start the rear camera on your phone to continuously scan QR codes and barcodes (Code-128, EAN-13, UPC, etc. where supported). Every scan beams straight into your desktop table below.',
    scanStartCamera: 'Start Camera Scanner',
    scanStopCamera: 'Stop Camera',
    scanFromPhoto: 'Decode Photo',
    scanManualPlaceholder: 'Or type/paste a barcode value to beam…',
    scanManualSend: 'Send Code',
    scanCameraError:
      'Camera access unavailable (requires HTTPS and permission). You can still decode from a photo or type a code below.',
    scanEngineNative: 'Native Multi-Barcode + QR',
    scanEngineJsQr: 'QR Engine (jsQR)',
    scanLedgerEyebrow: 'Live Desktop Scan Ledger',
    scanLedgerTitle: 'Captured Barcodes & QR Codes',
    scanAutoCopy: 'Auto-copy newest scan to clipboard',
    scanCopyAll: 'Copy All (Excel lines)',
    scanExportCsv: 'Export CSV',
    scanClear: 'Clear',
    scanEmpty: 'No scans yet. Start the camera on your paired phone and point at any QR or barcode.',
    copied: 'Copied',
    copy: 'Copy',
    openUrl: 'Open',
  },
  'zh-CN': {
    signEyebrow: '实时 P2P 手写签名板',
    signTitle: '手机手指/触控笔签字 · 电脑实时同步高清透明签名',
    signHint:
      '告别鼠标画字歪歪扭扭！在配对的手机屏幕上顺滑签名，矢量笔迹通过 WebRTC 毫秒级同步到电脑端，自动紧裁透明背景 PNG / SVG，一键复制粘贴进 Word / WPS / PDF 合同。',
    signConnectedLive: 'P2P 实时镜像中',
    signLocalHint: '配对手机后可用手指/Apple Pencil 签名，也可直接在此画板测试手写。',
    signStrokeWidth: '笔锋',
    signUndo: '撤销一笔',
    signClear: '重写',
    signDownloadPng: '下载透明 PNG',
    signCopyPng: '复制透明图',
    signCopiedPng: '已复制透明图 ✓',
    signDownloadSvg: '下载矢量 SVG',
    signSaveShelf: '存入侧边货架',
    signSavedShelf: '已存货架 ✓',
    signSendPeer: '发 PNG 到对方收件箱',
    signSentPeer: '已发送 PNG ✓',
    signPlaceholder: '在此用手指、Apple Pencil 或鼠标流畅签名…',
    scanEyebrow: '无线条码 / 二维码扫码枪',
    scanTitle: '把手机摄像头变成电脑无线扫码枪',
    scanHint:
      '手机端打开后置摄像头连续扫二维码或商品条形码（支持设备自动识别 Code-128 / EAN-13 / UPC 等一维码），结果实时飞入电脑列表，开启自动复制即可直接粘贴到 Excel / ERP 表单。',
    scanStartCamera: '启动摄像头连续扫码',
    scanStopCamera: '停止扫码',
    scanFromPhoto: '拍图/选图识别',
    scanManualPlaceholder: '或手动输入条码编号发送给电脑…',
    scanManualSend: '发送条码',
    scanCameraError:
      '无法调用摄像头（需要 HTTPS 与摄像头权限），你仍可点击「拍图/选图识别」完成扫码。',
    scanEngineNative: '原生条形码 + 二维码引擎',
    scanEngineJsQr: '二维码引擎 (jsQR)',
    scanLedgerEyebrow: '电脑端实时扫码台账',
    scanLedgerTitle: '已捕获的条码与二维码列表',
    scanAutoCopy: '每扫入一条自动写入电脑剪贴板',
    scanCopyAll: '复制全部（按行粘贴进 Excel）',
    scanExportCsv: '导出 CSV',
    scanClear: '清空',
    scanEmpty: '暂无扫码记录。在配对的手机上点「启动摄像头连续扫码」对准条码即可实时同步到这里。',
    copied: '已复制',
    copy: '复制',
    openUrl: '打开链接',
  },
  ja: {
    signEyebrow: 'リアルタイム P2P 手書き署名パッド',
    signTitle: 'スマホで手書き署名 · PC に透過 PNG / SVG を即時同期',
    signHint:
      'スマホの指や Apple Pencil で滑らかに署名すると、WebRTC P2P で PC へリアルタイム描画されます。自動トリミング済みの透過 PNG / SVG を即出力できます。',
    signConnectedLive: 'P2P リアルタイム同期',
    signLocalHint: 'スマホとペアリングして手書きするか、このまま直接テスト描画できます。',
    signStrokeWidth: '太さ',
    signUndo: '1画戻す',
    signClear: 'クリア',
    signDownloadPng: '透過 PNG 保存',
    signCopyPng: 'PNG コピー',
    signCopiedPng: 'コピー済み ✓',
    signDownloadSvg: 'SVG 保存',
    signSaveShelf: 'シェルフへ保存',
    signSavedShelf: '保存済み ✓',
    signSendPeer: '受信箱へ送信',
    signSentPeer: '送信済み ✓',
    signPlaceholder: 'ここに指・スタイラス・マウスで署名してください…',
    scanEyebrow: 'ワイヤレス バーコード / QR スキャナー',
    scanTitle: 'スマホカメラを PC 用ワイヤレスバーコードリーダーに',
    scanHint:
      'スマホの背面カメラで QR やバーコードを連続読み取りし、WebRTC 経由で PC 側のリストへ即転送します。自動コピーで Excel 入力にも最適です。',
    scanStartCamera: 'カメラ読取を開始',
    scanStopCamera: 'カメラ停止',
    scanFromPhoto: '写真から読取',
    scanManualPlaceholder: 'またはコードを手入力して送信…',
    scanManualSend: 'コード送信',
    scanCameraError:
      'カメラにアクセスできません（HTTPS とカメラ権限が必要です）。写真からの読取をご利用ください。',
    scanEngineNative: 'ネイティブ 多種バーコード + QR',
    scanEngineJsQr: 'QR エンジン (jsQR)',
    scanLedgerEyebrow: 'PC 受信スキャン履歴',
    scanLedgerTitle: '読み取ったコード一覧',
    scanAutoCopy: '最新スキャンを自動でクリップボードへコピー',
    scanCopyAll: '全件コピー（改行区切り）',
    scanExportCsv: 'CSV 出力',
    scanClear: 'クリア',
    scanEmpty: 'まだスキャン履歴がありません。ペアリングしたスマホで読み取るとここへ即表示されます。',
    copied: 'コピー済み',
    copy: 'コピー',
    openUrl: '開く',
  },
}

function drawStrokesOnContext(
  ctx: CanvasRenderingContext2D,
  strokes: readonly AirPaneSignatureStroke[],
  width: number,
  height: number,
  offsetX = 0,
  offsetY = 0,
): void {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue
    ctx.strokeStyle = stroke.color
    ctx.fillStyle = stroke.color
    const baseLineWidth = Math.max(1.5, stroke.width * (width / 600))

    if (stroke.points.length === 1) {
      const pt = stroke.points[0]
      ctx.beginPath()
      ctx.arc(
        pt.x * width - offsetX,
        pt.y * height - offsetY,
        baseLineWidth * 0.55,
        0,
        Math.PI * 2,
      )
      ctx.fill()
      continue
    }

    ctx.beginPath()
    ctx.lineWidth = baseLineWidth
    const first = stroke.points[0]
    ctx.moveTo(first.x * width - offsetX, first.y * height - offsetY)

    for (let i = 1; i < stroke.points.length - 1; i++) {
      const curr = stroke.points[i]
      const next = stroke.points[i + 1]
      const cx = curr.x * width - offsetX
      const cy = curr.y * height - offsetY
      const mx = ((curr.x + next.x) * 0.5) * width - offsetX
      const my = ((curr.y + next.y) * 0.5) * height - offsetY
      ctx.quadraticCurveTo(cx, cy, mx, my)
    }

    const last = stroke.points[stroke.points.length - 1]
    ctx.lineTo(last.x * width - offsetX, last.y * height - offsetY)
    ctx.stroke()
  }
}

function computeTightBounds(
  strokes: readonly AirPaneSignatureStroke[],
  width: number,
  height: number,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const stroke of strokes) {
    const pad = Math.max(8, stroke.width * (width / 600) * 1.4)
    for (const pt of stroke.points) {
      const px = pt.x * width
      const py = pt.y * height
      if (px - pad < minX) minX = px - pad
      if (py - pad < minY) minY = py - pad
      if (px + pad > maxX) maxX = px + pad
      if (py + pad > maxY) maxY = py + pad
    }
  }

  if (!Number.isFinite(minX)) return null
  return {
    minX: Math.max(0, Math.floor(minX - 16)),
    minY: Math.max(0, Math.floor(minY - 16)),
    maxX: Math.min(width, Math.ceil(maxX + 16)),
    maxY: Math.min(height, Math.ceil(maxY + 16)),
  }
}

async function renderCroppedSignaturePng(
  strokes: readonly AirPaneSignatureStroke[],
): Promise<Blob | null> {
  const bounds = computeTightBounds(strokes, PAD_WIDTH, PAD_HEIGHT)
  if (!bounds) return null
  const outW = Math.max(64, bounds.maxX - bounds.minX)
  const outH = Math.max(48, bounds.maxY - bounds.minY)
  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  drawStrokesOnContext(ctx, strokes, PAD_WIDTH, PAD_HEIGHT, bounds.minX, bounds.minY)
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}

function renderCroppedSignatureSvg(strokes: readonly AirPaneSignatureStroke[]): string | null {
  const bounds = computeTightBounds(strokes, PAD_WIDTH, PAD_HEIGHT)
  if (!bounds) return null
  const outW = Math.max(64, bounds.maxX - bounds.minX)
  const outH = Math.max(48, bounds.maxY - bounds.minY)
  const paths: string[] = []

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue
    const sw = Math.max(1.5, stroke.width * (PAD_WIDTH / 600))
    if (stroke.points.length === 1) {
      const p = stroke.points[0]
      const cx = (p.x * PAD_WIDTH - bounds.minX).toFixed(1)
      const cy = (p.y * PAD_HEIGHT - bounds.minY).toFixed(1)
      paths.push(
        `<circle cx="${cx}" cy="${cy}" r="${(sw * 0.55).toFixed(1)}" fill="${stroke.color}" />`,
      )
      continue
    }
    const pts = stroke.points
    const dParts = [
      `M ${(pts[0].x * PAD_WIDTH - bounds.minX).toFixed(1)} ${(pts[0].y * PAD_HEIGHT - bounds.minY).toFixed(1)}`,
    ]
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = (pts[i].x * PAD_WIDTH - bounds.minX).toFixed(1)
      const cy = (pts[i].y * PAD_HEIGHT - bounds.minY).toFixed(1)
      const mx = (((pts[i].x + pts[i + 1].x) * 0.5) * PAD_WIDTH - bounds.minX).toFixed(1)
      const my = (((pts[i].y + pts[i + 1].y) * 0.5) * PAD_HEIGHT - bounds.minY).toFixed(1)
      dParts.push(`Q ${cx} ${cy} ${mx} ${my}`)
    }
    const last = pts[pts.length - 1]
    dParts.push(
      `L ${(last.x * PAD_WIDTH - bounds.minX).toFixed(1)} ${(last.y * PAD_HEIGHT - bounds.minY).toFixed(1)}`,
    )
    paths.push(
      `<path d="${dParts.join(' ')}" fill="none" stroke="${stroke.color}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" />`,
    )
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}">\n  ${paths.join('\n  ')}\n</svg>`
}

function playScanBeep(): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 1320
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.09)
    window.setTimeout(() => void ctx.close(), 200)
  } catch {
    // Ignore audio restriction errors
  }
}

export function AirPaneSignaturePad() {
  const copy = useLocalizedCopy(PERIPHERALS_COPY)
  const {
    isConnected,
    signatureStrokes,
    applySignatureEvent,
    sendFiles,
    showToast,
  } = useAirPane()
  const { addFilesToShelf } = useWorkbench()

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef<{
    active: boolean
    strokeId: string
    pendingPoints: AirPaneSignaturePoint[]
    flushTimer: ReturnType<typeof setTimeout> | null
  }>({
    active: false,
    strokeId: '',
    pendingPoints: [],
    flushTimer: null,
  })

  const [inkColor, setInkColor] = useState<string>(INK_SWATCHES[0].color)
  const [strokeWidth, setStrokeWidth] = useState(3.2)
  const [statusFlag, setStatusFlag] = useState<'png-copied' | 'shelf' | 'sent' | null>(null)

  // Redraw canvas whenever strokes change (including real-time remote strokes from phone!)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    drawStrokesOnContext(ctx, signatureStrokes, canvas.width, canvas.height)
  }, [signatureStrokes])

  const getNormalizedPoint = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): AirPaneSignaturePoint => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)))
    return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)), p: e.pressure || 0.5 }
  }

  const flushPendingPoints = useCallback(() => {
    const d = drawingRef.current
    if (d.flushTimer) {
      clearTimeout(d.flushTimer)
      d.flushTimer = null
    }
    if (d.pendingPoints.length === 0 || !d.strokeId) return
    const batch = d.pendingPoints
    d.pendingPoints = []
    applySignatureEvent(
      { action: 'points', strokeId: d.strokeId, points: batch },
      true,
    )
  }, [applySignatureEvent])

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getNormalizedPoint(e)
    const strokeId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    drawingRef.current.active = true
    drawingRef.current.strokeId = strokeId
    drawingRef.current.pendingPoints = []
    applySignatureEvent(
      { action: 'begin', strokeId, color: inkColor, width: strokeWidth, point: pt },
      true,
    )
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return
    e.preventDefault()
    const pt = getNormalizedPoint(e)
    drawingRef.current.pendingPoints.push(pt)
    if (!drawingRef.current.flushTimer) {
      drawingRef.current.flushTimer = setTimeout(flushPendingPoints, 24)
    }
  }

  const handlePointerUp = () => {
    if (!drawingRef.current.active) return
    flushPendingPoints()
    const strokeId = drawingRef.current.strokeId
    drawingRef.current.active = false
    drawingRef.current.strokeId = ''
    if (strokeId) {
      applySignatureEvent({ action: 'end', strokeId }, true)
    }
  }

  const flashStatus = (flag: 'png-copied' | 'shelf' | 'sent') => {
    setStatusFlag(flag)
    window.setTimeout(() => setStatusFlag((prev) => (prev === flag ? null : prev)), 1800)
  }

  const handleDownloadPng = async () => {
    const blob = await renderCroppedSignaturePng(signatureStrokes)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `signature-${Date.now()}.png`
    a.click()
    trackToolOutput('download', 'airpane-signature')
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const handleCopyPng = async () => {
    const blob = await renderCroppedSignaturePng(signatureStrokes)
    if (!blob) return
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        trackToolOutput('copy', 'airpane-signature')
        flashStatus('png-copied')
      }
    } catch {
      // Fallback: download if clipboard image write unsupported
      await handleDownloadPng()
    }
  }

  const handleDownloadSvg = () => {
    const svg = renderCroppedSignatureSvg(signatureStrokes)
    if (!svg) return
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `signature-${Date.now()}.svg`
    a.click()
    trackToolOutput('download', 'airpane-signature')
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const handleSaveToShelf = async () => {
    const blob = await renderCroppedSignaturePng(signatureStrokes)
    if (!blob) return
    const file = new File([blob], `signature-${Date.now()}.png`, { type: 'image/png' })
    await addFilesToShelf([file], 'airpane')
    flashStatus('shelf')
    showToast(copy.signSavedShelf)
  }

  const handleSendPngToPeer = async () => {
    if (!isConnected) return
    const blob = await renderCroppedSignaturePng(signatureStrokes)
    if (!blob) return
    const file = new File([blob], `signature-${Date.now()}.png`, { type: 'image/png' })
    await sendFiles([file], { fromScanner: true })
    flashStatus('sent')
  }

  const hasStrokes = signatureStrokes.length > 0

  return (
    <ToolPanel
      eyebrow={copy.signEyebrow}
      title={copy.signTitle}
      actions={
        isConnected ? (
          <ToolBadge tone="success">
            <PenTool className="h-3 w-3" />
            <span>{copy.signConnectedLive}</span>
          </ToolBadge>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
          {isConnected ? copy.signHint : copy.signLocalHint}
        </p>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {INK_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setInkColor(sw.color)}
                  aria-label={sw.label}
                  className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform ${
                    inkColor === sw.color
                      ? 'scale-110 border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/40'
                      : 'border-[var(--pt-border)]'
                  }`}
                  style={{ backgroundColor: sw.color }}
                />
              ))}
            </div>

            <label className="flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-soft)]">
              <span>{copy.signStrokeWidth}</span>
              <input
                type="range"
                min={1.5}
                max={7}
                step={0.5}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="w-24 accent-[var(--pt-accent)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={!hasStrokes}
              onClick={() => applySignatureEvent({ action: 'undo' }, true)}
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>{copy.signUndo}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={!hasStrokes}
              onClick={() => applySignatureEvent({ action: 'clear' }, true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.signClear}</span>
            </ToolButton>
          </div>
        </div>

        {/* Live Vector Signature Canvas (checkerboard hint for transparency) */}
        <div
          className="relative overflow-hidden border-2 border-[var(--pt-border)] bg-white"
          style={{
            borderRadius: 'var(--pt-radius-card)',
            backgroundImage:
              'radial-gradient(#d4d4d8 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          {!hasStrokes && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center pt-mono text-xs text-zinc-400">
              {copy.signPlaceholder}
            </div>
          )}
          <canvas
            ref={canvasRef}
            width={PAD_WIDTH}
            height={PAD_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block aspect-[5/2] w-full cursor-crosshair touch-none"
          />
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant="primary"
            size="sm"
            disabled={!hasStrokes}
            onClick={() => void handleDownloadPng()}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{copy.signDownloadPng}</span>
          </ToolButton>
          <ToolButton
            variant="secondary"
            size="sm"
            disabled={!hasStrokes}
            onClick={() => void handleCopyPng()}
          >
            {statusFlag === 'png-copied' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <ClipboardCopy className="h-3.5 w-3.5" />
            )}
            <span>
              {statusFlag === 'png-copied' ? copy.signCopiedPng : copy.signCopyPng}
            </span>
          </ToolButton>
          <ToolButton
            variant="secondary"
            size="sm"
            disabled={!hasStrokes}
            onClick={handleDownloadSvg}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{copy.signDownloadSvg}</span>
          </ToolButton>
          <ToolButton
            variant="secondary"
            size="sm"
            disabled={!hasStrokes}
            onClick={() => void handleSaveToShelf()}
          >
            <Archive className="h-3.5 w-3.5" />
            <span>
              {statusFlag === 'shelf' ? copy.signSavedShelf : copy.signSaveShelf}
            </span>
          </ToolButton>
          {isConnected && (
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={!hasStrokes}
              onClick={() => void handleSendPngToPeer()}
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {statusFlag === 'sent' ? copy.signSentPeer : copy.signSendPeer}
              </span>
            </ToolButton>
          )}
        </div>
      </div>
    </ToolPanel>
  )
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
  ) => Promise<Array<{ rawValue?: string; format?: string }>>
}

type NativeBarcodeDetectorCtor = new (options?: {
  formats?: string[]
}) => NativeBarcodeDetector

export function AirPaneBarcodeScanner() {
  const copy = useLocalizedCopy(PERIPHERALS_COPY)
  const {
    isConnected,
    scannedBarcodes,
    recordBarcodeScan,
    clearScannedBarcodes,
    showToast,
  } = useAirPane()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastScanRef = useRef<{ value: string; at: number }>({ value: '', at: 0 })
  const lastAutoCopiedIdRef = useRef<string | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [usingNativeDetector, setUsingNativeDetector] = useState(false)
  const [flashValue, setFlashValue] = useState<string | null>(null)
  const [manualCode, setManualCode] = useState('')
  const [autoCopy, setAutoCopy] = useState(true)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => {
    return () => stopCamera()
  }, [stopCamera])

  // Auto-copy newest incoming scan when enabled
  useEffect(() => {
    if (!autoCopy || scannedBarcodes.length === 0) return
    const latest = scannedBarcodes[0]
    if (latest.id === lastAutoCopiedIdRef.current) return
    lastAutoCopiedIdRef.current = latest.id
    void navigator.clipboard?.writeText(latest.value).catch(() => {})
  }, [autoCopy, scannedBarcodes])

  const emitScan = useCallback(
    (value: string, format: string) => {
      const trimmed = value.trim()
      if (!trimmed) return
      const now = Date.now()
      if (
        lastScanRef.current.value === trimmed &&
        now - lastScanRef.current.at < 1800
      ) {
        return
      }
      lastScanRef.current = { value: trimmed, at: now }
      const scan: AirPaneBarcodeScan = {
        id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        value: trimmed,
        format: format || 'qr_code',
        scannedAt: now,
      }
      recordBarcodeScan(scan, true)
      playScanBeep()
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(50)
      }
      setFlashValue(trimmed)
      window.setTimeout(() => setFlashValue((prev) => (prev === trimmed ? null : prev)), 1400)
      showToast(`Scanned · ${trimmed.slice(0, 32)}`)
    },
    [recordBarcodeScan, showToast],
  )

  const startCamera = async () => {
    setCameraError(null)
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(copy.scanCameraError)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (!video) {
        stopCamera()
        return
      }
      video.srcObject = stream
      await video.play()
      setCameraActive(true)

      const DetectorCtor = (
        window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }
      ).BarcodeDetector
      let detector: NativeBarcodeDetector | null = null
      if (typeof DetectorCtor === 'function') {
        try {
          detector = new DetectorCtor({
            formats: [
              'qr_code',
              'code_128',
              'code_39',
              'ean_13',
              'ean_8',
              'upc_a',
              'upc_e',
              'data_matrix',
              'pdf417',
              'aztec',
            ],
          })
          setUsingNativeDetector(true)
        } catch {
          detector = null
          setUsingNativeDetector(false)
        }
      } else {
        setUsingNativeDetector(false)
      }

      let lastFrameAt = 0
      const scanLoop = async (ts: number) => {
        if (!streamRef.current || !videoRef.current) return
        if (ts - lastFrameAt >= 180 && videoRef.current.readyState >= 2) {
          lastFrameAt = ts
          try {
            if (detector) {
              const found = await detector.detect(videoRef.current)
              if (found.length > 0 && found[0].rawValue) {
                emitScan(found[0].rawValue, found[0].format || 'barcode')
              }
            } else {
              const canvas = canvasRef.current
              if (canvas) {
                const vw = videoRef.current.videoWidth
                const vh = videoRef.current.videoHeight
                if (vw > 0 && vh > 0) {
                  const scale = Math.min(1, 640 / vw)
                  canvas.width = Math.round(vw * scale)
                  canvas.height = Math.round(vh * scale)
                  const ctx = canvas.getContext('2d', { willReadFrequently: true })
                  if (ctx) {
                    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
                    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
                    const { decodeBarcodesFromImageData } = await import('#/tools/image/qrDecoder')
                    const hits = await decodeBarcodesFromImageData(imgData, {
                      tryInvert: false,
                      tryHarder: false,
                      maxNumberOfSymbols: 1,
                    })
                    if (hits[0]?.text) {
                      emitScan(hits[0].text, hits[0].format.toLowerCase())
                    }
                  }
                }
              }
            }
          } catch {
            // ignore transient frame decode error
          }
        }
        rafRef.current = requestAnimationFrame((nextTs) => {
          void scanLoop(nextTs)
        })
      }

      rafRef.current = requestAnimationFrame((ts) => {
        void scanLoop(ts)
      })
    } catch {
      stopCamera()
      setCameraError(copy.scanCameraError)
    }
  }

  const handleDecodePhoto = async (file: File) => {
    setCameraError(null)
    try {
      const bitmap = await createImageBitmap(file)
      const DetectorCtor = (
        window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }
      ).BarcodeDetector
      if (typeof DetectorCtor === 'function') {
        try {
          const detector = new DetectorCtor()
          const found = await detector.detect(bitmap)
          if (found.length > 0 && found[0].rawValue) {
            emitScan(found[0].rawValue, found[0].format || 'barcode')
            bitmap.close()
            return
          }
        } catch {
          // fallback to jsQR
        }
      }

      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1200 / Math.max(1, bitmap.width))
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const { decodeBarcodesFromImageData } = await import('#/tools/image/qrDecoder')
        const hits = await decodeBarcodesFromImageData(imgData, { maxNumberOfSymbols: 1 })
        if (hits[0]?.text) {
          emitScan(hits[0].text, hits[0].format.toLowerCase())
        }
      }
      bitmap.close()
    } catch {
      setCameraError(copy.scanCameraError)
    }
  }

  const handleCopy = async (val: string, key: string) => {
    try {
      await navigator.clipboard.writeText(val)
      trackToolOutput('copy', 'airpane-scanner')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
    } catch {
      // ignore
    }
  }

  const handleExportCsv = () => {
    if (scannedBarcodes.length === 0) return
    const rows = [
      ['index', 'format', 'value', 'scanned_at'].join(','),
      ...scannedBarcodes.map((item, idx) =>
        [
          idx + 1,
          item.format,
          `"${item.value.replace(/"/g, '""')}"`,
          new Date(item.scannedAt).toISOString(),
        ].join(','),
      ),
    ]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-scans-${Date.now()}.csv`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {/* Scanner Camera Card */}
      <ToolPanel
        eyebrow={copy.scanEyebrow}
        title={copy.scanTitle}
        actions={
          cameraActive ? (
            <ToolBadge tone="success">
              <ScanLine className="h-3 w-3" />
              <span>
                {usingNativeDetector ? copy.scanEngineNative : copy.scanEngineJsQr}
              </span>
            </ToolBadge>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.scanHint}
          </p>

          <div className="flex flex-wrap gap-2">
            {cameraActive ? (
              <ToolButton variant="secondary" onClick={stopCamera}>
                <StopCircle className="h-4 w-4" />
                <span>{copy.scanStopCamera}</span>
              </ToolButton>
            ) : (
              <ToolButton variant="primary" onClick={() => void startCamera()}>
                <Camera className="h-4 w-4" />
                <span>{copy.scanStartCamera}</span>
              </ToolButton>
            )}
            <ToolButton
              variant="secondary"
              onClick={() => photoInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.scanFromPhoto}</span>
            </ToolButton>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleDecodePhoto(file)
                e.target.value = ''
              }}
            />
          </div>

          {cameraError && (
            <div
              className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {cameraError}
            </div>
          )}

          {/* Camera Viewfinder */}
          <div
            className={`relative overflow-hidden border border-[var(--pt-border)] bg-black ${
              cameraActive ? 'block' : 'hidden'
            }`}
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-video w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-36 w-56 border-2 border-[var(--pt-accent)] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
            {flashValue && (
              <div className="absolute right-3 bottom-3 left-3 truncate bg-[var(--pt-success)] px-3 py-1.5 pt-mono text-xs font-bold text-white">
                ✓ {flashValue}
              </div>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          {/* Manual Quick Send */}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!manualCode.trim()) return
              emitScan(manualCode, 'manual')
              setManualCode('')
            }}
          >
            <ToolInput
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={copy.scanManualPlaceholder}
              className="flex-1 pt-mono text-xs"
            />
            <ToolButton
              type="submit"
              variant="secondary"
              disabled={!manualCode.trim()}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{copy.scanManualSend}</span>
            </ToolButton>
          </form>
        </div>
      </ToolPanel>

      {/* Desktop Scan Ledger */}
      <ToolPanel
        eyebrow={copy.scanLedgerEyebrow}
        title={`${copy.scanLedgerTitle} (${scannedBarcodes.length})`}
        actions={
          scannedBarcodes.length > 0 ? (
            <ToolButton variant="ghost" size="sm" onClick={clearScannedBarcodes}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.scanClear}</span>
            </ToolButton>
          ) : undefined
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ToolToggle
              checked={autoCopy}
              onChange={setAutoCopy}
              label={copy.scanAutoCopy}
            />
            {scannedBarcodes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    void handleCopy(
                      scannedBarcodes.map((s) => s.value).join('\n'),
                      'all-scans',
                    )
                  }
                >
                  {copiedKey === 'all-scans' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copiedKey === 'all-scans' ? copy.copied : copy.scanCopyAll}
                  </span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.scanExportCsv}</span>
                </ToolButton>
              </div>
            )}
          </div>

          {scannedBarcodes.length === 0 ? (
            <div
              className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-10 text-center text-xs text-[var(--pt-ink-muted)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {copy.scanEmpty}
              {!isConnected && (
                <div className="mt-1 opacity-75">
                  (P2P idle — local scans still appear here)
                </div>
              )}
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
              {scannedBarcodes.map((item, idx) => {
                const isUrl = /^https?:\/\/\S+$/i.test(item.value)
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          #{scannedBarcodes.length - idx}
                        </span>
                        <ToolBadge tone="accent">{item.format}</ToolBadge>
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {new Date(item.scannedAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="break-all pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {item.value}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopy(item.value, item.id)}
                      >
                        {copiedKey === item.id ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === item.id ? copy.copied : copy.copy}</span>
                      </ToolButton>
                      {isUrl && (
                        <a
                          href={item.value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pt-btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>{copy.openUrl}</span>
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
