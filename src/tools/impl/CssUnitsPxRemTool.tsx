import { Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type CssUnit = 'px' | 'rem' | 'em' | 'vw' | 'vh' | 'pt' | 'pct' | 'mm' | 'cm'
type BatchMode = 'px-to-rem' | 'rem-to-px' | 'px-to-vw'

const VIEWPORT_PRESETS = [
  { label: 'Mobile 375×812', w: 375, h: 812 },
  { label: 'Tablet 768×1024', w: 768, h: 1024 },
  { label: 'Desktop 1440×900', w: 1440, h: 900 },
  { label: 'FHD 1920×1080', w: 1920, h: 1080 },
]

const ROOT_PRESETS = [10, 14, 16, 18, 20]

const QUICK_SCALE_PX = [4, 8, 12, 14, 16, 18, 20, 24, 32, 40, 48, 64, 80, 96]

const TAILWIND_MAP: Record<number, string> = {
  4: '1 (0.25rem)',
  8: '2 (0.5rem)',
  12: '3 (0.75rem)',
  14: 'text-sm',
  16: '4 / text-base',
  18: 'text-lg',
  20: '5 / text-xl',
  24: '6 / text-2xl',
  32: '8',
  40: '10',
  48: '12',
  64: '16',
  80: '20',
  96: '24',
}

const SAMPLE_CSS = `.card {
  width: 360px;
  padding: 24px 20px;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  gap: 12px;
  font-size: 16px;
  line-height: 24px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}`

function formatNum(n: number, precision: number): string {
  if (!Number.isFinite(n)) return '0'
  const fixed = n.toFixed(precision)
  return fixed.replace(/\.?0+$/, '') || '0'
}

function toPx(
  val: number,
  unit: CssUnit,
  rootPx: number,
  parentPx: number,
  vwPx: number,
  vhPx: number,
): number {
  switch (unit) {
    case 'px':
      return val
    case 'rem':
      return val * rootPx
    case 'em':
      return val * parentPx
    case 'vw':
      return (val / 100) * vwPx
    case 'vh':
      return (val / 100) * vhPx
    case 'pt':
      return (val * 96) / 72
    case 'pct':
      return (val / 100) * parentPx
    case 'mm':
      return (val * 96) / 25.4
    case 'cm':
      return (val * 96) / 2.54
  }
}

function fromPx(
  px: number,
  rootPx: number,
  parentPx: number,
  vwPx: number,
  vhPx: number,
): Record<CssUnit, number> {
  return {
    px,
    rem: px / Math.max(1, rootPx),
    em: px / Math.max(1, parentPx),
    vw: (px / Math.max(1, vwPx)) * 100,
    vh: (px / Math.max(1, vhPx)) * 100,
    pt: (px * 72) / 96,
    pct: (px / Math.max(1, parentPx)) * 100,
    mm: (px * 25.4) / 96,
    cm: (px * 2.54) / 96,
  }
}

function convertCssSnippet(
  code: string,
  mode: BatchMode,
  rootPx: number,
  vwPx: number,
  minPx: number,
  precision: number,
): { output: string; count: number } {
  let count = 0
  const unitToken = mode === 'rem-to-px' ? 'rem' : 'px'
  const tokenRe = new RegExp(
    String.raw`\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\(\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^)]*)\s*\)|\/\/[^\n]*|(?<![a-zA-Z0-9_.#-])(-?(?:\d+(?:\.\d+)?|\.\d+))${unitToken}(?![a-zA-Z0-9_-])`,
    'gi',
  )

  const output = code.replace(tokenRe, (match, numStr: string | undefined) => {
    if (numStr === undefined) return match
    const val = Number.parseFloat(numStr)
    if (!Number.isFinite(val)) return match
    if (mode === 'px-to-rem') {
      if (Math.abs(val) < minPx) return match
      count++
      return `${formatNum(val / Math.max(1, rootPx), precision)}rem`
    }
    if (mode === 'rem-to-px') {
      count++
      return `${formatNum(val * rootPx, precision)}px`
    }
    if (Math.abs(val) < minPx) return match
    count++
    return `${formatNum((val / Math.max(1, vwPx)) * 100, precision)}vw`
  })
  return { output, count }
}

const UNIT_META: Array<{ id: CssUnit; suffix: string; label: string }> = [
  { id: 'px', suffix: 'px', label: 'Pixels (px)' },
  { id: 'rem', suffix: 'rem', label: 'Root EM (rem)' },
  { id: 'em', suffix: 'em', label: 'Relative EM (em)' },
  { id: 'vw', suffix: 'vw', label: 'Viewport Width (vw)' },
  { id: 'vh', suffix: 'vh', label: 'Viewport Height (vh)' },
  { id: 'pt', suffix: 'pt', label: 'Print Points (pt)' },
  { id: 'pct', suffix: '%', label: 'Percent (%)' },
  { id: 'mm', suffix: 'mm', label: 'Millimeters (mm)' },
  { id: 'cm', suffix: 'cm', label: 'Centimeters (cm)' },
]

const COPY: Record<
  LocaleId,
  {
    contextTitle: string
    contextEyebrow: string
    rootLabel: string
    parentLabel: string
    viewportWLabel: string
    viewportHLabel: string
    precisionLabel: string
    converterTitle: string
    converterEyebrow: string
    previewTitle: string
    previewSample: string
    batchTitle: string
    batchEyebrow: string
    batchModeLabel: string
    minPxLabel: string
    batchInputLabel: string
    batchOutputLabel: string
    convertedCount: (n: number) => string
    loadSample: string
    scaleTitle: string
    scaleEyebrow: string
    colPx: string
    colRem: string
    colVw: string
    colPt: string
    colTw: string
    modePxToRem: string
    modeRemToPx: string
    modePxToVw: string
  }
> = {
  en: {
    contextTitle: 'Base Font & Viewport Context',
    contextEyebrow: 'DESIGN SYSTEM BASELINE',
    rootLabel: 'Root font-size (1rem)',
    parentLabel: 'Parent font-size (1em)',
    viewportWLabel: 'Viewport Width (px)',
    viewportHLabel: 'Viewport Height (px)',
    precisionLabel: 'Decimals',
    converterTitle: 'Live Bidirectional Unit Matrix',
    converterEyebrow: 'EDIT ANY UNIT — ALL OTHERS SYNC INSTANTLY',
    previewTitle: 'Live Size Preview',
    previewSample: 'The quick brown fox jumps over the lazy dog — 123456',
    batchTitle: 'Batch CSS Stylesheet Converter',
    batchEyebrow: 'CONVERT PX ↔ REM / VW ACROSS CSS SNIPPETS',
    batchModeLabel: 'Conversion Mode',
    minPxLabel: 'Skip values smaller than (px)',
    batchInputLabel: 'Source CSS / SCSS',
    batchOutputLabel: 'Converted Output',
    convertedCount: (n) => `${n} value(s) converted`,
    loadSample: 'Load Sample CSS',
    scaleTitle: 'Quick Spacing & Type Scale Reference',
    scaleEyebrow: 'CLICK TO COPY REM OR VW',
    colPx: 'PX',
    colRem: 'REM',
    colVw: 'VW',
    colPt: 'PT',
    colTw: 'Tailwind Ref',
    modePxToRem: 'px → rem',
    modeRemToPx: 'rem → px',
    modePxToVw: 'px → vw (Fluid)',
  },
  'zh-CN': {
    contextTitle: '基准字号与设计稿视口设置',
    contextEyebrow: '设计系统基准参数',
    rootLabel: '根字号 Root (1rem)',
    parentLabel: '父级字号 Parent (1em)',
    viewportWLabel: '设计稿 / 视口宽度 (px)',
    viewportHLabel: '视口高度 (px)',
    precisionLabel: '保留小数位',
    converterTitle: '双向实时单位换算矩阵',
    converterEyebrow: '修改任意一个单位，其余 8 项同步联动',
    previewTitle: '实时像素尺寸可视化预览',
    previewSample: '中英文排版实时字号与间距预览 — Quick Brown Fox 123456',
    batchTitle: 'CSS 样式表代码批量转换',
    batchEyebrow: '一键批量替换 CSS / SCSS 中的 px、rem 与 vw',
    batchModeLabel: '转换方向',
    minPxLabel: '忽略小于等于此值的 px（如保留 1px 边框）',
    batchInputLabel: '输入 CSS / SCSS 代码',
    batchOutputLabel: '转换结果',
    convertedCount: (n) => `已转换 ${n} 处数值`,
    loadSample: '载入示例 CSS',
    scaleTitle: '常用字号与间距速查表',
    scaleEyebrow: '基于当前根字号与视口实时计算',
    colPx: '像素 PX',
    colRem: 'REM',
    colVw: 'VW',
    colPt: '印刷 PT',
    colTw: 'Tailwind 参考',
    modePxToRem: 'px → rem',
    modeRemToPx: 'rem → px',
    modePxToVw: 'px → vw（响应式）',
  },
  ja: {
    contextTitle: '基準フォントサイズ・ビューポート設定',
    contextEyebrow: 'デザインシステム基準値',
    rootLabel: 'ルート文字サイズ (1rem)',
    parentLabel: '親文字サイズ (1em)',
    viewportWLabel: 'ビューポート幅 (px)',
    viewportHLabel: 'ビューポート高さ (px)',
    precisionLabel: '小数点桁数',
    converterTitle: 'リアルタイム双方向ユニット変換',
    converterEyebrow: 'どの単位を入力しても全単位が即座に同期',
    previewTitle: 'リアルタイムサイズプレビュー',
    previewSample: '日本語と英数字のタイポグラフィプレビュー — Quick Brown Fox 123',
    batchTitle: 'CSS スタイルシート一括変換',
    batchEyebrow: 'CSS / SCSS 内の px・rem・vw を一括置換',
    batchModeLabel: '変換モード',
    minPxLabel: '変換をスキップする最小 px（1px 枠線保護）',
    batchInputLabel: '入力 CSS / SCSS',
    batchOutputLabel: '変換後 CSS',
    convertedCount: (n) => `${n} 件の値を変換`,
    loadSample: 'サンプル CSS',
    scaleTitle: 'スペース＆タイポグラフィ早見表',
    scaleEyebrow: '現在の基準値で自動計算',
    colPx: 'PX',
    colRem: 'REM',
    colVw: 'VW',
    colPt: 'PT',
    colTw: 'Tailwind 目安',
    modePxToRem: 'px → rem',
    modeRemToPx: 'rem → px',
    modePxToVw: 'px → vw（フルード）',
  },
}

function parseClamped(raw: string, fallback: number, min: number, max: number): number {
  const trimmed = raw.trim()
  if (trimmed === '') return fallback
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function CssUnitsPxRemTool() {
  const copy = useLocalizedCopy(COPY)
  const [rootPxInput, setRootPxInput] = useState<string>('16')
  const [parentPxInput, setParentPxInput] = useState<string>('16')
  const [vwPxInput, setVwPxInput] = useState<string>('1440')
  const [vhPxInput, setVhPxInput] = useState<string>('900')
  const [precision, setPrecision] = useState<number>(4)
  const [basePx, setBasePx] = useState<number>(24)
  const [activeUnitDraft, setActiveUnitDraft] = useState<{ unit: CssUnit; raw: string } | null>(
    null,
  )

  const [batchMode, setBatchMode] = useState<BatchMode>('px-to-rem')
  const [minPxInput, setMinPxInput] = useState<string>('2')
  const [cssInput, setCssInput] = useState<string>('')

  const rootPx = parseClamped(rootPxInput, 16, 1, 200)
  const parentPx = parseClamped(parentPxInput, 16, 1, 200)
  const vwPx = parseClamped(vwPxInput, 1440, 100, 7680)
  const vhPx = parseClamped(vhPxInput, 900, 100, 4320)
  const minPx = parseClamped(minPxInput, 0, 0, 32)

  const values = useMemo(
    () => fromPx(basePx, rootPx, parentPx, vwPx, vhPx),
    [basePx, rootPx, parentPx, vwPx, vhPx],
  )

  const batchResult = useMemo(
    () => convertCssSnippet(cssInput, batchMode, rootPx, vwPx, minPx, precision),
    [cssInput, batchMode, rootPx, vwPx, minPx, precision],
  )

  const handleUnitEdit = (unit: CssUnit, raw: string) => {
    setActiveUnitDraft({ unit, raw })
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) return
    setBasePx(toPx(parsed, unit, rootPx, parentPx, vwPx, vhPx))
  }

  return (
    <div className="space-y-4">
      {/* Baseline Context */}
      <ToolPanel eyebrow={copy.contextEyebrow} title={copy.contextTitle}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <ToolField label={copy.rootLabel}>
              <ToolInput
                type="number"
                min={1}
                max={200}
                value={rootPxInput}
                onChange={(e) => setRootPxInput(e.target.value)}
                onBlur={() => setRootPxInput(String(rootPx))}
                className="w-full pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.parentLabel}>
              <ToolInput
                type="number"
                min={1}
                max={200}
                value={parentPxInput}
                onChange={(e) => setParentPxInput(e.target.value)}
                onBlur={() => setParentPxInput(String(parentPx))}
                className="w-full pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.viewportWLabel}>
              <ToolInput
                type="number"
                min={100}
                max={7680}
                value={vwPxInput}
                onChange={(e) => setVwPxInput(e.target.value)}
                onBlur={() => setVwPxInput(String(vwPx))}
                className="w-full pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.viewportHLabel}>
              <ToolInput
                type="number"
                min={100}
                max={4320}
                value={vhPxInput}
                onChange={(e) => setVhPxInput(e.target.value)}
                onBlur={() => setVhPxInput(String(vhPx))}
                className="w-full pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.precisionLabel}>
              <ToolSelect
                value={precision}
                onChange={(e) => setPrecision(Number(e.target.value))}
              >
                {[2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ROOT_PRESETS.map((r) => (
              <ToolButton
                key={r}
                size="sm"
                variant={rootPx === r ? 'primary' : 'ghost'}
                onClick={() => {
                  setRootPxInput(String(r))
                  setParentPxInput(String(r))
                }}
              >
                root {r}px
              </ToolButton>
            ))}
            <span className="mx-1 text-[var(--pt-border-strong)]">|</span>
            {VIEWPORT_PRESETS.map((vp) => (
              <ToolButton
                key={vp.label}
                size="sm"
                variant={vwPx === vp.w && vhPx === vp.h ? 'secondary' : 'ghost'}
                onClick={() => {
                  setVwPxInput(String(vp.w))
                  setVhPxInput(String(vp.h))
                }}
              >
                {vp.label}
              </ToolButton>
            ))}
          </div>
        </div>
      </ToolPanel>

      {/* Live Bidirectional Matrix */}
      <ToolPanel eyebrow={copy.converterEyebrow} title={copy.converterTitle}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {UNIT_META.map((u) => {
              const formatted = formatNum(values[u.id], precision)
              const withUnit = `${formatted}${u.suffix}`
              const inputValue = activeUnitDraft?.unit === u.id ? activeUnitDraft.raw : formatted
              return (
                <div
                  key={u.id}
                  className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="pt-label">{u.label}</span>
                    <CopyButton value={withUnit} label={u.suffix} />
                  </div>
                  <div className="flex items-center gap-2">
                    <ToolInput
                      type="text"
                      inputMode="decimal"
                      value={inputValue}
                      onFocus={() => setActiveUnitDraft({ unit: u.id, raw: formatted })}
                      onChange={(e) => handleUnitEdit(u.id, e.target.value)}
                      onBlur={() => setActiveUnitDraft(null)}
                      className="w-full pt-mono text-sm font-semibold"
                    />
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                      {u.suffix}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Live Specimen Preview */}
          <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="pt-label">{copy.previewTitle}</span>
              <div className="flex items-center gap-2">
                <ToolBadge tone="accent">{formatNum(values.px, 2)}px</ToolBadge>
                <ToolBadge tone="accent2">{formatNum(values.rem, precision)}rem</ToolBadge>
                <ToolBadge tone="neutral">{formatNum(values.vw, 2)}vw</ToolBadge>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 overflow-hidden">
              <div
                className="shrink-0 rounded bg-[var(--pt-accent)]/20 ring-1 ring-[var(--pt-accent)]"
                style={{
                  width: `${Math.max(4, Math.min(240, values.px))}px`,
                  height: `${Math.max(4, Math.min(96, values.px))}px`,
                }}
              />
              <div
                className="min-w-0 flex-1 truncate font-semibold text-[var(--pt-ink)]"
                style={{
                  fontSize: `${Math.max(10, Math.min(72, values.px))}px`,
                  lineHeight: 1.25,
                }}
              >
                {copy.previewSample}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Batch CSS Converter + Quick Scale Table */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.batchEyebrow}
          title={copy.batchTitle}
          actions={
            <ToolButton size="sm" variant="ghost" onClick={() => setCssInput(SAMPLE_CSS)}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.loadSample}
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.batchModeLabel}>
                <ToolSelect
                  value={batchMode}
                  onChange={(e) => setBatchMode(e.target.value as BatchMode)}
                >
                  <option value="px-to-rem">{copy.modePxToRem}</option>
                  <option value="rem-to-px">{copy.modeRemToPx}</option>
                  <option value="px-to-vw">{copy.modePxToVw}</option>
                </ToolSelect>
              </ToolField>

              {batchMode !== 'rem-to-px' && (
                <ToolField label={copy.minPxLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    max={32}
                    value={minPxInput}
                    onChange={(e) => setMinPxInput(e.target.value)}
                    onBlur={() => setMinPxInput(String(minPx))}
                    className="w-full pt-mono text-xs"
                  />
                </ToolField>
              )}
            </div>

            <ToolField label={copy.batchInputLabel}>
              <ToolTextarea
                rows={7}
                value={cssInput}
                onChange={(e) => setCssInput(e.target.value)}
                placeholder={SAMPLE_CSS}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <ToolField
              label={copy.batchOutputLabel}
              actions={<ToolBadge tone="accent">{copy.convertedCount(batchResult.count)}</ToolBadge>}
            >
              <CodeOutput value={batchResult.output} />
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.scaleEyebrow}
          title={copy.scaleTitle}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-2">{copy.colPx}</th>
                  <th className="py-2 pr-2">{copy.colRem}</th>
                  <th className="py-2 pr-2">{copy.colVw}</th>
                  <th className="py-2 pr-2">{copy.colPt}</th>
                  <th className="py-2">{copy.colTw}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                {QUICK_SCALE_PX.map((px) => {
                  const remStr = `${formatNum(px / Math.max(1, rootPx), 3)}rem`
                  const vwStr = `${formatNum((px / Math.max(1, vwPx)) * 100, 2)}vw`
                  const ptStr = `${formatNum((px * 72) / 96, 1)}pt`
                  return (
                    <tr
                      key={px}
                      onClick={() => {
                        setActiveUnitDraft(null)
                        setBasePx(px)
                      }}
                      className={`cursor-pointer transition-colors hover:bg-[var(--pt-surface-alt)] ${
                        Math.abs(basePx - px) < 0.01 ? 'bg-[var(--pt-accent-soft)] font-bold' : ''
                      }`}
                    >
                      <td className="py-1.5 pr-2 text-[var(--pt-ink)]">{px}px</td>
                      <td className="py-1.5 pr-2 text-[var(--pt-accent)]">{remStr}</td>
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-soft)]">{vwStr}</td>
                      <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">{ptStr}</td>
                      <td className="py-1.5 font-sans text-xs text-[var(--pt-ink-muted)]">
                        {TAILWIND_MAP[px] ?? '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <StatTile label="1 rem" value={`${rootPx} px`} />
            <StatTile label="1 vw" value={`${formatNum(vwPx / 100, 2)} px`} />
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
