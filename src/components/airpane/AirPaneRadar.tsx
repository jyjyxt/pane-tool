import {
  Bell,
  BellOff,
  Check,
  Dices,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Laptop,
  Pencil,
  Radio,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAirPane } from '#/store/AirPaneProvider'
import type { AirPaneNearbyPeer } from '#/tools/airpane/airpaneProtocol'
import { extractDroppedFilesWithPaths, hasDroppedFiles } from '#/tools/omni/dropFiles'
import { formatBytes } from '#/tools/image/imageUtils'

const RADAR_COPY: Record<
  LocaleId,
  {
    youAreLabel: string
    editAliasAria: string
    randomizeAliasAria: string
    saveAlias: string
    discoverableOn: string
    discoverableOff: string
    soundOn: string
    soundOff: string
    notifyOn: string
    notifyOff: string
    notifyDenied: string
    radarEyebrow: string
    radarTitle: string
    radarCount: (n: number) => string
    radarScanning: string
    radarScanningSub: string
    radarSlowHint: string
    radarErrorHint: string
    radarHiddenHint: string
    rescanBtn: string
    rescanningBtn: string
    rescanRadarAria: string
    peerInstantBadge: string
    peerInviteBadge: string
    peerHotspotBadge: string
    peerPairedBadge: string
    peerTrustedBadge: string
    peerConnecting: string
    peerClickHint: string
    peerDropHint: (name: string) => string
    inviteEyebrow: string
    inviteTitle: (name: string) => string
    inviteDesc: string
    inviteReplaceReconnectDesc: (oldPeer: string) => string
    inviteAccept: string
    inviteAcceptSwitch: string
    inviteDecline: string
    offerEyebrow: string
    offerTitle: (count: number, totalSize: string) => string
    offerFrom: (name: string) => string
    offerAccept: string
    offerAcceptAll: string
    offerAcceptTrust: string
    offerDecline: string
    offerDeclineAll: string
  }
> = {
  en: {
    youAreLabel: 'You appear as',
    editAliasAria: 'Edit device nickname',
    randomizeAliasAria: 'Randomize device nickname',
    saveAlias: 'Save',
    discoverableOn: 'Visible on Wi-Fi',
    discoverableOff: 'Hidden on Wi-Fi',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    notifyOn: 'Desktop Alerts On',
    notifyOff: 'Enable Desktop Alerts',
    notifyDenied: 'Browser notifications blocked in site settings',
    radarEyebrow: 'PairDrop-Style Auto-Discovery · Same Wi-Fi / Hotspot',
    radarTitle: 'Nearby Devices (Zero-QR Instant Connect)',
    radarCount: (n) => `${n} nearby`,
    radarScanning: 'Scanning same Wi-Fi, hotspot & paired devices…',
    radarScanningSub:
      'Open panetool.com/airpane on your phone or another PC on the same Wi-Fi or mobile hotspot — it will appear here automatically. Click a device or drop files/folders directly onto its avatar!',
    radarSlowHint:
      'Still not showing up? Carrier CGNAT, VPNs, or iCloud Private Relay can separate public IPs on a hotspot. Pair once with the QR/code below — both devices will remember each other and auto-appear here next time!',
    radarErrorHint:
      'Network probe timed out while switching Wi-Fi or hotspot. Click "Rescan" above to retry immediately.',
    radarHiddenHint: 'Wi-Fi discovery is paused. Enable "Visible on Wi-Fi" to find nearby devices.',
    rescanBtn: 'Rescan',
    rescanningBtn: 'Scanning…',
    rescanRadarAria: 'Rescan nearby devices',
    peerInstantBadge: '1-TAP',
    peerInviteBadge: 'RING',
    peerHotspotBadge: 'HOTSPOT',
    peerPairedBadge: 'PAIRED',
    peerTrustedBadge: 'TRUSTED',
    peerConnecting: 'Connecting…',
    peerClickHint: 'Click to pair · Or drop files right here',
    peerDropHint: (name) => `Drop to beam straight to ${name}`,
    inviteEyebrow: 'Incoming Same-Wi-Fi Pairing Request',
    inviteTitle: (name) => `${name} wants to connect`,
    inviteDesc: 'Accept to open a direct end-to-end encrypted WebRTC tunnel.',
    inviteReplaceReconnectDesc: (oldPeer) =>
      `Accepting will cancel reconnecting to ${oldPeer} and pair with this new request immediately.`,
    inviteAccept: 'Accept & Connect',
    inviteAcceptSwitch: 'Switch & Connect',
    inviteDecline: 'Decline',
    offerEyebrow: 'Incoming Transfer Request',
    offerTitle: (n, size) =>
      n === 1 ? `1 incoming file (${size})` : `${n} incoming files (${size})`,
    offerFrom: (name) => `From ${name} — review before receiving`,
    offerAccept: 'Accept',
    offerAcceptAll: 'Accept All',
    offerAcceptTrust: 'Accept & Trust Device',
    offerDecline: 'Decline',
    offerDeclineAll: 'Decline All',
  },
  'zh-CN': {
    youAreLabel: '本机昵称',
    editAliasAria: '修改本机昵称',
    randomizeAliasAria: '随机换一个昵称',
    saveAlias: '保存',
    discoverableOn: '同网可见',
    discoverableOff: '已隐身',
    soundOn: '提示音开',
    soundOff: '已静音',
    notifyOn: '系统通知开',
    notifyOff: '开启系统通知',
    notifyDenied: '浏览器已禁止此站点通知权限，请在地址栏设置中开启',
    radarEyebrow: '同 Wi-Fi / 手机热点自动发现 · 免扫码直连',
    radarTitle: '附近设备雷达（点头像秒连 / 拖文件直达）',
    radarCount: (n) => `发现 ${n} 台`,
    radarScanning: '正在扫描同 Wi-Fi、手机热点及已配对设备…',
    radarScanningSub:
      '在同一 Wi-Fi 或手机热点下的另一台设备打开 panetool.com/airpane，会自动出现在这里——点一下即可直连，或直接把文件/文件夹拖到对方头像上松手即传！',
    radarSlowHint:
      '仍未搜到？部分运营商热点 CGNAT 出口不同，或开启了代理 / iCloud 专用代理。先用下方二维码或 6 位码连一次，之后两台设备会自动记住彼此，下次切热点也能直接显示并秒连！',
    radarErrorHint:
      '刚切热点或网络波动导致本次探测超时，点击右上角「重新扫描」可立即重试。',
    radarHiddenHint: '同网可见已关闭。重新开启「同网可见」即可自动发现同一 Wi-Fi 下的设备。',
    rescanBtn: '重新扫描',
    rescanningBtn: '扫描中…',
    rescanRadarAria: '手动重新扫描附近设备',
    peerInstantBadge: '秒连',
    peerInviteBadge: '呼叫',
    peerHotspotBadge: '热点直连',
    peerPairedBadge: '已配对',
    peerTrustedBadge: '已信任',
    peerConnecting: '正在建连…',
    peerClickHint: '点击秒连 · 或直接拖文件到此卡片',
    peerDropHint: (name) => `松手自动连接并直传给 ${name}`,
    inviteEyebrow: '同网设备连接请求',
    inviteTitle: (name) => `${name} 请求与你直连`,
    inviteDesc: '接受后将立即建立端到端加密的 WebRTC 点对点直传通道。',
    inviteReplaceReconnectDesc: (oldPeer) =>
      `接受后将立即结束「${oldPeer}」的旧连接重试，直接连入这个新请求。`,
    inviteAccept: '接受并连接',
    inviteAcceptSwitch: '切换并连接',
    inviteDecline: '拒绝',
    offerEyebrow: '待确认的接收请求',
    offerTitle: (n, size) => `对方发来 ${n} 个文件（共 ${size}）`,
    offerFrom: (name) => `来自 ${name} — 确认后再开始传输`,
    offerAccept: '接收',
    offerAcceptAll: '全部接收',
    offerAcceptTrust: '接收并信任此设备',
    offerDecline: '拒收',
    offerDeclineAll: '全部拒收',
  },
  ja: {
    youAreLabel: 'この端末の表示名',
    editAliasAria: '端末名を編集',
    randomizeAliasAria: 'ランダム名に変更',
    saveAlias: '保存',
    discoverableOn: 'Wi-Fi 検出 ON',
    discoverableOff: '非表示',
    soundOn: '通知音 ON',
    soundOff: 'ミュート',
    notifyOn: 'デスクトップ通知 ON',
    notifyOff: 'デスクトップ通知を有効化',
    notifyDenied: 'ブラウザのサイト設定で通知がブロックされています',
    radarEyebrow: '同一 Wi-Fi / テザリング自動検出 · QR 不要',
    radarTitle: '近くのデバイス（ワンタップ接続 / 直接ドロップ）',
    radarCount: (n) => `${n} 台検出`,
    radarScanning: '同一 Wi-Fi・テザリング・ペア済端末をスキャン中…',
    radarScanningSub:
      '同じ Wi-Fi やスマホのテザリング上の別端末で panetool.com/airpane を開くと自動表示されます。タップで即接続、ファイル／フォルダの直接ドロップにも対応！',
    radarSlowHint:
      '見つからない場合：キャリア CGNAT や VPN・iCloud プライベートリレーで公開 IP が分かれることがあります。下の QR／6桁コードで一度接続すると端末同士が記憶し、次回からは自動表示されます。',
    radarErrorHint:
      'Wi-Fi やテザリング切替直後で検出がタイムアウトしました。右上の「再スキャン」ですぐに再試行できます。',
    radarHiddenHint: 'Wi-Fi 検出は一時停止中です。「Wi-Fi 検出 ON」で近くの端末を表示します。',
    rescanBtn: '再スキャン',
    rescanningBtn: 'スキャン中…',
    rescanRadarAria: '近くのデバイスを再スキャン',
    peerInstantBadge: '即接続',
    peerInviteBadge: '呼出',
    peerHotspotBadge: 'テザリング',
    peerPairedBadge: 'ペア済',
    peerTrustedBadge: '信頼済',
    peerConnecting: '接続中…',
    peerClickHint: 'クリックで接続 · ファイル直接ドロップ対応',
    peerDropHint: (name) => `ドロップして ${name} へ自動送信`,
    inviteEyebrow: '同一 Wi-Fi 接続リクエスト',
    inviteTitle: (name) => `${name} が接続を求めています`,
    inviteDesc: '承認するとエンドツーエンド暗号化の WebRTC P2P 接続を開始します。',
    inviteReplaceReconnectDesc: (oldPeer) =>
      `承認すると「${oldPeer}」への再接続を終了し、この新しいリクエストにすぐ接続します。`,
    inviteAccept: '承認して接続',
    inviteAcceptSwitch: '切替えて接続',
    inviteDecline: '拒否',
    offerEyebrow: '受信リクエストの確認',
    offerTitle: (n, size) => `${n} 件のファイルを受信待ち（合計 ${size}）`,
    offerFrom: (name) => `${name} から送信 — 承認後に転送を開始します`,
    offerAccept: '承認',
    offerAcceptAll: 'すべて承認',
    offerAcceptTrust: '承認して端末を信頼',
    offerDecline: '拒否',
    offerDeclineAll: 'すべて拒否',
  },
}

export function AirPaneIdentityBar() {
  const copy = useLocalizedCopy(RADAR_COPY)
  const {
    localInfo,
    localAlias,
    setLocalAlias,
    randomizeLocalAlias,
    discoverable,
    setDiscoverable,
    soundEnabled,
    setSoundEnabled,
    desktopNotifyEnabled,
    desktopNotifyPermission,
    toggleDesktopNotify,
  } = useAirPane()

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(localAlias)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setLocalAlias(draft)
    setEditing(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {editing ? (
        <form onSubmit={handleSave} className="flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={32}
            autoFocus
            className="pt-input h-8 w-40 px-2.5 text-xs font-semibold"
          />
          <ToolButton type="submit" variant="primary" size="sm">
            <Check className="h-3.5 w-3.5" />
            <span>{copy.saveAlias}</span>
          </ToolButton>
          <ToolButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(false)}
          >
            <X className="h-3.5 w-3.5" />
          </ToolButton>
        </form>
      ) : (
        <div
          className="inline-flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-xs"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          {localInfo.platform === 'mobile' ? (
            <Smartphone className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
          ) : (
            <Laptop className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
          )}
          <span className="hidden text-[var(--pt-ink-muted)] sm:inline">{copy.youAreLabel}:</span>
          <span className="pt-mono font-bold text-[var(--pt-ink)]">{localAlias}</span>
          {localInfo.deviceModel && (
            <span className="hidden pt-mono text-[0.72rem] text-[var(--pt-ink-muted)] md:inline">
              · {localInfo.deviceModel}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setDraft(localAlias)
              setEditing(true)
            }}
            aria-label={copy.editAliasAria}
            title={copy.editAliasAria}
            className="cursor-pointer p-0.5 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={randomizeLocalAlias}
            aria-label={copy.randomizeAliasAria}
            title={copy.randomizeAliasAria}
            className="cursor-pointer p-0.5 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
          >
            <Dices className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setDiscoverable(!discoverable)}
        className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
          discoverable
            ? 'border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] text-[var(--pt-success)]'
            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
        }`}
        style={{ borderRadius: 'var(--pt-radius-pill)' }}
      >
        {discoverable ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        <span>{discoverable ? copy.discoverableOn : copy.discoverableOff}</span>
      </button>

      <button
        type="button"
        onClick={() => setSoundEnabled(!soundEnabled)}
        aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
        title={soundEnabled ? copy.soundOn : copy.soundOff}
        className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 pt-mono text-xs transition-colors ${
          soundEnabled
            ? 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
        }`}
        style={{ borderRadius: 'var(--pt-radius-pill)' }}
      >
        {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      </button>

      {desktopNotifyPermission !== 'unsupported' && (
        <button
          type="button"
          onClick={() => void toggleDesktopNotify()}
          aria-label={
            desktopNotifyPermission === 'denied'
              ? copy.notifyDenied
              : desktopNotifyEnabled
                ? copy.notifyOn
                : copy.notifyOff
          }
          title={
            desktopNotifyPermission === 'denied'
              ? copy.notifyDenied
              : desktopNotifyEnabled
                ? copy.notifyOn
                : copy.notifyOff
          }
          className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 pt-mono text-xs transition-colors ${
            desktopNotifyEnabled
              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)]'
              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]'
          }`}
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          {desktopNotifyEnabled ? (
            <Bell className="h-3.5 w-3.5" />
          ) : (
            <BellOff className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  )
}

export function AirPaneIncomingInviteBanner() {
  const copy = useLocalizedCopy(RADAR_COPY)
  const {
    incomingInvite,
    isReconnecting,
    peerInfo,
    acceptIncomingInvite,
    declineIncomingInvite,
  } = useAirPane()

  if (!incomingInvite) return null

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-3 shadow-md"
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]">
          {incomingInvite.fromPlatform === 'mobile' ? (
            <Smartphone className="h-5 w-5" />
          ) : (
            <Laptop className="h-5 w-5" />
          )}
        </div>
        <div>
          <div className="pt-mono text-[0.72rem] font-bold tracking-wider text-[var(--pt-accent)] uppercase">
            {copy.inviteEyebrow}
          </div>
          <div className="text-sm font-bold text-[var(--pt-ink)]">
            {copy.inviteTitle(incomingInvite.fromName)}
          </div>
          <div className="text-xs text-[var(--pt-ink-soft)]">
            {isReconnecting
              ? copy.inviteReplaceReconnectDesc(peerInfo?.name || 'Peer')
              : copy.inviteDesc}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToolButton variant="primary" size="sm" onClick={() => void acceptIncomingInvite()}>
          <Check className="h-3.5 w-3.5" />
          <span>{isReconnecting ? copy.inviteAcceptSwitch : copy.inviteAccept}</span>
        </ToolButton>
        <ToolButton variant="secondary" size="sm" onClick={() => void declineIncomingInvite()}>
          <X className="h-3.5 w-3.5" />
          <span>{copy.inviteDecline}</span>
        </ToolButton>
      </div>
    </div>
  )
}

export function AirPaneNearbyRadar({
  hideInviteBanner = false,
}: {
  hideInviteBanner?: boolean
} = {}) {
  const copy = useLocalizedCopy(RADAR_COPY)
  const {
    nearbyPeers,
    isRescanningNearby,
    nearbyError,
    rescanNearby,
    invitingPeerId,
    discoverable,
    trustedDevices,
    connectToNearbyPeer,
  } = useAirPane()

  const [hoveredPeerId, setHoveredPeerId] = useState<string | null>(null)
  const [showSlowScanHint, setShowSlowScanHint] = useState(false)

  useEffect(() => {
    if (!discoverable || nearbyPeers.length > 0) {
      setShowSlowScanHint(false)
      return
    }
    const timer = window.setTimeout(() => setShowSlowScanHint(true), 6500)
    return () => window.clearTimeout(timer)
  }, [discoverable, nearbyPeers.length])

  const handlePeerDrop = async (
    peer: AirPaneNearbyPeer,
    e: React.DragEvent<HTMLButtonElement>,
  ) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    e.preventDefault()
    e.stopPropagation()
    setHoveredPeerId(null)
    const entries = await extractDroppedFilesWithPaths(e.dataTransfer)
    if (entries.length > 0) {
      void connectToNearbyPeer(peer, entries)
    }
  }

  return (
    <div className="space-y-3">
      {/* Incoming Nearby Pairing Invite Banner */}
      {!hideInviteBanner && <AirPaneIncomingInviteBanner />}

      {/* Nearby Devices Radar Panel */}
      <ToolPanel
        eyebrow={copy.radarEyebrow}
        title={copy.radarTitle}
        actions={
          <div className="flex items-center gap-2">
            {discoverable && (
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => void rescanNearby()}
                disabled={isRescanningNearby}
                aria-label={copy.rescanRadarAria}
                title={copy.rescanRadarAria}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRescanningNearby ? 'animate-spin' : ''}`}
                />
                <span>{isRescanningNearby ? copy.rescanningBtn : copy.rescanBtn}</span>
              </ToolButton>
            )}
            <ToolBadge tone={nearbyPeers.length > 0 ? 'success' : 'neutral'}>
              <Wifi className="h-3 w-3" />
              <span>
                {nearbyPeers.length > 0 ? copy.radarCount(nearbyPeers.length) : 'LAN RADAR'}
              </span>
            </ToolBadge>
          </div>
        }
      >
        {!discoverable ? (
          <div
            className="flex items-center gap-2.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-4 text-xs text-[var(--pt-ink-muted)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{copy.radarHiddenHint}</span>
          </div>
        ) : nearbyPeers.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-5 text-center"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="relative flex h-10 w-10 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--pt-accent)] opacity-25" />
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)]">
                <Radio className="h-4 w-4" />
              </span>
            </div>
            <div className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
              {copy.radarScanning}
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.radarScanningSub}
            </p>
            {nearbyError && (
              <p className="max-w-2xl text-[0.72rem] font-semibold leading-relaxed text-[var(--pt-accent)]">
                {copy.radarErrorHint}
              </p>
            )}
            {showSlowScanHint && (
              <p className="max-w-2xl border-t border-dashed border-[var(--pt-border)] pt-2 text-[0.72rem] leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.radarSlowHint}
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearbyPeers.map((peer) => {
              const isOver = hoveredPeerId === peer.peerId
              const isInviting = invitingPeerId === peer.peerId
              const isTrusted = trustedDevices.includes(peer.name)
              return (
                <button
                  key={peer.peerId}
                  type="button"
                  data-pt-dropzone={`nearby-peer-${peer.peerId}`}
                  onClick={() => void connectToNearbyPeer(peer)}
                  onDragOver={(e) => {
                    if (!hasDroppedFiles(e.dataTransfer)) return
                    e.preventDefault()
                    e.stopPropagation()
                    e.dataTransfer.dropEffect = 'copy'
                    if (hoveredPeerId !== peer.peerId) setHoveredPeerId(peer.peerId)
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                    setHoveredPeerId((prev) => (prev === peer.peerId ? null : prev))
                  }}
                  onDrop={(e) => void handlePeerDrop(peer, e)}
                  className={`group relative flex cursor-pointer items-center gap-3 overflow-hidden border-2 p-3.5 text-left transition-all ${
                    isOver
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-2 ring-[var(--pt-accent)]'
                      : isInviting
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  {isOver && (
                    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--pt-surface-elevated)]/95 px-3 text-center">
                      <div className="inline-flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                        <Upload className="h-4 w-4 shrink-0" />
                        <span>{copy.peerDropHint(peer.name)}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)] transition-colors group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                    {peer.platform === 'mobile' ? (
                      <Smartphone className="h-5 w-5" />
                    ) : (
                      <Laptop className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                        {peer.name}
                      </span>
                      {isTrusted && (
                        <ToolBadge tone="success">{copy.peerTrustedBadge}</ToolBadge>
                      )}
                      {peer.matchKind === 'paired' && (
                        <ToolBadge tone="accent">{copy.peerPairedBadge}</ToolBadge>
                      )}
                      {peer.matchKind === 'hotspot' && (
                        <ToolBadge tone="neutral">{copy.peerHotspotBadge}</ToolBadge>
                      )}
                      <ToolBadge tone={peer.roomId ? 'accent' : 'neutral'}>
                        {isInviting
                          ? copy.peerConnecting
                          : peer.roomId
                            ? copy.peerInstantBadge
                            : copy.peerInviteBadge}
                      </ToolBadge>
                    </div>
                    <div className="mt-1 truncate text-[0.72rem] text-[var(--pt-ink-muted)]">
                      {copy.peerClickHint}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}

export function AirPaneIncomingOffersCard() {
  const copy = useLocalizedCopy(RADAR_COPY)
  const {
    peerInfo,
    pendingOffers,
    acceptOffer,
    acceptAllOffers,
    acceptOfferAndTrust,
    declineOffer,
    declineAllOffers,
  } = useAirPane()

  if (pendingOffers.length === 0) return null

  const totalBytes = pendingOffers.reduce((sum, item) => sum + item.size, 0)

  return (
    <div
      className="space-y-3 border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] p-4 shadow-md"
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="pt-mono text-[0.72rem] font-bold tracking-wider text-[var(--pt-accent)] uppercase">
            {copy.offerEyebrow}
          </div>
          <h3 className="pt-display mt-0.5 text-lg font-bold text-[var(--pt-ink)]">
            {copy.offerTitle(pendingOffers.length, formatBytes(totalBytes))}
          </h3>
          <p className="text-xs text-[var(--pt-ink-soft)]">
            {copy.offerFrom(peerInfo?.name ?? 'Peer')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToolButton variant="primary" size="sm" onClick={acceptAllOffers}>
            <Check className="h-3.5 w-3.5" />
            <span>{pendingOffers.length > 1 ? copy.offerAcceptAll : copy.offerAccept}</span>
          </ToolButton>
          <ToolButton variant="secondary" size="sm" onClick={() => acceptOfferAndTrust()}>
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{copy.offerAcceptTrust}</span>
          </ToolButton>
          <ToolButton variant="ghost" size="sm" onClick={declineAllOffers}>
            <X className="h-3.5 w-3.5" />
            <span>{pendingOffers.length > 1 ? copy.offerDeclineAll : copy.offerDecline}</span>
          </ToolButton>
        </div>
      </div>

      <div className="max-h-48 space-y-1.5 overflow-y-auto">
        {pendingOffers.map((offer) => (
          <div
            key={offer.id}
            className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex min-w-0 items-center gap-2">
              {offer.relativePath ? (
                <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              )}
              <span className="truncate pt-mono font-semibold text-[var(--pt-ink)]">
                {offer.relativePath || offer.name}
              </span>
              <span className="shrink-0 pt-mono text-[0.72rem] text-[var(--pt-ink-muted)]">
                {formatBytes(offer.size)}
              </span>
            </div>
            {pendingOffers.length > 1 && (
              <div className="flex items-center gap-1">
                <ToolButton variant="secondary" size="sm" onClick={() => acceptOffer(offer.id)}>
                  <Check className="h-3 w-3" />
                  <span>{copy.offerAccept}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => declineOffer(offer.id)}>
                  <X className="h-3 w-3" />
                </ToolButton>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
