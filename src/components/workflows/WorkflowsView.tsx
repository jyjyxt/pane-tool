import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Eye,
  FolderOpen,
  FolderSync,
  ImagePlus,
  Images,
  Link2,
  Loader2,
  Package,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import { ToolBadge, ToolButton, cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import { useShortcutLabels } from '#/lib/shortcuts'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  LocalFolderActionButtons,
  useLocalFolderSupport,
} from '#/tools/image/LocalFolderBatchControls'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import {
  FORMAT_META,
  createSampleImageFile,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
  type LoadedImage,
  type OutputImageFormat,
} from '#/tools/image/imageUtils'
import { pickLocalDirectory, scanDirectoryImages } from '#/tools/image/localFolderFs'
import {
  BUILTIN_RECIPE_PRESETS,
  DEFAULT_IMAGE_RECIPE,
  decodeRecipeFromQuery,
  encodeRecipeToQuery,
  matchesRecipePreset,
  runImageRecipe,
  type ImageRecipe,
  type RecipeFilterPreset,
  type RecipeWatermarkPos,
} from '#/tools/image/recipeEngine'
import { createStoreZip } from '#/tools/image/zipUtils'
import { extractDroppedFiles } from '#/tools/omni/dropFiles'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import {
  WorkflowStepsPanel,
  type ExpandedStepsState,
} from './WorkflowStepsPanel'
import { WORKFLOW_COPY } from './workflowsCopy'
import type { ChangeEvent, DragEvent } from 'react'

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name)
}

export function WorkflowsView({
  initialRecipeParam,
}: {
  initialRecipeParam?: string
}) {
  const { locale, messages } = useI18n()
  const copy = useLocalizedCopy(WORKFLOW_COPY)
  const shortcuts = useShortcutLabels()
  const fsSupported = useLocalFolderSupport()

  const [recipe, setRecipe] = useState<ImageRecipe>(() => {
    const decoded = decodeRecipeFromQuery(initialRecipeParam)
    return decoded ?? DEFAULT_IMAGE_RECIPE
  })
  const [maxWidthDraft, setMaxWidthDraft] = useState(() =>
    String(recipe.resize.maxWidth),
  )
  const [maxHeightDraft, setMaxHeightDraft] = useState(() =>
    String(recipe.resize.maxHeight),
  )
  const [loadedFromLink, setLoadedFromLink] = useState<boolean>(() =>
    Boolean(decodeRecipeFromQuery(initialRecipeParam)),
  )
  const [copiedLink, setCopiedLink] = useState(false)
  const [webpSupported, setWebpSupported] = useState(true)

  const [expandedSteps, setExpandedSteps] = useState<ExpandedStepsState>(() => ({
    resize: recipe.resize.enabled,
    filter: recipe.filter.enabled,
    watermark: recipe.watermark.enabled,
    export: true,
  }))

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [preview, setPreview] = useState<{
    blob: Blob
    url: string
    name: string
    width: number
    height: number
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [comparingOriginal, setComparingOriginal] = useState(false)
  const [zipProgress, setZipProgress] = useState<{ cur: number; total: number } | null>(
    null,
  )
  const [folderPanelOpen, setFolderPanelOpen] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [scanningFolder, setScanningFolder] = useState(false)
  const [folderNotice, setFolderNotice] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const watermarkInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)
  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const previewUrlRef = useRef<string | null>(null)
  const previewRunIdRef = useRef(0)

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const applyRecipeState = useCallback((next: ImageRecipe) => {
    setRecipe(next)
    setMaxWidthDraft(String(next.resize.maxWidth))
    setMaxHeightDraft(String(next.resize.maxHeight))
    setExpandedSteps({
      resize: next.resize.enabled,
      filter: next.filter.enabled,
      watermark: next.watermark.enabled,
      export: true,
    })
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setRecipe((prev) =>
          prev.export.format === 'image/webp'
            ? { ...prev, export: { ...prev.export, format: 'image/jpeg' } }
            : prev,
        )
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const param = new URLSearchParams(window.location.search).get('recipe')
    const decoded = decodeRecipeFromQuery(param)
    if (decoded) {
      applyRecipeState(decoded)
      setLoadedFromLink(true)
    }
  }, [initialRecipeParam, applyRecipeState])

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const valid = files.filter(isImageFile)
    if (valid.length === 0) return
    const loaded: LoadedImage[] = []
    for (const f of valid) {
      try {
        loaded.push(await loadImageFromFile(f))
      } catch {
        // skip unreadable image
      }
    }
    if (!mountedRef.current) {
      loaded.forEach((item) => revokeLoadedImage(item))
      return
    }
    if (loaded.length > 0) {
      const wasEmpty = batchRef.current.length === 0
      setBatch((prev) => [...prev, ...loaded])
      if (wasEmpty) {
        setActiveIndex(0)
        setComparingOriginal(false)
      }
      setFolderNotice(null)
    }
  }, [])

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      void handleFilesRef.current(files)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        clearRecentFileRelayMeta(relayTargetId)
        void handleFilesRef.current(pasted)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayTargetId])

  const handleRemoveBatchItem = useCallback((idx: number) => {
    const current = batchRef.current
    const removed = current[idx]
    if (!removed) return
    revokeLoadedImage(removed)
    const nextLength = current.length - 1
    setBatch((prev) => prev.filter((_, i) => i !== idx))
    setActiveIndex((cur) => Math.max(0, Math.min(cur, Math.max(0, nextLength - 1))))
  }, [])

  const handleClearBatch = useCallback(() => {
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setComparingOriginal(false)
  }, [])

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      clearRecentFileRelayMeta(relayTargetId)
      void handleFiles(Array.from(e.target.files))
    }
    e.target.value = ''
  }

  const handleOpenFolder = async () => {
    setFolderNotice(null)
    setScanningFolder(true)
    try {
      const dir = await pickLocalDirectory({ mode: 'read', id: 'panetool-import' })
      if (!dir) return
      const scanned = await scanDirectoryImages(dir)
      if (!mountedRef.current) return
      if (scanned.length === 0) {
        setFolderNotice(copy.emptyFolderHint)
        return
      }
      clearRecentFileRelayMeta(relayTargetId)
      await handleFiles(scanned.map((s) => s.file))
    } catch {
      // user cancelled or picker unsupported
    } finally {
      if (mountedRef.current) setScanningFolder(false)
    }
  }

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      clearRecentFileRelayMeta(relayTargetId)
      const sample = await createSampleImageFile('scene')
      if (!mountedRef.current) return
      await handleFiles([sample])
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
  }

  useEffect(() => {
    const runId = ++previewRunIdRef.current
    if (!source) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
      setPreview(null)
      setBusy(false)
      return
    }
    const timer = window.setTimeout(async () => {
      setBusy(true)
      try {
        const res = await runImageRecipe(source, recipe)
        if (previewRunIdRef.current !== runId) return
        const url = URL.createObjectURL(res.blob)
        const oldUrl = previewUrlRef.current
        previewUrlRef.current = url
        setPreview({ ...res, url })
        if (oldUrl) {
          window.setTimeout(() => URL.revokeObjectURL(oldUrl), 300)
        }
      } finally {
        if (previewRunIdRef.current === runId) setBusy(false)
      }
    }, 80)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, recipe])

  const activePreset = useMemo(
    () =>
      BUILTIN_RECIPE_PRESETS.find((preset) =>
        matchesRecipePreset(recipe, preset.recipe),
      ) ?? null,
    [recipe],
  )

  const isModifiedFromDefault = useMemo(
    () => !matchesRecipePreset(recipe, DEFAULT_IMAGE_RECIPE),
    [recipe],
  )

  const watermarkNeedsText =
    recipe.watermark.enabled && recipe.watermark.text.trim().length === 0

  const focusWatermarkInput = useCallback(() => {
    setExpandedSteps((prev) => ({ ...prev, watermark: true }))
    window.requestAnimationFrame(() => {
      watermarkInputRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      watermarkInputRef.current?.focus()
    })
  }, [])

  const shareUrl = useMemo(() => {
    const encoded = encodeRecipeToQuery(recipe)
    if (typeof window === 'undefined') return `/workflows?recipe=${encoded}`
    return `${window.location.origin}/workflows?recipe=${encoded}`
  }, [recipe])

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 1800)
    } catch {
      // ignore clipboard denial
    }
  }

  const processBatchItem = useCallback(
    async (img: LoadedImage) => {
      const res = await runImageRecipe(img, recipe)
      return { name: res.name, blob: res.blob }
    },
    [recipe],
  )

  const processQueuedItem = useCallback(
    async (index: number) => {
      const target = batchRef.current[index]
      if (!target) return null
      return processBatchItem(target)
    },
    [processBatchItem],
  )

  const processRawFile = useCallback(
    async (file: File) => {
      const loaded = await loadImageFromFile(file)
      try {
        return await processBatchItem(loaded)
      } finally {
        revokeLoadedImage(loaded)
      }
    },
    [processBatchItem],
  )

  const handleExportZip = async () => {
    const currentBatch = batchRef.current
    if (currentBatch.length === 0 || zipProgress !== null) return
    setZipProgress({ cur: 0, total: currentBatch.length })
    try {
      const entries: Array<{ name: string; blob: Blob }> = []
      const usedNames = new Map<string, number>()
      for (let i = 0; i < currentBatch.length; i++) {
        if (!mountedRef.current) return
        setZipProgress({ cur: i + 1, total: currentBatch.length })
        const res = await processBatchItem(currentBatch[i])
        const count = (usedNames.get(res.name) ?? 0) + 1
        usedNames.set(res.name, count)
        const uniqueName =
          count === 1
            ? res.name
            : res.name.replace(/(\.[^/.]+)$/, `_${count}$1`)
        entries.push({ name: uniqueName, blob: res.blob })
      }
      const zip = await createStoreZip(entries)
      downloadBlob(zip, `batch-images-${currentBatch.length}.zip`)
    } finally {
      if (mountedRef.current) setZipProgress(null)
    }
  }

  const getRelayOutputFiles = useCallback(async (): Promise<File[] | null> => {
    const currentBatch = batchRef.current
    if (currentBatch.length === 0) return null
    if (currentBatch.length === 1 && preview) {
      return [
        new File([preview.blob], preview.name, {
          type: preview.blob.type || recipe.export.format,
        }),
      ]
    }
    const out: File[] = []
    for (const item of currentBatch) {
      const res = await runImageRecipe(item, recipe)
      out.push(
        new File([res.blob], res.name, {
          type: res.blob.type || recipe.export.format,
        }),
      )
    }
    return out
  }, [preview, recipe])

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setDraggingFile(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDraggingFile(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setDraggingFile(false)
      void extractDroppedFiles(e.dataTransfer).then((files) => {
        if (files.length > 0) {
          clearRecentFileRelayMeta(relayTargetId)
          void handleFiles(files)
        }
      })
    },
  }

  const resizeSummary = !recipe.resize.enabled
    ? copy.resizeKeepOriginal
    : recipe.resize.mode === 'cover'
      ? copy.resizeCoverSummary(recipe.resize.maxWidth, recipe.resize.maxHeight)
      : copy.resizeFitSummary(recipe.resize.maxWidth, recipe.resize.maxHeight)

  const filterLabels: Record<RecipeFilterPreset, string> = {
    none: copy.filterNone,
    vivid: copy.filterVivid,
    warm: copy.filterWarm,
    cool: copy.filterCool,
    'high-contrast': copy.filterHighContrast,
    grayscale: copy.filterGrayscale,
  }

  const filterSummary = !recipe.filter.enabled
    ? copy.stepOff
    : recipe.filter.preset !== 'none'
      ? filterLabels[recipe.filter.preset]
      : `${recipe.filter.brightness}% / ${recipe.filter.contrast}%`

  const posLabels: Record<RecipeWatermarkPos, string> = {
    'top-left': copy.posTopLeft,
    'top-right': copy.posTopRight,
    center: copy.posCenter,
    'bottom-left': copy.posBottomLeft,
    'bottom-right': copy.posBottomRight,
  }

  const watermarkSummary = !recipe.watermark.enabled
    ? copy.stepOff
    : watermarkNeedsText
      ? copy.watermarkEmptyBadge
      : recipe.watermark.tiled
        ? copy.watermarkTiled
        : posLabels[recipe.watermark.position]

  const exportFormatLabel = FORMAT_META[recipe.export.format].label
  const exportSummary =
    recipe.export.format === 'image/png'
      ? exportFormatLabel
      : `${exportFormatLabel} · ${recipe.export.quality}%`

  const landingPipelineSteps = useMemo(() => {
    const parts: string[] = []
    if (recipe.resize.enabled) parts.push(resizeSummary)
    if (recipe.filter.enabled) parts.push(filterSummary)
    if (recipe.watermark.enabled) {
      parts.push(recipe.watermark.tiled ? copy.watermarkTiled : copy.watermarkLabel)
    }
    parts.push(exportSummary)
    return parts
  }, [
    recipe.resize.enabled,
    recipe.filter.enabled,
    recipe.watermark.enabled,
    recipe.watermark.tiled,
    resizeSummary,
    filterSummary,
    exportSummary,
    copy.watermarkTiled,
    copy.watermarkLabel,
  ])

  const deltaPct =
    source && preview && source.size > 0
      ? ((source.size - preview.blob.size) / source.size) * 100
      : 0

  const outputFormatResolved =
    preview && (preview.blob.type as OutputImageFormat) in FORMAT_META
      ? FORMAT_META[preview.blob.type as OutputImageFormat].label
      : exportFormatLabel

  return (
    <div className="relative space-y-4" {...rootDragProps}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleInputChange}
        className="hidden"
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]/92 backdrop-blur-xs"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex items-center gap-2.5 px-5 py-3 text-sm font-bold text-[var(--pt-accent)]">
            <Upload className="h-5 w-5" />
            <span>{copy.dropOverlay}</span>
          </div>
        </div>
      )}

      <div className="pt-top-rule" />

      {/* Compact Header */}
      <header className="pt-panel px-3.5 py-3 sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="pt-icon-box flex h-10 w-10 shrink-0 items-center justify-center">
              <Images className="h-5 w-5 stroke-[1.7]" />
            </div>
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="mb-0.5">
                <ol className="flex items-center gap-1.5">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li
                    aria-hidden="true"
                    className="text-[11px] text-[var(--pt-ink-muted)]"
                  >
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{copy.badge}</ToolBadge>
                  </li>
                </ol>
              </nav>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h1 className="pt-display text-lg font-bold leading-snug text-[var(--pt-ink)] sm:text-xl">
                  {copy.title}
                </h1>
                <p className="text-xs text-[var(--pt-ink-soft)]">{copy.subtitle}</p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              title={copy.shareTooltip}
              onClick={() => void handleCopyShareLink()}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? copy.sharedSettings : copy.shareSettings}</span>
            </ToolButton>
            {(isModifiedFromDefault || loadedFromLink) && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  applyRecipeState(DEFAULT_IMAGE_RECIPE)
                  setLoadedFromLink(false)
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.reset}</span>
              </ToolButton>
            )}
          </div>
        </div>

        {loadedFromLink && (
          <div
            className="mt-2.5 flex items-center gap-2 border border-[var(--pt-accent)]/50 bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{copy.loadedFromLink}</span>
          </div>
        )}
      </header>

      {/* STATE 1: Clean Centered Empty Landing Stage */}
      {!source ? (
        <section className="space-y-4">
          <div className="pt-panel p-5 sm:p-7">
            <div
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              className="flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-5 py-9 text-center transition-colors hover:border-[var(--pt-accent)] sm:py-11"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="pt-icon-box mb-3.5 flex h-12 w-12 items-center justify-center">
                <ImagePlus className="h-6 w-6 stroke-[1.6] text-[var(--pt-accent)]" />
              </div>

              <div className="text-base font-bold text-[var(--pt-ink)] sm:text-lg">
                {copy.dropTitle}
              </div>
              <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                {copy.dropHint(shortcuts.paste)}
              </p>

              <div
                className="mt-5 flex flex-wrap items-center justify-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <ToolButton
                  variant="primary"
                  size="md"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  <span>{copy.chooseImages}</span>
                </ToolButton>

                {fsSupported && (
                  <ToolButton
                    variant="secondary"
                    size="md"
                    disabled={scanningFolder}
                    onClick={() => void handleOpenFolder()}
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>
                      {scanningFolder ? copy.scanningFolder : copy.openFolder}
                    </span>
                  </ToolButton>
                )}

                <ToolButton
                  variant="ghost"
                  size="md"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{loadingSample ? copy.loadingSample : copy.trySample}</span>
                </ToolButton>
              </div>

              {folderNotice && (
                <p className="mt-3 text-xs font-medium text-amber-600 dark:text-amber-400">
                  {folderNotice}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5 text-xs">
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                  {copy.activeSummaryPrefix}
                </span>
                {landingPipelineSteps.map((step, i) => (
                  <span key={`${step}-${i}`} className="inline-flex items-center gap-1.5">
                    {i > 0 && (
                      <span className="text-[var(--pt-ink-muted)]" aria-hidden="true">
                        →
                      </span>
                    )}
                    <span
                      className="border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {step}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {/* Scene Presets */}
            <div className="mt-5 space-y-2.5">
              <span className="block pt-mono text-[11px] font-bold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
                {copy.presetsTitle}
              </span>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {BUILTIN_RECIPE_PRESETS.map((preset) => {
                  const pCopy = preset.copy[locale]
                  const active = activePreset?.id === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        applyRecipeState(preset.recipe)
                        setLoadedFromLink(false)
                      }}
                      className={cn(
                        'flex cursor-pointer flex-col justify-between border p-3 text-left transition-all',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] ring-1 ring-[var(--pt-accent)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[var(--pt-ink)]">
                            {pCopy.name}
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-snug text-[var(--pt-ink-muted)]">
                          {pCopy.summary}
                        </p>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {pCopy.steps.map((step) => (
                          <span
                            key={step}
                            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-1.5 py-0.5 pt-mono text-[11px] text-[var(--pt-ink-soft)]"
                            style={{ borderRadius: 'var(--pt-radius-pill)' }}
                          >
                            {step}
                          </span>
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {fsSupported && (
              <div className="mt-4 border-t border-[var(--pt-border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => setFolderPanelOpen((v) => !v)}
                  aria-expanded={folderPanelOpen}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]"
                >
                  <FolderSync className="h-3.5 w-3.5" />
                  <span>{copy.folderWatchToggle}</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform',
                      folderPanelOpen ? 'rotate-180' : 'rotate-0',
                    )}
                  />
                </button>
                {folderPanelOpen && (
                  <div className="mt-2.5">
                    <LocalFolderActionButtons
                      itemCount={0}
                      processQueuedItem={processQueuedItem}
                      processRawFile={processRawFile}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        /* STATE 2: Active One-Screen Batch Workspace */
        <section className="space-y-4">
          {/* Compact Preset Pill Strip + Add/Clear */}
          <div className="pt-panel flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {BUILTIN_RECIPE_PRESETS.map((preset) => {
                const pCopy = preset.copy[locale]
                const active = activePreset?.id === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      applyRecipeState(preset.recipe)
                      setLoadedFromLink(false)
                      if (
                        preset.recipe.watermark.enabled &&
                        preset.recipe.watermark.text.trim().length === 0
                      ) {
                        focusWatermarkInput()
                      }
                    }}
                    className={cn(
                      'cursor-pointer border px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {pCopy.name}
                  </button>
                )
              })}
              {!activePreset && (
                <span
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.customPreset}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addImages}</span>
              </ToolButton>
              {fsSupported && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={scanningFolder}
                  onClick={() => void handleOpenFolder()}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {scanningFolder ? copy.scanningFolder : copy.openFolder}
                  </span>
                </ToolButton>
              )}
              <ToolButton variant="ghost" size="sm" onClick={handleClearBatch}>
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>
            </div>
          </div>

          {/* Main Split: Left 4-Step Controls + Right Sticky Preview & Export */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_1fr] xl:items-start">
            <WorkflowStepsPanel
              copy={copy}
              recipe={recipe}
              setRecipe={setRecipe}
              expandedSteps={expandedSteps}
              setExpandedSteps={setExpandedSteps}
              maxWidthDraft={maxWidthDraft}
              setMaxWidthDraft={setMaxWidthDraft}
              maxHeightDraft={maxHeightDraft}
              setMaxHeightDraft={setMaxHeightDraft}
              webpSupported={webpSupported}
              watermarkInputRef={watermarkInputRef}
              watermarkNeedsText={watermarkNeedsText}
              resizeSummary={resizeSummary}
              filterSummary={filterSummary}
              watermarkSummary={watermarkSummary}
              exportSummary={exportSummary}
              filterLabels={filterLabels}
              posLabels={posLabels}
            />

            {/* Right Column: Sticky Live Preview + Unified Export + Batch Filmstrip */}
            <div className="space-y-3.5 xl:sticky xl:top-20">
              <div className="pt-panel overflow-hidden">
                {/* Single-row Telemetry + Primary Export Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--pt-border-subtle)] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {preview ? (
                      <>
                        <span className="pt-mono font-semibold text-[var(--pt-ink-muted)]">
                          {formatBytes(source.size)} →
                        </span>
                        <span className="pt-mono font-bold text-[var(--pt-ink)]">
                          {formatBytes(preview.blob.size)}
                        </span>
                        <span
                          className={cn(
                            'border px-1.5 py-0.5 pt-mono text-[11px] font-bold',
                            deltaPct >= 0
                              ? 'border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 text-[var(--pt-success)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          {deltaPct >= 0
                            ? copy.savedPct(deltaPct.toFixed(0))
                            : copy.largerPct(Math.abs(deltaPct).toFixed(0))}
                        </span>
                        <span className="hidden pt-mono text-[11px] text-[var(--pt-ink-muted)] sm:inline">
                          {preview.width}×{preview.height} · {outputFormatResolved}
                        </span>
                      </>
                    ) : (
                      <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                        {source.width}×{source.height} · {formatBytes(source.size)}
                      </span>
                    )}

                    {watermarkNeedsText && (
                      <button
                        type="button"
                        onClick={focusWatermarkInput}
                        className="inline-flex cursor-pointer items-center gap-1 border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>{copy.watermarkEmptyNudge}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {batch.length > 1 ? (
                      <>
                        <ToolButton
                          variant="primary"
                          size="sm"
                          disabled={zipProgress !== null}
                          onClick={() => void handleExportZip()}
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>
                            {zipProgress
                              ? copy.exporting(zipProgress.cur, zipProgress.total)
                              : copy.exportZip(batch.length)}
                          </span>
                        </ToolButton>
                        {preview && (
                          <ToolButton
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => downloadBlob(preview.blob, preview.name)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{copy.downloadCurrent}</span>
                          </ToolButton>
                        )}
                      </>
                    ) : (
                      preview && (
                        <ToolButton
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => downloadBlob(preview.blob, preview.name)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadImage}</span>
                        </ToolButton>
                      )
                    )}

                    {fsSupported && (
                      <ToolButton
                        variant={folderPanelOpen ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => setFolderPanelOpen((v) => !v)}
                      >
                        <FolderSync className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{copy.folderDrawerBtn}</span>
                      </ToolButton>
                    )}
                  </div>
                </div>

                {fsSupported && folderPanelOpen && (
                  <div className="border-b border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
                    <LocalFolderActionButtons
                      itemCount={batch.length}
                      processQueuedItem={processQueuedItem}
                      processRawFile={processRawFile}
                      disabled={zipProgress !== null}
                    />
                  </div>
                )}

                {/* Preview Canvas with Instant Original Toggle */}
                <div className="relative p-3 sm:p-4">
                  <CheckerboardStage className="relative min-h-[280px] sm:min-h-[340px]">
                    <img
                      src={comparingOriginal || !preview ? source.url : preview.url}
                      alt={comparingOriginal || !preview ? source.name : preview.name}
                      className="max-h-[min(56svh,500px)] max-w-full object-contain"
                    />

                    <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 pt-mono text-[11px] font-bold backdrop-blur-xs',
                          comparingOriginal
                            ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'bg-black/65 text-white',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {comparingOriginal ? copy.badgeOriginal : copy.badgePreview}
                      </span>
                      {busy && !comparingOriginal && (
                        <span
                          className="inline-flex items-center gap-1 bg-black/65 px-2 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-xs"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>{copy.processing}</span>
                        </span>
                      )}
                    </div>

                    {preview && (
                      <button
                        type="button"
                        aria-pressed={comparingOriginal}
                        onClick={() => setComparingOriginal((v) => !v)}
                        className={cn(
                          'absolute right-2.5 top-2.5 inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold shadow-xs backdrop-blur-xs transition-colors',
                          comparingOriginal
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-white/25 bg-black/65 text-white hover:bg-black/80',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>
                          {comparingOriginal
                            ? copy.compareResult
                            : copy.compareOriginal}
                        </span>
                      </button>
                    )}
                  </CheckerboardStage>
                </div>

                {/* Integrated Filmstrip Queue Bar */}
                <div className="border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
                  {batch.length > 1 ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="pt-mono font-bold text-[var(--pt-ink)]">
                          {copy.queueCount(batch.length)}
                        </span>
                        <span className="text-[var(--pt-ink-muted)]">
                          {copy.queueHint}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                        {batch.map((img, idx) => {
                          const active = idx === activeIndex
                          return (
                            <div
                              key={`${img.name}-${idx}`}
                              onClick={() => {
                                setActiveIndex(idx)
                                setComparingOriginal(false)
                              }}
                              className={cn(
                                'group relative flex w-36 shrink-0 cursor-pointer items-center gap-2 border p-1.5 transition-colors',
                                active
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-1 ring-[var(--pt-accent)]'
                                  : 'border-[var(--pt-border)] bg-[var(--pt-surface)] hover:border-[var(--pt-accent)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-input)' }}
                            >
                              <img
                                src={img.url}
                                alt={img.name}
                                className="h-9 w-9 shrink-0 rounded-xs object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate pt-mono text-[11px] font-bold text-[var(--pt-ink)]">
                                  {img.name}
                                </div>
                                <div className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">
                                  {img.width}×{img.height}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleRemoveBatchItem(idx)
                                }}
                                className="absolute right-1 top-1 cursor-pointer rounded bg-black/65 p-0.5 text-white opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                                aria-label={`Remove ${img.name}`}
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          )
                        })}

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex h-[50px] shrink-0 cursor-pointer items-center gap-1.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-xs font-semibold text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{copy.addImages}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="truncate pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                        {source.name} · {source.width}×{source.height}
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--pt-accent)] hover:underline"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{copy.addMoreBatch}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {preview && (
                <ImageRelayBar
                  currentToolId="workflows"
                  disabled={busy || zipProgress !== null}
                  getOutputFiles={getRelayOutputFiles}
                />
              )}
            </div>
          </div>
        </section>
      )}

      <p className="px-1 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
        {copy.footerSeoNote}
      </p>

      <ToolCoCreationSection
        toolId="workflows"
        toolName={copy.title}
        toolCode="BATCH"
        categoryId="workflows"
      />
    </div>
  )
}
