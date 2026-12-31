import {
  AlertCircle,
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react'
import { ToolBadge, ToolButton, cn } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { formatPackBytes, useOfflinePacks } from '#/lib/offlinePacks'
import { WORKSPACE_PACKS, type BuiltinWorkspacePackId } from '#/tools/packs'

const OFFLINE_MANAGER_COPY: Record<
  LocaleId,
  {
    title: string
    subtitle: string
    offlineNowBadge: string
    cachedSummary: (packs: number, size: string) => string
    noneCached: string
    toolsCount: (n: number) => string
    offlineReady: string
    updateAvailable: (delta: string) => string
    downloadBtn: (size: string) => string
    updateBtn: (delta: string) => string
    removeBtn: string
    cancelBtn: string
    downloading: (done: number, total: number, bytes: string) => string
    partialOfflineNote: (count: number) => string
    fullOfflineNote: string
    unsupportedHint: string
    manifestUnavailable: string
    refreshBtn: string
  }
> = {
  en: {
    title: 'Offline Category Packs (Low-Bandwidth Mode)',
    subtitle:
      'Cache only the packs you need before going offline. Exact compressed download size is shown upfront, and future releases only fetch changed chunks (delta updates).',
    offlineNowBadge: 'Offline Mode',
    cachedSummary: (packs, size) => `${packs} pack${packs === 1 ? '' : 's'} cached · ${size}`,
    noneCached: 'No offline packs cached yet',
    toolsCount: (n) => `${n} tools`,
    offlineReady: 'Offline Ready',
    updateAvailable: (delta) => `Delta update +${delta}`,
    downloadBtn: (size) => `Cache Offline (${size})`,
    updateBtn: (delta) => `Update (+${delta})`,
    removeBtn: 'Remove',
    cancelBtn: 'Cancel',
    downloading: (done, total, bytes) => `Caching ${done}/${total} · ${bytes}`,
    partialOfflineNote: (n) =>
      `${n} tool${n === 1 ? '' : 's'} in this pack also use heavy optional WASM/models loaded on demand.`,
    fullOfflineNote: '100% self-contained offline',
    unsupportedHint: 'Offline pack caching requires a browser with Service Worker & Cache Storage support.',
    manifestUnavailable:
      'Offline pack manifest is generated during production builds (`pnpm build`).',
    refreshBtn: 'Check Updates',
  },
  'zh-CN': {
    title: '离线分类工具包（低流量模式）',
    subtitle:
      '下载前先看清真实压缩体积，按需只缓存常用场景包；断网停电照常使用，后续发版仅拉取变动文件（增量更新）。',
    offlineNowBadge: '当前离线',
    cachedSummary: (packs, size) => `已缓存 ${packs} 个离线包 · 共 ${size}`,
    noneCached: '尚未缓存任何离线包',
    toolsCount: (n) => `${n} 款`,
    offlineReady: '离线就绪',
    updateAvailable: (delta) => `可增量更新 +${delta}`,
    downloadBtn: (size) => `离线下载 (${size})`,
    updateBtn: (delta) => `增量更新 (+${delta})`,
    removeBtn: '清理缓存',
    cancelBtn: '取消',
    downloading: (done, total, bytes) => `正在缓存 ${done}/${total} · ${bytes}`,
    partialOfflineNote: (n) =>
      `其中 ${n} 款工具含超大可选 WASM/AI 模型，首次运行时按需单独加载（未计入轻量包）。`,
    fullOfflineNote: '包内工具 100% 纯离线可用',
    unsupportedHint: '当前浏览器环境不支持 Service Worker / Cache Storage，无法缓存离线包。',
    manifestUnavailable: '离线包清单在生产构建（pnpm build）时自动生成。',
    refreshBtn: '检查更新',
  },
  ja: {
    title: 'オフラインカテゴリパック（低帯域モード）',
    subtitle:
      '必要なパックだけ事前サイズを確認してキャッシュできます。停電・オフライン時も動作し、次回以降は変更チャンクのみの差分更新です。',
    offlineNowBadge: 'オフライン中',
    cachedSummary: (packs, size) => `${packs} パック保存済み・合計 ${size}`,
    noneCached: 'オフラインパック未保存',
    toolsCount: (n) => `${n} 件`,
    offlineReady: 'オフライン対応済',
    updateAvailable: (delta) => `差分更新 +${delta}`,
    downloadBtn: (size) => `オフライン保存 (${size})`,
    updateBtn: (delta) => `差分更新 (+${delta})`,
    removeBtn: '削除',
    cancelBtn: '中止',
    downloading: (done, total, bytes) => `保存中 ${done}/${total}・${bytes}`,
    partialOfflineNote: (n) =>
      `うち ${n} 件は初回利用時に大容量 WASM／モデルを別途読み込みます（軽量パックには含めません）。`,
    fullOfflineNote: '100% オフライン完結',
    unsupportedHint: 'このブラウザは Service Worker / Cache Storage に非対応です。',
    manifestUnavailable: 'オフラインパックマニフェストは本番ビルド時に生成されます。',
    refreshBtn: '更新確認',
  },
}

export function OfflinePacksManager() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(OFFLINE_MANAGER_COPY)
  const {
    supported,
    isOnline,
    loading,
    manifest,
    statuses,
    progressByPack,
    errorByPack,
    installedPackCount,
    totalCachedBytes,
    installPack,
    cancelDownload,
    removePack,
    refreshManifest,
  } = useOfflinePacks()

  return (
    <div
      className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
            <HardDrive className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            <span>{copy.title}</span>
            {!isOnline && (
              <ToolBadge tone="accent2">
                <WifiOff className="h-3 w-3" />
                <span>{copy.offlineNowBadge}</span>
              </ToolBadge>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToolBadge tone={installedPackCount > 0 ? 'success' : 'neutral'}>
            {installedPackCount > 0
              ? copy.cachedSummary(installedPackCount, formatPackBytes(totalCachedBytes))
              : copy.noneCached}
          </ToolBadge>
          {supported && manifest && isOnline && (
            <ToolButton
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void refreshManifest()}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              <span>{copy.refreshBtn}</span>
            </ToolButton>
          )}
        </div>
      </div>

      {!supported ? (
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.unsupportedHint}</div>
      ) : !manifest ? (
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
          {loading ? '…' : copy.manifestUnavailable}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_PACKS.map((pack) => {
            const packId = pack.id as BuiltinWorkspacePackId
            const status = statuses[packId]
            if (!status) return null
            const Icon = pack.icon
            const localized = pack.copy[locale]
            const progress = progressByPack[packId]
            const errMsg = errorByPack[packId]
            const isDownloading = Boolean(progress)
            const downloadLabelBytes =
              status.deltaBytes > 0 ? status.deltaBytes : status.packBytes
            const pct =
              progress && progress.total > 0
                ? Math.round((progress.completed / progress.total) * 100)
                : 0

            return (
              <div
                key={pack.id}
                className={cn(
                  'flex flex-col justify-between border p-3 transition-colors',
                  status.isInstalled
                    ? 'border-[var(--pt-success)]/60 bg-[var(--pt-surface-elevated)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[var(--pt-ink)]">
                          {localized.name}
                        </div>
                        <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {copy.toolsCount(status.pack.toolCount)} · {formatPackBytes(status.packBytes)}
                        </div>
                      </div>
                    </div>

                    {status.isInstalled && !status.hasUpdate ? (
                      <ToolBadge tone="success" className="shrink-0 normal-case tracking-normal">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{copy.offlineReady}</span>
                      </ToolBadge>
                    ) : status.hasUpdate ? (
                      <ToolBadge tone="accent2" className="shrink-0 normal-case tracking-normal">
                        <span>{copy.updateAvailable(formatPackBytes(status.deltaBytes))}</span>
                      </ToolBadge>
                    ) : null}
                  </div>

                  <p className="mt-2 text-[0.75rem] leading-snug text-[var(--pt-ink-soft)]">
                    {status.partialOfflineTools.length > 0
                      ? copy.partialOfflineNote(status.partialOfflineTools.length)
                      : copy.fullOfflineNote}
                  </p>

                  {isDownloading && progress && (
                    <div className="mt-2.5 space-y-1">
                      <div className="h-1.5 w-full overflow-hidden bg-[var(--pt-surface-alt)]">
                        <div
                          className="h-full bg-[var(--pt-accent)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {copy.downloading(
                          progress.completed,
                          progress.total,
                          formatPackBytes(progress.downloadedBytes),
                        )}
                      </div>
                    </div>
                  )}

                  {errMsg && (
                    <div className="mt-2 flex items-center gap-1 pt-mono text-[0.75rem] text-[var(--pt-danger)]">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      <span className="truncate">{errMsg}</span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
                  {isDownloading ? (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => cancelDownload(packId)}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{copy.cancelBtn}</span>
                    </ToolButton>
                  ) : !status.isInstalled ? (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={!isOnline}
                      onClick={() => void installPack(packId)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadBtn(formatPackBytes(downloadLabelBytes))}</span>
                    </ToolButton>
                  ) : (
                    <>
                      {status.hasUpdate ? (
                        <ToolButton
                          variant="primary"
                          size="sm"
                          disabled={!isOnline}
                          onClick={() => void installPack(packId)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>{copy.updateBtn(formatPackBytes(status.deltaBytes))}</span>
                        </ToolButton>
                      ) : (
                        <span className="inline-flex items-center gap-1 pt-mono text-[0.75rem] font-semibold text-[var(--pt-success)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{copy.offlineReady}</span>
                        </span>
                      )}
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => void removePack(packId)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{copy.removeBtn}</span>
                      </ToolButton>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
