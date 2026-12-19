import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, GitBranch, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { IMAGE_RELAY_TARGETS, stageImageRelay } from './imageRelay'

const RELAY_BAR_COPY: Record<
  LocaleId,
  {
    label: string
    hint: string
    sending: string
  }
> = {
  en: {
    label: 'Send Output To',
    hint: 'Continue directly without downloading & re-uploading',
    sending: 'Sending…',
  },
  'zh-CN': {
    label: '工具接力 · 继续送去',
    hint: '免下载重传，直接把当前结果带进下一个工具',
    sending: '传送中…',
  },
  ja: {
    label: '次のツールへリレー',
    hint: 'ダウンロード不要で現在の出力をそのまま次のツールへ渡せます',
    sending: '転送中…',
  },
}

export function ImageRelayBar({
  currentToolId,
  getOutputFiles,
  disabled = false,
}: {
  currentToolId: string
  getOutputFiles: () => Promise<File[] | null> | File[] | null
  disabled?: boolean
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(RELAY_BAR_COPY)
  const navigate = useNavigate()
  const [busyTarget, setBusyTarget] = useState<string | null>(null)

  const targets = IMAGE_RELAY_TARGETS.filter((t) => t.id !== currentToolId)

  const handleRelay = async (
    targetId: string,
    route: 'tool' | 'workflows' | 'airlock' | 'airpane',
  ) => {
    if (disabled || busyTarget) return
    setBusyTarget(targetId)
    try {
      const files = await getOutputFiles()
      if (!files || files.length === 0) return
      stageImageRelay({
        files,
        fromToolId: currentToolId,
        targetToolId: targetId,
      })
      if (route === 'workflows') {
        await navigate({ to: '/workflows' })
      } else if (route === 'airlock') {
        await navigate({ to: '/airlock' })
      } else if (route === 'airpane') {
        await navigate({ to: '/airpane' })
      } else {
        await navigate({
          to: '/tools/$toolId',
          params: { toolId: targetId },
        })
      }
    } finally {
      setBusyTarget(null)
    }
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex items-center gap-1.5 pr-1">
        <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
        <span className="pt-mono text-[10.5px] font-bold tracking-[0.1em] text-[var(--pt-ink)] uppercase">
          {copy.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {targets.map((target) => {
          const isSending = busyTarget === target.id
          const isWorkflow = target.route === 'workflows'
          return (
            <button
              key={target.id}
              type="button"
              disabled={disabled || busyTarget !== null}
              title={copy.hint}
              onClick={() => void handleRelay(target.id, target.route)}
              className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                isWorkflow
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] hover:opacity-90'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {isWorkflow && <Sparkles className="h-3 w-3" />}
              <span>{isSending ? copy.sending : target.label[locale]}</span>
              <ArrowRight className="h-3 w-3 opacity-75" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
