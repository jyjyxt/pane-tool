import { Check, ImagePlus } from 'lucide-react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import {
  type CursedCopy,
  type LabMode,
  isLightHex,
} from '#/tools/image/cursedQrCopy'
import type { CursedEcLevel } from '#/tools/image/cursedQrEngine'

interface CursedQrTextColorBarProps {
  copy: CursedCopy
  fgColor: string
  textColor: string | null
  onChangeTextColor: (next: string | null) => void
}

export function CursedQrTextColorBar({
  copy,
  fgColor,
  textColor,
  onChangeTextColor,
}: CursedQrTextColorBarProps) {
  const isCustom =
    textColor !== null &&
    !copy.textColorPresets.some((p) => p.hex.toLowerCase() === textColor.toLowerCase())

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      <span className="mr-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
        {copy.textColorLabel}
      </span>

      <button
        type="button"
        onClick={() => onChangeTextColor(null)}
        aria-label={copy.textColorMatchInk}
        aria-pressed={textColor === null}
        title={copy.textColorMatchInk}
        className={cn(
          'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110',
          textColor === null
            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
            : 'border-[var(--pt-border)]',
        )}
        style={{ backgroundColor: fgColor }}
      >
        {textColor === null && (
          <Check
            className="h-3 w-3"
            style={{ color: isLightHex(fgColor) ? '#111114' : '#FFFFFF' }}
          />
        )}
      </button>

      {copy.textColorPresets.map((preset) => {
        const active = textColor?.toLowerCase() === preset.hex.toLowerCase()
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChangeTextColor(preset.hex)}
            aria-label={preset.label}
            aria-pressed={active}
            title={preset.label}
            className={cn(
              'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110',
              active
                ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
                : 'border-black/15 dark:border-white/15',
            )}
            style={{ backgroundColor: preset.hex }}
          >
            {active && <Check className="h-3 w-3 text-white" />}
          </button>
        )
      })}

      <label
        title={copy.textColorCustom}
        className={cn(
          'relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-110 focus-within:ring-2 focus-within:ring-[var(--pt-accent)]',
          isCustom
            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35 ring-offset-1 ring-offset-[var(--pt-surface)]'
            : 'border-[var(--pt-border)]',
        )}
        style={{
          background:
            isCustom && textColor
              ? textColor
              : 'conic-gradient(#dc2626, #d97706, #059669, #2563eb, #7c3aed, #dc2626)',
        }}
      >
        <input
          type="color"
          aria-label={copy.textColorCustom}
          value={textColor ?? fgColor}
          onChange={(e) => onChangeTextColor(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {isCustom && textColor && (
          <Check
            className="pointer-events-none h-3 w-3"
            style={{ color: isLightHex(textColor) ? '#111114' : '#FFFFFF' }}
          />
        )}
      </label>
    </div>
  )
}

interface CursedQrTuneTrayProps {
  mode: LabMode
  isArtMode: boolean
  copy: CursedCopy
  ecLevel: CursedEcLevel
  onChangeEcLevel: (next: CursedEcLevel) => void
  splitRatio: number
  onChangeSplitRatio: (next: number) => void
  seedDraft: string
  onChangeSeedDraft: (raw: string) => void
  onBlurSeedDraft: () => void
  xrayLogoSize: number
  xrayMaxLogoSize: number
  onChangeXrayLogoSize: (size: number) => void
  hasLogoImage: boolean
  onTriggerLogoUpload: () => void
  onClearLogoImage: () => void
  exportWithXray: boolean
  onChangeExportWithXray: (checked: boolean) => void
  paddingMinVersion: number
  onChangePaddingMinVersion: (ver: number) => void
  fgColor: string
  bgColor: string
  onChangeFgColor: (hex: string) => void
  onChangeBgColor: (hex: string) => void
}

export function CursedQrTuneTray({
  mode,
  isArtMode,
  copy,
  ecLevel,
  onChangeEcLevel,
  splitRatio,
  onChangeSplitRatio,
  seedDraft,
  onChangeSeedDraft,
  onBlurSeedDraft,
  xrayLogoSize,
  xrayMaxLogoSize,
  onChangeXrayLogoSize,
  hasLogoImage,
  onTriggerLogoUpload,
  onClearLogoImage,
  exportWithXray,
  onChangeExportWithXray,
  paddingMinVersion,
  onChangePaddingMinVersion,
  fgColor,
  bgColor,
  onChangeFgColor,
  onChangeBgColor,
}: CursedQrTuneTrayProps) {
  return (
    <div
      className="grid grid-cols-1 gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3 sm:grid-cols-2"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {!isArtMode && (
        <ToolField label={copy.ecLevelLabel}>
          <ToolSelect
            size="sm"
            value={ecLevel}
            onChange={(e) => onChangeEcLevel(e.target.value as CursedEcLevel)}
          >
            <option value="L">L (7%)</option>
            <option value="M">M (15%)</option>
            <option value="Q">Q (25%)</option>
            <option value="H">H (30%)</option>
          </ToolSelect>
        </ToolField>
      )}

      {mode === 'dual' && (
        <ToolField label={copy.splitRatioLabel(splitRatio)} className="sm:col-span-2">
          <input
            type="range"
            min={38}
            max={62}
            value={splitRatio}
            onChange={(e) => onChangeSplitRatio(Number(e.target.value))}
            className="mt-1.5 w-full accent-[var(--pt-accent)]"
          />
        </ToolField>
      )}

      {isArtMode && (
        <ToolField label={copy.seedLabel}>
          <ToolInput
            size="sm"
            type="number"
            value={seedDraft}
            onChange={(e) => onChangeSeedDraft(e.target.value)}
            onBlur={onBlurSeedDraft}
          />
        </ToolField>
      )}

      {mode === 'xray' && (
        <>
          <ToolField label={copy.logoSizeLabel(xrayLogoSize)}>
            <input
              type="range"
              min={3}
              max={xrayMaxLogoSize}
              value={xrayLogoSize}
              onChange={(e) => onChangeXrayLogoSize(Number(e.target.value))}
              className="mt-1.5 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={copy.uploadLogoBtn}>
            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={onTriggerLogoUpload}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.uploadLogoBtn}</span>
              </ToolButton>
              {hasLogoImage && (
                <ToolButton variant="ghost" size="sm" onClick={onClearLogoImage}>
                  <span>{copy.clearLogoBtn}</span>
                </ToolButton>
              )}
            </div>
          </ToolField>

          <label className="flex cursor-pointer items-center gap-2 pt-2 text-xs text-[var(--pt-ink-soft)] select-none sm:col-span-2">
            <input
              type="checkbox"
              checked={exportWithXray}
              onChange={(e) => onChangeExportWithXray(e.target.checked)}
              className="accent-[var(--pt-accent)]"
            />
            <span>{copy.xrayExportIncludeOverlay}</span>
          </label>
        </>
      )}

      {mode === 'padding' && (
        <ToolField label={copy.padVersionLabel}>
          <ToolSelect
            size="sm"
            value={String(paddingMinVersion)}
            onChange={(e) => onChangePaddingMinVersion(Number(e.target.value))}
          >
            <option value="3">v3 (29×29)</option>
            <option value="4">v4 (33×33)</option>
            <option value="5">v5 (37×37)</option>
            <option value="6">v6 (41×41)</option>
            <option value="7">v7 (45×45)</option>
          </ToolSelect>
        </ToolField>
      )}

      <ToolField label={`${copy.fgLabel} / ${copy.bgLabel}`}>
        <div className="flex items-center gap-3 pt-1">
          <label className="flex cursor-pointer items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]">
            <input
              type="color"
              value={fgColor}
              onChange={(e) => onChangeFgColor(e.target.value)}
              className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
            />
            <span>{copy.fgLabel}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-soft)]">
            <input
              type="color"
              value={bgColor}
              onChange={(e) => onChangeBgColor(e.target.value)}
              className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
            />
            <span>{copy.bgLabel}</span>
          </label>
        </div>
      </ToolField>
    </div>
  )
}
