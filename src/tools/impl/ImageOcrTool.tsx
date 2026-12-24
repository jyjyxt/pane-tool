import { Download, ScanText } from 'lucide-react'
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
  privacyNote: string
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
    controlsTitle: 'Local Image OCR',
    langLabel: 'Recognition Language',
    langEng: 'English (eng)',
    langZh: 'Simplified Chinese (chi_sim)',
    langJa: 'Japanese (jpn)',
    langZhEng: 'Chinese + English (chi_sim+eng)',
    langJaEng: 'Japanese + English (jpn+eng)',
    recognizeBtn: 'Extract Text (OCR)',
    statusText: (stage, pct) => `${stage} (${pct}%)…`,
    privacyNote: 'Powered by Tesseract.js WebAssembly in your browser. Language traineddata is cached locally on first run — images never leave your device.',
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
    controlsTitle: '本地图片文字识别 (OCR)',
    langLabel: '识别语言',
    langEng: '英文（eng）',
    langZh: '简体中文（chi_sim）',
    langJa: '日语（jpn）',
    langZhEng: '中英混合（chi_sim+eng）',
    langJaEng: '日英混合（jpn+eng）',
    recognizeBtn: '开始识别文字',
    statusText: (stage, pct) => `${stage}（${pct}%）…`,
    privacyNote: '基于 Tesseract.js 在浏览器本地运行；首次使用会按需下载语言包并缓存在本地，截图与证件照片不上传服务器。',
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
    controlsTitle: 'ローカル画像文字起こし (OCR)',
    langLabel: '認識言語',
    langEng: '英語 (eng)',
    langZh: '中国語簡体字 (chi_sim)',
    langJa: '日本語 (jpn)',
    langZhEng: '中国語 + 英語',
    langJaEng: '日本語 + 英語',
    recognizeBtn: '文字を抽出する (OCR)',
    statusText: (stage, pct) => `${stage} (${pct}%)…`,
    privacyNote: 'Tesseract.js によりブラウザ内で文字認識を実行します。初回のみ言語データをキャッシュし、画像は外部へ送信されません。',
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

  return (
    <div className="space-y-4">
      {image && (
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
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && confidence !== null && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile label={copy.statConfidence} value={`${confidence.toFixed(1)}%`} />
          <StatTile label={copy.statChars} value={String(text.length)} />
          <StatTile label={copy.statLines} value={String(lineCount)} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.langLabel}>
                <ToolSelect
                  value={lang}
                  disabled={busy}
                  onChange={(e) => setLang(e.target.value as OcrLang)}
                >
                  <option value="chi_sim+eng">{copy.langZhEng}</option>
                  <option value="eng">{copy.langEng}</option>
                  <option value="chi_sim">{copy.langZh}</option>
                  <option value="jpn+eng">{copy.langJaEng}</option>
                  <option value="jpn">{copy.langJa}</option>
                </ToolSelect>
              </ToolField>

              <ToolButton
                variant="primary"
                className="w-full"
                disabled={!image || busy}
                onClick={runOcr}
              >
                <ScanText className="h-4 w-4" />
                <span>{status ?? copy.recognizeBtn}</span>
              </ToolButton>

              <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.privacyNote}
              </p>

              {image && (
                <CheckerboardStage className="min-h-[160px]">
                  <img
                    src={image.url}
                    alt={image.name}
                    className="max-h-[260px] max-w-full object-contain"
                  />
                </CheckerboardStage>
              )}
            </div>
          </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            title={copy.resultTitle}
            actions={
              image && (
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
              )
            }
          >
            {image ? (
              <ToolTextarea
                rows={16}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={copy.placeholderResult}
                className="pt-mono text-xs leading-relaxed"
              />
            ) : (
              <ImageDropzone onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
