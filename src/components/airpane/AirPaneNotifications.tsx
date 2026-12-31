import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  ArrowDown,
  BellRing,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Folder,
  Laptop,
  MessageSquareText,
  ScanLine,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { ToolBadge, ToolButton } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAirPane, type AirPaneIncomingAlert } from '#/store/AirPaneProvider'
import { formatBytes } from '#/tools/image/imageUtils'

const NOTIFY_COPY: Record<
  LocaleId,
  {
    inviteLabel: string
    inviteTitle: (name: string) => string
    inviteAccept: string
    inviteAcceptSwitch: string
    offerLabel: string
    fileLabel: string
    textLabel: string
    barcodeLabel: string
    fromPrefix: (name: string) => string
    savedToDisk: string
    accept: string
    acceptTrust: string
    decline: string
    save: string
    copy: string
    copied: string
    openLink: string
    viewInbox: string
    dismissAria: string
  }
> = {
  en: {
    inviteLabel: 'New Pairing Request',
    inviteTitle: (name) => `${name} wants to connect`,
    inviteAccept: 'Accept & Connect',
    inviteAcceptSwitch: 'Switch & Connect',
    offerLabel: 'Incoming File Request',
    fileLabel: 'New File Received',
    textLabel: 'New Text Received',
    barcodeLabel: 'Barcode Scanned',
    fromPrefix: (name) => `From ${name}`,
    savedToDisk: 'Saved to Disk ✓',
    accept: 'Accept',
    acceptTrust: 'Accept & Trust',
    decline: 'Decline',
    save: 'Save',
    copy: 'Copy',
    copied: 'Copied ✓',
    openLink: 'Open Link',
    viewInbox: 'View Inbox',
    dismissAria: 'Dismiss notification',
  },
  'zh-CN': {
    inviteLabel: '新设备连接请求',
    inviteTitle: (name) => `${name} 请求与你直连`,
    inviteAccept: '接受并连接',
    inviteAcceptSwitch: '切换并连接',
    offerLabel: '收到文件传输请求',
    fileLabel: '收到新文件',
    textLabel: '收到新文字',
    barcodeLabel: '收到扫码结果',
    fromPrefix: (name) => `来自 ${name}`,
    savedToDisk: '已直写硬盘 ✓',
    accept: '接收',
    acceptTrust: '接收并信任',
    decline: '拒收',
    save: '保存原件',
    copy: '复制',
    copied: '已复制 ✓',
    openLink: '打开链接',
    viewInbox: '查看接收箱',
    dismissAria: '关闭提醒',
  },
  ja: {
    inviteLabel: '新しい接続リクエスト',
    inviteTitle: (name) => `${name} が接続を求めています`,
    inviteAccept: '承認して接続',
    inviteAcceptSwitch: '切替えて接続',
    offerLabel: 'ファイル受信リクエスト',
    fileLabel: 'ファイルを受信しました',
    textLabel: 'テキストを受信しました',
    barcodeLabel: 'スキャン結果を受信',
    fromPrefix: (name) => `${name} より`,
    savedToDisk: 'ディスク保存済 ✓',
    accept: '承認',
    acceptTrust: '承認して信頼',
    decline: '拒否',
    save: '保存',
    copy: 'コピー',
    copied: 'コピー済 ✓',
    openLink: 'リンクを開く',
    viewInbox: '受信箱を見る',
    dismissAria: '通知を閉じる',
  },
}

function extractHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  if (!/^https?:\/\//i.test(trimmed)) return null
  try {
    const u = new URL(trimmed)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

function downloadFileBlob(file: File): void {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1200)
}

export function AirPaneNotifications() {
  const copy = useLocalizedCopy(NOTIFY_COPY)
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const {
    incomingAlerts,
    incomingInvite,
    isReconnecting,
    dismissAlert,
    acceptOffer,
    acceptOfferAndTrust,
    declineOffer,
    acceptIncomingInvite,
    declineIncomingInvite,
  } = useAirPane()

  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [isScrolledDown, setIsScrolledDown] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => {
      setIsScrolledDown(window.scrollY > 160)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const showFloatingInvite = Boolean(
    incomingInvite && (isScrolledDown || pathname !== '/airpane'),
  )

  if (incomingAlerts.length === 0 && !showFloatingInvite) return null

  const handleViewInbox = (alert: AirPaneIncomingAlert) => {
    dismissAlert(alert.id)
    if (pathname === '/airpane') {
      const target = document.getElementById('airpane-inbox')
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    } else {
      void navigate({ to: '/airpane' }).then(() => {
        window.setTimeout(() => {
          document
            .getElementById('airpane-inbox')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 180)
      })
    }
  }

  const handleCopyText = async (alert: AirPaneIncomingAlert) => {
    if (!alert.text) return
    try {
      await navigator.clipboard.writeText(alert.text)
      setCopiedId(alert.id)
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === alert.id ? null : prev))
      }, 1600)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-4 right-4 z-50 flex w-[min(92vw,390px)] flex-col gap-2.5"
    >
      {showFloatingInvite && incomingInvite && (
        <div
          className="pointer-events-auto border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] p-3.5 shadow-xl transition-all"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <div
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {incomingInvite.fromPlatform === 'mobile' ? (
                  <Smartphone className="h-4 w-4" />
                ) : (
                  <Laptop className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <span className="pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-accent)] uppercase">
                  {copy.inviteLabel}
                </span>
                <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  {copy.inviteTitle(incomingInvite.fromName)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void declineIncomingInvite()}
              aria-label={copy.dismissAria}
              className="shrink-0 cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => void acceptIncomingInvite()}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isReconnecting ? copy.inviteAcceptSwitch : copy.inviteAccept}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => void declineIncomingInvite()}
            >
              <X className="h-3.5 w-3.5" />
              <span>{copy.decline}</span>
            </ToolButton>
          </div>
        </div>
      )}

      {incomingAlerts.map((alert) => {
        const isOffer = alert.kind === 'offer'
        const isFile = alert.kind === 'file'
        const isText = alert.kind === 'text'
        const isBarcode = alert.kind === 'barcode'
        const linkHref = isText ? extractHttpUrl(alert.text) : null

        const borderClass = isOffer
          ? 'border-[var(--pt-accent)]'
          : 'border-[var(--pt-success)]'

        const headerLabel = isOffer
          ? copy.offerLabel
          : isFile
            ? copy.fileLabel
            : isText
              ? copy.textLabel
              : copy.barcodeLabel

        return (
          <div
            key={alert.id}
            className={`pointer-events-auto border-2 ${borderClass} bg-[var(--pt-surface-elevated)] p-3.5 shadow-xl transition-all`}
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border ${
                    isOffer
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-success)] bg-[var(--pt-success)] text-white'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {isOffer ? (
                    <BellRing className="h-4 w-4" />
                  ) : isFile ? (
                    alert.relativePath ? (
                      <Folder className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )
                  ) : isBarcode ? (
                    <ScanLine className="h-4 w-4" />
                  ) : (
                    <MessageSquareText className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`pt-mono text-[0.75rem] font-bold tracking-wider uppercase ${
                        isOffer ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-success)]'
                      }`}
                    >
                      {headerLabel}
                    </span>
                    {alert.savedToDisk && (
                      <ToolBadge tone="success">{copy.savedToDisk}</ToolBadge>
                    )}
                  </div>

                  {alert.peerName && (
                    <div className="truncate text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {copy.fromPrefix(alert.peerName)}
                    </div>
                  )}

                  {(isOffer || isFile) && (
                    <div className="space-y-0.5">
                      <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {alert.relativePath || alert.name}
                      </div>
                      {typeof alert.size === 'number' && (
                        <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {formatBytes(alert.size)}
                        </div>
                      )}
                    </div>
                  )}

                  {(isText || isBarcode) && alert.text && (
                    <p className="line-clamp-2 break-all pt-mono text-xs leading-relaxed text-[var(--pt-ink)]">
                      {alert.text}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => dismissAlert(alert.id)}
                aria-label={copy.dismissAria}
                className="shrink-0 cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {isOffer && alert.offerId && (
                <>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      acceptOffer(alert.offerId!)
                      dismissAlert(alert.id)
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{copy.accept}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      acceptOfferAndTrust(alert.offerId!)
                      dismissAlert(alert.id)
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{copy.acceptTrust}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      declineOffer(alert.offerId!)
                      dismissAlert(alert.id)
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{copy.decline}</span>
                  </ToolButton>
                </>
              )}

              {isFile && (
                <>
                  {alert.file && !alert.savedToDisk && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        if (alert.file) downloadFileBlob(alert.file)
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.save}</span>
                    </ToolButton>
                  )}
                  <ToolButton
                    variant={alert.savedToDisk ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => handleViewInbox(alert)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                    <span>{copy.viewInbox}</span>
                  </ToolButton>
                </>
              )}

              {(isText || isBarcode) && (
                <>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopyText(alert)}
                  >
                    {copiedId === alert.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === alert.id ? copy.copied : copy.copy}</span>
                  </ToolButton>
                  {linkHref && (
                    <a
                      href={linkHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pt-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{copy.openLink}</span>
                    </a>
                  )}
                  {isText && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleViewInbox(alert)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      <span>{copy.viewInbox}</span>
                    </ToolButton>
                  )}
                </>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
