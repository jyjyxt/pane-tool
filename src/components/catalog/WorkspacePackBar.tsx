import { Check, Link2, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ToolBadge, ToolButton, cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useToolboxStore } from '#/store/useToolboxStore'
import {
  ALL_PACK_ICON,
  WORKSPACE_PACKS,
  type WorkspacePackId,
} from '#/tools/packs'

const PACK_BAR_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    label: string
    allTools: string
    allToolsTagline: (total: number) => string
    toolsCount: (n: number) => string
    copyLink: string
    linkCopied: string
    resetAll: string
    activeHint: (name: string, count: number) => string
    cardsSubtitle: string
  }
> = {
  en: {
    eyebrow: 'Workspace Packs',
    label: 'Scene Packs',
    allTools: 'All Tools',
    allToolsTagline: (total) => `Complete catalog (${total} utilities)`,
    toolsCount: (n) => `${n} tools`,
    copyLink: 'Copy Pack Link',
    linkCopied: 'Link Copied',
    resetAll: 'Show All',
    activeHint: (name, count) =>
      `${name} active (${count} curated tools) — sidebar & ⌘K search filtered`,
    cardsSubtitle:
      'Switch to a curated role pack in one click without losing your manual toggles, or copy a shareable ?pack= link.',
  },
  'zh-CN': {
    eyebrow: '职业 / 场景工具包',
    label: '场景工具包',
    allTools: '全部工具',
    allToolsTagline: (total) => `显示全部 ${total} 款完整工具目录`,
    toolsCount: (n) => `${n} 款`,
    copyLink: '复制工具包链接',
    linkCopied: '已复制链接',
    resetAll: '切回全部',
    activeHint: (name, count) =>
      `当前为「${name}」（精选 ${count} 款）— 首页、侧边栏与 ⌘K 搜索已同步过滤`,
    cardsSubtitle:
      '一键切换为常用职业/场景精选工作台（不覆盖你的手动开关），也支持复制 ?pack= 链接直接分享给对应人群。',
  },
  ja: {
    eyebrow: 'ワークスペースパック',
    label: 'シーンパック',
    allTools: 'すべて表示',
    allToolsTagline: (total) => `全 ${total} 種類のツールを表示`,
    toolsCount: (n) => `${n} 件`,
    copyLink: 'パックURLをコピー',
    linkCopied: 'コピー済み',
    resetAll: 'すべてに戻す',
    activeHint: (name, count) =>
      `「${name}」適用中（厳選 ${count} 件）— サイドバー・⌘K 検索も同期`,
    cardsSubtitle:
      '職種や用途別に厳選したツールセットへワンクリック切替。?pack= 付きURLでそのまま共有できます。',
  },
}

function buildPackShareUrl(packId: WorkspacePackId): string {
  if (typeof window === 'undefined') return `/?pack=${packId}`
  const url = new URL(window.location.origin)
  url.pathname = '/'
  url.searchParams.set('pack', packId)
  return url.toString()
}

export function WorkspacePackBar({
  totalTools,
  variant = 'compact',
  onPackChange,
}: {
  totalTools: number
  variant?: 'compact' | 'cards'
  onPackChange?: (packId: WorkspacePackId | null) => void
}) {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(PACK_BAR_COPY)
  const { activePackId, activePack, setActivePackId } = useToolboxStore()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleSelect = (packId: WorkspacePackId | null) => {
    setActivePackId(packId)
    onPackChange?.(packId)
  }

  const handleCopyShareLink = async (packId: WorkspacePackId) => {
    const url = buildPackShareUrl(packId)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(packId)
      window.setTimeout(() => setCopiedId((cur) => (cur === packId ? null : cur)), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  const AllIcon = ALL_PACK_ICON

  if (variant === 'cards') {
    return (
      <div className="mb-5 space-y-3 border-b border-[var(--pt-border-subtle)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 pt-mono text-[11px] font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.eyebrow}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.cardsSubtitle}
            </p>
          </div>
          {activePack && (
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => handleSelect(null)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetAll}</span>
            </ToolButton>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {/* All tools reset card */}
          <button
            type="button"
            onClick={() => handleSelect(null)}
            aria-pressed={activePackId === null}
            className={cn(
              'flex cursor-pointer flex-col justify-between border p-3 text-left transition-all',
              activePackId === null
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <AllIcon className="h-4 w-4 shrink-0" />
              <span className="pt-mono text-[10px] font-bold opacity-85">
                {copy.toolsCount(totalTools)}
              </span>
            </div>
            <div className="mt-2.5">
              <div className="text-xs font-bold">{copy.allTools}</div>
              <p
                className={cn(
                  'mt-0.5 text-[11px] leading-snug',
                  activePackId === null ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                )}
              >
                {copy.allToolsTagline(totalTools)}
              </p>
            </div>
          </button>

          {WORKSPACE_PACKS.map((pack) => {
            const Icon = pack.icon
            const active = activePackId === pack.id
            const localized = pack.copy[locale]
            const copied = copiedId === pack.id
            return (
              <div
                key={pack.id}
                className={cn(
                  'flex flex-col justify-between border p-3 transition-all',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <button
                  type="button"
                  onClick={() => handleSelect(active ? null : pack.id)}
                  aria-pressed={active}
                  className="cursor-pointer text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center border',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <ToolBadge tone={active ? 'accent' : 'neutral'}>
                      {copy.toolsCount(pack.toolIds.length)}
                    </ToolBadge>
                  </div>
                  <div className="mt-2.5">
                    <div className="text-xs font-bold text-[var(--pt-ink)]">
                      {localized.name}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                      {localized.tagline}
                    </p>
                  </div>
                </button>

                <div className="mt-2.5 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2">
                  <span className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">
                    ?pack={pack.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(pack.id)}
                    className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] hover:underline"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>{copy.linkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" />
                        <span>{copy.copyLink}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div
      className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 pr-1 pt-mono text-[10.5px] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{copy.label}</span>
        </span>

        <button
          type="button"
          onClick={() => handleSelect(null)}
          aria-pressed={activePackId === null}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-all',
            activePackId === null
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
          )}
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          <AllIcon className="h-3 w-3" />
          <span>{copy.allTools}</span>
          <span className="opacity-70">{totalTools}</span>
        </button>

        {WORKSPACE_PACKS.map((pack) => {
          const Icon = pack.icon
          const active = activePackId === pack.id
          const localized = pack.copy[locale]
          return (
            <button
              key={pack.id}
              type="button"
              title={localized.tagline}
              onClick={() => handleSelect(active ? null : pack.id)}
              aria-pressed={active}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-all',
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Icon className="h-3 w-3" />
              <span>{localized.shortName}</span>
              <span className="opacity-70">{pack.toolIds.length}</span>
            </button>
          )
        })}
      </div>

      {activePack && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2 text-[11px]">
          <span className="text-[var(--pt-ink-soft)]">
            {copy.activeHint(
              activePack.copy[locale].name,
              activePack.toolIds.length,
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShareLink(activePack.id)}
              className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[10.5px] font-semibold text-[var(--pt-accent)] hover:underline"
            >
              {copiedId === activePack.id ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>{copy.linkCopied}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3 w-3" />
                  <span>{copy.copyLink}</span>
                </>
              )}
            </button>
            <span className="text-[var(--pt-border)]">|</span>
            <button
              type="button"
              onClick={() => handleSelect(null)}
              className="inline-flex cursor-pointer items-center gap-1 pt-mono text-[10.5px] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{copy.resetAll}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
