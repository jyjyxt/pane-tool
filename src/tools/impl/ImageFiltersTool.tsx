import { Download, Eye, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

interface FilterState {
  brightness: number
  contrast: number
  saturate: number
  hue: number
  grayscale: number
  sepia: number
  invert: number
  blur: number
  vignette: number
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0,
  vignette: 0,
}

type PresetId =
  | 'original'
  | 'ukiyoWarm'
  | 'noirBw'
  | 'vintageFilm'
  | 'crispPunch'
  | 'coolMatte'
  | 'negative'

const PRESETS: Array<{ id: PresetId; values: Partial<FilterState> }> = [
  { id: 'original', values: {} },
  {
    id: 'ukiyoWarm',
    values: { contrast: 108, saturate: 118, sepia: 22, vignette: 25 },
  },
  {
    id: 'noirBw',
    values: { grayscale: 100, contrast: 132, brightness: 96, vignette: 35 },
  },
  {
    id: 'vintageFilm',
    values: { contrast: 92, saturate: 82, sepia: 38, brightness: 105, vignette: 30 },
  },
  {
    id: 'crispPunch',
    values: { contrast: 122, saturate: 128, brightness: 102 },
  },
  {
    id: 'coolMatte',
    values: { hue: 190, saturate: 75, contrast: 95, brightness: 104 },
  },
  {
    id: 'negative',
    values: { invert: 100 },
  },
]

const SLIDER_CONFIGS: Array<{
  key: keyof FilterState
  min: number
  max: number
  unit: string
}> = [
  { key: 'brightness', min: 20, max: 200, unit: '%' },
  { key: 'contrast', min: 20, max: 200, unit: '%' },
  { key: 'saturate', min: 0, max: 250, unit: '%' },
  { key: 'hue', min: -180, max: 180, unit: '°' },
  { key: 'grayscale', min: 0, max: 100, unit: '%' },
  { key: 'sepia', min: 0, max: 100, unit: '%' },
  { key: 'invert', min: 0, max: 100, unit: '%' },
  { key: 'blur', min: 0, max: 20, unit: 'px' },
  { key: 'vignette', min: 0, max: 100, unit: '%' },
]

interface ImageFiltersCopy {
  presets: Record<PresetId, string>
  sliders: Record<keyof FilterState, string>
  controlsEyebrow: string
  controlsTitle: string
  reset: string
  quickPresets: string
  outputFormat: string
  formatPng: string
  formatWebp: string
  formatJpeg: string
  previewEyebrow: string
  previewOriginalTitle: string
  previewFilteredTitle: string
  viewingOriginal: string
  compareOriginal: string
  save: string
  saveWithSize: (size: string) => string
  originalPreviewAlt: string
  filteredPreviewAlt: string
}

const IMAGE_FILTERS_COPY: Record<LocaleId, ImageFiltersCopy> = {
  en: {
    presets: {
      original: 'Original',
      ukiyoWarm: 'Ukiyo Warm',
      noirBw: 'Noir B&W',
      vintageFilm: 'Vintage Film',
      crispPunch: 'Crisp Punch',
      coolMatte: 'Cool Matte',
      negative: 'Negative',
    },
    sliders: {
      brightness: 'Brightness',
      contrast: 'Contrast',
      saturate: 'Saturation',
      hue: 'Hue Rotate',
      grayscale: 'Grayscale',
      sepia: 'Sepia',
      invert: 'Invert',
      blur: 'Blur',
      vignette: 'Vignette',
    },
    controlsEyebrow: 'Tone & Color',
    controlsTitle: 'Adjustments & Presets',
    reset: 'Reset',
    quickPresets: 'Quick Presets',
    outputFormat: 'Output Format',
    formatPng: 'PNG (Lossless)',
    formatWebp: 'WebP (92%)',
    formatJpeg: 'JPEG (92%)',
    previewEyebrow: 'Canvas Preview',
    previewOriginalTitle: 'Original Image',
    previewFilteredTitle: 'Filtered Result',
    viewingOriginal: 'Viewing Original',
    compareOriginal: 'Compare Original',
    save: 'Save',
    saveWithSize: (size) => `Save (${size})`,
    originalPreviewAlt: 'Original preview',
    filteredPreviewAlt: 'Filtered preview',
  },
  'zh-CN': {
    presets: {
      original: '原图',
      ukiyoWarm: '浮世暖调',
      noirBw: '黑白胶片',
      vintageFilm: '复古胶卷',
      crispPunch: '通透鲜明',
      coolMatte: '冷调哑光',
      negative: '负片反色',
    },
    sliders: {
      brightness: '亮度',
      contrast: '对比度',
      saturate: '饱和度',
      hue: '色相旋转',
      grayscale: '黑白灰度',
      sepia: '复古棕褐',
      invert: '颜色反转',
      blur: '模糊',
      vignette: '暗角',
    },
    controlsEyebrow: '色调与色彩',
    controlsTitle: '调节参数与预设',
    reset: '重置',
    quickPresets: '快捷预设',
    outputFormat: '输出格式',
    formatPng: 'PNG（无损）',
    formatWebp: 'WebP（92%）',
    formatJpeg: 'JPEG（92%）',
    previewEyebrow: '画布预览',
    previewOriginalTitle: '原始图片',
    previewFilteredTitle: '滤镜效果',
    viewingOriginal: '正在查看原图',
    compareOriginal: '对比原图',
    save: '保存',
    saveWithSize: (size) => `保存 (${size})`,
    originalPreviewAlt: '原图预览',
    filteredPreviewAlt: '滤镜预览',
  },
  ja: {
    presets: {
      original: 'オリジナル',
      ukiyoWarm: '浮世ウォーム',
      noirBw: 'ノワール白黒',
      vintageFilm: 'ヴィンテージ',
      crispPunch: '鮮明コントラスト',
      coolMatte: 'クールマット',
      negative: 'ネガ反転',
    },
    sliders: {
      brightness: '明るさ',
      contrast: 'コントラスト',
      saturate: '彩度',
      hue: '色相回転',
      grayscale: 'グレースケール',
      sepia: 'セピア',
      invert: '階調反転',
      blur: 'ぼかし',
      vignette: '周辺減光',
    },
    controlsEyebrow: '色調・カラー',
    controlsTitle: '調整とプリセット',
    reset: 'リセット',
    quickPresets: 'クイックプリセット',
    outputFormat: '出力形式',
    formatPng: 'PNG（可逆圧縮）',
    formatWebp: 'WebP（92%）',
    formatJpeg: 'JPEG（92%）',
    previewEyebrow: 'キャンバスプレビュー',
    previewOriginalTitle: '元画像',
    previewFilteredTitle: 'フィルター適用後',
    viewingOriginal: '元画像を表示中',
    compareOriginal: '元画像と比較',
    save: '保存',
    saveWithSize: (size) => `保存 (${size})`,
    originalPreviewAlt: '元画像プレビュー',
    filteredPreviewAlt: 'フィルタープレビュー',
  },
}

function buildCssFilter(f: FilterState): string {
  return [
    `brightness(${f.brightness}%)`,
    `contrast(${f.contrast}%)`,
    `saturate(${f.saturate}%)`,
    `hue-rotate(${f.hue}deg)`,
    `grayscale(${f.grayscale}%)`,
    `sepia(${f.sepia}%)`,
    `invert(${f.invert}%)`,
    `blur(${f.blur}px)`,
  ].join(' ')
}

export function ImageFiltersTool() {
  const copy = useLocalizedCopy(IMAGE_FILTERS_COPY)
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [showOriginal, setShowOriginal] = useState(false)
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  useEffect(() => {
    if (!source) {
      setOutBlob(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    let cancelled = false
    const render = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = source.width
      canvas.height = source.height
      const ctx = canvas.getContext('2d')!
      ctx.filter = buildCssFilter(filters)
      ctx.drawImage(source.element, 0, 0, source.width, source.height)
      ctx.filter = 'none'

      if (filters.vignette > 0) {
        const cx = source.width / 2
        const cy = source.height / 2
        const r = Math.hypot(cx, cy)
        const grad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r)
        grad.addColorStop(0, 'rgba(0,0,0,0)')
        grad.addColorStop(1, `rgba(0,0,0,${(filters.vignette / 100) * 0.85})`)
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, source.width, source.height)
      }

      const blob = await canvasToBlob(canvas, format, 0.92)
      if (cancelled) return
      const url = URL.createObjectURL(blob)
      setOutBlob(blob)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
    }

    const t = window.setTimeout(render, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, filters, format])

  const update = (key: keyof FilterState, value: number) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = FORMAT_META[format].ext
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-filtered.${ext}`)
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        onClear={() => {
          setSource((prev) => {
            revokeLoadedImage(prev)
            return null
          })
        }}
      />

      {source && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
          <ToolPanel
            eyebrow={copy.controlsEyebrow}
            title={copy.controlsTitle}
            actions={
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.reset}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div>
                <div className="pt-label mb-1.5">{copy.quickPresets}</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setFilters({ ...DEFAULT_FILTERS, ...p.values })}
                      className="pt-chip px-2.5 py-1 text-[11px]"
                    >
                      {copy.presets[p.id]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {SLIDER_CONFIGS.map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="pt-label">{copy.sliders[s.key]}</span>
                      <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink)]">
                        {filters[s.key]}
                        {s.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      value={filters[s.key]}
                      aria-label={copy.sliders[s.key]}
                      onChange={(e) => update(s.key, Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                ))}
              </div>

              <ToolField label={copy.outputFormat}>
                <ToolSelect
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')
                  }
                >
                  <option value="image/png">{copy.formatPng}</option>
                  <option value="image/webp">{copy.formatWebp}</option>
                  <option value="image/jpeg">{copy.formatJpeg}</option>
                </ToolSelect>
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.previewEyebrow}
            title={showOriginal ? copy.previewOriginalTitle : copy.previewFilteredTitle}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  variant={showOriginal ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setShowOriginal((v) => !v)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{showOriginal ? copy.viewingOriginal : copy.compareOriginal}</span>
                </ToolButton>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!outBlob}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{outBlob ? copy.saveWithSize(formatBytes(outBlob.size)) : copy.save}</span>
                </ToolButton>
              </div>
            }
          >
            <CheckerboardStage className="min-h-[380px]">
              <img
                src={showOriginal ? source.url : (previewUrl ?? source.url)}
                alt={showOriginal ? copy.originalPreviewAlt : copy.filteredPreviewAlt}
                className="max-h-[500px] max-w-full object-contain"
              />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
