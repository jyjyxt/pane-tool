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
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { RelayedPayloadBar } from '#/components/ui/RelayedPayloadBar'
import { SplitPaneStage } from '#/components/workbench/SplitPaneStage'
import { ToolDraftPresetBar } from '#/components/workbench/ToolDraftPresetBar'
import { UniversalOutputRelayBar } from '#/components/workbench/UniversalOutputRelayBar'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useToolboxStore } from '#/store/useToolboxStore'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { catalogRepository } from '#/tools/catalog/repository'
import { resolveToolEngine } from '#/tools/engines'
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

const WORKSPACE_ENHANCE_COPY: Record<
  LocaleId,
  {
    autoCopy: string
    autoCopyTitle: string
    autoCopiedToast: string
    shortcutCopiedToast: (copyKey: string) => string
    splitPane: string
    splitPaneClose: string
    splitPaneTitle: (splitKey: string) => string
    autoFilledToast: string
    suggestImprove: string
    suggestImproveTitle: string
  }
> = {
  en: {
    autoCopy: 'Auto-Copy',
    autoCopyTitle: 'When enabled, pasting into this tool automatically copies the output to your clipboard',
    autoCopiedToast: '⚡ Output auto-copied to clipboard',
    shortcutCopiedToast: (copyKey) => `Copied primary output (${copyKey})`,
    splitPane: 'Split',
    splitPaneClose: 'Close Split',
    splitPaneTitle: (splitKey) => `Toggle side-by-side split pane (${splitKey})`,
    autoFilledToast: 'Auto-filled carried payload',
    suggestImprove: 'Suggest',
    suggestImproveTitle: 'Suggest an improvement and get listed in this tool’s thank-you credits',
  },
  'zh-CN': {
    autoCopy: '粘贴即复制',
    autoCopyTitle: '开启后，在此工具中粘贴内容时会自动把输出结果写回剪贴板',
    autoCopiedToast: '⚡ 已自动复制转换结果',
    shortcutCopiedToast: (copyKey) => `已复制主输出 (${copyKey})`,
    splitPane: '双栏分屏',
    splitPaneClose: '关闭分屏',
    splitPaneTitle: (splitKey) => `开关左右双栏分屏 (${splitKey})`,
    autoFilledToast: '已自动填入携带内容',
    suggestImprove: '提建议',
    suggestImproveTitle: '说说这个工具怎么改更好用，改好后把你写进感谢名单',
  },
  ja: {
    autoCopy: '貼付即コピー',
    autoCopyTitle: 'ON にすると、貼り付け時の変換結果を自動でクリップボードへコピーします',
    autoCopiedToast: '⚡ 出力を自動コピーしました',
    shortcutCopiedToast: (copyKey) => `出力をコピーしました (${copyKey})`,
    splitPane: '2画面分割',
    splitPaneClose: '分割を閉じる',
    splitPaneTitle: (splitKey) => `左右の2画面分割を切替 (${splitKey})`,
    autoFilledToast: '引き継ぎデータを自動入力しました',
    suggestImprove: '改善提案',
    suggestImproveTitle: '改善アイデアを送る（反映後に感謝リストへ掲載）',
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
  const ToolEngine = resolveToolEngine(tool.engineId)

  const visibleRelatedTools = useMemo(
    () => hydratedRelated.filter((t) => isToolVisible(t.id, t.category)),
    [hydratedRelated, isToolVisible],
  )
  const displayedRelatedTools = useMemo(
    () => visibleRelatedTools.slice(0, splitOpen ? 3 : 4),
    [visibleRelatedTools, splitOpen],
  )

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

  return (
    <div className={splitOpen ? 'grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start' : 'space-y-5'}>
      <div
        data-pt-split-pane={splitOpen ? 'true' : undefined}
        className="min-w-0 space-y-5"
      >
        {/* Theme-styled Top Rule */}
        <div className="pt-top-rule" />

        <header className="pt-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
                <ToolIcon name={tool.iconName} className="h-6 w-6 stroke-[1.6]" />
              </div>

              <div>
                <nav aria-label="Breadcrumb">
                  <ol className="flex flex-wrap items-center gap-2">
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
                    <li>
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

                <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                  {toolCopy?.name ?? tool.name}
                </h1>
                <p className="mt-1 text-sm text-[var(--pt-ink-soft)]">
                  {toolCopy?.description ?? tool.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant={autoCopyOn ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => toggleAutoCopy(tool.id)}
                title={enhanceCopy.autoCopyTitle}
              >
                <Zap className={`h-3.5 w-3.5 ${autoCopyOn ? 'fill-current' : ''}`} />
                <span>{enhanceCopy.autoCopy}</span>
              </ToolButton>

              <ToolButton
                variant={splitOpen ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => toggleSplitPane(defaultRightToolId)}
                title={enhanceCopy.splitPaneTitle(shortcuts.split)}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>{splitOpen ? enhanceCopy.splitPaneClose : enhanceCopy.splitPane}</span>
              </ToolButton>

              {!splitOpen && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={focusToolCoCreationInput}
                  title={enhanceCopy.suggestImproveTitle}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>{enhanceCopy.suggestImprove}</span>
                </ToolButton>
              )}

              <ToolButton
                variant={fav ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => toggleFavorite(tool.id)}
              >
                <Bookmark className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                <span>{fav ? messages.common.saved : messages.common.saveTool}</span>
              </ToolButton>
            </div>
          </div>

          {/* Draft Auto-Restore & Parameter Presets Bar */}
          <div className="mt-3.5 border-t border-[var(--pt-border-subtle)] pt-3">
            <ToolDraftPresetBar
              toolId={tool.id}
              toolName={toolCopy?.name ?? tool.name}
              stageRef={primaryStageRef}
              onResetEngine={() => setEngineResetKey((k) => k + 1)}
            />
          </div>

          {/* Bounded Related Tools Quick Strip (single row on desktop, max 2 compact rows on mobile) */}
          <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2.5 lg:flex-nowrap lg:overflow-x-auto">
            <span className="pt-label mr-0.5 shrink-0">{messages.workspace.relatedTools}</span>
            {displayedRelatedTools.map((rel, index) => {
              const relCopy = getToolCopy(rel)
              return (
                <Link
                  key={rel.id}
                  to="/tools/$toolId"
                  params={{ toolId: rel.id }}
                  className={`pt-tab shrink-0 items-center whitespace-nowrap px-2 py-0.5 text-[11px] transition-colors sm:px-2.5 sm:py-1 sm:text-xs ${
                    index >= 3 ? 'hidden lg:inline-flex' : 'inline-flex'
                  }`}
                >
                  <span className="hidden sm:inline">{rel.code}&nbsp;</span>
                  <span>{relCopy?.shortName ?? rel.shortName}</span>
                </Link>
              )
            })}
            <Link
              to="/$categoryId"
              params={{ categoryId: tool.category }}
              className="pt-tab inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[11px] transition-colors sm:px-2.5 sm:py-1 sm:text-xs"
            >
              <span>{messages.workspace.viewAllInCategory(categoryCopy.shortName)}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </header>

        {/* Zero-config fallback bar for relayed Omni payloads on tools without native auto-fill */}
        <RelayedPayloadBar toolId={tool.id} />

        {/* Active Tool Engine (code-split per engine, parameterized by spec.engineConfig) */}
        <div ref={primaryStageRef} data-pt-primary-stage="true" className="min-w-0">
          {ToolEngine ? (
            <Suspense
              fallback={
                <div
                  aria-busy="true"
                  className="pt-panel flex min-h-[240px] items-center justify-center p-6"
                >
                  <div className="h-2.5 w-40 animate-pulse bg-[var(--pt-border-subtle)]" />
                </div>
              }
            >
              <ToolRelayScopeProvider toolId={tool.id} isPrimaryStage>
                <ToolEngine
                  key={`${tool.id}-${engineResetKey}`}
                  toolId={tool.id}
                  config={tool.engineConfig}
                />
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

        {/* Co-Creation Credits & Lightweight Improvement Loop */}
        {!splitOpen && (
          <ToolCoCreationSection
            toolId={tool.id}
            toolName={toolCopy?.name ?? tool.name}
            toolCode={tool.code}
            categoryId={tool.category}
          />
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
