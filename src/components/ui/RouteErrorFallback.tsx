import { Link, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { isChunkLoadError, triggerChunkReload } from '#/lib/chunkRecovery'

interface ErrorFallbackCopy {
  chunkEyebrow: string
  chunkTitle: string
  chunkReloading: string
  chunkDescription: string
  genericEyebrow: string
  genericTitle: string
  genericDescription: string
  reloadButton: string
  retryButton: string
  homeButton: string
}

const ERROR_COPY: Record<LocaleId, ErrorFallbackCopy> = {
  en: {
    chunkEyebrow: 'Update Available',
    chunkTitle: 'New Version Deployed',
    chunkReloading: 'Refreshing to load the latest version…',
    chunkDescription:
      'PaneTool was recently updated and this page requested an older script asset. Reload to fetch the latest version.',
    genericEyebrow: 'Runtime Error',
    genericTitle: 'Something Went Wrong',
    genericDescription:
      'An unexpected error interrupted this page. You can retry, reload the page, or return to the tool catalog.',
    reloadButton: 'Reload Page',
    retryButton: 'Try Again',
    homeButton: 'Return to Catalog',
  },
  'zh-CN': {
    chunkEyebrow: '版本已更新',
    chunkTitle: '检测到新版本部署',
    chunkReloading: '正在刷新以加载最新版本…',
    chunkDescription:
      'PaneTool 刚刚发布了新版本，当前标签页请求的旧版脚本资源已过期。点击刷新即可加载最新页面。',
    genericEyebrow: '运行异常',
    genericTitle: '页面加载遇到问题',
    genericDescription:
      '当前页面遇到了意外错误。你可以重试、刷新页面，或返回工具目录继续使用。',
    reloadButton: '刷新页面',
    retryButton: '重试',
    homeButton: '返回工具目录',
  },
  ja: {
    chunkEyebrow: 'アップデート',
    chunkTitle: '新しいバージョンが公開されました',
    chunkReloading: '最新バージョンを読み込むため再読み込みしています…',
    chunkDescription:
      'PaneTool が更新されたため、古いスクリプトの取得に失敗しました。ページを再読み込みして最新版をご利用ください。',
    genericEyebrow: 'エラー',
    genericTitle: 'ページの読み込みに失敗しました',
    genericDescription:
      '予期しないエラーが発生しました。再試行・ページ再読み込み、またはカタログへ戻ってお試しください。',
    reloadButton: 'ページを再読み込み',
    retryButton: '再試行',
    homeButton: 'カタログへ戻る',
  },
}

export function RouteErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  const copy = useLocalizedCopy(ERROR_COPY)
  const isChunkError = isChunkLoadError(error)
  const [reloading, setReloading] = useState(false)

  useEffect(() => {
    if (!isChunkError) return
    const targetHref = router.state.location.href
    const triggered = triggerChunkReload(targetHref)
    if (triggered) {
      setReloading(true)
    }
  }, [isChunkError, router])

  const handleHardReload = () => {
    if (typeof window === 'undefined') return
    const targetHref = router.state.location.href
    const resolved = new URL(targetHref, window.location.origin).href
    if (resolved !== window.location.href) {
      window.location.assign(resolved)
    } else {
      window.location.reload()
    }
  }

  const errorMessage =
    error instanceof Error ? error.message : typeof error === 'string' ? error : ''

  return (
    <div className="space-y-5">
      <div className="pt-top-rule" />

      <ToolPanel
        eyebrow={isChunkError ? copy.chunkEyebrow : copy.genericEyebrow}
        title={isChunkError ? copy.chunkTitle : copy.genericTitle}
        actions={
          <ToolBadge tone={isChunkError ? 'accent2' : 'danger'}>
            <AlertTriangle className="h-3 w-3" />
            <span>{isChunkError ? 'SYNC' : 'ERROR'}</span>
          </ToolBadge>
        }
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {isChunkError
              ? reloading
                ? copy.chunkReloading
                : copy.chunkDescription
              : copy.genericDescription}
          </p>

          {!isChunkError && errorMessage && (
            <pre className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs text-[var(--pt-ink-muted)]">
              {errorMessage}
            </pre>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <ToolButton variant="primary" size="sm" onClick={handleHardReload}>
              <RefreshCw className={`h-3.5 w-3.5 ${reloading ? 'animate-spin' : ''}`} />
              <span>{copy.reloadButton}</span>
            </ToolButton>

            {!isChunkError && (
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  reset()
                  void router.invalidate()
                }}
              >
                <span>{copy.retryButton}</span>
              </ToolButton>
            )}

            <Link
              to="/"
              className="pt-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{copy.homeButton}</span>
            </Link>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
