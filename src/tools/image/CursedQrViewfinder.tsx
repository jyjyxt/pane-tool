import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Film,
  Minimize2,
  ScanLine,
  Sparkles,
  XCircle,
} from 'lucide-react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import type { CursedCopy, LabMode, XrayTool } from '#/tools/image/cursedQrCopy'

export interface HoveredCellInfo {
  row: number
  col: number
  reserved: boolean
  blockIndex: number
  codewordInBlock: number
  isEc: boolean
  isPadding: boolean
}

interface CursedQrViewfinderProps {
  mode: LabMode
  isArtMode: boolean
  filmMode: boolean
  onToggleFilmMode: () => void
  copy: CursedCopy
  exhibitStamp: string
  isStageDanger: boolean
  isStageHealthy: boolean
  isSingleBusy: boolean
  activeDualBias: number
  dualVerify: { checking: boolean; left: string | null; right: string | null }
  dualMeta: { matchPercent: number; maskPattern: number } | null
  singleVerifyDecoded: string | null
  xraySummary: {
    totalDamagedModules: number
    areaPercent: number
    finderDamagedCount: number
  } | null
  activePhoneToast: { side: 'A' | 'B'; text: string } | null
  lastRecalcCount: number
  hasFlashedEcCells: boolean
  editablePaddingCells: number
  activeError: string | null
  tiltTransform: string | undefined
  stageCanvasRef: RefObject<HTMLCanvasElement | null>
  xrayTool: XrayTool
  hasActiveArt: boolean
  isArtComputing: boolean
  hoveredCell: HoveredCellInfo | null
  onPointerDown: (e: ReactPointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (e: ReactPointerEvent<HTMLCanvasElement>) => void
  onPointerUp: (e: ReactPointerEvent<HTMLCanvasElement>) => void
  onPointerLeave: () => void
}

export function CursedQrViewfinder({
  mode,
  isArtMode,
  filmMode,
  onToggleFilmMode,
  copy,
  exhibitStamp,
  isStageDanger,
  isStageHealthy,
  isSingleBusy,
  activeDualBias,
  dualVerify,
  dualMeta,
  singleVerifyDecoded,
  xraySummary,
  activePhoneToast,
  lastRecalcCount,
  hasFlashedEcCells,
  editablePaddingCells,
  activeError,
  tiltTransform,
  stageCanvasRef,
  xrayTool,
  hasActiveArt,
  isArtComputing,
  hoveredCell,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
}: CursedQrViewfinderProps) {
  const bracketColorClass = isStageDanger
    ? 'border-[var(--pt-danger)]'
    : isStageHealthy
      ? 'border-[var(--pt-success)]'
      : 'border-[var(--pt-accent)]'

  return (
    <div className="relative min-w-0">
      {/* Dynamic Mood-Shifting Chromatic Stage Aura */}
      {mode === 'dual' ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[420px] -translate-x-[72%] -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-300"
            style={{
              backgroundColor: 'var(--pt-accent)',
              opacity: activeDualBias < -20 ? 0.24 : 0.11,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[420px] -translate-x-[28%] -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-300"
            style={{
              backgroundColor: 'var(--pt-accent-2)',
              opacity: activeDualBias > 20 ? 0.24 : 0.11,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[380px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-300"
          style={{
            backgroundColor: isStageDanger
              ? 'var(--pt-danger)'
              : mode === 'padding'
                ? 'var(--pt-success)'
                : isArtMode
                  ? 'var(--pt-accent)'
                  : 'var(--pt-success)',
            opacity: isStageDanger ? 0.2 : 0.13,
          }}
        />
      )}

      {/* Optical Bench Housing */}
      <div
        className="relative flex flex-col items-center border border-[var(--pt-border)] bg-[var(--pt-surface)]/92 px-3.5 py-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.13)] backdrop-blur-md sm:px-6 sm:py-5"
        style={{ borderRadius: 'var(--pt-radius-card)' }}
      >
        {/* Top Viewfinder HUD Strip */}
        <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isStageDanger
                  ? 'bg-[var(--pt-danger)]'
                  : isStageHealthy
                    ? 'bg-[var(--pt-success)]'
                    : 'bg-[var(--pt-accent)]',
              )}
            />
            <span className="pt-mono text-xs font-extrabold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
              {exhibitStamp}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {mode === 'dual' ? (
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 pt-mono text-[0.75rem] font-bold',
                    dualVerify.left && dualVerify.right
                      ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                      : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span>
                    A {dualVerify.left ? '✓' : '…'} · B {dualVerify.right ? '✓' : '…'}
                  </span>
                </span>
                {dualMeta && (
                  <span className="hidden pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] sm:inline">
                    {copy.dualSharedMeta(dualMeta.matchPercent, dualMeta.maskPattern)}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-0.5 pt-mono text-[0.75rem] font-extrabold tracking-wide',
                    isSingleBusy
                      ? 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                      : singleVerifyDecoded
                        ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                        : 'bg-[var(--pt-danger)]/15 text-[var(--pt-danger)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {isSingleBusy ? (
                    <ScanLine className="h-3 w-3" />
                  ) : singleVerifyDecoded ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <XCircle className="h-3 w-3" />
                  )}
                  <span>
                    {isSingleBusy
                      ? copy.verifying
                      : singleVerifyDecoded
                        ? copy.scanVerified
                        : copy.scanFailed}
                  </span>
                </span>

                {mode === 'padding' && (
                  <span
                    className="hidden bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)] sm:inline-block"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.padZeroEccBadge}
                  </span>
                )}

                {mode === 'xray' && xraySummary && (
                  <span className="hidden pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] sm:inline">
                    {copy.xrayAreaSummary(
                      xraySummary.totalDamagedModules,
                      xraySummary.areaPercent.toFixed(1),
                    )}
                  </span>
                )}
              </div>
            )}

            <ToolButton
              variant={filmMode ? 'secondary' : 'ghost'}
              size="sm"
              onClick={onToggleFilmMode}
            >
              {filmMode ? (
                <Minimize2 className="h-3 w-3" />
              ) : (
                <Film className="h-3 w-3 text-[var(--pt-accent)]" />
              )}
              <span>{filmMode ? copy.exitFilmMode : copy.filmMode}</span>
            </ToolButton>
          </div>
        </div>

        {/* Floating Simulated Phone Scanner Toast / Hint Line */}
        <div className="mb-2 flex min-h-[28px] items-center justify-center">
          {mode === 'dual' && activePhoneToast ? (
            <div
              className={cn(
                'inline-flex max-w-full items-center gap-2 px-3 py-1 pt-mono text-xs font-bold text-white shadow-md transition-all',
                activePhoneToast.side === 'A'
                  ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'bg-[var(--pt-accent-2)] text-white',
              )}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{activePhoneToast.text}</span>
            </div>
          ) : mode === 'padding' && lastRecalcCount > 0 && hasFlashedEcCells ? (
            <div
              className="inline-flex items-center gap-1.5 bg-[var(--pt-accent-2)]/15 px-3 py-0.5 pt-mono text-xs font-bold text-[var(--pt-accent-2)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Sparkles className="h-3 w-3" />
              <span>{copy.padRecalcPulse(lastRecalcCount)}</span>
            </div>
          ) : mode === 'xray' && xraySummary && xraySummary.finderDamagedCount > 0 ? (
            <div
              className="inline-flex items-center gap-1.5 bg-[var(--pt-danger)]/15 px-3 py-0.5 pt-mono text-xs font-bold text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <AlertTriangle className="h-3 w-3" />
              <span>{copy.xrayFinderWarn}</span>
            </div>
          ) : (
            <span className="text-center text-xs text-[var(--pt-ink-muted)]">
              {mode === 'dual'
                ? copy.dualHoverHint
                : mode === 'doodle'
                  ? copy.doodleHint
                  : mode === 'riddle'
                    ? copy.riddleHint
                    : mode === 'xray'
                      ? copy.xrayHoverHint
                      : editablePaddingCells > 0
                        ? copy.padDrawHint
                        : copy.padLowSpaceWarn}
            </span>
          )}
        </div>

        {/* Viewfinder Frame with L-Brackets + Physical QR Canvas */}
        <div
          className="relative mx-auto flex items-center justify-center p-1.5 sm:p-2"
          style={{
            width: filmMode
              ? 'min(100%, clamp(320px, calc(100dvh - 210px), 620px))'
              : 'min(100%, clamp(300px, calc(100dvh - 280px), 548px))',
          }}
        >
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 transition-colors duration-200',
              bracketColorClass,
            )}
            style={{ borderTopLeftRadius: '6px' }}
          />
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 transition-colors duration-200',
              bracketColorClass,
            )}
            style={{ borderTopRightRadius: '6px' }}
          />
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 transition-colors duration-200',
              bracketColorClass,
            )}
            style={{ borderBottomLeftRadius: '6px' }}
          />
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 transition-colors duration-200',
              bracketColorClass,
            )}
            style={{ borderBottomRightRadius: '6px' }}
          />

          {activeError ? (
            <div
              role="alert"
              className="flex aspect-square w-full max-w-[380px] flex-col items-center justify-center gap-2 border border-dashed border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-6 text-center text-xs text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <AlertTriangle className="h-6 w-6" />
              <span>{activeError}</span>
            </div>
          ) : (
            <div
              className="relative w-full transition-transform duration-150 ease-out will-change-transform"
              style={{ transform: tiltTransform }}
            >
              <canvas
                ref={stageCanvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={onPointerLeave}
                className={cn(
                  'block aspect-square w-full touch-none select-none border border-[var(--pt-border)] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.16)] transition-opacity duration-200',
                  mode === 'dual' && 'cursor-ew-resize',
                  mode === 'xray' &&
                    (xrayTool === 'logo' ? 'cursor-move' : 'cursor-crosshair'),
                  mode === 'padding' && 'cursor-pointer',
                  isArtMode && !hasActiveArt && 'opacity-0',
                  isArtMode && hasActiveArt && isArtComputing && 'opacity-65',
                )}
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  imageRendering: isArtMode ? 'auto' : 'pixelated',
                }}
              />

              {/* Smooth QR Finder Skeleton while initial Doodle / Riddle QR is generating */}
              {isArtMode && !hasActiveArt && (
                <div
                  aria-live="polite"
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center border border-[var(--pt-border)] bg-white p-7 shadow-[0_20px_50px_rgba(0,0,0,0.12)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="relative h-full w-full">
                    <div className="absolute top-0 left-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                      <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                    </div>
                    <div className="absolute top-0 right-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                      <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                    </div>
                    <div className="absolute bottom-0 left-0 h-[22%] w-[22%] animate-pulse rounded-lg border-[5px] border-neutral-900/18 p-[4%]">
                      <div className="h-full w-full rounded-sm bg-neutral-900/18" />
                    </div>
                    <div className="absolute right-[14%] bottom-[14%] h-[14%] w-[14%] animate-pulse rounded-md border-[4px] border-neutral-900/14 p-[3.5%]">
                      <div className="h-full w-full rounded-xs bg-neutral-900/14" />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span
                        className="inline-flex items-center gap-1.5 bg-neutral-900/8 px-3 py-1.5 pt-mono text-xs font-semibold text-neutral-600"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        <Sparkles className="h-3.5 w-3.5 animate-pulse text-[var(--pt-accent)]" />
                        <span>
                          {mode === 'riddle'
                            ? copy.riddleGenerating
                            : copy.doodleGenerating}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Subtle regenerating pill when updating an already-visible Doodle / Riddle QR */}
              {isArtMode && hasActiveArt && isArtComputing && (
                <div
                  aria-live="polite"
                  className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 bg-black/75 px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-sm"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <Sparkles className="h-3 w-3 animate-pulse" />
                  <span>
                    {mode === 'riddle'
                      ? copy.riddleGenerating
                      : copy.doodleGenerating}
                  </span>
                </div>
              )}

              {/* Subtle Specular Optical Sheen on 3D Dual Tilt */}
              {mode === 'dual' && Math.abs(activeDualBias) > 10 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div
                    className="h-full w-full"
                    style={{
                      background:
                        activeDualBias < 0
                          ? 'linear-gradient(115deg, rgba(255,255,255,0.22) 0%, transparent 55%)'
                          : 'linear-gradient(245deg, rgba(255,255,255,0.22) 0%, transparent 55%)',
                    }}
                  />
                </div>
              )}

              {/* Floating Pixel Microscope HUD (Mode 3 X-Ray Hover) */}
              {mode === 'xray' && hoveredCell && (
                <div
                  className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[90%] truncate bg-black/78 px-2.5 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-sm"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  R{hoveredCell.row}·C{hoveredCell.col} ·{' '}
                  {hoveredCell.reserved
                    ? copy.cellReserved
                    : `B#${hoveredCell.blockIndex} · Byte ${hoveredCell.codewordInBlock} (${
                        hoveredCell.isEc
                          ? copy.cellEc
                          : hoveredCell.isPadding
                            ? copy.cellPadding
                            : copy.cellData
                      })`}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
