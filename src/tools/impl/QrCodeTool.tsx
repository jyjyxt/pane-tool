import { Download } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const QR_PRESETS = [
  { id: 'ukiyoe', fg: '#1D354F', bg: '#F2EAD8' },
  { id: 'vermilion', fg: '#A83A26', bg: '#ECE2CF' },
  { id: 'doujin', fg: '#232321', bg: '#E4DFD4' },
  { id: 'classic', fg: '#000000', bg: '#FFFFFF' },
] as const

type QrPresetId = (typeof QR_PRESETS)[number]['id']

const QR_COPY: Record<
  LocaleId,
  {
    failedToGenerate: string
    payloadEyebrow: string
    settingsTitle: string
    contentLabel: string
    contentPlaceholder: string
    errorCorrectionLabel: string
    levelLow: string
    levelMedium: string
    levelQuartile: string
    levelHigh: string
    inkColorLabel: string
    paperColorLabel: string
    presets: Record<QrPresetId, string>
    outputEyebrow: string
    previewTitle: string
    copySvg: string
    save: string
    emptyPrompt: string
  }
> = {
  en: {
    failedToGenerate: 'Failed to generate QR code',
    payloadEyebrow: 'Payload',
    settingsTitle: 'QR Code Settings',
    contentLabel: 'Text, URL, or Wi-Fi String',
    contentPlaceholder: 'Enter URL or text…',
    errorCorrectionLabel: 'Error Correction',
    levelLow: 'Low (7%)',
    levelMedium: 'Medium (15%)',
    levelQuartile: 'Quartile (25%)',
    levelHigh: 'High (30%)',
    inkColorLabel: 'Ink Color',
    paperColorLabel: 'Paper Color',
    presets: {
      ukiyoe: 'Ukiyo-e Indigo',
      vermilion: 'Vermilion Stamp',
      doujin: 'Doujin Ink',
      classic: 'Classic B&W',
    },
    outputEyebrow: 'Vector Output',
    previewTitle: 'Preview',
    copySvg: 'SVG',
    save: 'Save',
    emptyPrompt: 'Enter content to render QR',
  },
  'zh-CN': {
    failedToGenerate: '生成二维码失败',
    payloadEyebrow: '内容数据',
    settingsTitle: '二维码设置',
    contentLabel: '文本、URL 或 Wi-Fi 配置字符串',
    contentPlaceholder: '输入 URL 或文本…',
    errorCorrectionLabel: '容错级别',
    levelLow: '低 (7%)',
    levelMedium: '中 (15%)',
    levelQuartile: '较高 (25%)',
    levelHigh: '高 (30%)',
    inkColorLabel: '墨色（前景）',
    paperColorLabel: '纸色（背景）',
    presets: {
      ukiyoe: '浮世绘靛蓝',
      vermilion: '朱印红',
      doujin: '同人墨色',
      classic: '经典黑白',
    },
    outputEyebrow: '矢量输出',
    previewTitle: '预览',
    copySvg: 'SVG',
    save: '保存',
    emptyPrompt: '输入内容以生成二维码',
  },
  ja: {
    failedToGenerate: 'QR コードの生成に失敗しました',
    payloadEyebrow: 'データ内容',
    settingsTitle: 'QR コード設定',
    contentLabel: 'テキスト・URL・Wi-Fi 文字列',
    contentPlaceholder: 'URL またはテキストを入力…',
    errorCorrectionLabel: '誤り訂正レベル',
    levelLow: '低 (7%)',
    levelMedium: '中 (15%)',
    levelQuartile: '高 (25%)',
    levelHigh: '最高 (30%)',
    inkColorLabel: '墨色（前景）',
    paperColorLabel: '紙色（背景）',
    presets: {
      ukiyoe: '浮世絵・藍',
      vermilion: '朱印',
      doujin: '同人インク',
      classic: 'クラシック白黒',
    },
    outputEyebrow: 'ベクター出力',
    previewTitle: 'プレビュー',
    copySvg: 'SVG',
    save: '保存',
    emptyPrompt: '内容を入力すると QR コードを表示します',
  },
}

export function QrCodeTool() {
  const copy = useLocalizedCopy(QR_COPY)
  const [content, setContent] = useState('https://panetool.com')
  const [fg, setFg] = useState('#1D354F')
  const [bg, setBg] = useState('#F2EAD8')
  const [level, setLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M')
  const [svgMarkup, setSvgMarkup] = useState('')
  const [error, setError] = useState<{ detail?: string } | null>(null)

  useEffect(() => {
    let active = true
    const build = async () => {
      if (!content.trim()) {
        if (active) {
          setSvgMarkup('')
          setError(null)
        }
        return
      }
      try {
        const svg = await QRCode.toString(content, {
          type: 'svg',
          errorCorrectionLevel: level,
          margin: 2,
          color: { dark: fg, light: bg },
        })
        if (active) {
          setSvgMarkup(svg)
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError({ detail: err instanceof Error ? err.message : undefined })
          setSvgMarkup('')
        }
      }
    }
    build()
    return () => {
      active = false
    }
  }, [content, fg, bg, level])

  const downloadSvg = () => {
    if (!svgMarkup) return
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-qrcode.svg'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <ToolPanel eyebrow={copy.payloadEyebrow} title={copy.settingsTitle}>
        <div className="space-y-4">
          <ToolField label={copy.contentLabel}>
            <ToolTextarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={copy.contentPlaceholder}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ToolField label={copy.errorCorrectionLabel}>
              <ToolSelect
                value={level}
                onChange={(e) => setLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')}
              >
                <option value="L">{copy.levelLow}</option>
                <option value="M">{copy.levelMedium}</option>
                <option value="Q">{copy.levelQuartile}</option>
                <option value="H">{copy.levelHigh}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.inkColorLabel}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={fg}
                  onChange={(e) => setFg(e.target.value)}
                  className="h-9 w-11 cursor-pointer border border-[var(--pt-border)]"
                />
                <ToolInput value={fg} onChange={(e) => setFg(e.target.value)} />
              </div>
            </ToolField>

            <ToolField label={copy.paperColorLabel}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                  className="h-9 w-11 cursor-pointer border border-[var(--pt-border)]"
                />
                <ToolInput value={bg} onChange={(e) => setBg(e.target.value)} />
              </div>
            </ToolField>
          </div>

          <div className="flex flex-wrap gap-2">
            {QR_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setFg(p.fg)
                  setBg(p.bg)
                }}
                className="pt-chip px-2.5 py-1"
              >
                {copy.presets[p.id]}
              </button>
            ))}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.previewTitle}
        actions={
          <>
            <CopyButton value={svgMarkup} label={copy.copySvg} />
            <ToolButton
              variant="primary"
              size="sm"
              onClick={downloadSvg}
              disabled={!svgMarkup}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.save}</span>
            </ToolButton>
          </>
        }
      >
        {error ? (
          <p className="pt-mono text-xs text-[var(--pt-danger)]">
            {error.detail || copy.failedToGenerate}
          </p>
        ) : svgMarkup ? (
          <div
            className="mx-auto aspect-square w-full max-w-[260px] overflow-hidden border border-[var(--pt-border)]"
            style={{ backgroundColor: bg }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="flex aspect-square items-center justify-center border border-dashed border-[var(--pt-border)] pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyPrompt}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
