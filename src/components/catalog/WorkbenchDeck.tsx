import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Clock,
  FileImage,
  Flame,
  Images,
  QrCode,
  Radio,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAirPane } from '#/store/AirPaneProvider'
import { useToolboxStore } from '#/store/useToolboxStore'
import { catalogRepository } from '#/tools/catalog/repository'
import { ToolIcon } from '#/tools/icons'
import { isNewReleaseTool } from '#/tools/newReleases'
import {
  extractDroppedFiles,
  hasDroppedFiles,
  isTextLikeFile,
} from '#/tools/omni/dropFiles'
import { relayDropToTool } from '#/tools/omni/dropToTool'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'
import type { ToolSummary } from '#/tools/types'

const WORKBENCH_DECK_COPY: Record<
  LocaleId,
  {
    sectionEyebrow: string
    dropHintBadge: string
    workflows: {
      badge: string
      title: string
      desc: string
      cta: string
      dropCue: string
    }
    airpane: {
      badge: string
      liveBadge: string
      title: string
      desc: string
      cta: string
      dropCue: string
    }
    imageConverter: {
      badge: string
      title: string
      desc: string
      cta: string
      dropCue: string
    }
    drop: {
      badge: string
      title: string
      desc: string
      cta: string
      dropCue: string
    }
    qrCode: {
      badge: string
      title: string
      desc: string
      cta: string
      dropCue: string
    }
    recentLabel: string
    recentDropHint: string
    dropToLaunch: string
  }
> = {
  en: {
    sectionEyebrow: 'Signature Workflows · Drop Files Directly on Any Card',
    dropHintBadge: 'DROP READY',
    workflows: {
      badge: 'BATCH · MULTI-STEP',
      title: 'Batch Image Processor',
      desc: 'Resize, crop, filter, watermark, strip EXIF & compress a whole batch of photos in one pass.',
      cta: 'Batch Process',
      dropCue: 'Drop images to batch process',
    },
    airpane: {
      badge: 'P2P · RADAR & QR',
      liveBadge: 'LIVE · PAIRED',
      title: 'AirPane P2P',
      desc: 'Zero-QR same-Wi-Fi radar & cross-network P2P beam for files, folders, clipboard, live phone signature & wireless barcode scanner.',
      cta: 'Open Bridge',
      dropCue: 'Drop files or folders to beam P2P',
    },
    imageConverter: {
      badge: 'IMG · CONVERTER',
      title: 'Image Format Converter',
      desc: 'Batch convert images, SVGs & HEIC between WebP, PNG, JPG, AVIF, GIF, BMP & ICO locally — with 4-way PK compare, clipboard blitz & ZIP.',
      cta: 'Open Converter',
      dropCue: 'Drop images or folders to convert',
    },
    drop: {
      badge: 'BURN · 5MB',
      title: 'GhostDrop',
      desc: 'Keep passwords, ID photos & files out of Slack, Discord, Teams & WeChat — auto EXIF strip, watermark & instant burn.',
      cta: 'Send Trace-Free',
      dropCue: 'Drop photos or files to send',
    },
    qrCode: {
      badge: 'ART · QR STUDIO',
      title: 'QR & Picture Studio',
      desc: 'Create artistic QR codes with photo fusion, center logos, custom dot styles, live scan checks & HD PNG/SVG export.',
      cta: 'Open QR Studio',
      dropCue: 'Drop photo or text to make QR',
    },
    recentLabel: 'Jump Back In',
    recentDropHint: 'Drop a file onto any tool to open preloaded',
    dropToLaunch: 'Drop here',
  },
  'zh-CN': {
    sectionEyebrow: '高阶工作流 · 直接把文件拖到卡片上就能开跑',
    dropHintBadge: '支持拖放直达',
    workflows: {
      badge: '批量 · 一键修图',
      title: '图片批处理',
      desc: '一次把多张图片统一改尺寸、裁切、调色、加水印、去 EXIF 并压缩导出，支持整文件夹与预设。',
      cta: '开始批处理',
      dropCue: '松手直接批量处理图片',
    },
    airpane: {
      badge: 'P2P · 免扫码直传',
      liveBadge: '已连接 · 在线',
      title: '双屏虫洞 P2P',
      desc: '同 Wi-Fi 自动发现附近设备、拖文件到头像即传、整文件夹流式落盘，还能把手机变成签名板与无线扫码枪。',
      cta: '打开双屏虫洞',
      dropCue: '松手立即跨设备传输',
    },
    imageConverter: {
      badge: 'IMG · 格式转换',
      title: '图片格式批量转换',
      desc: '纯本地批量互转 WebP、PNG、JPG、AVIF、GIF、BMP、多尺寸 ICO、SVG 与 HEIC，支持 4 格式 PK 对比、剪贴板闪电中转与 ZIP 导出。',
      cta: '打开格式转换',
      dropCue: '松手导入图片或文件夹批量转换',
    },
    drop: {
      badge: '即焚 · 5MB',
      title: '无痕闪传',
      desc: '不想留在微信、飞书、Slack、Discord 聊天记录？密码、证件照与文件发前本地加密，去定位可加水印，看完即焚。',
      cta: '发无痕件',
      dropCue: '松手无痕加密发送',
    },
    qrCode: {
      badge: 'ART · 艺术二维码',
      title: '艺术二维码工作室',
      desc: '纯本地制作图片融合与带 Logo 的高颜值二维码，支持半色调融图、多种码点样式、实时扫码校验与高清 PNG/SVG 导出。',
      cta: '打开二维码工作室',
      dropCue: '松手导入图片或文本生成二维码',
    },
    recentLabel: '最近在用',
    recentDropHint: '把文件拖到任意工具上松手即开',
    dropToLaunch: '松手打开',
  },
  ja: {
    sectionEyebrow: 'ワークフロー · カードへ直接ドロップして即実行',
    dropHintBadge: 'ドロップ対応',
    workflows: {
      badge: '一括 · まとめ編集',
      title: '画像一括処理',
      desc: 'リサイズ・切り抜き・色調補正・透かし・EXIF削除・圧縮を複数画像へ一括適用します。',
      cta: '一括処理を開く',
      dropCue: 'ドロップして画像を一括処理',
    },
    airpane: {
      badge: 'P2P · 自動検出転送',
      liveBadge: '接続中 · LIVE',
      title: 'AirPane P2P',
      desc: '同一 Wi-Fi 自動検出＆QR 越境転送。フォルダ丸ごと送信・直接保存に加え、手書き署名パッド＆無線スキャナー対応。',
      cta: 'AirPane を開く',
      dropCue: 'ドロップして別端末へ送信',
    },
    imageConverter: {
      badge: 'IMG · 一括変換',
      title: '画像形式バッチ変換',
      desc: '画像・SVG・HEIC を WebP・PNG・JPG・AVIF・GIF・BMP・ICO へローカル一括変換。4形式比較・クリップボード即時変換・ZIP 保存対応。',
      cta: '画像変換を開く',
      dropCue: '画像やフォルダをドロップして変換',
    },
    drop: {
      badge: '焼却 · 5MB',
      title: 'ゴースト転送',
      desc: 'LINE・Slack・Teams・Discord に残さず写真・パスワード・ファイルを暗号化送信。位置情報削除・透かし・開封即消去。',
      cta: '痕跡ゼロ送信',
      dropCue: 'ドロップして暗号化送信',
    },
    qrCode: {
      badge: 'ART · QR スタジオ',
      title: 'アート QR スタジオ',
      desc: '写真ハーフトーン融合・中央ロゴ・カスタムドット・実スキャン検証に対応した高精細 PNG/SVG QR コードを作成。',
      cta: 'QR スタジオを開く',
      dropCue: '写真やテキストをドロップして QR 作成',
    },
    recentLabel: '最近使ったツール',
    recentDropHint: 'ファイルをツールにドロップして即起動',
    dropToLaunch: 'ドロップ',
  },
}

type SuperCardId = 'workflows' | 'airpane' | 'image-converter' | 'drop' | 'qr-code'

type SuperCardBase = {
  id: SuperCardId
  icon: typeof Images
  badge: string
  live?: boolean
  title: string
  desc: string
  cta: string
  dropCue: string
}

type SuperCard =
  | (SuperCardBase & {
      kind: 'module'
      id: 'workflows' | 'airpane' | 'drop'
      to: '/workflows' | '/airpane' | '/drop'
    })
  | (SuperCardBase & {
      kind: 'tool'
      id: 'image-converter' | 'qr-code'
      toolId: 'image-converter' | 'qr-code'
      category: 'images' | 'generators'
    })

export function WorkbenchDeck({
  fallbackTools,
}: {
  fallbackTools: readonly ToolSummary[]
}) {
  const navigate = useNavigate()
  const { locale, getToolCopy } = useI18n()
  const copy = useLocalizedCopy(WORKBENCH_DECK_COPY)
  const { recentIds, isToolVisible, isModuleVisible } = useToolboxStore()
  const { connState: airpaneState } = useAirPane()

  const [hoveredSuper, setHoveredSuper] = useState<SuperCardId | null>(null)
  const [hoveredRecentId, setHoveredRecentId] = useState<string | null>(null)
  const [recentTools, setRecentTools] = useState<ToolSummary[]>(() =>
    fallbackTools.filter((t) => isToolVisible(t.id, t.category)).slice(0, 6),
  )

  const targetRecentIds = useMemo(
    () => recentIds.filter((id) => isToolVisible(id)).slice(0, 6),
    [recentIds, isToolVisible],
  )
  const recentKey = targetRecentIds.join(',')

  useEffect(() => {
    let cancelled = false
    if (targetRecentIds.length === 0) {
      const visibleFallbacks = fallbackTools
        .filter((t) => isToolVisible(t.id, t.category))
        .slice(0, 6)
      setRecentTools(visibleFallbacks)
      if (
        locale !== 'en' &&
        visibleFallbacks.some((t) => !t.i18n?.[locale])
      ) {
        void catalogRepository
          .getOverview()
          .then((ov) => {
            if (!cancelled) {
              setRecentTools(
                ov.featuredTools
                  .filter((t) => isToolVisible(t.id, t.category))
                  .slice(0, 6),
              )
            }
          })
          .catch(() => {
            // keep English fallback on error
          })
      }
      return () => {
        cancelled = true
      }
    }
    void catalogRepository
      .listTools({
        ids: targetRecentIds,
        page: 1,
        pageSize: 6,
      })
      .then((res) => {
        if (cancelled) return
        if (res.items.length > 0) {
          setRecentTools(res.items)
        } else {
          setRecentTools(
            fallbackTools.filter((t) => isToolVisible(t.id, t.category)).slice(0, 6),
          )
        }
      })
      .catch(() => {
        // keep current fallback tools on transient error
      })
    return () => {
      cancelled = true
    }
  }, [recentKey, fallbackTools, isToolVisible, locale])

  const handleSuperDrop = async (
    cardId: SuperCardId,
    e: React.DragEvent<HTMLAnchorElement>,
  ) => {
    if (!hasDroppedFiles(e.dataTransfer)) return
    // Do not stopPropagation so OmniDropOverlay resets its dock state cleanly
    e.preventDefault()
    setHoveredSuper(null)
    const files = await extractDroppedFiles(e.dataTransfer)
    if (files.length === 0) return

    if (
      (cardId === 'drop' || cardId === 'qr-code') &&
      files.length === 1 &&
      isTextLikeFile(files[0])
    ) {
      try {
        const text = await files[0].text()
        if (text) {
          stageTextRelay({ text, targetToolId: cardId, fromLabel: files[0].name })
          if (cardId === 'qr-code') {
            void navigate({ to: '/tools/$toolId', params: { toolId: 'qr-code' } })
          } else {
            void navigate({ to: '/drop' })
          }
          return
        }
      } catch {
        // fall through to file relay
      }
    }

    stageFileRelay({
      files,
      targetToolId: cardId,
      fromToolId: 'home-deck',
    })
    if (cardId === 'workflows') {
      void navigate({ to: '/workflows' })
    } else if (cardId === 'airpane') {
      void navigate({ to: '/airpane' })
    } else if (cardId === 'drop') {
      void navigate({ to: '/drop' })
    } else {
      void navigate({ to: '/tools/$toolId', params: { toolId: cardId } })
    }
  }

  const airpaneLive = airpaneState === 'connected'

  const superCards: SuperCard[] = [
    {
      kind: 'module',
      id: 'airpane',
      to: '/airpane',
      icon: Radio,
      badge: airpaneLive ? copy.airpane.liveBadge : copy.airpane.badge,
      live: airpaneLive,
      title: copy.airpane.title,
      desc: copy.airpane.desc,
      cta: copy.airpane.cta,
      dropCue: copy.airpane.dropCue,
    },
    {
      kind: 'module',
      id: 'drop',
      to: '/drop',
      icon: Flame,
      badge: copy.drop.badge,
      title: copy.drop.title,
      desc: copy.drop.desc,
      cta: copy.drop.cta,
      dropCue: copy.drop.dropCue,
    },
    {
      kind: 'module',
      id: 'workflows',
      to: '/workflows',
      icon: Images,
      badge: copy.workflows.badge,
      title: copy.workflows.title,
      desc: copy.workflows.desc,
      cta: copy.workflows.cta,
      dropCue: copy.workflows.dropCue,
    },
    {
      kind: 'tool',
      id: 'image-converter',
      toolId: 'image-converter',
      category: 'images',
      icon: FileImage,
      badge: copy.imageConverter.badge,
      title: copy.imageConverter.title,
      desc: copy.imageConverter.desc,
      cta: copy.imageConverter.cta,
      dropCue: copy.imageConverter.dropCue,
    },
    {
      kind: 'tool',
      id: 'qr-code',
      toolId: 'qr-code',
      category: 'generators',
      icon: QrCode,
      badge: copy.qrCode.badge,
      title: copy.qrCode.title,
      desc: copy.qrCode.desc,
      cta: copy.qrCode.cta,
      dropCue: copy.qrCode.dropCue,
    },
  ]

  const visibleSuperCards = superCards.filter((card) =>
    card.kind === 'module'
      ? isModuleVisible(card.id)
      : isToolVisible(card.toolId, card.category),
  )

  if (visibleSuperCards.length === 0 && recentTools.length === 0) {
    return null
  }

  const superGridCols =
    visibleSuperCards.length === 1
      ? 'grid-cols-1'
      : visibleSuperCards.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : visibleSuperCards.length === 3
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          : visibleSuperCards.length === 4
            ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'

  return (
    <section className="space-y-3.5">
      {visibleSuperCards.length > 0 && (
        <>
          {/* Section Eyebrow */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pt-mono text-xs font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
              {copy.sectionEyebrow}
            </span>
            <span
              className="hidden items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase sm:inline-flex"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-3 w-3 text-[var(--pt-accent)]" />
              {copy.dropHintBadge}
            </span>
          </div>

          {/* Signature Workflow Cards (Drop-Enabled) */}
          <div className={`grid gap-3.5 ${superGridCols}`}>
            {visibleSuperCards.map((card) => {
          const Icon = card.icon
          const isOver = hoveredSuper === card.id
          return (
            <Link
              key={card.id}
              {...(card.kind === 'tool'
                ? { to: '/tools/$toolId' as const, params: { toolId: card.toolId } }
                : { to: card.to })}
              data-pt-dropzone={`super-${card.id}`}
              onDragOver={(e) => {
                if (!hasDroppedFiles(e.dataTransfer)) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'copy'
                if (hoveredSuper !== card.id) setHoveredSuper(card.id)
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                setHoveredSuper((prev) => (prev === card.id ? null : prev))
              }}
              onDrop={(e) => void handleSuperDrop(card.id, e)}
              className={`pt-tool-card group relative flex flex-col justify-between overflow-hidden p-3.5 transition-all sm:p-4 ${
                isOver
                  ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]'
                  : ''
              }`}
            >
              {/* Drag-over highlight overlay */}
              {isOver && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--pt-surface-elevated)]/92 backdrop-blur-[1px]">
                  <div
                    className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)] px-3.5 py-2 pt-mono text-xs font-bold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <Upload className="h-4 w-4" />
                    <span>{card.dropCue}</span>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 border px-2 py-0.5 pt-mono text-[0.75rem] font-bold tracking-[0.12em] uppercase ${
                      card.live
                        ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {card.live && (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pt-success)]" />
                    )}
                    {card.badge}
                  </span>

                  <div className="pt-icon-box flex h-9 w-9 shrink-0 items-center justify-center transition-colors group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                    <Icon className="h-4 w-4 stroke-[1.75]" />
                  </div>
                </div>

                <h2 className="pt-display mt-3 text-lg font-bold leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)]">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {card.desc}
                </p>
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-[0.75rem] font-semibold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase group-hover:text-[var(--pt-accent)]">
                <span>{card.cta}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          )
        })}
          </div>
        </>
      )}

      {/* Quick Resume Rail (Recently Used / Drop-to-Open Tools) */}
      {recentTools.length > 0 && (
        <div className="pt-panel flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex shrink-0 items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span className="pt-mono text-xs font-bold tracking-[0.12em] text-[var(--pt-ink)] uppercase">
              {copy.recentLabel}
            </span>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            {recentTools.map((tool) => {
              const toolCopy = getToolCopy(tool)
              const isOver = hoveredRecentId === tool.id
              return (
                <Link
                  key={tool.id}
                  to="/tools/$toolId"
                  params={{ toolId: tool.id }}
                  data-pt-dropzone={`recent-${tool.id}`}
                  onDragOver={(e) => {
                    if (!hasDroppedFiles(e.dataTransfer)) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'copy'
                    if (hoveredRecentId !== tool.id) setHoveredRecentId(tool.id)
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                    setHoveredRecentId((prev) => (prev === tool.id ? null : prev))
                  }}
                  onDrop={(e) => {
                    if (!hasDroppedFiles(e.dataTransfer)) return
                    e.preventDefault()
                    setHoveredRecentId(null)
                    void relayDropToTool({
                      dataTransfer: e.dataTransfer,
                      toolId: tool.id,
                      category: tool.category,
                      navigate,
                    })
                  }}
                  className={`group inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-all ${
                    isOver
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] ring-2 ring-[var(--pt-accent)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <ToolIcon name={tool.iconName} className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-semibold">
                    {isOver ? copy.dropToLaunch : (toolCopy?.shortName ?? tool.shortName)}
                  </span>
                  {isNewReleaseTool(tool.id) && !isOver && (
                    <span
                      className="inline-flex items-center bg-[var(--pt-accent)] px-1.5 py-0.25 pt-mono text-[0.625rem] font-extrabold tracking-[0.12em] text-[var(--pt-accent-ink)] uppercase"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      NEW
                    </span>
                  )}
                  <span
                    className={`pt-mono text-[0.75rem] ${
                      isOver ? 'opacity-85' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {tool.code}
                  </span>
                </Link>
              )
            })}
          </div>

          <span className="hidden shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] 2xl:inline">
            {copy.recentDropHint}
          </span>
        </div>
      )}
    </section>
  )
}
