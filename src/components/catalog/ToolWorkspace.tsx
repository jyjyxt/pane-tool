import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Columns2,
  MessageSquarePlus,
  Zap,
} from 'lucide-react'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolCoCreationSection,
  focusToolCoCreationInput,
} from '#/components/catalog/ToolCoCreationSection'
import { ToolGuideSection } from '#/components/catalog/ToolGuideSection'
import { ToolBadge, ToolPanel, ToolStageSkeleton, cn } from '#/components/ui/Primitives'
import { RelayedPayloadBar } from '#/components/ui/RelayedPayloadBar'
import { SplitPaneStage } from '#/components/workbench/SplitPaneStage'
import { ToolDraftPresetBar } from '#/components/workbench/ToolDraftPresetBar'
import { UniversalOutputRelayBar } from '#/components/workbench/UniversalOutputRelayBar'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolInteract, trackToolOutput } from '#/lib/analytics'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { catalogRepository } from '#/tools/catalog/repository'
import { useToolEngine } from '#/tools/engines'
import type { LocalizedToolGuide } from '#/tools/guides/types'
import { ToolIcon } from '#/tools/icons'
import {
  ToolRelayScopeProvider,
  consumeFileRelay,
  consumeTextRelay,
  peekPendingFileRelay,
  peekPendingTextRelay,
} from '#/tools/omni/payloadRelay'
import type { ToolDetail, ToolSummary } from '#/tools/types'
import {
  extractPrimaryTextOutput,
  injectFilesIntoToolStage,
  injectTextIntoToolStage,
} from '#/tools/workbench/domFormBridge'

/**
 * Opt-in tools whose desktop primary stage (`lg:`) fills the remaining above-the-fold
 * viewport via pure CSS `min-h` (zero CLS, expands naturally if content is taller,
 * and leaves mobile `< lg` and split-pane mode at natural height).
 */
const DESKTOP_VIEWPORT_STAGE_TOOL_IDS: ReadonlySet<string> = new Set([
  'video-converter',
  'video-compressor',
  'video-to-gif',
  'video-trimmer',
  'video-to-audio',
  'video-to-frames',
  'video-resize-crop',
  'video-transform',
  'video-speed-mute',
  'video-inspector',
  'video-teleprompter',
  'screen-recorder',
  'webcam-recorder',
  'video-boomerang-loop',
  'video-compare-player',
  'video-watermark-overlay',
  'voice-recorder-studio',
  'audio-waveform-trimmer',
  'audio-speed-pitch-eq',
  'audio-merger-normalizer',
  'audio-bpm-key-detector',
  'audio-silence-remover',
  'audio-channel-studio',
  'audio-spectrum-visualizer',
  'pdf-compress',
  'pdf-crop-layout',
  'pdf-look-scanned',
  'pdf-metadata-cleaner',
  'pdf-ocr',
  'pdf-redact',
  'pdf-security',
  'pdf-splitter',
  'pdf-merger',
  'ppt-merger',
  'word-merger',
  'excel-merger',
  'pdf-page-organizer',
  'pdf-signature',
  'pdf-watermark',
  'pdf-page-numberer',
  'pdf-to-markdown',
  'id-card-a4-watermark',
  'shipping-label-4x6-cropper',
  'ai-footprint-remover',
  'fit-file-toolkit',
  'countdown-timer',
  'pomodoro-timer',
  'stopwatch',
  'alarm-clock',
  'interval-timer',
  'metronome',
  'breathing-pace-timer',
  'chess-dual-clock',
  'speech-cue-timer',
  'market-hours-clock',
  'audio-tone-generator',
  'fullscreen-clock',
  'scoreboard-tally-counter',
  'image-bg-remover',
  'image-compressor',
  'image-metadata',
  'image-resizer',
  'image-pdf',
  'image-upscaler',
  'image-watermark',
  'chat-screenshot-redact',
  'image-converter',
  'image-redact',
  'image-cropper',
  'image-id-photo',
  'image-favicon',
  'image-palette',
  'image-meme',
  'image-mockup',
  'image-ocr',
  'image-filters',
  'image-to-svg',
  'image-svg-optimizer',
  'image-splitter',
  'image-gif-studio',
  'signature-pad',
  'image-og-placeholder',
  'image-annotator',
  'image-diff',
  'image-transform',
  'image-chroma',
  'image-heic',
  'image-qr-reader',
  'image-colorblind',
  'image-ascii',
  'image-pixel-dither',
  'image-sprite',
  'auto-redact-image',
  'auto-blur-faces',
  'photo-exif-frame',
  'svg-to-png-batch',
  'image-collage',
  'color-wheel',
  'svg-path-visualizer',
  'world-clock',
  'sun-moon-golden-hour',
  'css-glassmorphism',
  'css-box-shadow',
  'css-gradient-generator',
  'css-mesh-gradient',
  'css-border-radius-blob',
  'css-clip-path',
  'css-transform-3d-studio',
  'css-cubic-bezier',
  'svg-wave-divider',
  'svg-pattern-background',
  'ambient-noise-mixer',
  'keyboard-nkro-tester',
  'mouse-polling-doubleclick-test',
  'spin-wheel',
  'random-palette',
  'text-magnifier',
  'online-clipboard',
  'markdown-live-editor',
  'base64-decoder',
  'string-escape-unescape',
  'json-formatter',
  'json-yaml-csv',
  'json-to-code-types',
  'sql-formatter-dialect',
  'xml-formatter-converter',
  'env-ini-converter',
  'text-line-tools',
  'fullwidth-halfwidth',
  'dice-roller',
  'coin-flip',
  'lottery-generator',
  'yes-no-oracle',
  'card-drawer',
  'random-picker',
  'random-number',
  'gacha-simulator',
  'mystery-box-grid-picker',
  'scratch-card-raffle',
  'plinko-drop-picker',
  'random-race-picker',
  'claw-machine-picker',
  'capsule-gachapon-picker',
  'spin-the-bottle-picker',
  'ghost-leg-lottery',
  'slot-machine-picker',
  'dartboard-raffle-picker',
  'fortune-stick-picker',
  'pinball-marble-picker',
  'maze-puzzle-generator',
])

const DESKTOP_VIEWPORT_STAGE_MIN_H_CLASS = 'lg:min-h-[calc(100svh-12.5rem)]'

const WORKSPACE_ENHANCE_COPY: Record<
  LocaleId,
  {
    autoCopy: string
    autoCopyShort: string
    autoCopyTitle: string
    autoCopiedToast: string
    shortcutCopiedToast: (copyKey: string) => string
    splitPane: string
    splitPaneClose: string
    splitPaneTitle: (splitKey: string) => string
    autoFilledToast: string
    suggestImprove: string
    suggestImproveTitle: string
    saveShort: string
  }
> = {
  en: {
    autoCopy: 'Auto-Copy',
    autoCopyShort: 'Auto-Copy',
    autoCopyTitle: 'Auto-Copy: when enabled, pasting into this tool automatically copies the output to your clipboard',
    autoCopiedToast: '⚡ Output auto-copied to clipboard',
    shortcutCopiedToast: (copyKey) => `Copied primary output (${copyKey})`,
    splitPane: 'Split',
    splitPaneClose: 'Close',
    splitPaneTitle: (splitKey) => `Toggle side-by-side split pane (${splitKey})`,
    autoFilledToast: 'Auto-filled carried payload',
    suggestImprove: 'Suggest',
    suggestImproveTitle: 'Suggest an improvement and get listed in this tool’s thank-you credits',
    saveShort: 'Save',
  },
  'zh-CN': {
    autoCopy: '粘贴即复制',
    autoCopyShort: '自动复制',
    autoCopyTitle: '粘贴即复制：开启后，在此工具中粘贴内容会自动把输出结果写回剪贴板',
    autoCopiedToast: '⚡ 已自动复制转换结果',
    shortcutCopiedToast: (copyKey) => `已复制主输出 (${copyKey})`,
    splitPane: '分屏',
    splitPaneClose: '关分屏',
    splitPaneTitle: (splitKey) => `开关左右双栏分屏 (${splitKey})`,
    autoFilledToast: '已自动填入携带内容',
    suggestImprove: '提建议',
    suggestImproveTitle: '提建议：说说这个工具怎么改更好用，改好后把你写进感谢名单',
    saveShort: '收藏',
  },
  ja: {
    autoCopy: '貼付即コピー',
    autoCopyShort: '即コピー',
    autoCopyTitle: '貼付即コピー：ON にすると貼り付け時の変換結果を自動でクリップボードへコピーします',
    autoCopiedToast: '⚡ 出力を自動コピーしました',
    shortcutCopiedToast: (copyKey) => `出力をコピーしました (${copyKey})`,
    splitPane: '分割',
    splitPaneClose: '閉じる',
    splitPaneTitle: (splitKey) => `左右の2画面分割を切替 (${splitKey})`,
    autoFilledToast: '引き継ぎデータを自動入力しました',
    suggestImprove: '改善提案',
    suggestImproveTitle: '改善提案：アイデアを送る（反映後に感謝リストへ掲載）',
    saveShort: '保存',
  },
}

export function ToolWorkspace({
  tool,
  relatedTools,
  guideEntry,
}: {
  tool: ToolDetail
  relatedTools: readonly ToolSummary[]
  guideEntry?: LocalizedToolGuide
}) {
  const { isFavorite, toggleFavorite, isToolVisible, recordVisit } = useToolboxStore()
  const {
    splitOpen,
    toggleSplitPane,
    isAutoCopyEnabled,
    toggleAutoCopy,
    showWorkbenchToast,
  } = useWorkbench()
  const { locale, messages, getCategoryCopy, getToolCopy } = useI18n()
  const enhanceCopy = useLocalizedCopy(WORKSPACE_ENHANCE_COPY)
  const shortcuts = useShortcutLabels()

  const [hydratedTool, setHydratedTool] = useState<ToolDetail>(tool)
  const [hydratedRelated, setHydratedRelated] = useState<readonly ToolSummary[]>(relatedTools)
  const [hydratedGuide, setHydratedGuide] = useState<LocalizedToolGuide | undefined>(guideEntry)

  useEffect(() => {
    setHydratedTool(tool)
    setHydratedRelated(relatedTools)
    setHydratedGuide(guideEntry)
  }, [tool, relatedTools, guideEntry])

  useEffect(() => {
    if (locale === 'en') return
    const missingToolI18n = !hydratedTool.i18n?.[locale]
    const missingGuideI18n = Boolean(hydratedGuide) && !hydratedGuide?.[locale]
    if (!missingToolI18n && !missingGuideI18n) return

    let cancelled = false
    void catalogRepository
      .getToolPageData(tool.id)
      .then((fresh) => {
        if (cancelled) return
        if (fresh.tool) setHydratedTool(fresh.tool)
        if (fresh.relatedTools.length > 0) setHydratedRelated(fresh.relatedTools)
        if (fresh.guideEntry) setHydratedGuide(fresh.guideEntry)
      })
      .catch(() => {
        // fallback gracefully to English SSR data
      })

    return () => {
      cancelled = true
    }
  }, [locale, tool.id, hydratedTool.i18n, hydratedGuide])

  const primaryStageRef = useRef<HTMLDivElement>(null)
  const [engineResetKey, setEngineResetKey] = useState(0)

  useEffect(() => {
    recordVisit(tool.id)
  }, [tool.id, recordVisit])

  const fav = isFavorite(tool.id)
  const autoCopyOn = isAutoCopyEnabled(tool.id)
  const categoryCopy = getCategoryCopy(tool.category)
  const toolCopy = getToolCopy(hydratedTool)
  const toolDescription = toolCopy?.description ?? tool.description
  const ToolEngine = useToolEngine(tool.engineId)

  const visibleRelatedTools = useMemo(
    () => hydratedRelated.filter((t) => isToolVisible(t.id, t.category)),
    [hydratedRelated, isToolVisible],
  )
  const relatedSectionTitle = messages.workspace.relatedTools.replace(/[：:]\s*$/, '')

  // Universal zero-config relay auto-fill fallback:
  // If a tool hasn't natively wired `useRelayedText`/`useRelayedFiles`, inject directly after mount!
  // Retries briefly so slower lazy-loaded tool chunks don't miss fallback injection.
  useEffect(() => {
    let attempts = 0
    const maxAttempts = 12
    let timer: number | null = null

    const tryFallbackInject = () => {
      const pendingText = peekPendingTextRelay(tool.id)
      const pendingFiles = peekPendingFileRelay(tool.id)
      if (!pendingText && !pendingFiles) return

      const stage = primaryStageRef.current
      if (stage) {
        if (pendingText) {
          if (injectTextIntoToolStage(stage, pendingText.text)) {
            consumeTextRelay(tool.id)
            showWorkbenchToast(enhanceCopy.autoFilledToast)
            return
          }
        } else if (pendingFiles) {
          if (injectFilesIntoToolStage(stage, pendingFiles.files)) {
            consumeFileRelay(tool.id)
            showWorkbenchToast(enhanceCopy.autoFilledToast)
            return
          }
        }
      }

      if (attempts < maxAttempts) {
        attempts += 1
        timer = window.setTimeout(tryFallbackInject, 200)
      }
    }

    timer = window.setTimeout(tryFallbackInject, 360)

    return () => {
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [tool.id, engineResetKey, showWorkbenchToast, enhanceCopy.autoFilledToast])

  // Track first real user interaction inside the tool stage once per visit, then detach all listeners
  useEffect(() => {
    const stage = primaryStageRef.current
    if (!stage) return

    let fired = false
    const cleanup = () => {
      stage.removeEventListener('input', onInput, true)
      stage.removeEventListener('change', onChange, true)
      stage.removeEventListener('paste', onPaste, true)
      stage.removeEventListener('drop', onDrop, true)
      stage.removeEventListener('click', onClick, true)
    }

    const fireOnce = (action: 'input' | 'paste' | 'file' | 'click') => {
      if (fired) return
      fired = true
      cleanup()
      trackToolInteract(action, tool.id)
    }

    const onInput = (e: Event) => {
      if (!e.isTrusted) return
      fireOnce('input')
    }
    const onChange = (e: Event) => {
      if (!e.isTrusted) return
      const target = e.target
      if (target instanceof HTMLInputElement && target.type === 'file') {
        fireOnce('file')
      } else {
        fireOnce('input')
      }
    }
    const onPaste = (e: Event) => {
      if (!e.isTrusted) return
      fireOnce('paste')
    }
    const onDrop = (e: Event) => {
      if (!e.isTrusted) return
      fireOnce('file')
    }
    const onClick = (e: MouseEvent) => {
      if (!e.isTrusted) return
      const target = e.target
      if (
        target instanceof Element &&
        target.closest('button, [role="button"], input, select, textarea, label, canvas, summary')
      ) {
        fireOnce('click')
      }
    }

    stage.addEventListener('input', onInput, true)
    stage.addEventListener('change', onChange, true)
    stage.addEventListener('paste', onPaste, true)
    stage.addEventListener('drop', onDrop, true)
    stage.addEventListener('click', onClick, true)

    return cleanup
  }, [tool.id])

  // Auto-Copy mode: when enabled, pasting into the tool auto-copies new output to clipboard
  useEffect(() => {
    const stage = primaryStageRef.current
    if (!stage || !autoCopyOn) return

    let copyTimer: number | null = null
    let lastCopied = ''

    const onPaste = () => {
      const before = extractPrimaryTextOutput(stage)
      if (copyTimer !== null) window.clearTimeout(copyTimer)

      copyTimer = window.setTimeout(() => {
        const after = extractPrimaryTextOutput(stage)
        if (after.trim() && after !== before && after !== lastCopied) {
          lastCopied = after
          void navigator.clipboard
            ?.writeText(after)
            .then(() => {
              trackToolOutput('copy', tool.id)
              showWorkbenchToast(enhanceCopy.autoCopiedToast)
            })
            .catch(() => {
              // clipboard permission blocked
            })
        }
      }, 260)
    }

    stage.addEventListener('paste', onPaste, true)
    return () => {
      if (copyTimer !== null) window.clearTimeout(copyTimer)
      stage.removeEventListener('paste', onPaste, true)
    }
  }, [tool.id, autoCopyOn, showWorkbenchToast, enhanceCopy.autoCopiedToast])

  // Tool-level shortcut: `⌘⇧C` / `Ctrl+Shift+C` copies primary output immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c') {
        const stage = primaryStageRef.current
        if (!stage) return
        const out = extractPrimaryTextOutput(stage)
        if (!out.trim()) return
        e.preventDefault()
        void navigator.clipboard
          ?.writeText(out)
          .then(() => {
            trackToolOutput('copy', tool.id)
            showWorkbenchToast(enhanceCopy.shortcutCopiedToast(shortcuts.copyOutput))
          })
          .catch(() => {})
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tool.id, showWorkbenchToast, enhanceCopy.shortcutCopiedToast, shortcuts.copyOutput])

  const defaultRightToolId = visibleRelatedTools[0]?.id ?? 'text-diff'
  const useDesktopViewportStage =
    !splitOpen && DESKTOP_VIEWPORT_STAGE_TOOL_IDS.has(tool.id)

  return (
    <div
      className={splitOpen ? 'grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start' : 'space-y-2.5 sm:space-y-4'}
    >
      <div
        data-pt-split-pane={splitOpen ? 'true' : undefined}
        className="min-w-0 space-y-2.5 sm:space-y-4"
      >
        {/* Theme-styled Top Rule */}
        <div className="pt-top-rule" />

        <header
          data-pt-tool-panel="true"
          className={cn(
            'pt-panel px-3 py-2 sm:px-5',
            splitOpen ? 'sm:py-3' : 'sm:py-3 lg:py-2.5',
          )}
        >
          {/* Metadata, Tool Identity & Action Toolbar (compact 2 rows on mobile, single row on desktop) */}
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 sm:gap-x-3 sm:gap-y-2',
              !splitOpen && 'lg:flex-nowrap',
            )}
          >
            <nav
              aria-label="Breadcrumb"
              className={cn('order-1 min-w-0', !splitOpen && 'lg:shrink-0')}
            >
              <ol className="flex flex-wrap items-center gap-1.5">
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
                <li className="hidden sm:list-item">
                  <ToolBadge tone="accent">{tool.code}</ToolBadge>
                </li>
                <li>
                  <Link
                    to="/$categoryId"
                    params={{ categoryId: tool.category }}
                    className="transition-opacity hover:opacity-80"
                  >
                    <ToolBadge tone="neutral">{categoryCopy.name}</ToolBadge>
                  </Link>
                </li>
              </ol>
            </nav>

            {/* Tool Identity (Row 2 on mobile/split, inline center-left on desktop) */}
            <div
              className={cn(
                'order-3 flex w-full min-w-0 items-center gap-2',
                !splitOpen &&
                  'lg:order-2 lg:w-auto lg:flex-1 lg:border-l lg:border-[var(--pt-border-subtle)] lg:pl-3',
              )}
            >
              <div className="pt-icon-box flex h-7 w-7 shrink-0 items-center justify-center">
                <ToolIcon name={tool.iconName} className="h-3.5 w-3.5 stroke-[1.7]" />
              </div>

              <h1
                title={toolCopy?.name ?? tool.name}
                className={cn(
                  'pt-display min-w-0 flex-1 text-sm font-semibold leading-snug text-[var(--pt-ink)] sm:text-[15px]',
                  !splitOpen && 'lg:truncate',
                )}
              >
                {toolCopy?.name ?? tool.name}
              </h1>
            </div>

            <div
              className={cn(
                'order-2 flex flex-wrap items-center gap-1',
                !splitOpen && 'lg:order-3 lg:shrink-0 lg:flex-nowrap',
              )}
            >
              <ToolDraftPresetBar
                toolId={tool.id}
                toolName={toolCopy?.name ?? tool.name}
                stageRef={primaryStageRef}
                onResetEngine={() => setEngineResetKey((k) => k + 1)}
                align="right"
                onNotice={showWorkbenchToast}
              />

              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-4 w-px bg-[var(--pt-border-subtle)] sm:inline-block"
              />

              <button
                type="button"
                onClick={() => toggleAutoCopy(tool.id)}
                data-active={autoCopyOn ? 'true' : 'false'}
                aria-pressed={autoCopyOn}
                aria-label={enhanceCopy.autoCopy}
                title={enhanceCopy.autoCopyTitle}
                className={cn(
                  'pt-tab min-h-[30px] cursor-pointer items-center justify-center gap-1 py-1 text-xs leading-tight font-semibold transition-colors',
                  autoCopyOn ? 'inline-flex px-2' : 'hidden min-w-[30px] px-1.5 sm:inline-flex',
                )}
              >
                <Zap className={cn('h-3.5 w-3.5 shrink-0', autoCopyOn && 'fill-current')} />
                {autoCopyOn && (
                  <span className="hidden sm:inline">{enhanceCopy.autoCopyShort}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => toggleSplitPane(defaultRightToolId)}
                data-active={splitOpen ? 'true' : 'false'}
                aria-pressed={splitOpen}
                aria-label={splitOpen ? enhanceCopy.splitPaneClose : enhanceCopy.splitPane}
                title={enhanceCopy.splitPaneTitle(shortcuts.split)}
                className={cn(
                  'pt-tab min-h-[30px] cursor-pointer items-center justify-center gap-1 px-2 py-1 text-xs leading-tight font-semibold transition-colors',
                  splitOpen ? 'inline-flex' : 'hidden xl:inline-flex',
                )}
              >
                <Columns2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {splitOpen ? enhanceCopy.splitPaneClose : enhanceCopy.splitPane}
                </span>
              </button>

              {!splitOpen && (
                <button
                  type="button"
                  onClick={focusToolCoCreationInput}
                  aria-label={enhanceCopy.suggestImprove}
                  title={enhanceCopy.suggestImproveTitle}
                  className="pt-tab inline-flex min-h-[30px] min-w-[30px] cursor-pointer items-center justify-center px-1.5 py-1 text-xs leading-tight font-semibold transition-colors"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleFavorite(tool.id)}
                data-active={fav ? 'true' : 'false'}
                aria-pressed={fav}
                aria-label={fav ? messages.common.saved : messages.common.saveTool}
                title={fav ? messages.common.saved : messages.common.saveTool}
                className="pt-tab inline-flex min-h-[30px] cursor-pointer items-center justify-center gap-1 px-2 py-1 text-xs leading-tight font-semibold transition-colors"
              >
                <Bookmark className={cn('h-3.5 w-3.5 shrink-0', fav && 'fill-current')} />
                <span className="hidden sm:inline">
                  {fav ? messages.common.saved : enhanceCopy.saveShort}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Zero-config fallback bar for relayed Omni payloads on tools without native auto-fill */}
        <RelayedPayloadBar toolId={tool.id} />

        {/* Active Tool Engine (code-split per engine) */}
        <div
          ref={primaryStageRef}
          data-pt-primary-stage="true"
          data-pt-viewport-stage={useDesktopViewportStage ? 'true' : undefined}
          className={cn(
            'min-w-0',
            useDesktopViewportStage &&
              `lg:flex lg:flex-col ${DESKTOP_VIEWPORT_STAGE_MIN_H_CLASS}`,
          )}
        >
          {ToolEngine ? (
            <Suspense
              fallback={
                <ToolStageSkeleton
                  className={
                    useDesktopViewportStage ? DESKTOP_VIEWPORT_STAGE_MIN_H_CLASS : undefined
                  }
                />
              }
            >
              <ToolRelayScopeProvider toolId={tool.id} isPrimaryStage>
                <ToolEngine key={`${tool.id}-${engineResetKey}`} />
              </ToolRelayScopeProvider>
            </Suspense>
          ) : (
            <ToolPanel
              eyebrow={messages.workspace.notFoundEyebrow}
              title={messages.workspace.notFoundTitle}
            >
              <p className="text-sm text-[var(--pt-ink-soft)]">
                {messages.workspace.notFoundMessage(tool.engineId)}
              </p>
            </ToolPanel>
          )}
        </div>

        {/* Universal Output Relay + Shelf + AirPane Bar */}
        <UniversalOutputRelayBar
          toolId={tool.id}
          toolName={toolCopy?.name ?? tool.name}
          categoryId={tool.category}
          stageRef={primaryStageRef}
        />

        {/* Tool Description (below stage for clean above-the-fold focus & full SSR SEO/AEO) */}
        {!splitOpen && toolDescription && (
          <p className="px-1 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {toolDescription}
          </p>
        )}

        {/* Co-Creation Credits & Lightweight Improvement Loop */}
        {!splitOpen && (
          <ToolCoCreationSection
            toolId={tool.id}
            toolName={toolCopy?.name ?? tool.name}
            toolCode={tool.code}
            categoryId={tool.category}
          />
        )}

        {/* Related Tools (below Co-Creation / 一起打磨 to maximize above-the-fold tool space) */}
        {!splitOpen && visibleRelatedTools.length > 0 && (
          <section aria-label={relatedSectionTitle}>
            <div data-pt-tool-panel="true" className="pt-panel px-3 py-3 sm:px-5 sm:py-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">{relatedSectionTitle}</span>
                <Link
                  to="/$categoryId"
                  params={{ categoryId: tool.category }}
                  className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
                >
                  <span>{messages.workspace.viewAllInCategory(categoryCopy.shortName)}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {visibleRelatedTools.map((rel) => {
                  const relCopy = getToolCopy(rel)
                  const relDesc = relCopy?.description ?? rel.description
                  return (
                    <Link
                      key={rel.id}
                      to="/tools/$toolId"
                      params={{ toolId: rel.id }}
                      className="pt-row-card group flex min-w-0 items-center gap-2.5 px-3 py-2 transition-colors hover:border-[var(--pt-accent)]"
                    >
                      <div className="pt-icon-box flex h-8 w-8 shrink-0 items-center justify-center">
                        <ToolIcon name={rel.iconName} className="h-4 w-4 stroke-[1.6]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="pt-mono shrink-0 text-[0.75rem] font-semibold text-[var(--pt-accent)]">
                            {rel.code}
                          </span>
                          <span className="truncate text-xs font-semibold text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                            {relCopy?.shortName ?? rel.shortName}
                          </span>
                        </div>
                        {relDesc && (
                          <p className="truncate text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {relDesc}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--pt-accent)]" />
                    </Link>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {/* Capabilities & Workflow Reference (SSR-rendered immediately) */}
        {!splitOpen && (
          <ToolGuideSection
            guideEntry={hydratedGuide}
            toolName={toolCopy?.name ?? tool.name}
          />
        )}
      </div>

      {/* Right Split Pane (`⌘\`) */}
      {splitOpen && (
        <SplitPaneStage
          primaryToolId={tool.id}
          primaryStageRef={primaryStageRef}
        />
      )}
    </div>
  )
}
