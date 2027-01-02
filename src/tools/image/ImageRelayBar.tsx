import { useNavigate } from '@tanstack/react-router'
import { Archive, ArrowRight, Check, GitBranch, Radio, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useAirPane } from '#/store/AirPaneProvider'
import { useWorkbench } from '#/store/WorkbenchProvider'
import { stageFileRelay } from '#/tools/omni/payloadRelay'

interface RelayTargetDef {
  id: string
  route: 'tool' | 'workflows' | 'airlock' | 'airpane'
  label: Record<LocaleId, string>
}

const IMAGE_RELAY_TARGETS: readonly RelayTargetDef[] = [
  {
    id: 'image-compressor',
    route: 'tool',
    label: { en: 'Compress', 'zh-CN': '压缩', ja: '圧縮' },
  },
  {
    id: 'image-converter',
    route: 'tool',
    label: { en: 'Convert', 'zh-CN': '转格式', ja: '形式変換' },
  },
  {
    id: 'image-resizer',
    route: 'tool',
    label: { en: 'Resize', 'zh-CN': '改尺寸', ja: 'リサイズ' },
  },
  {
    id: 'image-cropper',
    route: 'tool',
    label: { en: 'Crop', 'zh-CN': '裁剪', ja: '切り抜き' },
  },
  {
    id: 'image-watermark',
    route: 'tool',
    label: { en: 'Watermark', 'zh-CN': '加水印', ja: '透かし' },
  },
  {
    id: 'image-bg-remover',
    route: 'tool',
    label: { en: 'AI Cutout', 'zh-CN': 'AI 抠图', ja: '背景切り抜き' },
  },
  {
    id: 'image-metadata',
    route: 'tool',
    label: { en: 'Strip EXIF', 'zh-CN': '去元数据', ja: 'EXIF 削除' },
  },
  {
    id: 'image-filters',
    route: 'tool',
    label: { en: 'Filters', 'zh-CN': '滤镜调色', ja: 'フィルター' },
  },
  {
    id: 'workflows',
    route: 'workflows',
    label: { en: 'Batch Process', 'zh-CN': '图片批处理', ja: '画像一括処理' },
  },
  {
    id: 'airlock',
    route: 'airlock',
    label: { en: 'Privacy Mask', 'zh-CN': '隐私打码', ja: '黒塗り' },
  },
  {
    id: 'airpane',
    route: 'airpane',
    label: { en: 'Send to Phone', 'zh-CN': '推给手机', ja: 'スマホへ転送' },
  },
] as const

const RELAY_BAR_COPY: Record<
  LocaleId,
  {
    label: string
    hint: string
    sending: string
    beamed: string
    beamedToast: (count: number, peer: string) => string
    stashLabel: string
    stashedToast: (count: number) => string
  }
> = {
  en: {
    label: 'Send Output To',
    hint: 'Continue directly without downloading & re-uploading',
    sending: 'Sending…',
    beamed: 'Sent P2P',
    beamedToast: (count, peer) => `Beamed ${count} file(s) directly to ${peer}`,
    stashLabel: 'Stash to Shelf',
    stashedToast: (count) => `Stashed ${count} image(s) on Shelf`,
  },
  'zh-CN': {
    label: '工具接力 · 继续送去',
    hint: '免下载重传，直接把当前结果带进下一个工具',
    sending: '传送中…',
    beamed: '已直传',
    beamedToast: (count, peer) => `已将 ${count} 个文件直传给 ${peer}`,
    stashLabel: '存货架',
    stashedToast: (count) => `已将 ${count} 张图片存入临时货架`,
  },
  ja: {
    label: '次のツールへリレー',
    hint: 'ダウンロード不要で現在の出力をそのまま次のツールへ渡せます',
    sending: '転送中…',
    beamed: '送信済み',
    beamedToast: (count, peer) => `${count} 件のファイルを ${peer} へ直接送信しました`,
    stashLabel: 'シェルフ保管',
    stashedToast: (count) => `${count} 枚の画像をシェルフに保管しました`,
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
  const {
    isConnected: airpaneConnected,
    peerInfo: airpanePeer,
    sendFiles: sendAirpaneFiles,
    showToast: showAirpaneToast,
  } = useAirPane()
  const { addFilesToShelf, showWorkbenchToast } = useWorkbench()
  const [busyTarget, setBusyTarget] = useState<string | null>(null)
  const [beamedOk, setBeamedOk] = useState(false)
  const [stashedOk, setStashedOk] = useState(false)

  const handleStashToShelf = async () => {
    if (disabled || busyTarget) return
    setBusyTarget('__shelf__')
    try {
      const files = await getOutputFiles()
      if (!files || files.length === 0) return
      await addFilesToShelf(files, currentToolId)
      trackToolOutput('stash', currentToolId)
      showWorkbenchToast(copy.stashedToast(files.length))
      setStashedOk(true)
      window.setTimeout(() => setStashedOk(false), 1600)
    } finally {
      setBusyTarget(null)
    }
  }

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
      // If AirPane P2P is already live, beam directly in-place without leaving the current tool!
      if (route === 'airpane' && airpaneConnected) {
        await sendAirpaneFiles(files)
        trackToolOutput('p2p', currentToolId)
        showAirpaneToast(copy.beamedToast(files.length, airpanePeer?.name ?? 'Peer'))
        setBeamedOk(true)
        window.setTimeout(() => setBeamedOk(false), 1800)
        return
      }
      trackToolOutput('relay', currentToolId)
      stageFileRelay({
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
        <span className="pt-mono text-[0.75rem] font-bold tracking-[0.1em] text-[var(--pt-ink)] uppercase">
          {copy.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled || busyTarget !== null}
          onClick={() => void handleStashToShelf()}
          className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink)] transition-all hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          {stashedOk ? (
            <Check className="h-3 w-3 text-[var(--pt-success)]" />
          ) : (
            <Archive className="h-3 w-3 text-[var(--pt-accent)]" />
          )}
          <span>{copy.stashLabel}</span>
        </button>

        {targets.map((target) => {
          const isSending = busyTarget === target.id
          const isWorkflow = target.route === 'workflows'
          const isLiveAirpane = target.route === 'airpane' && airpaneConnected
          return (
            <button
              key={target.id}
              type="button"
              disabled={disabled || busyTarget !== null}
              title={copy.hint}
              onClick={() => void handleRelay(target.id, target.route)}
              className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                isWorkflow
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] hover:opacity-90'
                  : isLiveAirpane
                    ? 'border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:bg-[var(--pt-success)] hover:text-white'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {isWorkflow && <Sparkles className="h-3 w-3" />}
              {isLiveAirpane &&
                (beamedOk ? (
                  <Check className="h-3 w-3 text-[var(--pt-success)]" />
                ) : (
                  <Radio className="h-3 w-3 text-[var(--pt-success)]" />
                ))}
              <span>
                {isSending
                  ? copy.sending
                  : isLiveAirpane && beamedOk
                    ? copy.beamed
                    : target.label[locale]}
              </span>
              <ArrowRight className="h-3 w-3 opacity-75" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
