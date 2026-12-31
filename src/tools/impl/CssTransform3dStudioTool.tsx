import {
  Box,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type StageSubject = 'card' | 'cube' | 'tile'
type CodeTab = 'css' | 'tailwind' | 'hover'

interface TransformState {
  perspective: number
  rotateX: number
  rotateY: number
  rotateZ: number
  translateX: number
  translateY: number
  translateZ: number
  scale: number
  skewX: number
  skewY: number
  originX: number
  originY: number
  hideBackface: boolean
}

const DEFAULT_STATE: TransformState = {
  perspective: 900,
  rotateX: 16,
  rotateY: -24,
  rotateZ: 0,
  translateX: 0,
  translateY: 0,
  translateZ: 0,
  scale: 1,
  skewX: 0,
  skewY: 0,
  originX: 50,
  originY: 50,
  hideBackface: false,
}

const PRESETS: Array<{ id: string; label: string; state: Partial<TransformState> }> = [
  {
    id: 'hero-tilt',
    label: 'Hero Tilt',
    state: { perspective: 900, rotateX: 16, rotateY: -24, rotateZ: 0, scale: 1, skewX: 0, skewY: 0 },
  },
  {
    id: 'isometric',
    label: 'Isometric',
    state: { perspective: 1200, rotateX: 55, rotateY: 0, rotateZ: -45, scale: 0.92, skewX: 0, skewY: 0 },
  },
  {
    id: 'flip-back',
    label: 'Card Flip (180°)',
    state: { perspective: 1000, rotateX: 0, rotateY: 180, rotateZ: 0, scale: 1, hideBackface: false },
  },
  {
    id: 'book-cover',
    label: 'Book Spine',
    state: { perspective: 800, rotateX: 4, rotateY: -38, rotateZ: 2, translateZ: 20, scale: 1 },
  },
  {
    id: 'skew-banner',
    label: 'Skewed Banner',
    state: { perspective: 900, rotateX: 0, rotateY: 0, rotateZ: -4, skewX: -14, skewY: 4, scale: 0.96 },
  },
]

const COPY: Record<
  LocaleId,
  {
    dragHint: string
    subjectCard: string
    subjectCube: string
    subjectTile: string
    resetBtn: string
    hideBackface: string
    cssLabel: string
    tailwindLabel: string
    hoverSnippetLabel: string
    copyCss: string
  }
> = {
  en: {
    dragHint: 'Drag directly on the 3D stage to orbit Rotate X / Rotate Y interactively.',
    subjectCard: 'Glass Card',
    subjectCube: '3D Cube',
    subjectTile: 'UI Tile',
    resetBtn: 'Reset',
    hideBackface: 'backface-visibility: hidden',
    cssLabel: 'CSS',
    tailwindLabel: 'Tailwind',
    hoverSnippetLabel: 'Hover Card CSS',
    copyCss: 'Copy CSS',
  },
  'zh-CN': {
    dragHint: '在 3D 预览区按住鼠标拖拽，可直接旋转调节 Rotate X / Rotate Y 视角。',
    subjectCard: '双面卡片',
    subjectCube: '3D 立方体',
    subjectTile: 'UI 卡片',
    resetBtn: '重置',
    hideBackface: '隐藏背面 (backface-visibility: hidden)',
    cssLabel: 'CSS',
    tailwindLabel: 'Tailwind',
    hoverSnippetLabel: '悬浮交互 CSS',
    copyCss: '复制 CSS',
  },
  ja: {
    dragHint: 'ステージ上をドラッグすると Rotate X / Rotate Y を直感的に回転できます。',
    subjectCard: '両面カード',
    subjectCube: '3D キューブ',
    subjectTile: 'UI カード',
    resetBtn: 'リセット',
    hideBackface: 'backface-visibility: hidden',
    cssLabel: 'CSS',
    tailwindLabel: 'Tailwind',
    hoverSnippetLabel: 'ホバー CSS',
    copyCss: 'CSS コピー',
  },
}

export function CssTransform3dStudioTool() {
  const t = useLocalizedCopy(COPY)
  const [state, setState] = useState<TransformState>(DEFAULT_STATE)
  const [subject, setSubject] = useState<StageSubject>('card')
  const [codeTab, setCodeTab] = useState<CodeTab>('css')
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; rx: number; ry: number }>({
    active: false,
    startX: 0,
    startY: 0,
    rx: 0,
    ry: 0,
  })

  const update = <K extends keyof TransformState>(key: K, val: TransformState[K]) => {
    setState((prev) => ({ ...prev, [key]: val }))
  }

  const transformString = useMemo(() => {
    const ops: string[] = []
    if (state.translateX !== 0 || state.translateY !== 0 || state.translateZ !== 0) {
      ops.push(`translate3d(${state.translateX}px, ${state.translateY}px, ${state.translateZ}px)`)
    }
    if (state.rotateX !== 0) ops.push(`rotateX(${state.rotateX}deg)`)
    if (state.rotateY !== 0) ops.push(`rotateY(${state.rotateY}deg)`)
    if (state.rotateZ !== 0) ops.push(`rotateZ(${state.rotateZ}deg)`)
    if (state.skewX !== 0 || state.skewY !== 0) ops.push(`skew(${state.skewX}deg, ${state.skewY}deg)`)
    if (state.scale !== 1) ops.push(`scale(${state.scale})`)
    return ops.length > 0 ? ops.join(' ') : 'none'
  }, [state])

  const standardCss = useMemo(() => {
    return `.stage {\n  perspective: ${state.perspective}px;\n}\n\n.element {\n  transform: ${transformString};\n  transform-origin: ${state.originX}% ${state.originY}%;\n  transform-style: preserve-3d;\n  backface-visibility: ${state.hideBackface ? 'hidden' : 'visible'};\n}`
  }, [state, transformString])

  const tailwindClasses = useMemo(() => {
    const classes: string[] = []
    if (transformString === 'none') {
      classes.push('[transform:none]')
    } else {
      const compact = `perspective(${state.perspective}px) ${transformString}`
        .replaceAll(', ', ',')
        .replaceAll(' ', '_')
      classes.push(`[transform:${compact}]`)
    }
    if (state.originX !== 50 || state.originY !== 50) {
      classes.push(`[transform-origin:${state.originX}%_${state.originY}%]`)
    }
    classes.push('[transform-style:preserve-3d]')
    if (state.hideBackface) {
      classes.push('[backface-visibility:hidden]')
    }
    return classes.join(' ')
  }, [transformString, state.perspective, state.originX, state.originY, state.hideBackface])

  const hoverCss = useMemo(() => {
    const hoverTransform =
      transformString === 'none'
        ? 'none'
        : `perspective(${state.perspective}px) ${transformString}`
    return `.tilt-card {\n  transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);\n  transform-origin: ${state.originX}% ${state.originY}%;\n  transform-style: preserve-3d;\n}\n.tilt-card:hover {\n  transform: ${hoverTransform};\n}`
  }, [state.perspective, state.originX, state.originY, transformString])

  const activeCode =
    codeTab === 'css' ? standardCss : codeTab === 'tailwind' ? tailwindClasses : hoverCss

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-row studio top bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['card', t.subjectCard],
                ['cube', t.subjectCube],
                ['tile', t.subjectTile],
              ] as Array<[StageSubject, string]>
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                size="sm"
                variant={subject === id ? 'primary' : 'secondary'}
                onClick={() => setSubject(id)}
              >
                {label}
              </ToolButton>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setState(DEFAULT_STATE)}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.resetBtn}</span>
            </ToolButton>
            <CopyButton value={standardCss} label={t.copyCss} />
          </div>
        </div>

        {/* Main 2-column studio grid */}
        <div className="grid gap-5 lg:my-auto lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,1fr)] lg:items-center">
          {/* Interactive 3D Stage + Presets + Code Strip */}
          <div className="space-y-3">
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                dragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  rx: state.rotateX,
                  ry: state.rotateY,
                }
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return
                const dx = e.clientX - dragRef.current.startX
                const dy = e.clientY - dragRef.current.startY
                setState((prev) => ({
                  ...prev,
                  rotateY: Math.max(-180, Math.min(180, Math.round(dragRef.current.ry + dx * 0.5))),
                  rotateX: Math.max(-180, Math.min(180, Math.round(dragRef.current.rx - dy * 0.5))),
                }))
              }}
              onPointerUp={(e) => {
                dragRef.current.active = false
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
              }}
              onPointerCancel={(e) => {
                dragRef.current.active = false
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
              }}
              onLostPointerCapture={() => {
                dragRef.current.active = false
              }}
              className="relative flex h-[clamp(240px,calc(100svh-25rem),400px)] cursor-grab touch-none items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] select-none active:cursor-grabbing"
              style={{
                borderRadius: 'var(--pt-radius-card)',
                perspective: `${state.perspective}px`,
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, var(--pt-border) 1px, transparent 0)',
                backgroundSize: '20px 20px',
              }}
            >
              <span className="pointer-events-none absolute top-2.5 right-3 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] tabular-nums">
                p:{state.perspective}px · rx:{state.rotateX}° · ry:{state.rotateY}° · rz:{state.rotateZ}°
              </span>

              {subject === 'card' && (
                <div
                  className="relative h-44 w-72 transition-transform duration-75"
                  style={{
                    transform: transformString,
                    transformOrigin: `${state.originX}% ${state.originY}%`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  {/* Front */}
                  <div
                    className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-white/25 p-5 text-white shadow-2xl"
                    style={{
                      background:
                        'linear-gradient(135deg, #f5326f 0%, #8457ea 55%, #10a8cb 100%)',
                      backfaceVisibility: state.hideBackface ? 'hidden' : 'visible',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="pt-mono text-xs font-bold tracking-widest opacity-90">
                        PANETOOL 3D
                      </span>
                      <Layers className="h-4 w-4 opacity-85" />
                    </div>
                    <div>
                      <div className="pt-mono text-sm font-bold tracking-wider">
                        4532 •••• •••• 2026
                      </div>
                      <div className="mt-1 text-xs opacity-80">FRONT FACE · PRESERVE-3D</div>
                    </div>
                  </div>
                  {/* Back */}
                  <div
                    className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-white/20 bg-[#12131c] p-5 text-white shadow-2xl"
                    style={{
                      transform: 'rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                    }}
                  >
                    <div className="h-7 w-full rounded bg-white/15" />
                    <div className="pt-mono text-right text-xs text-white/80">
                      BACK FACE · 180°
                    </div>
                  </div>
                </div>
              )}

              {subject === 'cube' && (
                <div
                  className="relative h-36 w-36"
                  style={{
                    transform: transformString,
                    transformOrigin: `${state.originX}% ${state.originY}%`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  {[
                    { label: 'FRONT', bg: 'rgba(245,50,111,0.85)', tf: 'translateZ(72px)' },
                    { label: 'BACK', bg: 'rgba(132,87,234,0.85)', tf: 'rotateY(180deg) translateZ(72px)' },
                    { label: 'RIGHT', bg: 'rgba(16,168,203,0.85)', tf: 'rotateY(90deg) translateZ(72px)' },
                    { label: 'LEFT', bg: 'rgba(245,158,11,0.85)', tf: 'rotateY(-90deg) translateZ(72px)' },
                    { label: 'TOP', bg: 'rgba(16,185,129,0.85)', tf: 'rotateX(90deg) translateZ(72px)' },
                    { label: 'BOTTOM', bg: 'rgba(99,102,241,0.85)', tf: 'rotateX(-90deg) translateZ(72px)' },
                  ].map((face) => (
                    <div
                      key={face.label}
                      className="pt-mono absolute inset-0 flex items-center justify-center border border-white/40 text-xs font-bold text-white"
                      style={{
                        backgroundColor: face.bg,
                        transform: face.tf,
                        backfaceVisibility: state.hideBackface ? 'hidden' : 'visible',
                      }}
                    >
                      {face.label}
                    </div>
                  ))}
                </div>
              )}

              {subject === 'tile' && (
                <div
                  className="w-64 rounded-2xl border border-[var(--pt-border-strong)] bg-[var(--pt-surface)] p-4 shadow-xl"
                  style={{
                    transform: transformString,
                    transformOrigin: `${state.originX}% ${state.originY}%`,
                    backfaceVisibility: state.hideBackface ? 'hidden' : 'visible',
                  }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <ToolBadge tone="accent">3D UI TILE</ToolBadge>
                    <Box className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                  </div>
                  <div className="text-sm font-bold text-[var(--pt-ink)]">Perspective Preview</div>
                  <p className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                    rx {state.rotateX}° · ry {state.rotateY}° · rz {state.rotateZ}°
                  </p>
                </div>
              )}
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <ToolButton
                  key={p.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => setState({ ...DEFAULT_STATE, ...p.state })}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{p.label}</span>
                </ToolButton>
              ))}
            </div>

            {/* Compact Code Readout Strip */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={codeTab === 'css' ? 'primary' : 'secondary'}
                    onClick={() => setCodeTab('css')}
                  >
                    {t.cssLabel}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={codeTab === 'tailwind' ? 'primary' : 'secondary'}
                    onClick={() => setCodeTab('tailwind')}
                  >
                    {t.tailwindLabel}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={codeTab === 'hover' ? 'primary' : 'secondary'}
                    onClick={() => setCodeTab('hover')}
                  >
                    {t.hoverSnippetLabel}
                  </ToolButton>
                </div>
                <CopyButton value={activeCode} />
              </div>
              <CodeOutput
                value={activeCode}
                copyable={false}
                className="max-h-24 overflow-y-auto whitespace-pre"
              />
            </div>
          </div>

          {/* Controls Inspector */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-2.5">
              {(
                [
                  ['perspective', 'Perspective (px)', 200, 2000, 10],
                  ['scale', 'Scale', 0.4, 1.6, 0.02],
                  ['rotateX', 'Rotate X (deg)', -180, 180, 1],
                  ['rotateY', 'Rotate Y (deg)', -180, 180, 1],
                  ['rotateZ', 'Rotate Z (deg)', -180, 180, 1],
                  ['translateZ', 'Translate Z (px)', -160, 160, 2],
                  ['translateX', 'Translate X (px)', -120, 120, 2],
                  ['translateY', 'Translate Y (px)', -120, 120, 2],
                  ['skewX', 'Skew X (deg)', -45, 45, 1],
                  ['skewY', 'Skew Y (deg)', -45, 45, 1],
                  ['originX', 'Origin X (%)', 0, 100, 5],
                  ['originY', 'Origin Y (%)', 0, 100, 5],
                ] as const
              ).map(([key, label, min, max, step]) => (
                <ToolField key={key} label={`${label}: ${state[key]}`}>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={state[key]}
                    onChange={(e) => update(key, Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              ))}
            </div>

            <div className="border-t border-[var(--pt-border-subtle)] pt-2.5">
              <ToolToggle
                checked={state.hideBackface}
                onChange={(v) => update('hideBackface', v)}
                label={t.hideBackface}
              />
            </div>
          </div>
        </div>
      </ToolPanel>

      <p className="text-center text-xs text-[var(--pt-ink-muted)]">{t.dragHint}</p>
    </div>
  )
}
