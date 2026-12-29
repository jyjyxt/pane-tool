import { Check, Copy, Download, FolderInput, PanelRight, Search, Share2, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { OfflinePacksManager } from '#/components/settings/OfflinePacksManager'
import { ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { usePwaInstall } from '#/lib/pwa'

const PWA_PANEL_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    description: string
    installedBadge: string
    readyBadge: string
    installButton: string
    iosHint: string
    browserHint: string
    cards: {
      openWithTitle: string
      openWithDesc: string
      shareTitle: string
      shareDesc: string
      omniboxTitle: string
      omniboxDesc: string
      extensionTitle: string
      extensionDesc: string
      extensionDownload: string
      extensionSteps: string
      copyExtensionsUrl: string
      copiedUrl: string
    }
  }
> = {
  en: {
    eyebrow: 'Always-On Entry',
    title: 'Desktop App (PWA), OS Right-Click & Side Panel Extension',
    description:
      'Install PaneTool as a standalone desktop or mobile app with offline cache, native OS right-click file handling, mobile system share menu, browser address-bar search, and Chrome/Edge Side Panel extension.',
    installedBadge: 'Installed App',
    readyBadge: 'PWA Ready',
    installButton: 'Install PaneTool App',
    iosHint: 'On iPhone / iPad Safari: tap Share → Add to Home Screen.',
    browserHint:
      'Use the browser address-bar Install icon (Chrome / Edge / Arc) to pin PaneTool to your Dock or Taskbar.',
    cards: {
      openWithTitle: 'OS Right-Click → Open With',
      openWithDesc:
        'After installing on Chrome / Edge desktop, right-click any image, video, audio, PDF, or JSON file in Finder / Explorer → Open With → PaneTool.',
      shareTitle: 'Mobile Share Menu → PaneTool',
      shareDesc:
        'On Android / supported devices, share photos, PDFs, or text directly to PaneTool — intercepted 100% locally by the Service Worker with zero uploads.',
      omniboxTitle: 'Address Bar Shortcut (OpenSearch)',
      omniboxDesc:
        'In Chrome / Edge / Arc, type panetool.com + Tab (or assign shortcut "pt") to search tools or compute timestamps, colors, Cron & math straight from the URL bar.',
      extensionTitle: 'Browser Side Panel Extension (MV3)',
      extensionDesc:
        'Right-click any web text, image, or link and process it inside Chrome/Edge Side Panel without leaving the page.',
      extensionDownload: 'Download Extension (.zip)',
      extensionSteps: 'Unzip → open chrome://extensions (enable Developer Mode) → drag folder in.',
      copyExtensionsUrl: 'Copy chrome://extensions',
      copiedUrl: 'Copied',
    },
  },
  'zh-CN': {
    eyebrow: '常驻桌面入口',
    title: '桌面应用（PWA）、系统右键与浏览器侧边栏扩展',
    description:
      '将 PaneTool 安装为独立桌面 / 手机应用，解锁离线秒开、系统文件右键「打开方式」、手机系统分享菜单、地址栏秒搜，以及 Chrome / Edge 侧边栏扩展。',
    installedBadge: '已以独立应用运行',
    readyBadge: '支持离线 PWA',
    installButton: '一键安装为桌面应用',
    iosHint: 'iPhone / iPad Safari：点击底部「分享」→「添加到主屏幕」。',
    browserHint:
      '在 Chrome / Edge / Arc 地址栏右侧点击「安装」图标，即可将 PaneTool 固定到 Dock 或任务栏。',
    cards: {
      openWithTitle: '系统右键 → 打开方式',
      openWithDesc:
        '在 Chrome / Edge 桌面端安装后，直接在 Finder / 文件资源管理器右键任意图片、视频、PDF、JSON → 打开方式 → PaneTool，直达万能路由。',
      shareTitle: '手机分享菜单 → PaneTool',
      shareDesc:
        '手机端安装后，在相册或应用内点「分享 → PaneTool」，由本地 Service Worker 直接截获处理，零字节上传服务器。',
      omniboxTitle: '浏览器地址栏直达（OpenSearch）',
      omniboxDesc:
        '在 Chrome / Edge / Arc 地址栏输入 panetool.com 按 Tab（或在搜索引擎设置简写 pt），直接搜工具或输入色值/时间戳/算式秒出结果。',
      extensionTitle: '浏览器侧边栏扩展（Chrome / Edge）',
      extensionDesc:
        '任意网页右键图片、链接或选中文字，直接在浏览器右侧边栏用 PaneTool 原地处理，不用切标签页。',
      extensionDownload: '下载扩展包 (.zip)',
      extensionSteps: '解压 → 打开 chrome://extensions 开启开发者模式 → 直接拖入解压后的文件夹。',
      copyExtensionsUrl: '复制 chrome://extensions',
      copiedUrl: '已复制',
    },
  },
  ja: {
    eyebrow: '常駐エントリー',
    title: 'デスクトップアプリ（PWA）・右クリック起動・サイドパネル拡張',
    description:
      'PaneTool を独立アプリとしてインストールすると、オフライン起動、OS の「このアプリで開く」、スマホの共有メニュー、アドレスバー検索、Chrome/Edge サイドパネル拡張が利用できます。',
    installedBadge: 'アプリとして実行中',
    readyBadge: 'PWA 対応',
    installButton: 'アプリをインストール',
    iosHint: 'iPhone / iPad Safari：共有ボタン →「ホーム画面に追加」から追加できます。',
    browserHint:
      'Chrome / Edge / Arc のアドレスバー右端にあるインストールアイコンから Dock やタスクバーへ固定できます。',
    cards: {
      openWithTitle: '右クリック → このアプリで開く',
      openWithDesc:
        'Chrome / Edge でインストール後、Finder / エクスプローラーから画像・動画・PDF・JSON を右クリックして PaneTool で直接開けます。',
      shareTitle: 'スマホ共有メニュー → PaneTool',
      shareDesc:
        '写真や PDF・テキストをシステム共有から直接 PaneTool へ送信可能。ローカル Service Worker が端末内で処理し外部送信ゼロ。',
      omniboxTitle: 'アドレスバー検索（OpenSearch）',
      omniboxDesc:
        'Chrome / Edge / Arc のアドレスバーで panetool.com + Tab（またはショートカット設定）からツール検索や即時計算を直接呼び出せます。',
      extensionTitle: 'サイドパネル拡張機能（Chrome / Edge）',
      extensionDesc:
        'Web ページの文字・画像・リンクを右クリックしてタブを切り替えずにサイドパネルで直接処理できます。',
      extensionDownload: '拡張機能をダウンロード (.zip)',
      extensionSteps: '解凍 → chrome://extensions でデベロッパーモード ON → フォルダをドロップ。',
      copyExtensionsUrl: 'chrome://extensions をコピー',
      copiedUrl: 'コピー済',
    },
  },
}

export function PwaEntryPanel() {
  const copy = useLocalizedCopy(PWA_PANEL_COPY)
  const { canInstall, isInstalled, isIosSafari, promptInstall } = usePwaInstall()
  const [copiedExtUrl, setCopiedExtUrl] = useState(false)

  const handleCopyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions')
      setCopiedExtUrl(true)
      window.setTimeout(() => setCopiedExtUrl(false), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <ToolPanel
      eyebrow={copy.eyebrow}
      title={copy.title}
      actions={
        <ToolBadge tone={isInstalled ? 'accent' : 'neutral'}>
          {isInstalled ? copy.installedBadge : copy.readyBadge}
        </ToolBadge>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.description}
          </p>

          {canInstall ? (
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => void promptInstall()}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.installButton}</span>
            </ToolButton>
          ) : isInstalled ? (
            <span className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-success)]">
              <Check className="h-3.5 w-3.5" />
              <span>{copy.installedBadge}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              <span>{isIosSafari ? copy.iosHint : copy.browserHint}</span>
            </span>
          )}
        </div>

        <OfflinePacksManager />

        <div className="grid gap-3 md:grid-cols-2">
          <div
            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
              <FolderInput className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.cards.openWithTitle}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.cards.openWithDesc}
            </p>
          </div>

          <div
            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
              <Share2 className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.cards.shareTitle}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.cards.shareDesc}
            </p>
          </div>

          <div
            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.cards.omniboxTitle}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.cards.omniboxDesc}
            </p>
          </div>

          <div
            className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex items-center gap-2 pt-mono text-xs font-bold text-[var(--pt-ink)]">
              <PanelRight className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.cards.extensionTitle}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.cards.extensionDesc}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <a
                href="/downloads/panetool-extension.zip"
                download="panetool-extension.zip"
                className="pt-btn-primary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs"
              >
                <Download className="h-3 w-3" />
                <span>{copy.cards.extensionDownload}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyExtensionsUrl()}
                className="pt-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-xs"
              >
                {copiedExtUrl ? (
                  <Check className="h-3 w-3 text-[var(--pt-success)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedExtUrl ? copy.cards.copiedUrl : copy.cards.copyExtensionsUrl}</span>
              </button>
            </div>
            <p className="mt-1.5 pt-mono text-[0.75rem] leading-snug text-[var(--pt-ink-muted)]">
              {copy.cards.extensionSteps}
            </p>
          </div>
        </div>
      </div>
    </ToolPanel>
  )
}
