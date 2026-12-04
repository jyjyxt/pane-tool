import { useMemo, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  }
}

function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0)
        break
      case gn:
        h = (bn - rn) / d + 2
        break
      case bn:
        h = (rn - gn) / d + 4
        break
    }
    h /= 6
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

function rgbToCmyk(r: number, g: number, b: number) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const k = 1 - Math.max(rn, gn, bn)
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 }
  return {
    c: Math.round(((1 - rn - k) / (1 - k)) * 100),
    m: Math.round(((1 - gn - k) / (1 - k)) * 100),
    y: Math.round(((1 - bn - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  }
}

function luminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const n = v / 255
    return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

const PRESETS = ['#A83A26', '#1D354F', '#E5DAC5', '#244078', '#A63429', '#2C5E3B']

export function ColorConverter() {
  const [hex, setHex] = useState('#A83A26')

  const data = useMemo(() => {
    const rgb = hexToRgb(hex)
    if (!rgb) return null
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
    const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b)
    const lum = luminance(rgb.r, rgb.g, rgb.b)
    const onWhite = contrastRatio(lum, 1)
    const onBlack = contrastRatio(lum, 0)
    const normalizedHex = `#${[rgb.r, rgb.g, rgb.b]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()}`
    return {
      hex: normalizedHex,
      rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
      hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
      onWhite,
      onBlack,
    }
  }, [hex])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="Color Picker" title="Swatches & Input">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
          <div
            className="flex h-32 flex-col justify-between border border-[var(--pt-border)] p-3"
            style={{
              backgroundColor: data?.hex ?? '#cccccc',
              borderRadius: 'var(--pt-radius-input)',
            }}
          >
            <span
              className="pt-mono text-xs font-bold"
              style={{
                color: data && data.onWhite > data.onBlack ? '#ffffff' : '#111111',
              }}
            >
              {data?.hex ?? 'Invalid'}
            </span>
            <input
              type="color"
              value={data?.hex ?? '#a83a26'}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              className="h-8 w-full cursor-pointer border border-black/30 bg-transparent"
              aria-label="Pick color"
            />
          </div>

          <div className="space-y-3">
            <ToolField label="HEX Color">
              <ToolInput
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                placeholder="#A83A26"
              />
            </ToolField>

            <div>
              <div className="pt-label mb-1.5">Theme Pigment Presets</div>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setHex(p)}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <span
                      className="h-3 w-3 border border-black/30"
                      style={{ backgroundColor: p }}
                    />
                    <span>{p}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolPanel eyebrow="Formats" title="Color Representations">
            <div className="space-y-2.5">
              {[
                ['HEX', data.hex],
                ['RGB', data.rgb],
                ['HSL', data.hsl],
                ['CMYK', data.cmyk],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div>
                    <div className="pt-label">{label}</div>
                    <div className="pt-mono text-xs font-bold">{val}</div>
                  </div>
                  <CopyButton value={val} />
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel eyebrow="Accessibility" title="WCAG Contrast Ratios">
            <div className="space-y-3">
              {[
                { label: 'With White Text (#FFFFFF)', ratio: data.onWhite, fg: '#FFFFFF' },
                { label: 'With Black Text (#000000)', ratio: data.onBlack, fg: '#000000' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between border border-[var(--pt-border)] p-3.5"
                  style={{
                    backgroundColor: data.hex,
                    color: item.fg,
                    borderRadius: 'var(--pt-radius-input)',
                  }}
                >
                  <div>
                    <div className="text-xs font-bold">{item.label}</div>
                    <div className="pt-mono text-lg font-bold">
                      {item.ratio.toFixed(2)} : 1
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <ToolBadge tone={item.ratio >= 4.5 ? 'success' : 'danger'}>
                      AA {item.ratio >= 4.5 ? 'PASS' : 'FAIL'}
                    </ToolBadge>
                    <ToolBadge tone={item.ratio >= 7 ? 'success' : 'neutral'}>
                      AAA {item.ratio >= 7 ? 'PASS' : 'FAIL'}
                    </ToolBadge>
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
