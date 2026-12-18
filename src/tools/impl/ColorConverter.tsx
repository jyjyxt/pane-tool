import { useMemo, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const COLOR_COPY: Record<
  LocaleId,
  {
    pickerEyebrow: string
    pickerTitle: string
    invalidColor: string
    pickColorAria: string
    hexColorLabel: string
    presetsLabel: string
    formatsEyebrow: string
    formatsTitle: string
    accessibilityEyebrow: string
    accessibilityTitle: string
    withWhiteText: string
    withBlackText: string
    aaBadge: (pass: boolean) => string
    aaaBadge: (pass: boolean) => string
  }
> = {
  en: {
    pickerEyebrow: 'Color Picker',
    pickerTitle: 'Swatches & Input',
    invalidColor: 'Invalid',
    pickColorAria: 'Pick color',
    hexColorLabel: 'HEX Color',
    presetsLabel: 'Theme Pigment Presets',
    formatsEyebrow: 'Formats',
    formatsTitle: 'Color Representations',
    accessibilityEyebrow: 'Accessibility',
    accessibilityTitle: 'WCAG Contrast Ratios',
    withWhiteText: 'With White Text (#FFFFFF)',
    withBlackText: 'With Black Text (#000000)',
    aaBadge: (pass) => `AA ${pass ? 'PASS' : 'FAIL'}`,
    aaaBadge: (pass) => `AAA ${pass ? 'PASS' : 'FAIL'}`,
  },
  'zh-CN': {
    pickerEyebrow: '拾色器',
    pickerTitle: '色板与输入',
    invalidColor: '无效色值',
    pickColorAria: '选择颜色',
    hexColorLabel: 'HEX 色值',
    presetsLabel: '主题颜料预设',
    formatsEyebrow: '格式',
    formatsTitle: '色彩表示',
    accessibilityEyebrow: '无障碍',
    accessibilityTitle: 'WCAG 对比度',
    withWhiteText: '搭配白色文字 (#FFFFFF)',
    withBlackText: '搭配黑色文字 (#000000)',
    aaBadge: (pass) => `AA ${pass ? '通过' : '未通过'}`,
    aaaBadge: (pass) => `AAA ${pass ? '通过' : '未通过'}`,
  },
  ja: {
    pickerEyebrow: 'カラーピッカー',
    pickerTitle: 'スウォッチと入力',
    invalidColor: '無効',
    pickColorAria: '色を選択',
    hexColorLabel: 'HEX カラー',
    presetsLabel: 'テーマ顔料プリセット',
    formatsEyebrow: 'フォーマット',
    formatsTitle: 'カラー表記',
    accessibilityEyebrow: 'アクセシビリティ',
    accessibilityTitle: 'WCAG コントラスト比',
    withWhiteText: '白文字との組み合わせ (#FFFFFF)',
    withBlackText: '黒文字との組み合わせ (#000000)',
    aaBadge: (pass) => `AA ${pass ? '合格' : '不合格'}`,
    aaaBadge: (pass) => `AAA ${pass ? '合格' : '不合格'}`,
  },
}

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
  const copy = useLocalizedCopy(COLOR_COPY)
  const [hex, setHex] = useState('#A83A26')
  useRelayedText('color-converter', setHex)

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
      <ToolPanel eyebrow={copy.pickerEyebrow} title={copy.pickerTitle}>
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
              {data?.hex ?? copy.invalidColor}
            </span>
            <input
              type="color"
              value={data?.hex ?? '#a83a26'}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              className="h-8 w-full cursor-pointer border border-black/30 bg-transparent"
              aria-label={copy.pickColorAria}
            />
          </div>

          <div className="space-y-3">
            <ToolField label={copy.hexColorLabel}>
              <ToolInput
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                placeholder="#A83A26"
              />
            </ToolField>

            <div>
              <div className="pt-label mb-1.5">{copy.presetsLabel}</div>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setHex(p)}
                    className="pt-chip inline-flex items-center gap-1.5 px-2.5 py-1"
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
          <ToolPanel eyebrow={copy.formatsEyebrow} title={copy.formatsTitle}>
            <div className="space-y-2.5">
              {[
                ['HEX', data.hex],
                ['RGB', data.rgb],
                ['HSL', data.hsl],
                ['CMYK', data.cmyk],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="pt-row-card flex items-center justify-between gap-2 px-3 py-2"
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

          <ToolPanel
            eyebrow={copy.accessibilityEyebrow}
            title={copy.accessibilityTitle}
          >
            <div className="space-y-3">
              {[
                { label: copy.withWhiteText, ratio: data.onWhite, fg: '#FFFFFF' },
                { label: copy.withBlackText, ratio: data.onBlack, fg: '#000000' },
              ].map((item) => (
                <div
                  key={item.fg}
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
                      {copy.aaBadge(item.ratio >= 4.5)}
                    </ToolBadge>
                    <ToolBadge tone={item.ratio >= 7 ? 'success' : 'neutral'}>
                      {copy.aaaBadge(item.ratio >= 7)}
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
