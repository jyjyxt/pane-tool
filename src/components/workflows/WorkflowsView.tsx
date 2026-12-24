import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Download,
  GitBranch,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
  type LoadedImage,
  type OutputImageFormat,
} from '#/tools/image/imageUtils'
import {
  BUILTIN_RECIPE_PRESETS,
  DEFAULT_IMAGE_RECIPE,
  decodeRecipeFromQuery,
  encodeRecipeToQuery,
  runImageRecipe,
  type ImageRecipe,
  type RecipeExportFormat,
  type RecipeFilterPreset,
  type RecipeResizeMode,
  type RecipeWatermarkPos,
} from '#/tools/image/recipeEngine'

const WORKFLOW_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    description: string
    copyRecipeLink: string
    copiedRecipeLink: string
    resetRecipe: string
    loadedFromLink: string
    presetsEyebrow: string
    presetsTitle: string
    pipelineEyebrow: string
    pipelineTitle: string
    previewEyebrow: string
    previewTitle: string
    downloadOne: string
    recipeNameLabel: string
    step1Title: string
    step2Title: string
    step3Title: string
    step4Title: string
    enabled: string
    off: string
    modeLabel: string
    modeFit: string
    modeCover: string
    maxWidth: string
    maxHeight: string
    filterPreset: string
    filterNone: string
    filterGrayscale: string
    filterVivid: string
    filterWarm: string
    filterCool: string
    filterHighContrast: string
    brightness: (v: number) => string
    contrast: (v: number) => string
    watermarkText: string
    watermarkTextPlaceholder: string
    watermarkTileToggle: string
    watermarkDensity: (pct: number) => string
    watermarkAngle: (deg: number) => string
    watermarkPos: string
    posBottomRight: string
    posBottomLeft: string
    posTopRight: string
    posTopLeft: string
    posCenter: string
    watermarkOpacity: (pct: number) => string
    watermarkSize: (px: number) => string
    watermarkColor: string
    watermarkStudioHint: string
    watermarkStudioLink: string
    outputFormat: string
    webpUnsupported: string
    quality: (q: number) => string
    filenameSuffix: string
    stripExifNote: string
    statOriginal: string
    statOutput: string
    statDelta: string
    statDimensions: string
    savedPct: (pct: string) => string
    largerPct: (pct: string) => string
    dropTitle: (pasteKey: string) => string
    dropSubtitle: string
    previewEmptyHint: string
    shareHint: string
  }
> = {
  en: {
    eyebrow: 'Image Recipe Pipeline',
    title: 'Multi-Step Image Recipes & Shareable Links',
    description:
      'Chain resize/crop, tone filters, watermark, EXIF stripping, and compression into a one-click batch pipeline. Works with local folders and shares via a pure URL — zero backend.',
    copyRecipeLink: 'Copy Recipe Link',
    copiedRecipeLink: 'Recipe Link Copied',
    resetRecipe: 'Reset',
    loadedFromLink: 'Loaded shared recipe parameters from URL link.',
    presetsEyebrow: 'Preset Gallery',
    presetsTitle: 'Ready-to-Use Recipes',
    pipelineEyebrow: 'Pipeline Steps',
    pipelineTitle: 'Configure Recipe',
    previewEyebrow: 'Live Output',
    previewTitle: 'Preview & Export',
    downloadOne: 'Download Output',
    recipeNameLabel: 'Recipe Name',
    step1Title: '1. Resize / Crop',
    step2Title: '2. Tone & Filter',
    step3Title: '3. Text Watermark',
    step4Title: '4. Format & Compress (EXIF Stripped)',
    enabled: 'ON',
    off: 'OFF',
    modeLabel: 'Sizing Mode',
    modeFit: 'Fit Within (Keep Ratio)',
    modeCover: 'Center Crop to Exact Ratio',
    maxWidth: 'Max / Target Width (px)',
    maxHeight: 'Max / Target Height (px)',
    filterPreset: 'Color Preset',
    filterNone: 'None',
    filterGrayscale: 'Grayscale',
    filterVivid: 'Vivid',
    filterWarm: 'Warm Film',
    filterCool: 'Cool Crisp',
    filterHighContrast: 'High Contrast',
    brightness: (v) => `Brightness: ${v}%`,
    contrast: (v) => `Contrast: ${v}%`,
    watermarkText: 'Watermark Text',
    watermarkTextPlaceholder: '© Your Name or DRAFT',
    watermarkTileToggle: 'Repeat / Tile across image',
    watermarkDensity: (pct) => `Repeat Density: ${pct}%`,
    watermarkAngle: (deg) => `Text Angle: ${deg}°`,
    watermarkPos: 'Placement',
    posBottomRight: 'Bottom Right',
    posBottomLeft: 'Bottom Left',
    posTopRight: 'Top Right',
    posTopLeft: 'Top Left',
    posCenter: 'Center',
    watermarkOpacity: (pct) => `Opacity: ${pct}%`,
    watermarkSize: (px) => `Font Size: ${px}px`,
    watermarkColor: 'Text Color',
    watermarkStudioHint: 'Need logo stamps, custom fonts, outlines, or blend modes?',
    watermarkStudioLink: 'Open Image Watermark Studio',
    outputFormat: 'Output Format',
    webpUnsupported: 'WebP (Unsupported)',
    quality: (q) => `Quality: ${q}%`,
    filenameSuffix: 'Filename Suffix',
    stripExifNote: 'Canvas re-encoding automatically removes camera EXIF & GPS metadata.',
    statOriginal: 'Original',
    statOutput: 'Recipe Output',
    statDelta: 'Size Change',
    statDimensions: 'Output Size',
    savedPct: (pct) => `-${pct}% smaller`,
    largerPct: (pct) => `+${pct}%`,
    dropTitle: (pasteKey) =>
      `Drop images, paste (${pasteKey}), or open a local folder to run this recipe`,
    dropSubtitle: 'Batch ZIP export, direct local folder write & Watch Folder mode supported',
    previewEmptyHint: 'Load an image or sample above to preview the pipeline live.',
    shareHint: 'Share this URL so teammates can run the exact same steps locally:',
  },
  'zh-CN': {
    eyebrow: '图像配方流水线',
    title: '多步图像配方与一键分享链接',
    description:
      '把「改尺寸/裁切 → 滤镜调色 → 文字水印 → 去 EXIF 与压缩转格式」串成一条一键流水线。支持本地文件夹直接批处理/监听，也能生成纯前端配方链接发给别人复用。',
    copyRecipeLink: '复制配方链接',
    copiedRecipeLink: '已复制配方链接',
    resetRecipe: '重置',
    loadedFromLink: '已从分享链接自动还原配方步骤与参数。',
    presetsEyebrow: '现成配方库',
    presetsTitle: '常用场景配方（点一下套用）',
    pipelineEyebrow: '步骤编排',
    pipelineTitle: '配置流水线步骤',
    previewEyebrow: '实时预览',
    previewTitle: '输出效果与导出',
    downloadOne: '下载当前结果',
    recipeNameLabel: '配方名称',
    step1Title: '1. 尺寸缩放 / 比例裁切',
    step2Title: '2. 滤镜与明暗调色',
    step3Title: '3. 文字水印',
    step4Title: '4. 输出格式与压缩（自动清空 EXIF）',
    enabled: '已开启',
    off: '已关闭',
    modeLabel: '尺寸模式',
    modeFit: '等比限制在最大宽高内',
    modeCover: '按目标宽高居中裁切',
    maxWidth: '目标 / 最大宽度 (px)',
    maxHeight: '目标 / 最大高度 (px)',
    filterPreset: '色调预设',
    filterNone: '原色',
    filterGrayscale: '黑白灰度',
    filterVivid: '色彩提鲜',
    filterWarm: '暖调胶片',
    filterCool: '冷调通透',
    filterHighContrast: '高对比度',
    brightness: (v) => `亮度：${v}%`,
    contrast: (v) => `对比度：${v}%`,
    watermarkText: '水印文字',
    watermarkTextPlaceholder: '输入水印文字，例如 © 你的昵称 / 仅供预览',
    watermarkTileToggle: '全图平铺重复水印',
    watermarkDensity: (pct) => `重复密度：${pct}%`,
    watermarkAngle: (deg) => `文字角度：${deg}°`,
    watermarkPos: '位置',
    posBottomRight: '右下角',
    posBottomLeft: '左下角',
    posTopRight: '右上角',
    posTopLeft: '左上角',
    posCenter: '正中',
    watermarkOpacity: (pct) => `透明度：${pct}%`,
    watermarkSize: (px) => `字号：${px}px`,
    watermarkColor: '文字颜色',
    watermarkStudioHint: '需要 Logo 水印、多字体、描边、底框或混合模式？',
    watermarkStudioLink: '打开图片水印工坊',
    outputFormat: '输出格式',
    webpUnsupported: 'WebP（不支持）',
    quality: (q) => `压缩质量：${q}%`,
    filenameSuffix: '输出文件名后缀',
    stripExifNote: 'Canvas 重绘会自动清空拍摄设备、GPS 定位等 EXIF 隐私信息。',
    statOriginal: '原图大小',
    statOutput: '配方输出',
    statDelta: '体积变化',
    statDimensions: '输出分辨率',
    savedPct: (pct) => `减小 ${pct}%`,
    largerPct: (pct) => `增加 ${pct}%`,
    dropTitle: (pasteKey) =>
      `拖入多张图片、粘贴 (${pasteKey}) 或打开本地文件夹，一键跑完当前配方`,
    dropSubtitle: '支持批量 ZIP、直接写入本地文件夹与监听文件夹自动处理',
    previewEmptyHint: '在上方载入图片或点击「加载示例图片」即可实时预览配方效果。',
    shareHint: '复制下方链接发给同事或存进书签，打开即可直接复用完全一致的步骤与参数：',
  },
  ja: {
    eyebrow: '画像レシピ連携',
    title: 'マルチステップ画像レシピ＆共有リンク',
    description:
      'リサイズ/切抜・フィルター・透かし・EXIF削除・形式変換圧縮を1クリックのパイプラインに統合。ローカルフォルダ一括処理やURL共有（サーバー不要）に対応します。',
    copyRecipeLink: 'レシピURLをコピー',
    copiedRecipeLink: 'URLをコピー済み',
    resetRecipe: 'リセット',
    loadedFromLink: '共有リンクからレシピ設定を読み込みました。',
    presetsEyebrow: 'プリセット集',
    presetsTitle: 'すぐ使える定番レシピ',
    pipelineEyebrow: 'パイプライン設定',
    pipelineTitle: 'ステップ編集',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: '出力結果と書き出し',
    downloadOne: 'この画像をダウンロード',
    recipeNameLabel: 'レシピ名',
    step1Title: '1. リサイズ / 中央クロップ',
    step2Title: '2. 色調フィルター',
    step3Title: '3. テキスト透かし',
    step4Title: '4. 形式変換・圧縮（EXIF自動削除）',
    enabled: 'ON',
    off: 'OFF',
    modeLabel: 'サイズ方式',
    modeFit: '縦横比を保って枠内に収める',
    modeCover: '指定サイズへ中央クロップ',
    maxWidth: '最大 / 目標幅 (px)',
    maxHeight: '最大 / 目標高さ (px)',
    filterPreset: 'プリセット',
    filterNone: 'なし',
    filterGrayscale: 'モノクロ',
    filterVivid: '鮮やか',
    filterWarm: 'ウォーム',
    filterCool: 'クール',
    filterHighContrast: '高コントラスト',
    brightness: (v) => `明るさ: ${v}%`,
    contrast: (v) => `コントラスト: ${v}%`,
    watermarkText: '透かしテキスト',
    watermarkTextPlaceholder: '© ブランド名 / SAMPLE など',
    watermarkTileToggle: '画像全体にタイル繰り返し',
    watermarkDensity: (pct) => `繰り返し密度: ${pct}%`,
    watermarkAngle: (deg) => `文字角度: ${deg}°`,
    watermarkPos: '配置',
    posBottomRight: '右下',
    posBottomLeft: '左下',
    posTopRight: '右上',
    posTopLeft: '左上',
    posCenter: '中央',
    watermarkOpacity: (pct) => `不透明度: ${pct}%`,
    watermarkSize: (px) => `文字サイズ: ${px}px`,
    watermarkColor: '文字色',
    watermarkStudioHint: 'ロゴ透かし・複数フォント・縁取り・描画モードが必要ですか？',
    watermarkStudioLink: '画像透かしスタジオを開く',
    outputFormat: '出力形式',
    webpUnsupported: 'WebP（非対応）',
    quality: (q) => `画質: ${q}%`,
    filenameSuffix: 'ファイル名末尾',
    stripExifNote: 'Canvas再描画により EXIF や GPS 位置情報は自動で削除されます。',
    statOriginal: '元ファイル',
    statOutput: '出力サイズ',
    statDelta: '容量変化',
    statDimensions: '出力解像度',
    savedPct: (pct) => `-${pct}% 削減`,
    largerPct: (pct) => `+${pct}%`,
    dropTitle: (pasteKey) =>
      `画像をドロップ、貼り付け (${pasteKey})、またはローカルフォルダを開いて一括実行`,
    dropSubtitle: 'ZIP一括・ローカルフォルダ直接保存・フォルダ監視に対応',
    previewEmptyHint: '上で画像を読み込むとレシピ結果がリアルタイム表示されます。',
    shareHint: 'このURLを共有すると同じ手順とパラメータをそのまま再現できます：',
  },
}

function StepToggleHeader({
  title,
  enabled,
  onToggle,
  enabledLabel,
  offLabel,
}: {
  title: string
  enabled: boolean
  onToggle: () => void
  enabledLabel: string
  offLabel: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
    >
      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">{title}</span>
      <span
        className={cn(
          'border px-2 py-0.5 pt-mono text-[0.75rem] font-bold transition-colors',
          enabled
            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
        )}
        style={{ borderRadius: 'var(--pt-radius-pill)' }}
      >
        {enabled ? enabledLabel : offLabel}
      </span>
    </button>
  )
}

const WORKFLOW_ANGLE_PRESETS = [-45, -24, 0, 45] as const

function safeHexForColorInput(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback
}

export function WorkflowsView({ initialRecipeParam }: { initialRecipeParam?: string }) {
  const { locale, messages } = useI18n()
  const copy = useLocalizedCopy(WORKFLOW_COPY)
  const shortcuts = useShortcutLabels()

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

  const batchRef = useRef<LoadedImage[]>(batch)
  batchRef.current = batch
  const previewUrlRef = useRef<string | null>(null)
  const previewRunIdRef = useRef(0)

  const applyRecipeState = useCallback((next: ImageRecipe) => {
    setRecipe(next)
    setMaxWidthDraft(String(next.resize.maxWidth))
    setMaxHeightDraft(String(next.resize.maxHeight))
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

  // Hydrate recipe from client URL search param if navigated directly
  useEffect(() => {
    if (typeof window === 'undefined') return
    const param = new URLSearchParams(window.location.search).get('recipe')
    const decoded = decodeRecipeFromQuery(param)
    if (decoded) {
      applyRecipeState(decoded)
      setLoadedFromLink(true)
    }
  }, [initialRecipeParam, applyRecipeState])

  // Clean up object URLs on unmount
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
    const loaded: LoadedImage[] = []
    for (const f of files) {
      try {
        loaded.push(await loadImageFromFile(f))
      } catch {
        // skip invalid image
      }
    }
    if (loaded.length > 0) {
      const wasEmpty = batchRef.current.length === 0
      setBatch((prev) => [...prev, ...loaded])
      if (wasEmpty) setActiveIndex(0)
    }
  }, [])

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
  }, [])

  // Live preview of active image with current recipe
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
        if (oldUrl) URL.revokeObjectURL(oldUrl)
      } finally {
        if (previewRunIdRef.current === runId) setBusy(false)
      }
    }, 90)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, recipe])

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
      // ignore clipboard errors
    }
  }

  const processBatchItem = useCallback(
    async (img: LoadedImage) => {
      const res = await runImageRecipe(img, recipe)
      return { name: res.name, blob: res.blob }
    },
    [recipe],
  )

  const deltaPct =
    source && preview && source.size > 0
      ? ((source.size - preview.blob.size) / source.size) * 100
      : 0

  return (
    <div className="space-y-5">
      <div className="pt-top-rule" />

      {/* Header */}
      <header className="pt-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <GitBranch className="h-6 w-6 stroke-[1.6]" />
            </div>
            <div>
              <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-[var(--pt-ink-muted)]">
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{copy.eyebrow}</ToolBadge>
                  </li>
                </ol>
              </nav>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {copy.title}
              </h1>
              <p className="mt-1 max-w-3xl text-sm text-[var(--pt-ink-soft)]">
                {copy.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => void handleCopyShareLink()}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? copy.copiedRecipeLink : copy.copyRecipeLink}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                applyRecipeState(DEFAULT_IMAGE_RECIPE)
                setLoadedFromLink(false)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetRecipe}</span>
            </ToolButton>
          </div>
        </div>

        {loadedFromLink && (
          <div
            className="mt-3 flex items-center gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{copy.loadedFromLink}</span>
          </div>
        )}
      </header>

      {/* Preset Gallery */}
      <ToolPanel eyebrow={copy.presetsEyebrow} title={copy.presetsTitle}>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {BUILTIN_RECIPE_PRESETS.map((preset) => {
            const pCopy = preset.copy[locale]
            const active = recipe.name === preset.recipe.name
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyRecipeState(preset.recipe)
                  setLoadedFromLink(false)
                }}
                className={cn(
                  'flex cursor-pointer flex-col justify-between border p-3 text-left transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div>
                  <div className="text-xs font-bold text-[var(--pt-ink)]">
                    {pCopy.name}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[var(--pt-ink-muted)]">
                    {pCopy.summary}
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {pCopy.steps.map((step) => (
                    <span
                      key={step}
                      className="border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1.5 py-0.5 pt-mono text-[0.75rem] text-[var(--pt-ink-soft)]"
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
      </ToolPanel>

      {/* Dropzone + Batch/Local Folder Controls */}
      <ImageDropzone
        multiple
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        title={copy.dropTitle(shortcuts.paste)}
        subtitle={copy.dropSubtitle}
        onClear={handleClearBatch}
      />

      <BatchQueueBar
        items={batch}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
        onRemove={handleRemoveBatchItem}
        onClearAll={handleClearBatch}
        processItem={processBatchItem}
        zipFilename={`recipe-batch-${batch.length}.zip`}
      />

      {/* Main Split Workspace: Steps Config + Live Preview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[400px_1fr]">
        {/* Pipeline Steps Editor */}
        <ToolPanel
          eyebrow={copy.pipelineEyebrow}
          title={copy.pipelineTitle}
          actions={<SlidersHorizontal className="h-4 w-4 text-[var(--pt-accent)]" />}
        >
          <div className="space-y-4">
            <ToolField label={copy.recipeNameLabel}>
              <ToolInput
                value={recipe.name}
                onChange={(e) =>
                  setRecipe((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </ToolField>

            {/* Step 1: Resize / Crop */}
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <StepToggleHeader
                title={copy.step1Title}
                enabled={recipe.resize.enabled}
                enabledLabel={copy.enabled}
                offLabel={copy.off}
                onToggle={() =>
                  setRecipe((prev) => ({
                    ...prev,
                    resize: { ...prev.resize, enabled: !prev.resize.enabled },
                  }))
                }
              />
              {recipe.resize.enabled && (
                <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <ToolField label={copy.modeLabel}>
                    <ToolSelect
                      value={recipe.resize.mode}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          resize: {
                            ...prev.resize,
                            mode: e.target.value as RecipeResizeMode,
                          },
                        }))
                      }
                    >
                      <option value="fit">{copy.modeFit}</option>
                      <option value="cover">{copy.modeCover}</option>
                    </ToolSelect>
                  </ToolField>
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.maxWidth}>
                      <ToolInput
                        type="number"
                        min={64}
                        max={8192}
                        value={maxWidthDraft}
                        onChange={(e) => {
                          const raw = e.target.value
                          setMaxWidthDraft(raw)
                          const n = Number(raw)
                          if (Number.isFinite(n) && n >= 64 && n <= 8192) {
                            setRecipe((prev) => ({
                              ...prev,
                              resize: { ...prev.resize, maxWidth: Math.round(n) },
                            }))
                          }
                        }}
                        onBlur={() => {
                          const n = Number(maxWidthDraft)
                          const clamped = Number.isFinite(n)
                            ? Math.max(64, Math.min(8192, Math.round(n)))
                            : recipe.resize.maxWidth
                          setMaxWidthDraft(String(clamped))
                          setRecipe((prev) => ({
                            ...prev,
                            resize: { ...prev.resize, maxWidth: clamped },
                          }))
                        }}
                      />
                    </ToolField>
                    <ToolField label={copy.maxHeight}>
                      <ToolInput
                        type="number"
                        min={64}
                        max={8192}
                        value={maxHeightDraft}
                        onChange={(e) => {
                          const raw = e.target.value
                          setMaxHeightDraft(raw)
                          const n = Number(raw)
                          if (Number.isFinite(n) && n >= 64 && n <= 8192) {
                            setRecipe((prev) => ({
                              ...prev,
                              resize: { ...prev.resize, maxHeight: Math.round(n) },
                            }))
                          }
                        }}
                        onBlur={() => {
                          const n = Number(maxHeightDraft)
                          const clamped = Number.isFinite(n)
                            ? Math.max(64, Math.min(8192, Math.round(n)))
                            : recipe.resize.maxHeight
                          setMaxHeightDraft(String(clamped))
                          setRecipe((prev) => ({
                            ...prev,
                            resize: { ...prev.resize, maxHeight: clamped },
                          }))
                        }}
                      />
                    </ToolField>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Filter */}
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <StepToggleHeader
                title={copy.step2Title}
                enabled={recipe.filter.enabled}
                enabledLabel={copy.enabled}
                offLabel={copy.off}
                onToggle={() =>
                  setRecipe((prev) => ({
                    ...prev,
                    filter: { ...prev.filter, enabled: !prev.filter.enabled },
                  }))
                }
              />
              {recipe.filter.enabled && (
                <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <ToolField label={copy.filterPreset}>
                    <ToolSelect
                      value={recipe.filter.preset}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          filter: {
                            ...prev.filter,
                            preset: e.target.value as RecipeFilterPreset,
                          },
                        }))
                      }
                    >
                      <option value="none">{copy.filterNone}</option>
                      <option value="vivid">{copy.filterVivid}</option>
                      <option value="warm">{copy.filterWarm}</option>
                      <option value="cool">{copy.filterCool}</option>
                      <option value="high-contrast">{copy.filterHighContrast}</option>
                      <option value="grayscale">{copy.filterGrayscale}</option>
                    </ToolSelect>
                  </ToolField>
                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={copy.brightness(recipe.filter.brightness)}>
                      <input
                        type="range"
                        min={60}
                        max={140}
                        value={recipe.filter.brightness}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            filter: {
                              ...prev.filter,
                              brightness: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                    <ToolField label={copy.contrast(recipe.filter.contrast)}>
                      <input
                        type="range"
                        min={60}
                        max={140}
                        value={recipe.filter.contrast}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            filter: {
                              ...prev.filter,
                              contrast: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Watermark */}
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <StepToggleHeader
                title={copy.step3Title}
                enabled={recipe.watermark.enabled}
                enabledLabel={copy.enabled}
                offLabel={copy.off}
                onToggle={() =>
                  setRecipe((prev) => ({
                    ...prev,
                    watermark: {
                      ...prev.watermark,
                      enabled: !prev.watermark.enabled,
                    },
                  }))
                }
              />
              {recipe.watermark.enabled && (
                <div className="space-y-3 border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <ToolField label={copy.watermarkText}>
                    <ToolInput
                      value={recipe.watermark.text}
                      placeholder={copy.watermarkTextPlaceholder}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          watermark: { ...prev.watermark, text: e.target.value },
                        }))
                      }
                    />
                  </ToolField>

                  <ToolToggle
                    checked={recipe.watermark.tiled}
                    onChange={(nextTiled) =>
                      setRecipe((prev) => ({
                        ...prev,
                        watermark: {
                          ...prev.watermark,
                          tiled: nextTiled,
                          angle:
                            nextTiled && prev.watermark.angle === 0
                              ? -24
                              : !nextTiled && prev.watermark.angle === -24
                                ? 0
                                : prev.watermark.angle,
                        },
                      }))
                    }
                    label={copy.watermarkTileToggle}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    {recipe.watermark.tiled ? (
                      <ToolField
                        label={copy.watermarkDensity(recipe.watermark.density)}
                      >
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={recipe.watermark.density}
                          aria-label={copy.watermarkDensity(
                            recipe.watermark.density,
                          )}
                          onChange={(e) =>
                            setRecipe((prev) => ({
                              ...prev,
                              watermark: {
                                ...prev.watermark,
                                density: Number(e.target.value),
                              },
                            }))
                          }
                          className="mt-2.5 w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    ) : (
                      <ToolField label={copy.watermarkPos}>
                        <ToolSelect
                          value={recipe.watermark.position}
                          onChange={(e) =>
                            setRecipe((prev) => ({
                              ...prev,
                              watermark: {
                                ...prev.watermark,
                                position: e.target.value as RecipeWatermarkPos,
                              },
                            }))
                          }
                        >
                          <option value="bottom-right">{copy.posBottomRight}</option>
                          <option value="bottom-left">{copy.posBottomLeft}</option>
                          <option value="top-right">{copy.posTopRight}</option>
                          <option value="top-left">{copy.posTopLeft}</option>
                          <option value="center">{copy.posCenter}</option>
                        </ToolSelect>
                      </ToolField>
                    )}

                    <ToolField label={copy.watermarkColor}>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={safeHexForColorInput(
                            recipe.watermark.color,
                            '#ffffff',
                          )}
                          aria-label={copy.watermarkColor}
                          onChange={(e) =>
                            setRecipe((prev) => ({
                              ...prev,
                              watermark: {
                                ...prev.watermark,
                                color: e.target.value,
                              },
                            }))
                          }
                          className="h-9 w-10 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                        />
                        <ToolInput
                          value={recipe.watermark.color}
                          onChange={(e) =>
                            setRecipe((prev) => ({
                              ...prev,
                              watermark: {
                                ...prev.watermark,
                                color: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </ToolField>
                  </div>

                  <div className="space-y-1.5">
                    <ToolField label={copy.watermarkAngle(recipe.watermark.angle)}>
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        value={recipe.watermark.angle}
                        aria-label={copy.watermarkAngle(recipe.watermark.angle)}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            watermark: {
                              ...prev.watermark,
                              angle: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                    <div className="flex gap-1">
                      {WORKFLOW_ANGLE_PRESETS.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          data-active={recipe.watermark.angle === deg}
                          onClick={() =>
                            setRecipe((prev) => ({
                              ...prev,
                              watermark: { ...prev.watermark, angle: deg },
                            }))
                          }
                          className="pt-tab flex-1 cursor-pointer px-1.5 py-0.5 pt-mono text-[11px]"
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <ToolField
                      label={copy.watermarkOpacity(
                        Math.round(recipe.watermark.opacity * 100),
                      )}
                    >
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round(recipe.watermark.opacity * 100)}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            watermark: {
                              ...prev.watermark,
                              opacity: Number(e.target.value) / 100,
                            },
                          }))
                        }
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                    <ToolField label={copy.watermarkSize(recipe.watermark.size)}>
                      <input
                        type="range"
                        min={14}
                        max={96}
                        value={recipe.watermark.size}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            watermark: {
                              ...prev.watermark,
                              size: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2 text-[11px] text-[var(--pt-ink-muted)]">
                    <span>{copy.watermarkStudioHint}</span>
                    <Link
                      to="/tools/$toolId"
                      params={{ toolId: 'image-watermark' }}
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--pt-accent)] hover:underline"
                    >
                      <span>{copy.watermarkStudioLink}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Step 4: Output Format */}
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                {copy.step4Title}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.outputFormat}>
                  <ToolSelect
                    value={recipe.export.format}
                    onChange={(e) =>
                      setRecipe((prev) => ({
                        ...prev,
                        export: {
                          ...prev.export,
                          format: e.target.value as RecipeExportFormat,
                        },
                      }))
                    }
                  >
                    <option value="image/webp" disabled={!webpSupported}>
                      {webpSupported ? 'WebP' : copy.webpUnsupported}
                    </option>
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/png">PNG (Lossless)</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.filenameSuffix}>
                  <ToolInput
                    value={recipe.export.suffix}
                    onChange={(e) =>
                      setRecipe((prev) => ({
                        ...prev,
                        export: { ...prev.export, suffix: e.target.value },
                      }))
                    }
                  />
                </ToolField>
              </div>
              {recipe.export.format !== 'image/png' && (
                <ToolField label={copy.quality(recipe.export.quality)}>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={recipe.export.quality}
                    onChange={(e) =>
                      setRecipe((prev) => ({
                        ...prev,
                        export: {
                          ...prev.export,
                          quality: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}
              <p className="text-xs text-[var(--pt-ink-muted)]">
                {copy.stripExifNote}
              </p>
            </div>
          </div>
        </ToolPanel>

        {/* Preview + Shareable Link */}
        <div className="space-y-4">
          {source && preview && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile
                  label={copy.statOriginal}
                  value={formatBytes(source.size)}
                  sub={`${source.width} × ${source.height}`}
                />
                <StatTile
                  label={copy.statOutput}
                  value={formatBytes(preview.blob.size)}
                  sub={
                    (preview.blob.type as OutputImageFormat) in FORMAT_META
                      ? FORMAT_META[preview.blob.type as OutputImageFormat].label
                      : FORMAT_META[recipe.export.format].label
                  }
                />
                <StatTile
                  label={copy.statDelta}
                  value={
                    deltaPct >= 0
                      ? copy.savedPct(deltaPct.toFixed(1))
                      : copy.largerPct(Math.abs(deltaPct).toFixed(1))
                  }
                  sub={preview.name}
                />
                <StatTile
                  label={copy.statDimensions}
                  value={`${preview.width} × ${preview.height}`}
                  sub={recipe.resize.enabled ? recipe.resize.mode : '100%'}
                />
              </div>

              <ImageRelayBar
                currentToolId="workflows"
                disabled={busy}
                getOutputFiles={() => [
                  new File([preview.blob], preview.name, {
                    type: preview.blob.type || recipe.export.format,
                  }),
                ]}
              />
            </>
          )}

          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
            actions={
              preview && (
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => downloadBlob(preview.blob, preview.name)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadOne}</span>
                </ToolButton>
              )
            }
          >
            {preview ? (
              <CheckerboardStage className="min-h-[360px]">
                <img
                  src={preview.url}
                  alt={preview.name}
                  className="max-h-[520px] max-w-full object-contain"
                />
              </CheckerboardStage>
            ) : (
              <div className="flex min-h-[260px] items-center justify-center border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-6 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.previewEmptyHint}
              </div>
            )}
          </ToolPanel>

          {/* Shareable Pure-Frontend Recipe URL */}
          <div
            className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="text-xs text-[var(--pt-ink-soft)]">{copy.shareHint}</div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolInput
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 pt-mono text-xs"
              />
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyShareLink()}
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                <span>{copiedLink ? copy.copiedRecipeLink : copy.copyRecipeLink}</span>
              </ToolButton>
            </div>
          </div>
        </div>
      </div>

      <ToolCoCreationSection
        toolId="workflows"
        toolName={copy.title}
        toolCode="FLOW"
        categoryId="workflows"
      />
    </div>
  )
}
