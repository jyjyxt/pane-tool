import { Link } from '@tanstack/react-router'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { ToolField, ToolInput, cn } from '#/components/ui/Primitives'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import type {
  ImageRecipe,
  RecipeExportFormat,
  RecipeFilterPreset,
  RecipeResizeMode,
  RecipeWatermarkPos,
} from '#/tools/image/recipeEngine'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { WorkflowCopy } from './workflowsCopy'

export interface ExpandedStepsState {
  resize: boolean
  filter: boolean
  watermark: boolean
  export: boolean
}

const SIZE_QUICK_PRESETS: ReadonlyArray<{
  label: string
  w: number
  h: number
  mode: RecipeResizeMode
}> = [
  { label: '1080px', w: 1080, h: 1920, mode: 'fit' },
  { label: '1280px', w: 1280, h: 1280, mode: 'fit' },
  { label: '1920px', w: 1920, h: 1920, mode: 'fit' },
  { label: '3:4', w: 1080, h: 1440, mode: 'cover' },
  { label: '1:1', w: 1200, h: 1200, mode: 'cover' },
]

const ANGLE_PRESETS = [-45, -24, 0, 45] as const
const WATERMARK_COLOR_SWATCHES = ['#ffffff', '#111111', '#facc15', '#ef4444'] as const

function safeHexForColorInput(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback
}

function StepSection({
  title,
  summary,
  summaryTone = 'neutral',
  enabled,
  alwaysOn = false,
  expanded,
  onToggleExpand,
  onToggleEnabled,
  children,
}: {
  title: string
  summary: string
  summaryTone?: 'neutral' | 'accent' | 'warn'
  enabled: boolean
  alwaysOn?: boolean
  expanded: boolean
  onToggleExpand: () => void
  onToggleEnabled?: () => void
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'border transition-colors',
        enabled
          ? 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]'
          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]',
      )}
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={enabled || alwaysOn ? onToggleExpand : onToggleEnabled}
          aria-expanded={enabled && expanded}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)] transition-transform',
              enabled && expanded ? 'rotate-0' : '-rotate-90',
            )}
          />
          <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
            {title}
          </span>
          <span
            className={cn(
              'ml-auto truncate border px-1.5 py-0.5 pt-mono text-[11px] font-semibold',
              summaryTone === 'warn'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : summaryTone === 'accent'
                  ? 'border-[var(--pt-accent)]/35 bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            {summary}
          </span>
        </button>

        {!alwaysOn && onToggleEnabled && (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={title}
            onClick={onToggleEnabled}
            className={cn(
              'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center border transition-colors',
              enabled
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <span
              className={cn(
                'inline-block h-3.5 w-3.5 rounded-full transition-transform',
                enabled
                  ? 'translate-x-4 bg-[var(--pt-accent-ink)]'
                  : 'translate-x-0.5 bg-[var(--pt-ink-muted)]',
              )}
            />
          </button>
        )}
      </div>

      {expanded && enabled && (
        <div className="space-y-3 border-t border-[var(--pt-border-subtle)] px-3 py-3">
          {children}
        </div>
      )}
    </div>
  )
}

export function WorkflowStepsPanel({
  copy,
  recipe,
  setRecipe,
  expandedSteps,
  setExpandedSteps,
  maxWidthDraft,
  setMaxWidthDraft,
  maxHeightDraft,
  setMaxHeightDraft,
  webpSupported,
  watermarkInputRef,
  watermarkNeedsText,
  resizeSummary,
  filterSummary,
  watermarkSummary,
  exportSummary,
  filterLabels,
  posLabels,
}: {
  copy: WorkflowCopy
  recipe: ImageRecipe
  setRecipe: Dispatch<SetStateAction<ImageRecipe>>
  expandedSteps: ExpandedStepsState
  setExpandedSteps: Dispatch<SetStateAction<ExpandedStepsState>>
  maxWidthDraft: string
  setMaxWidthDraft: (v: string) => void
  maxHeightDraft: string
  setMaxHeightDraft: (v: string) => void
  webpSupported: boolean
  watermarkInputRef: RefObject<HTMLInputElement | null>
  watermarkNeedsText: boolean
  resizeSummary: string
  filterSummary: string
  watermarkSummary: string
  exportSummary: string
  filterLabels: Record<RecipeFilterPreset, string>
  posLabels: Record<RecipeWatermarkPos, string>
}) {
  return (
    <div className="space-y-2.5">
      {/* Step 1: Resize / Crop */}
      <StepSection
        title={copy.step1Title}
        summary={resizeSummary}
        summaryTone={recipe.resize.enabled ? 'accent' : 'neutral'}
        enabled={recipe.resize.enabled}
        expanded={expandedSteps.resize}
        onToggleExpand={() =>
          setExpandedSteps((prev) => ({ ...prev, resize: !prev.resize }))
        }
        onToggleEnabled={() => {
          const nextEnabled = !recipe.resize.enabled
          setRecipe((prev) => ({
            ...prev,
            resize: { ...prev.resize, enabled: nextEnabled },
          }))
          setExpandedSteps((prev) => ({ ...prev, resize: nextEnabled }))
        }}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {(['fit', 'cover'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              data-active={recipe.resize.mode === mode}
              onClick={() =>
                setRecipe((prev) => ({
                  ...prev,
                  resize: { ...prev.resize, mode },
                }))
              }
              className="pt-tab cursor-pointer px-2 py-1.5 text-center text-xs font-semibold"
            >
              {mode === 'fit' ? copy.modeFit : copy.modeCover}
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
            {copy.quickSizes}
          </span>
          <div className="flex flex-wrap gap-1">
            {SIZE_QUICK_PRESETS.map((sz) => {
              const active =
                recipe.resize.mode === sz.mode &&
                recipe.resize.maxWidth === sz.w &&
                recipe.resize.maxHeight === sz.h
              return (
                <button
                  key={sz.label}
                  type="button"
                  data-active={active}
                  onClick={() => {
                    setMaxWidthDraft(String(sz.w))
                    setMaxHeightDraft(String(sz.h))
                    setRecipe((prev) => ({
                      ...prev,
                      resize: {
                        ...prev.resize,
                        mode: sz.mode,
                        maxWidth: sz.w,
                        maxHeight: sz.h,
                      },
                    }))
                  }}
                  className="pt-tab cursor-pointer px-2 py-0.5 pt-mono text-[11px] font-semibold"
                >
                  {sz.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ToolField label={copy.maxWidth}>
            <ToolInput
              size="sm"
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
              size="sm"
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
      </StepSection>

      {/* Step 2: Tone & Filter */}
      <StepSection
        title={copy.step2Title}
        summary={filterSummary}
        summaryTone={recipe.filter.enabled ? 'accent' : 'neutral'}
        enabled={recipe.filter.enabled}
        expanded={expandedSteps.filter}
        onToggleExpand={() =>
          setExpandedSteps((prev) => ({ ...prev, filter: !prev.filter }))
        }
        onToggleEnabled={() => {
          const nextEnabled = !recipe.filter.enabled
          setRecipe((prev) => ({
            ...prev,
            filter: {
              ...prev.filter,
              enabled: nextEnabled,
              preset:
                nextEnabled &&
                prev.filter.preset === 'none' &&
                prev.filter.brightness === 100 &&
                prev.filter.contrast === 100
                  ? 'vivid'
                  : prev.filter.preset,
            },
          }))
          setExpandedSteps((prev) => ({ ...prev, filter: nextEnabled }))
        }}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {(
            ['none', 'vivid', 'warm', 'cool', 'high-contrast', 'grayscale'] as const
          ).map((presetKey) => (
            <button
              key={presetKey}
              type="button"
              data-active={recipe.filter.preset === presetKey}
              onClick={() =>
                setRecipe((prev) => ({
                  ...prev,
                  filter: { ...prev.filter, preset: presetKey },
                }))
              }
              className="pt-tab cursor-pointer px-2 py-1.5 text-center text-xs font-semibold"
            >
              {filterLabels[presetKey]}
            </button>
          ))}
        </div>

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
                  filter: { ...prev.filter, brightness: Number(e.target.value) },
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
                  filter: { ...prev.filter, contrast: Number(e.target.value) },
                }))
              }
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>

        {(recipe.filter.brightness !== 100 || recipe.filter.contrast !== 100) && (
          <button
            type="button"
            onClick={() =>
              setRecipe((prev) => ({
                ...prev,
                filter: { ...prev.filter, brightness: 100, contrast: 100 },
              }))
            }
            className="cursor-pointer pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]"
          >
            ↺ {copy.resetTone} (100%)
          </button>
        )}
      </StepSection>

      {/* Step 3: Text Watermark */}
      <StepSection
        title={copy.step3Title}
        summary={watermarkSummary}
        summaryTone={
          !recipe.watermark.enabled
            ? 'neutral'
            : watermarkNeedsText
              ? 'warn'
              : 'accent'
        }
        enabled={recipe.watermark.enabled}
        expanded={expandedSteps.watermark}
        onToggleExpand={() =>
          setExpandedSteps((prev) => ({ ...prev, watermark: !prev.watermark }))
        }
        onToggleEnabled={() => {
          const nextEnabled = !recipe.watermark.enabled
          setRecipe((prev) => ({
            ...prev,
            watermark: { ...prev.watermark, enabled: nextEnabled },
          }))
          setExpandedSteps((prev) => ({ ...prev, watermark: nextEnabled }))
          if (nextEnabled && recipe.watermark.text.trim().length === 0) {
            window.requestAnimationFrame(() => watermarkInputRef.current?.focus())
          }
        }}
      >
        <div className="space-y-1.5">
          <ToolField label={copy.watermarkText}>
            <ToolInput
              ref={watermarkInputRef}
              size="sm"
              value={recipe.watermark.text}
              placeholder={copy.watermarkTextPlaceholder}
              className={cn(
                watermarkNeedsText && 'border-amber-500/70 focus:border-amber-500',
              )}
              onChange={(e) =>
                setRecipe((prev) => ({
                  ...prev,
                  watermark: { ...prev.watermark, text: e.target.value },
                }))
              }
            />
          </ToolField>

          {watermarkNeedsText && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-amber-600 dark:text-amber-400">
                {copy.watermarkEmptyHint}:
              </span>
              {copy.watermarkQuickSamples.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() =>
                    setRecipe((prev) => ({
                      ...prev,
                      watermark: { ...prev.watermark, text: sample },
                    }))
                  }
                  className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {sample}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-active={!recipe.watermark.tiled}
            onClick={() =>
              setRecipe((prev) => ({
                ...prev,
                watermark: {
                  ...prev.watermark,
                  tiled: false,
                  angle: prev.watermark.angle === -24 ? 0 : prev.watermark.angle,
                },
              }))
            }
            className="pt-tab cursor-pointer px-2 py-1.5 text-center text-xs font-semibold"
          >
            {copy.watermarkSingle}
          </button>
          <button
            type="button"
            data-active={recipe.watermark.tiled}
            onClick={() =>
              setRecipe((prev) => ({
                ...prev,
                watermark: {
                  ...prev.watermark,
                  tiled: true,
                  angle: prev.watermark.angle === 0 ? -24 : prev.watermark.angle,
                },
              }))
            }
            className="pt-tab cursor-pointer px-2 py-1.5 text-center text-xs font-semibold"
          >
            {copy.watermarkTiled}
          </button>
        </div>

        {recipe.watermark.tiled ? (
          <ToolField label={copy.watermarkDensity(recipe.watermark.density)}>
            <input
              type="range"
              min={10}
              max={100}
              value={recipe.watermark.density}
              onChange={(e) =>
                setRecipe((prev) => ({
                  ...prev,
                  watermark: { ...prev.watermark, density: Number(e.target.value) },
                }))
              }
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        ) : (
          <div className="space-y-1">
            <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
              {copy.watermarkPos}
            </span>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  'top-left',
                  'top-right',
                  'center',
                  'bottom-left',
                  'bottom-right',
                ] as const
              ).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  data-active={recipe.watermark.position === pos}
                  onClick={() =>
                    setRecipe((prev) => ({
                      ...prev,
                      watermark: { ...prev.watermark, position: pos },
                    }))
                  }
                  className="pt-tab cursor-pointer px-1 py-1 text-center text-[11px] font-semibold"
                >
                  {posLabels[pos]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
            {copy.watermarkColor}
          </span>
          <div className="flex items-center gap-1.5">
            {WATERMARK_COLOR_SWATCHES.map((swatch) => {
              const active =
                recipe.watermark.color.toLowerCase() === swatch.toLowerCase()
              return (
                <button
                  key={swatch}
                  type="button"
                  aria-label={swatch}
                  onClick={() =>
                    setRecipe((prev) => ({
                      ...prev,
                      watermark: { ...prev.watermark, color: swatch },
                    }))
                  }
                  className={cn(
                    'h-6 w-6 cursor-pointer rounded-full border-2 transition-transform',
                    active
                      ? 'scale-110 border-[var(--pt-accent)]'
                      : 'border-[var(--pt-border)]',
                  )}
                  style={{ backgroundColor: swatch }}
                />
              )
            })}
            <input
              type="color"
              value={safeHexForColorInput(recipe.watermark.color, '#ffffff')}
              aria-label={copy.watermarkColor}
              onChange={(e) =>
                setRecipe((prev) => ({
                  ...prev,
                  watermark: { ...prev.watermark, color: e.target.value },
                }))
              }
              className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
              {copy.watermarkAngle(recipe.watermark.angle)}
            </span>
            <div className="flex gap-1">
              {ANGLE_PRESETS.map((deg) => (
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
                  className="pt-tab cursor-pointer px-1.5 py-0.5 pt-mono text-[11px]"
                >
                  {deg}°
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            min={-90}
            max={90}
            value={recipe.watermark.angle}
            aria-label={copy.watermarkAngle(recipe.watermark.angle)}
            onChange={(e) =>
              setRecipe((prev) => ({
                ...prev,
                watermark: { ...prev.watermark, angle: Number(e.target.value) },
              }))
            }
            className="w-full accent-[var(--pt-accent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <ToolField
            label={copy.watermarkOpacity(Math.round(recipe.watermark.opacity * 100))}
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
                  watermark: { ...prev.watermark, size: Number(e.target.value) },
                }))
              }
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--pt-border-subtle)] pt-2 text-[11px] text-[var(--pt-ink-muted)]">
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
      </StepSection>

      {/* Step 4: Output Format & Compression */}
      <StepSection
        title={copy.step4Title}
        summary={exportSummary}
        summaryTone="accent"
        enabled
        alwaysOn
        expanded={expandedSteps.export}
        onToggleExpand={() =>
          setExpandedSteps((prev) => ({ ...prev, export: !prev.export }))
        }
      >
        <ToolField label={copy.outputFormat}>
          <ImageFormatPicker
            value={recipe.export.format}
            formats={['image/webp', 'image/jpeg', 'image/png']}
            webpSupported={webpSupported}
            ariaLabel={copy.outputFormat}
            onChange={(fmt) =>
              setRecipe((prev) => ({
                ...prev,
                export: { ...prev.export, format: fmt as RecipeExportFormat },
              }))
            }
          />
        </ToolField>

        {recipe.export.format !== 'image/png' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                {copy.quality(recipe.export.quality)}
              </span>
              <div className="flex gap-1">
                {(
                  [
                    { q: 70, label: copy.qualityCompact },
                    { q: 82, label: copy.qualityBalanced },
                    { q: 92, label: copy.qualityHigh },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.q}
                    type="button"
                    data-active={recipe.export.quality === opt.q}
                    onClick={() =>
                      setRecipe((prev) => ({
                        ...prev,
                        export: { ...prev.export, quality: opt.q },
                      }))
                    }
                    className="pt-tab cursor-pointer px-1.5 py-0.5 pt-mono text-[11px]"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={recipe.export.quality}
              onChange={(e) =>
                setRecipe((prev) => ({
                  ...prev,
                  export: { ...prev.export, quality: Number(e.target.value) },
                }))
              }
              className="w-full accent-[var(--pt-accent)]"
            />
          </div>
        )}

        <ToolField label={copy.filenameSuffix}>
          <ToolInput
            size="sm"
            value={recipe.export.suffix}
            placeholder={copy.filenameSuffixPlaceholder}
            onChange={(e) =>
              setRecipe((prev) => ({
                ...prev,
                export: { ...prev.export, suffix: e.target.value },
              }))
            }
          />
        </ToolField>

        <p className="text-[11px] text-[var(--pt-ink-muted)]">
          {copy.stripExifNote}
        </p>
      </StepSection>
    </div>
  )
}
