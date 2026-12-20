import { useNavigate } from '@tanstack/react-router'
import {
  Archive,
  ArrowRight,
  Check,
  Columns2,
  Copy,
  GitBranch,
  Lock,
  Radio,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useAirPane } from '#/store/AirPaneProvider'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { sniffText } from '#/tools/omni/contentSniffer'
import { stageTextRelay } from '#/tools/omni/payloadRelay'
import type { ToolCategoryId } from '#/tools/types'
import {
  extractPrimaryTextOutput,
  injectTextIntoToolStage,
} from '#/tools/workbench/domFormBridge'

interface RelayTarget {
  id: string
  route: 'tool' | 'airlock'
  label: Record<LocaleId, string>
}

const UNIVERSAL_TEXT_TARGETS: Record<string, RelayTarget> = {
  'text-diff': {
    id: 'text-diff',
    route: 'tool',
    label: { en: 'Text Diff', 'zh-CN': '文本 Diff', ja: 'テキスト差分' },
  },
  'json-formatter': {
    id: 'json-formatter',
    route: 'tool',
    label: { en: 'JSON Format', 'zh-CN': 'JSON 格式化', ja: 'JSON 整形' },
  },
  'regex-tester': {
    id: 'regex-tester',
    route: 'tool',
    label: { en: 'Regex Test', 'zh-CN': '正则测试', ja: '正規表現' },
  },
  'base64-encoder': {
    id: 'base64-encoder',
    route: 'tool',
    label: { en: 'Base64', 'zh-CN': 'Base64 编码', ja: 'Base64' },
  },
  'url-parser': {
    id: 'url-parser',
    route: 'tool',
    label: { en: 'URL Parse', 'zh-CN': 'URL 解析', ja: 'URL 解析' },
  },
  'hash-generator': {
    id: 'hash-generator',
    route: 'tool',
    label: { en: 'Hash', 'zh-CN': '哈希摘要', ja: 'ハッシュ' },
  },
  'llm-token-counter': {
    id: 'llm-token-counter',
    route: 'tool',
    label: { en: 'Token Count', 'zh-CN': 'Token 估算', ja: 'トークン計測' },
  },
  'markdown-live-editor': {
    id: 'markdown-live-editor',
    route: 'tool',
    label: { en: 'Markdown', 'zh-CN': 'Markdown', ja: 'Markdown' },
  },
  airlock: {
    id: 'airlock',
    route: 'airlock',
    label: { en: 'AI Airlock', 'zh-CN': 'AI 气闸脱敏', ja: 'AI 脱敏' },
  },
}

const CATEGORY_DEFAULT_CHAIN: Partial<Record<ToolCategoryId, string[]>> = {
  data: ['text-diff', 'regex-tester', 'base64-encoder', 'llm-token-counter', 'airlock'],
  encoders: ['json-formatter', 'text-diff', 'hash-generator', 'url-parser', 'airlock'],
  text: ['text-diff', 'regex-tester', 'llm-token-counter', 'markdown-live-editor', 'airlock'],
  crypto: ['text-diff', 'base64-encoder', 'json-formatter', 'airlock'],
  web: ['json-formatter', 'text-diff', 'url-parser', 'airlock'],
  time: ['text-diff', 'json-formatter', 'base64-encoder'],
}

const RELAY_COPY: Record<
  LocaleId,
  {
    label: string
    copyOut: string
    copied: string
    stash: string
    stashed: string
    sendRight: string
    sentRight: string
    beamP2P: string
    beamed: string
  }
> = {
  en: {
    label: 'Continue Output',
    copyOut: 'Copy Output',
    copied: 'Copied',
    stash: 'Stash',
    stashed: 'Stashed to Shelf',
    sendRight: '→ Right Pane',
    sentRight: 'Sent to right split pane',
    beamP2P: 'Send P2P',
    beamed: 'Sent via AirPane P2P ✓',
  },
  'zh-CN': {
    label: '一键接力 · 下一步',
    copyOut: '复制结果',
    copied: '已复制',
    stash: '存货架',
    stashed: '已存入临时货架',
    sendRight: '→ 塞进右分屏',
    sentRight: '已将结果塞进右侧分屏',
    beamP2P: '直传设备',
    beamed: '已直传给对端设备 ✓',
  },
  ja: {
    label: '出力を次へリレー',
    copyOut: '出力コピー',
    copied: 'コピー済',
    stash: 'シェルフ保管',
    stashed: 'シェルフに保管しました',
    sendRight: '→ 右ペインへ',
    sentRight: '右ペインへ送信しました',
    beamP2P: 'P2P送信',
    beamed: 'AirPane P2P で送信しました ✓',
  },
}

export function UniversalOutputRelayBar({
  toolId,
  toolName,
  categoryId,
  stageRef,
}: {
  toolId: string
  toolName: string
  categoryId: ToolCategoryId
  stageRef: React.RefObject<HTMLDivElement | null>
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(RELAY_COPY)
  const navigate = useNavigate()
  const {
    addTextToShelf,
    splitOpen,
    showWorkbenchToast,
  } = useWorkbench()
  const {
    isConnected: airpaneConnected,
    sendText: sendAirpaneText,
  } = useAirPane()

  const [outputText, setOutputText] = useState('')
  const [copied, setCopied] = useState(false)

  // Observe primary output inside the tool stage with light throttling
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    let timer: number | null = null
    const scan = () => {
      const el = stageRef.current
      if (!el) return
      const next = extractPrimaryTextOutput(el)
      setOutputText((prev) => (prev === next ? prev : next))
    }

    const scheduleScan = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(scan, 180)
    }

    scan()
    const observer = new MutationObserver(scheduleScan)
    observer.observe(stage, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-pt-output-value'],
    })
    stage.addEventListener('input', scheduleScan, true)
    stage.addEventListener('change', scheduleScan, true)

    return () => {
      if (timer !== null) window.clearTimeout(timer)
      observer.disconnect()
      stage.removeEventListener('input', scheduleScan, true)
      stage.removeEventListener('change', scheduleScan, true)
    }
  }, [toolId, stageRef])

  const targets = useMemo(() => {
    if (!outputText.trim()) return []
    const ids: string[] = []
    const pushUnique = (id: string) => {
      if (id === toolId || !UNIVERSAL_TEXT_TARGETS[id] || ids.includes(id)) return
      ids.push(id)
    }

    // 1. Sniff actual output text to surface smartest next tool first
    const sniffed = sniffText(outputText.slice(0, 6000), locale, { mode: 'paste' })
    if (sniffed) {
      for (const action of sniffed.actions) {
        if (action.route === 'tool' && action.toolId) {
          pushUnique(action.toolId)
        } else if (action.route === 'airlock') {
          pushUnique('airlock')
        }
      }
    }

    // 2. Fill with category-specific defaults
    const defaults = CATEGORY_DEFAULT_CHAIN[categoryId] ?? [
      'text-diff',
      'regex-tester',
      'base64-encoder',
      'airlock',
    ]
    for (const id of defaults) {
      pushUnique(id)
    }

    return ids.slice(0, 5).map((id) => UNIVERSAL_TEXT_TARGETS[id])
  }, [outputText, toolId, categoryId, locale])

  // Don't show for pure visual/media tools unless they actually produced text output
  if (!outputText.trim()) return null

  const handleRelay = async (target: RelayTarget) => {
    trackToolOutput('relay', toolId)
    stageTextRelay({
      text: outputText,
      targetToolId: target.route === 'airlock' ? 'airlock' : target.id,
      fromLabel: toolName,
    })
    if (target.route === 'airlock') {
      await navigate({ to: '/airlock' })
    } else {
      await navigate({ to: '/tools/$toolId', params: { toolId: target.id } })
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(outputText)
      trackToolOutput('copy', toolId)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore
    }
  }

  const handleStash = async () => {
    await addTextToShelf(outputText, `${toolName}`, toolId)
    trackToolOutput('stash', toolId)
    showWorkbenchToast(copy.stashed)
  }

  const handleSendToSplit = () => {
    const rightStage = document.querySelector<HTMLElement>('[data-pt-split-stage="true"]')
    if (rightStage && injectTextIntoToolStage(rightStage, outputText)) {
      trackToolOutput('split', toolId)
      showWorkbenchToast(copy.sentRight)
    }
  }

  const handleBeamP2P = () => {
    if (!airpaneConnected) return
    if (sendAirpaneText(outputText)) {
      trackToolOutput('p2p', toolId)
      showWorkbenchToast(copy.beamed)
    }
  }

  return (
    <div
      data-pt-workbench-chrome="true"
      className="flex flex-wrap items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="mr-1 flex items-center gap-1.5">
        <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
        <span className="pt-mono text-[0.75rem] font-bold tracking-[0.08em] text-[var(--pt-ink)] uppercase">
          {copy.label}
        </span>
      </div>

      {/* Quick utility actions */}
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
      >
        {copied ? (
          <Check className="h-3 w-3 text-[var(--pt-success)]" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
        <span>{copied ? copy.copied : copy.copyOut}</span>
      </button>

      <button
        type="button"
        onClick={() => void handleStash()}
        className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
      >
        <Archive className="h-3 w-3" />
        <span>{copy.stash}</span>
      </button>

      {splitOpen && (
        <button
          type="button"
          onClick={handleSendToSplit}
          className="pt-btn-primary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs"
        >
          <Columns2 className="h-3 w-3" />
          <span>{copy.sendRight}</span>
        </button>
      )}

      {airpaneConnected && (
        <button
          type="button"
          onClick={handleBeamP2P}
          className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] px-2 py-1 pt-mono text-xs font-semibold text-[var(--pt-success)] transition-colors hover:bg-[var(--pt-success)] hover:text-[#f5f2ea]"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          <Radio className="h-3 w-3" />
          <span>{copy.beamP2P}</span>
        </button>
      )}

      <span className="mx-0.5 hidden h-3.5 w-px bg-[var(--pt-border)] sm:inline-block" />

      {/* Next-hop tools */}
      {targets.map((target) => (
        <button
          key={target.id}
          type="button"
          onClick={() => void handleRelay(target)}
          className={cn(
            'pt-tab inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors',
            target.route === 'airlock' && 'border-[var(--pt-accent-2)]',
          )}
        >
          {target.route === 'airlock' && <Lock className="h-3 w-3 text-[var(--pt-accent)]" />}
          <span>{target.label[locale]}</span>
          <ArrowRight className="h-3 w-3 opacity-70" />
        </button>
      ))}
    </div>
  )
}
