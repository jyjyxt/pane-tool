import { Upload, Zap } from 'lucide-react'
import { useRef } from 'react'
import { dispatchOmniTrigger } from '#/components/ui/OmniGlobalBootstrap'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const OMNI_BANNER_COPY: Record<
  LocaleId,
  {
    badge: string
    headline: string
    description: string
    tryLabel: string
    pickFiles: string
    sampleJwtLabel: string
    sampleTimeLabel: string
    sampleColorLabel: string
    sampleCronLabel: string
    sampleMathLabel: string
    sampleAirlockLabel: string
  }
> = {
  en: {
    badge: 'OMNI ENTRY · NEW',
    headline: 'Paste (⌘V) or Drop Files Anywhere — Zero Tool Hunting',
    description:
      'Press ⌘V anywhere (or inside ⌘K) to decode JWT, timestamps, Cron, colors, CIDR, cURL, JSON, Base64, math, or auto-redact AI secrets in place. Drop images, videos, PDFs, or folders to jump straight into the right tool preloaded.',
    tryLabel: 'Try live:',
    pickFiles: 'Drop / Pick Files',
    sampleJwtLabel: 'JWT Token',
    sampleTimeLabel: '1734532800',
    sampleColorLabel: '#FF6B35',
    sampleCronLabel: '*/15 9-18 * * 1-5',
    sampleMathLabel: '1920 * 1080',
    sampleAirlockLabel: 'AI Secret Log',
  },
  'zh-CN': {
    badge: '万能入口 · NEW',
    headline: '随时 ⌘V 粘贴或拖放文件 —— 免找工具，原地出结果',
    description:
      '在任意页面按 ⌘V（或在 ⌘K 中直接输入/粘贴），秒级原地解析 JWT、时间戳、Cron、色值、CIDR、cURL、JSON、Base64、算式，或自动脱敏/还原 AI 密钥日志；拖入图片、视频、PDF 或文件夹自动带入对应工具。',
    tryLabel: '点一下立试：',
    pickFiles: '拖入 / 选文件',
    sampleJwtLabel: 'JWT 令牌',
    sampleTimeLabel: '1734532800',
    sampleColorLabel: '#FF6B35',
    sampleCronLabel: '*/15 9-18 * * 1-5',
    sampleMathLabel: '1920 * 1080',
    sampleAirlockLabel: 'AI 脱敏日志',
  },
  ja: {
    badge: 'オムニ入力 · NEW',
    headline: 'どこでも ⌘V 貼付＆ドロップ — ツール検索なしで即解析',
    description:
      'ページ上のどこでも ⌘V（または ⌘K 内）で JWT・タイムスタンプ・Cron・色・CIDR・cURL・JSON・Base64・数式・AI 機密ログの自動マスク/復元を即実行。画像・動画・PDF・フォルダも最適ツールへ直行します。',
    tryLabel: '今すぐ試す：',
    pickFiles: 'ファイルを選択',
    sampleJwtLabel: 'JWT トークン',
    sampleTimeLabel: '1734532800',
    sampleColorLabel: '#FF6B35',
    sampleCronLabel: '*/15 9-18 * * 1-5',
    sampleMathLabel: '1920 * 1080',
    sampleAirlockLabel: 'AI 機密ログ',
  },
}

const DEMO_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwYW5ldG9vbF9kZW1vIiwicm9sZSI6ImNyZWF0b3IiLCJleHAiOjE4OTM0NTYwMDB9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

const DEMO_AIRLOCK_LOG =
  'OPENAI_API_KEY=sk-proj-9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d\nDATABASE_URL=postgres://admin:S3cr3tPass!@10.24.88.19:5432/prod\nCustomer: alice@acme.io (+86 138-0013-8000)'

/**
 * Compact, zero-overhead interactive showcase banner for Omni Paste / Drop & Instant Compute.
 * Dispatches lightweight custom events to `OmniGlobalBootstrap` so `contentSniffer` stays lazy-loaded.
 */
export function OmniEntryBanner() {
  const copy = useLocalizedCopy(OMNI_BANNER_COPY)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const demoChips = [
    { label: copy.sampleAirlockLabel, value: DEMO_AIRLOCK_LOG },
    { label: copy.sampleJwtLabel, value: DEMO_JWT },
    { label: copy.sampleTimeLabel, value: '1734532800' },
    { label: copy.sampleColorLabel, value: '#FF6B35', swatch: '#FF6B35' },
    { label: copy.sampleCronLabel, value: '*/15 9-18 * * 1-5' },
    { label: copy.sampleMathLabel, value: '1920 * 1080' },
  ]

  return (
    <section className="pt-panel p-4 sm:px-5 sm:py-4">
      <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
        {/* Left: Feature Headline & Description */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-accent-ink)] uppercase"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Zap className="h-3 w-3" />
              {copy.badge}
            </span>
            <h2 className="pt-display text-base font-bold text-[var(--pt-ink)] sm:text-lg">
              {copy.headline}
            </h2>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.description}
          </p>
        </div>

        {/* Right: 1-Click Live Demo Chips + File Picker */}
        <div className="flex flex-wrap items-center gap-1.5 xl:justify-end">
          <span className="mr-0.5 pt-mono text-[10px] font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
            {copy.tryLabel}
          </span>
          {demoChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() =>
                dispatchOmniTrigger({ kind: 'paste-text', text: chip.value })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {chip.swatch && (
                <span
                  className="h-2.5 w-2.5 shrink-0 border border-black/15"
                  style={{
                    backgroundColor: chip.swatch,
                    borderRadius: 'var(--pt-radius-pill)',
                  }}
                  aria-hidden="true"
                />
              )}
              <span>{chip.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-surface)] px-2.5 py-1 pt-mono text-[11px] font-semibold text-[var(--pt-accent)] transition-colors hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)]"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Upload className="h-3 w-3" />
            <span>{copy.pickFiles}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              if (files.length > 0) {
                dispatchOmniTrigger({ kind: 'paste-files', files })
              }
              e.target.value = ''
            }}
          />
        </div>
      </div>
    </section>
  )
}
