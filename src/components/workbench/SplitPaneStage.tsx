import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Columns2,
  ExternalLink,
  Search,
  X,
} from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { ToolDraftPresetBar } from '#/components/workbench/ToolDraftPresetBar'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useShortcutLabels } from '#/lib/shortcuts'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { catalogRepository } from '#/tools/catalog/repository'
import { preloadToolEngine, resolveToolEngine } from '#/tools/engines'
import { ToolIcon } from '#/tools/icons'
import { ToolRelayScopeProvider } from '#/tools/omni/payloadRelay'
import type { ToolDetail, ToolSummary } from '#/tools/types'
import {
  extractPrimaryTextOutput,
  injectTextIntoToolStage,
} from '#/tools/workbench/domFormBridge'

const QUICK_SPLIT_TOOLS = [
  'text-diff',
  'json-formatter',
  'regex-tester',
  'base64-encoder',
  'url-parser',
  'timestamp',
  'markdown-live-editor',
  'color-converter',
]

const SPLIT_COPY: Record<
  LocaleId,
  {
    title: string
    switchTool: string
    searchPlaceholder: string
    leftToRight: string
    rightToLeft: string
    swapPanes: string
    openFull: string
    close: (splitKey: string) => string
    pushedRight: string
    pushedLeft: string
    noLeftOutput: string
    noRightOutput: string
    loading: string
  }
> = {
  en: {
    title: 'Split Pane',
    switchTool: 'Switch Tool',
    searchPlaceholder: 'Search 324 tools for right pane…',
    leftToRight: 'Left → Right',
    rightToLeft: 'Right → Left',
    swapPanes: 'Swap',
    openFull: 'Open full page',
    close: (splitKey) => `Close split (${splitKey})`,
    pushedRight: 'Sent left output → right pane',
    pushedLeft: 'Sent right output → left pane',
    noLeftOutput: 'No text output found in left pane yet',
    noRightOutput: 'No text output found in right pane yet',
    loading: 'Loading tool…',
  },
  'zh-CN': {
    title: '右侧分屏',
    switchTool: '换工具',
    searchPlaceholder: '搜索 324 款工具放入右栏…',
    leftToRight: '左结果 → 右',
    rightToLeft: '右结果 → 左',
    swapPanes: '互换',
    openFull: '单独打开',
    close: (splitKey) => `关闭分屏 (${splitKey})`,
    pushedRight: '已把左边结果塞进右侧分屏',
    pushedLeft: '已把右边结果塞进左侧工具',
    noLeftOutput: '左侧工具还没有可传递的输出文本',
    noRightOutput: '右侧工具还没有可传递的输出文本',
    loading: '正在加载工具…',
  },
  ja: {
    title: '右ペイン',
    switchTool: 'ツール切替',
    searchPlaceholder: '右ペインで開くツールを検索…',
    leftToRight: '左 → 右へ送る',
    rightToLeft: '右 → 左へ送る',
    swapPanes: '左右入替',
    openFull: '全画面で開く',
    close: (splitKey) => `分割を閉じる (${splitKey})`,
    pushedRight: '左の出力を右ペインへ送りました',
    pushedLeft: '右の出力を左ペインへ送りました',
    noLeftOutput: '左ペインに出力テキストがありません',
    noRightOutput: '右ペインに出力テキストがありません',
    loading: 'ツールを読み込み中…',
  },
}

export function SplitPaneStage({
  primaryToolId,
  primaryStageRef,
}: {
  primaryToolId?: string
  primaryStageRef?: React.RefObject<HTMLDivElement | null>
}) {
  const { getToolCopy } = useI18n()
  const copy = useLocalizedCopy(SPLIT_COPY)
  const shortcuts = useShortcutLabels()
  const navigate = useNavigate()
  const {
    splitToolId,
    setSplitToolId,
    closeSplitPane,
    showWorkbenchToast,
  } = useWorkbench()

  const activeToolId = splitToolId || 'text-diff'
  const [tool, setTool] = useState<ToolDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ToolSummary[]>([])
  const [engineResetKey, setEngineResetKey] = useState(0)

  const rightStageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void catalogRepository.getToolPageData(activeToolId, 0).then((data) => {
      if (cancelled) return
      if (data.tool) {
        preloadToolEngine(data.tool.engineId)
        setTool(data.tool)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [activeToolId])

  useEffect(() => {
    if (!pickerOpen) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void catalogRepository
        .searchTools({
          query: searchQuery,
          limit: 12,
          ids: searchQuery.trim() ? undefined : QUICK_SPLIT_TOOLS,
        })
        .then((items) => {
          if (!cancelled) setSearchResults(items)
        })
    }, searchQuery.trim() ? 100 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [pickerOpen, searchQuery])

  const pushLeftToRight = () => {
    const leftStage =
      primaryStageRef?.current ??
      document.querySelector<HTMLElement>('[data-pt-primary-stage="true"]')
    const rightStage = rightStageRef.current
    if (!leftStage || !rightStage) return
    const text = extractPrimaryTextOutput(leftStage)
    if (!text.trim()) {
      showWorkbenchToast(copy.noLeftOutput)
      return
    }
    if (injectTextIntoToolStage(rightStage, text)) {
      showWorkbenchToast(copy.pushedRight)
    }
  }

  const pushRightToLeft = () => {
    const leftStage =
      primaryStageRef?.current ??
      document.querySelector<HTMLElement>('[data-pt-primary-stage="true"]')
    const rightStage = rightStageRef.current
    if (!leftStage || !rightStage) return
    const text = extractPrimaryTextOutput(rightStage)
    if (!text.trim()) {
      showWorkbenchToast(copy.noRightOutput)
      return
    }
    if (injectTextIntoToolStage(leftStage, text)) {
      showWorkbenchToast(copy.pushedLeft)
    }
  }

  const swapWithPrimary = () => {
    if (!primaryToolId || primaryToolId === activeToolId) return
    const targetPrimary = activeToolId
    setSplitToolId(primaryToolId)
    void navigate({ to: '/tools/$toolId', params: { toolId: targetPrimary } })
  }

  const toolCopy = tool ? getToolCopy(tool) : null
  const ToolEngine = tool ? resolveToolEngine(tool.engineId) : null

  return (
    <section
      aria-label={copy.title}
      data-pt-split-pane="true"
      className="flex min-w-0 flex-col gap-3 border-t border-[var(--pt-border)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-4"
    >
      {/* Split Pane Top Control Bar */}
      <div
        data-pt-workbench-chrome="true"
        className="pt-panel p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
              {tool ? (
                <ToolIcon name={tool.iconName} className="h-3.5 w-3.5" />
              ) : (
                <Columns2 className="h-3.5 w-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)] uppercase">
                  {tool?.code ?? copy.title}
                </span>
                <span className="truncate text-sm font-bold text-[var(--pt-ink)]">
                  {toolCopy?.name ?? tool?.name ?? copy.loading}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setPickerOpen((o) => !o)
                setSearchQuery('')
              }}
              className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
            >
              <Search className="h-3 w-3" />
              <span>{copy.switchTool}</span>
            </button>

            {primaryToolId && primaryToolId !== activeToolId && (
              <button
                type="button"
                onClick={swapWithPrimary}
                title={copy.swapPanes}
                className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
              >
                <ArrowLeftRight className="h-3 w-3" />
              </button>
            )}

            <Link
              to="/tools/$toolId"
              params={{ toolId: activeToolId }}
              title={copy.openFull}
              className="pt-btn-ghost inline-flex items-center p-1.5 text-xs"
            >
              <ExternalLink className="h-3 w-3" />
            </Link>

            <button
              type="button"
              onClick={closeSplitPane}
              title={copy.close(shortcuts.split)}
              className="pt-btn-ghost inline-flex cursor-pointer items-center p-1.5 text-xs hover:text-[var(--pt-danger)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Left <-> Right Output Pipe Actions */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={pushLeftToRight}
              className="pt-btn-primary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs"
            >
              <span>{copy.leftToRight}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={pushRightToLeft}
              className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>{copy.rightToLeft}</span>
            </button>
          </div>

          {tool && (
            <ToolDraftPresetBar
              toolId={tool.id}
              toolName={toolCopy?.name ?? tool.name}
              stageRef={rightStageRef}
              onResetEngine={() => setEngineResetKey((k) => k + 1)}
              compact
              align="right"
              onNotice={showWorkbenchToast}
            />
          )}
        </div>

        {/* Inline Tool Switcher Drawer */}
        {pickerOpen && (
          <div className="mt-2.5 border-t border-[var(--pt-border-subtle)] pt-2.5">
            <div className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                autoFocus
                className="w-full bg-transparent pt-mono text-xs text-[var(--pt-ink)] focus:outline-none"
              />
            </div>
            <div className="mt-2 grid max-h-52 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
              {searchResults.map((item) => {
                const c = getToolCopy(item)
                const selected = item.id === activeToolId
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSplitToolId(item.id)
                      setPickerOpen(false)
                    }}
                    className={`flex cursor-pointer items-center gap-2 border px-2 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <ToolIcon name={item.iconName} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-semibold">{c?.name ?? item.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right Pane Tool Engine */}
      <div ref={rightStageRef} data-pt-split-stage="true" className="min-w-0">
        {loading || !tool || !ToolEngine ? (
          <div className="pt-panel flex min-h-[240px] items-center justify-center p-6">
            <div className="h-2.5 w-36 animate-pulse bg-[var(--pt-border-subtle)]" />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="pt-panel flex min-h-[240px] items-center justify-center p-6">
                <div className="h-2.5 w-36 animate-pulse bg-[var(--pt-border-subtle)]" />
              </div>
            }
          >
            <ToolRelayScopeProvider toolId={tool.id} isPrimaryStage={false}>
              <ToolEngine
                key={`${tool.id}-${engineResetKey}`}
                toolId={tool.id}
                config={tool.engineConfig}
              />
            </ToolRelayScopeProvider>
          </Suspense>
        )}
      </div>
    </section>
  )
}
