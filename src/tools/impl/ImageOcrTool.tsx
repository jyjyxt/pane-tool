import { Download, ScanText, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

type OcrLang = 'eng' | 'chi_sim' | 'jpn' | 'chi_sim+eng' | 'jpn+eng'

interface OcrCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  langLabel: string
  langEng: string
  langZh: string
  langJa: string
  langZhEng: string
  langJaEng: string
  recognizeBtn: string
  statusText: (stage: string, pct: number) => string
  engineNote: string
  statConfidence: string
  statChars: string
  statLines: string
  resultTitle: string
  downloadTxt: string
  ocrFailed: string
  placeholderResult: string
}

const COPY: Record<LocaleId, OcrCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Tesseract WASM Engine',
    controlsTitle: 'Image OCR',
    langLabel: 'Recognition Language',
    langEng: 'English (eng)',
    langZh: 'Simplified Chinese (chi_sim)',
    langJa: 'Japanese (jpn)',
    langZhEng: 'Chinese + English (chi_sim+eng)',
    langJaEng: 'Japanese + English (jpn+eng)',
    recognizeBtn: 'Extract Text (OCR)',
    statusText: (stage, pct) => `${stage} (${pct}%)…`,
    engineNote: 'Powered by Tesseract.js WebAssembly. Language traineddata is downloaded and cached on first run.',
    statConfidence: 'Confidence',
    statChars: 'Characters',
    statLines: 'Lines',
    resultTitle: 'Extracted Text (Editable)',
    downloadTxt: 'Download .txt',
    ocrFailed: 'OCR failed to initialize. Please ensure language data can be fetched on first run.',
    placeholderResult: 'Extracted text will appear here after clicking "Extract Text (OCR)".',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: 'Tesseract WASM 引擎',
    controlsTitle: '图片文字识别 (OCR)',
    langLabel: '识别语言',
    langEng: '英文（eng）',
    langZh: '简体中文（chi_sim）',
    langJa: '日语（jpn）',
    langZhEng: '中英混合（chi_sim+eng）',
    langJaEng: '日英混合（jpn+eng）',
    recognizeBtn: '开始识别文字',
    statusText: (stage, pct) => `${stage}（${pct}%）…`,
    engineNote: '基于 Tesseract.js WebAssembly 运行，首次识别某一语言时会按需下载并缓存语言包。',
    statConfidence: '识别置信度',
    statChars: '字符数',
    statLines: '行数',
    resultTitle: '识别结果（可直接编辑与复制）',
    downloadTxt: '导出 .txt',
    ocrFailed: 'OCR 引擎初始化失败，请检查网络以便首次加载语言包。',
    placeholderResult: '点击左侧「开始识别文字」后，提取出的文本会显示在这里。',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'Tesseract WASM エンジン',
    controlsTitle: '画像文字起こし (OCR)',
    langLabel: '認識言語',
    langEng: '英語 (eng)',
    langZh: '中国語簡体字 (chi_sim)',
    langJa: '日本語 (jpn)',
    langZhEng: '中国語 + 英語',
    langJaEng: '日本語 + 英語',
    recognizeBtn: '文字を抽出する (OCR)',
    statusText: (stage, pct) => `${stage} (${pct}%)…`,
    engineNote: 'Tesseract.js WebAssembly で動作します。初回実行時のみ言語データをダウンロードしてキャッシュします。',
    statConfidence: '信頼度',
    statChars: '文字数',
    statLines: '行数',
    resultTitle: '抽出テキスト（編集可能）',
    downloadTxt: '.txt を保存',
    ocrFailed: 'OCRの実行に失敗しました。初回言語データの取得環境をご確認ください。',
    placeholderResult: '「文字を抽出する」をクリックするとテキストがここに表示されます。',
  },
}

export function ImageOcrTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [lang, setLang] = useState<OcrLang>('chi_sim+eng')
  const [text, setText] = useState('')
  const [confidence, setConfidence] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runIdRef = useRef(0)
  const workerRef = useRef<{ terminate: () => Promise<unknown> } | null>(null)
  const cancelRunRef = useRef<(() => void) | null>(null)

  const cancelActiveOcr = useCallback((resetUi: boolean) => {
    runIdRef.current += 1
    cancelRunRef.current?.()
    cancelRunRef.current = null
    const activeWorker = workerRef.current
    workerRef.current = null
    if (activeWorker) {
      void activeWorker.terminate().catch(() => {})
    }
    if (resetUi) {
      setBusy(false)
      setStatus(null)
    }
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  useEffect(() => {
    return () => {
      cancelActiveOcr(false)
    }
  }, [cancelActiveOcr])

  const handleFiles = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      cancelActiveOcr(true)
      const loadId = runIdRef.current
      try {
        setError(null)
        const loaded = await loadImageFromFile(file)
        if (runIdRef.current !== loadId) {
          revokeLoadedImage(loaded)
          return
        }
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setText('')
        setConfidence(null)
      } catch {
        if (runIdRef.current === loadId) {
          setError(copy.loadError)
        }
      }
    },
    [cancelActiveOcr, copy.loadError],
  )

  const runOcr = async () => {
    if (!image) return
    const targetImage = image
    cancelActiveOcr(false)
    const thisRunId = runIdRef.current
    setBusy(true)
    setError(null)
    setStatus(copy.statusText('init', 5))

    let createdWorker: { terminate: () => Promise<unknown> } | null = null
    try {
      const w = Math.max(1, targetImage.element.naturalWidth || targetImage.width)
      const h = Math.max(1, targetImage.element.naturalHeight || targetImage.height)
      const ocrCanvas = document.createElement('canvas')
      ocrCanvas.width = w
      ocrCanvas.height = h
      const ocrCtx = ocrCanvas.getContext('2d')
      if (!ocrCtx) throw new Error('Canvas 2D context unavailable')
      ocrCtx.fillStyle = '#ffffff'
      ocrCtx.fillRect(0, 0, w, h)
      ocrCtx.drawImage(targetImage.element, 0, 0, w, h)

      const { createWorker } = await import('tesseract.js')
      if (runIdRef.current !== thisRunId) return

      let rejectWorkerError: ((err: unknown) => void) | null = null
      const workerErrorPromise = new Promise<never>((_, reject) => {
        rejectWorkerError = reject
      })
      // Avoid unhandled rejection if errorHandler fires after createWorker has settled
      workerErrorPromise.catch(() => {})

      let resolveCancelled: (() => void) | null = null
      const cancelledPromise = new Promise<null>((resolve) => {
        resolveCancelled = () => resolve(null)
      })
      cancelRunRef.current = resolveCancelled

      const workerPromise = createWorker(lang, undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (runIdRef.current !== thisRunId) return
          const pct = Math.round((m.progress ?? 0) * 100)
          setStatus(copy.statusText(m.status || 'recognizing', pct))
        },
        errorHandler: (err: unknown) => {
          rejectWorkerError?.(err)
        },
      })

      let workerRaceEnded = false
      // Ensure a late-resolving worker is terminated if cancelled or failed early
      workerPromise
        .then((lateWorker) => {
          if (
            (workerRaceEnded || runIdRef.current !== thisRunId) &&
            lateWorker !== createdWorker
          ) {
            void lateWorker.terminate().catch(() => {})
          }
        })
        .catch(() => {})

      let worker: Awaited<typeof workerPromise> | null = null
      try {
        worker = await Promise.race([
          workerPromise,
          workerErrorPromise,
          cancelledPromise,
        ])
      } finally {
        workerRaceEnded = true
        if (cancelRunRef.current === resolveCancelled) {
          cancelRunRef.current = null
        }
      }

      if (!worker || runIdRef.current !== thisRunId) {
        if (worker) void worker.terminate().catch(() => {})
        return
      }

      createdWorker = worker
      workerRef.current = worker

      const res = await worker.recognize(ocrCanvas)
      if (runIdRef.current !== thisRunId) return
      setText(res.data.text.trim())
      setConfidence(res.data.confidence)
    } catch {
      if (runIdRef.current === thisRunId) {
        setError(copy.ocrFailed)
      }
    } finally {
      if (createdWorker) {
        if (workerRef.current === createdWorker) {
          workerRef.current = null
        }
        await createdWorker.terminate().catch(() => {})
      }
      if (runIdRef.current === thisRunId) {
        setBusy(false)
        setStatus(null)
      }
    }
  }

  const lineCount = text ? text.split(/\r?\n/).filter((l) => l.trim().length > 0).length : 0

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
  })

  const langOptions: Array<{ id: OcrLang; label: string }> = [
    { id: 'chi_sim+eng', label: copy.langZhEng },
    { id: 'eng', label: copy.langEng },
    { id: 'chi_sim', label: copy.langZh },
    { id: 'jpn+eng', label: copy.langJaEng },
    { id: 'jpn', label: copy.langJa },
  ]

  const sampleSnippet =
    lang === 'eng'
      ? 'Invoice #2026-0418 · Total $1,240.00'
      : lang === 'jpn' || lang === 'jpn+eng'
        ? '領収書 No.2026-0418 · 合計 ¥18,400'
        : '项目结算单 #2026-0418 · 金额 ¥12,800'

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
            <ScanText className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — OCR Document Scanner Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Document OCR Scan Bed */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <ScanText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {lang}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#141720] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Simulated document lines with scan beam */}
                <div className="space-y-2">
                  <div className="h-2.5 w-2/5 rounded bg-white/25" />
                  <div className="h-2 w-4/5 rounded bg-white/15" />
                  <div className="h-2 w-3/4 rounded bg-white/15" />
                </div>

                {/* Glowing OCR Scan Line */}
                <div className="relative flex items-center justify-between rounded border border-[var(--pt-accent)]/70 bg-[var(--pt-accent)]/15 px-3 py-2 pt-mono text-xs font-semibold text-white">
                  <span className="truncate">{sampleSnippet}</span>
                  <span className="ml-2 shrink-0 text-[0.75rem] text-[var(--pt-accent)]">98%</span>
                </div>

                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span>{stage.stageCopy.dropOrPasteHint}</span>
                  <span className="text-[var(--pt-accent)]">IMAGE → TXT</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>PNG · JPEG · WEBP · SCREENSHOT</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ScanText className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                OCR → .TXT
              </span>
            </div>

            {/* RIGHT CARD — Language Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.langLabel}
                </span>
                <div className="flex flex-col gap-1.5">
                  {langOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLang(opt.id)}
                      className={`cursor-pointer border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                        lang === opt.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="border-t border-[var(--pt-border-subtle)] pt-2 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.engineNote}
              </p>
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
              <ScanText className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <ToolField label={copy.langLabel}>
              <ToolSelect
                size="sm"
                value={lang}
                onChange={(e) => setLang(e.target.value as OcrLang)}
              >
                {langOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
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

      {/* STATE 2: ACTIVE — Image Loaded OCR Studio */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={image}
            onClear={() => {
              cancelActiveOcr(true)
              revokeLoadedImage(image)
              setImage(null)
              setText('')
              setConfidence(null)
              setError(null)
            }}
          />

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          {confidence !== null && (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile label={copy.statConfidence} value={`${confidence.toFixed(1)}%`} />
              <StatTile label={copy.statChars} value={String(text.length)} />
              <StatTile label={copy.statLines} value={String(lineCount)} />
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.langLabel}>
                    <ToolSelect
                      size="sm"
                      value={lang}
                      disabled={busy}
                      onChange={(e) => setLang(e.target.value as OcrLang)}
                    >
                      {langOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolButton
                    variant="primary"
                    className="w-full"
                    disabled={busy}
                    onClick={runOcr}
                  >
                    <ScanText className="h-4 w-4" />
                    <span>{status ?? copy.recognizeBtn}</span>
                  </ToolButton>

                  <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                    {copy.engineNote}
                  </p>

                  <CheckerboardStage className="min-h-[160px]">
                    <img
                      src={image.url}
                      alt={image.name}
                      className="max-h-[260px] max-w-full object-contain"
                    />
                  </CheckerboardStage>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                title={copy.resultTitle}
                actions={
                  <div className="flex items-center gap-2">
                    {status && <ToolBadge>{status}</ToolBadge>}
                    <CopyButton value={text} />
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={!text}
                      onClick={() =>
                        downloadBlob(
                          new Blob([text], { type: 'text/plain;charset=utf-8' }),
                          `${image.name.replace(/\.[^/.]+$/, '')}-ocr.txt`,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadTxt}</span>
                    </ToolButton>
                  </div>
                }
              >
                <ToolTextarea
                  rows={16}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={copy.placeholderResult}
                  className="pt-mono text-xs leading-relaxed"
                />
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
