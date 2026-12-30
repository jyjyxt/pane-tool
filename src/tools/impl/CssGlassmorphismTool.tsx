import { Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BackdropScene = 'aurora' | 'sunset' | 'obsidian' | 'ceramic'

interface GlassState {
  tintColor: string
  opacity: number
  blur: number
  saturation: number
  borderOpacity: number
  borderWidth: number
  radius: number
  shadowOpacity: number
  specularRim: boolean
  noiseGrain: boolean
}

const PRESETS: Array<{ name: string; scene: BackdropScene; state: GlassState }> = [
  {
    name: 'VisionOS Frost',
    scene: 'aurora',
    state: {
      tintColor: '#ffffff',
      opacity: 0.16,
      blur: 20,
      saturation: 180,
      borderOpacity: 0.32,
      borderWidth: 1,
      radius: 24,
      shadowOpacity: 0.22,
      specularRim: true,
      noiseGrain: false,
    },
  },
  {
    name: 'Smoked Obsidian',
    scene: 'obsidian',
    state: {
      tintColor: '#0f172a',
      opacity: 0.52,
      blur: 18,
      saturation: 140,
      borderOpacity: 0.18,
      borderWidth: 1,
      radius: 18,
      shadowOpacity: 0.42,
      specularRim: true,
      noiseGrain: true,
    },
  },
  {
    name: 'Rose Acrylic',
    scene: 'sunset',
    state: {
      tintColor: '#f5326f',
      opacity: 0.18,
      blur: 16,
      saturation: 200,
      borderOpacity: 0.36,
      borderWidth: 1.5,
      radius: 20,
      shadowOpacity: 0.25,
      specularRim: true,
      noiseGrain: false,
    },
  },
  {
    name: 'Ceramic Light',
    scene: 'ceramic',
    state: {
      tintColor: '#ffffff',
      opacity: 0.55,
      blur: 14,
      saturation: 150,
      borderOpacity: 0.72,
      borderWidth: 1,
      radius: 16,
      shadowOpacity: 0.12,
      specularRim: true,
      noiseGrain: false,
    },
  },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    presets: string
    sceneLabel: string
    sceneAurora: string
    sceneSunset: string
    sceneObsidian: string
    sceneCeramic: string
    tintColor: string
    opacity: string
    blur: string
    saturation: string
    borderOpacity: string
    borderWidth: string
    radius: string
    shadowOpacity: string
    specularRim: string
    noiseGrain: string
    cssTitle: string
    tailwindTitle: string
    previewBadge: string
    previewTitle: string
    previewDesc: string
    previewAction: string
  }
> = {
  en: {
    eyebrow: 'CSS Backdrop Studio',
    title: 'Glassmorphism CSS Generator',
    presets: 'Presets',
    sceneLabel: 'Backdrop Scene',
    sceneAurora: 'Aurora Mesh',
    sceneSunset: 'Rose Sunset',
    sceneObsidian: 'Dark Hardware',
    sceneCeramic: 'Ceramic Light',
    tintColor: 'Glass Tint Color',
    opacity: 'Tint Opacity',
    blur: 'Backdrop Blur',
    saturation: 'Backdrop Saturation',
    borderOpacity: 'Border Opacity',
    borderWidth: 'Border Width',
    radius: 'Border Radius',
    shadowOpacity: 'Drop Shadow',
    specularRim: 'Top Specular Highlight',
    noiseGrain: 'Subtle Frosted Grain',
    cssTitle: 'Cross-Browser CSS',
    tailwindTitle: 'Tailwind Utility Classes',
    previewBadge: 'GLASS SURFACE',
    previewTitle: 'Frosted Translucent Card',
    previewDesc:
      'Real-time backdrop-filter blur, chroma saturation, hairline border, and specular top rim.',
    previewAction: 'Primary CTA',
  },
  'zh-CN': {
    eyebrow: 'CSS 拟态材质工坊',
    title: '毛玻璃拟态 CSS 生成器 (Glassmorphism)',
    presets: '质感预设',
    sceneLabel: '背景演示场景',
    sceneAurora: '极光弥散',
    sceneSunset: '玫瑰霓虹',
    sceneObsidian: '深色硬件',
    sceneCeramic: '浅色陶瓷',
    tintColor: '玻璃底色',
    opacity: '底色不透明度',
    blur: '背景模糊 (blur)',
    saturation: '背景饱和度 (saturate)',
    borderOpacity: '描边透明度',
    borderWidth: '描边宽度',
    radius: '圆角半径',
    shadowOpacity: '投影深度',
    specularRim: '顶部高光内描边',
    noiseGrain: '细微磨砂颗粒质感',
    cssTitle: '跨浏览器 CSS 代码',
    tailwindTitle: 'Tailwind CSS 写法',
    previewBadge: '毛玻璃表面',
    previewTitle: '实时半透明磨砂卡片',
    previewDesc: '支持 backdrop-filter 模糊、饱和度增益、高光描边与多背景对比度验证。',
    previewAction: '交互按钮',
  },
  ja: {
    eyebrow: 'CSS マテリアル工房',
    title: 'グラスモーフィズム CSS 生成ツール',
    presets: 'プリセット',
    sceneLabel: '背景シーン',
    sceneAurora: 'オーロラ',
    sceneSunset: 'サンセット',
    sceneObsidian: 'ダーク',
    sceneCeramic: 'ライト',
    tintColor: 'ガラス色',
    opacity: '不透明度',
    blur: 'ぼかし (blur)',
    saturation: '彩度 (saturate)',
    borderOpacity: '枠線の透明度',
    borderWidth: '枠線の太さ',
    radius: '角丸 (radius)',
    shadowOpacity: '影の濃さ',
    specularRim: '上部ハイライト縁取り',
    noiseGrain: '微細フロスト粒子',
    cssTitle: 'クロスブラウザ CSS',
    tailwindTitle: 'Tailwind クラス',
    previewBadge: 'GLASS SURFACE',
    previewTitle: 'すりガラス透過カード',
    previewDesc:
      'backdrop-filter のぼかし・彩度・光沢ボーダーをリアルタイムに調整して出力します。',
    previewAction: 'アクション',
  },
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'f')
  const num = parseInt(full.slice(0, 6), 16)
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  }
}

export function CssGlassmorphismTool() {
  const copy = useLocalizedCopy(COPY)
  const [scene, setScene] = useState<BackdropScene>('aurora')
  const [state, setState] = useState<GlassState>(PRESETS[0].state)

  const update = <K extends keyof GlassState>(key: K, val: GlassState[K]) => {
    setState((prev) => ({ ...prev, [key]: val }))
  }

  const rgb = useMemo(() => hexToRgb(state.tintColor), [state.tintColor])
  const borderRgb = scene === 'ceramic' ? '255, 255, 255' : '255, 255, 255'
  const isLightScene = scene === 'ceramic'

  const glassStyle = useMemo(() => {
    const bg = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${state.opacity.toFixed(2)})`
    const backdrop = `blur(${state.blur}px) saturate(${state.saturation}%)`
    const border = `${state.borderWidth}px solid rgba(${borderRgb}, ${state.borderOpacity.toFixed(2)})`
    const shadows = [`0 12px 36px rgba(0, 0, 0, ${state.shadowOpacity.toFixed(2)})`]
    if (state.specularRim) {
      shadows.push('inset 0 1px 0 rgba(255, 255, 255, 0.42)')
    }
    return {
      background: bg,
      backdropFilter: backdrop,
      WebkitBackdropFilter: backdrop,
      border,
      borderRadius: `${state.radius}px`,
      boxShadow: shadows.join(', '),
    }
  }, [rgb, state, borderRgb])

  const cssCode = useMemo(() => {
    const lines = ['.glass-card {']
    if (state.noiseGrain) {
      lines.push('  position: relative;', '  overflow: hidden;')
    }
    lines.push(
      `  background: ${glassStyle.background};`,
      `  backdrop-filter: ${glassStyle.backdropFilter};`,
      `  -webkit-backdrop-filter: ${glassStyle.WebkitBackdropFilter};`,
      `  border: ${glassStyle.border};`,
      `  border-radius: ${glassStyle.borderRadius};`,
      `  box-shadow: ${glassStyle.boxShadow};`,
      '}',
    )
    if (state.noiseGrain) {
      lines.push(
        '',
        '.glass-card::before {',
        "  content: '';",
        '  position: absolute;',
        '  inset: 0;',
        '  pointer-events: none;',
        '  background-image: radial-gradient(rgba(255, 255, 255, 0.6) 0.75px, transparent 0.75px);',
        '  background-size: 4px 4px;',
        '  opacity: 0.2;',
        '  mix-blend-mode: overlay;',
        '}',
      )
    }
    return lines.join('\n')
  }, [glassStyle, state.noiseGrain])

  const tailwindCode = useMemo(() => {
    const opacityPct = Math.round(state.opacity * 100)
    const borderPct = Math.round(state.borderOpacity * 100)
    const shadowValue = state.specularRim
      ? `0_12px_36px_rgba(0,0,0,${state.shadowOpacity.toFixed(2)}),inset_0_1px_0_rgba(255,255,255,0.42)`
      : `0_12px_36px_rgba(0,0,0,${state.shadowOpacity.toFixed(2)})`
    const parts = [
      `bg-[${state.tintColor}]/[${opacityPct}%]`,
      `backdrop-blur-[${state.blur}px]`,
      `backdrop-saturate-[${state.saturation}%]`,
      state.borderWidth === 1 ? 'border' : `border-[${state.borderWidth}px]`,
      `border-white/[${borderPct}%]`,
      `rounded-[${state.radius}px]`,
      `shadow-[${shadowValue}]`,
    ]
    if (state.noiseGrain) {
      parts.push(
        'relative',
        'overflow-hidden',
        "before:content-['']",
        'before:pointer-events-none',
        'before:absolute',
        'before:inset-0',
        'before:opacity-20',
        'before:mix-blend-overlay',
        'before:bg-[radial-gradient(rgba(255,255,255,0.6)_0.75px,transparent_0.75px)]',
        'before:[background-size:4px_4px]',
      )
    }
    return parts.join(' ')
  }, [state])

  const sceneClass: Record<BackdropScene, string> = {
    aurora:
      'bg-[radial-gradient(circle_at_18%_22%,#8457ea_0%,transparent_46%),radial-gradient(circle_at_82%_26%,#10a8cb_0%,transparent_45%),radial-gradient(circle_at_55%_86%,#f5326f_0%,transparent_52%),linear-gradient(135deg,#090910_0%,#151526_100%)]',
    sunset:
      'bg-[radial-gradient(circle_at_22%_30%,#ff6b6b_0%,transparent_48%),radial-gradient(circle_at_78%_72%,#f59e0b_0%,transparent_48%),linear-gradient(135deg,#2a0845_0%,#6441a5_55%,#f5326f_100%)]',
    obsidian:
      'bg-[radial-gradient(circle_at_76%_24%,rgba(245,50,111,0.45)_0%,transparent_42%),radial-gradient(circle_at_24%_78%,rgba(16,168,203,0.4)_0%,transparent_44%),linear-gradient(180deg,#0b0b0c_0%,#18181d_100%)]',
    ceramic:
      'bg-[radial-gradient(circle_at_20%_20%,#93c5fd_0%,transparent_45%),radial-gradient(circle_at_80%_30%,#fda4af_0%,transparent_46%),radial-gradient(circle_at_50%_88%,#fde68a_0%,transparent_50%),linear-gradient(135deg,#f4f4f1_0%,#e6e6e0_100%)]',
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="space-y-4 lg:my-auto">
        <ToolPanel
          eyebrow={copy.eyebrow}
          title={copy.title}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <ToolButton
                key={preset.name}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setState(preset.state)
                  setScene(preset.scene)
                }}
              >
                <Sparkles className="h-3 w-3" />
                {preset.name}
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Live Preview Stage */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="pt-label">{copy.sceneLabel}</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['aurora', copy.sceneAurora],
                    ['sunset', copy.sceneSunset],
                    ['obsidian', copy.sceneObsidian],
                    ['ceramic', copy.sceneCeramic],
                  ] as Array<[BackdropScene, string]>
                ).map(([id, label]) => (
                  <ToolButton
                    key={id}
                    size="sm"
                    variant={scene === id ? 'primary' : 'secondary'}
                    onClick={() => setScene(id)}
                  >
                    {label}
                  </ToolButton>
                ))}
              </div>
            </div>

            <div
              className={`relative flex min-h-[340px] lg:min-h-[380px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--pt-border)] p-6 sm:p-10 ${sceneClass[scene]}`}
            >
              {/* Crisp geometric shapes behind glass to showcase blur refraction */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-8 -left-8 h-36 w-36 rounded-full bg-[#f5326f]/70 blur-[2px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 bottom-6 h-28 w-28 rotate-12 rounded-3xl bg-[#10a8cb]/75"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-10 right-16 h-16 w-16 rounded-full bg-[#f5e648]/85"
              />

              <div
                style={glassStyle}
                className="relative z-10 w-full max-w-sm overflow-hidden p-6 transition-all duration-150"
              >
                {state.noiseGrain && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-20 mix-blend-overlay"
                    style={{
                      backgroundImage:
                        'radial-gradient(rgba(255,255,255,0.6) 0.75px, transparent 0.75px)',
                      backgroundSize: '4px 4px',
                    }}
                  />
                )}
                <div className="relative space-y-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider uppercase ${
                      isLightScene
                        ? 'bg-black/10 text-zinc-900'
                        : 'bg-white/15 text-white/95'
                    }`}
                  >
                    {copy.previewBadge}
                  </div>
                  <h3
                    className={`text-xl font-bold tracking-tight ${
                      isLightScene ? 'text-zinc-900' : 'text-white'
                    }`}
                  >
                    {copy.previewTitle}
                  </h3>
                  <p
                    className={`text-xs leading-relaxed ${
                      isLightScene ? 'text-zinc-700' : 'text-white/80'
                    }`}
                  >
                    {copy.previewDesc}
                  </p>
                  <div className="flex items-center justify-between pt-2">
                    <span
                      className={`pt-mono text-xs ${
                        isLightScene ? 'text-zinc-700' : 'text-white/75'
                      }`}
                    >
                      blur({state.blur}px) · {Math.round(state.opacity * 100)}%
                    </span>
                    <span className="rounded-full bg-[#f5326f] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md">
                      {copy.previewAction}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-3.5 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.tintColor}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={state.tintColor}
                    onChange={(e) => update('tintColor', e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <ToolInput
                    size="sm"
                    value={state.tintColor}
                    onChange={(e) => update('tintColor', e.target.value)}
                    className="pt-mono w-full text-xs"
                  />
                </div>
              </ToolField>

              <ToolField label={`${copy.opacity}: ${Math.round(state.opacity * 100)}%`}>
                <input
                  type="range"
                  min={0}
                  max={0.95}
                  step={0.01}
                  value={state.opacity}
                  onChange={(e) => update('opacity', Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <ToolField label={`${copy.blur}: ${state.blur}px`}>
              <input
                type="range"
                min={0}
                max={48}
                step={1}
                value={state.blur}
                onChange={(e) => update('blur', Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={`${copy.saturation}: ${state.saturation}%`}>
              <input
                type="range"
                min={50}
                max={260}
                step={5}
                value={state.saturation}
                onChange={(e) => update('saturation', Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={`${copy.borderOpacity}: ${Math.round(state.borderOpacity * 100)}%`}>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={state.borderOpacity}
                  onChange={(e) => update('borderOpacity', Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.borderWidth}: ${state.borderWidth}px`}>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.5}
                  value={state.borderWidth}
                  onChange={(e) => update('borderWidth', Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={`${copy.radius}: ${state.radius}px`}>
                <input
                  type="range"
                  min={0}
                  max={48}
                  step={1}
                  value={state.radius}
                  onChange={(e) => update('radius', Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.shadowOpacity}: ${Math.round(state.shadowOpacity * 100)}%`}>
                <input
                  type="range"
                  min={0}
                  max={0.7}
                  step={0.02}
                  value={state.shadowOpacity}
                  onChange={(e) => update('shadowOpacity', Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <ToolToggle
                checked={state.specularRim}
                onChange={(v) => update('specularRim', v)}
                label={copy.specularRim}
              />
              <ToolToggle
                checked={state.noiseGrain}
                onChange={(v) => update('noiseGrain', v)}
                label={copy.noiseGrain}
              />
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow="CSS" title={copy.cssTitle} actions={<CopyButton value={cssCode} />}>
          <CodeOutput value={cssCode} copyable={false} className="whitespace-pre" />
        </ToolPanel>
        <ToolPanel
          eyebrow="Tailwind"
          title={copy.tailwindTitle}
          actions={<CopyButton value={tailwindCode} />}
        >
          <CodeOutput value={tailwindCode} copyable={false} />
        </ToolPanel>
      </div>
      </div>
    </div>
  )
}
