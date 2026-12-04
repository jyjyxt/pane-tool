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

export function QrCodeTool() {
  const [content, setContent] = useState('https://panetool.dev')
  const [fg, setFg] = useState('#1D354F')
  const [bg, setBg] = useState('#F2EAD8')
  const [level, setLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M')
  const [svgMarkup, setSvgMarkup] = useState('')
  const [error, setError] = useState<string | null>(null)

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
          setError(err instanceof Error ? err.message : 'Failed to generate QR code')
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
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-qrcode.svg'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <ToolPanel eyebrow="Payload" title="QR Code Settings">
        <div className="space-y-4">
          <ToolField label="Text, URL, or Wi-Fi String">
            <ToolTextarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter URL or text…"
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ToolField label="Error Correction">
              <ToolSelect
                value={level}
                onChange={(e) => setLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')}
              >
                <option value="L">Low (7%)</option>
                <option value="M">Medium (15%)</option>
                <option value="Q">Quartile (25%)</option>
                <option value="H">High (30%)</option>
              </ToolSelect>
            </ToolField>

            <ToolField label="Ink Color">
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

            <ToolField label="Paper Color">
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
            {[
              { label: 'Ukiyo-e Indigo', fg: '#1D354F', bg: '#F2EAD8' },
              { label: 'Vermilion Stamp', fg: '#A83A26', bg: '#ECE2CF' },
              { label: 'Doujin Ink', fg: '#232321', bg: '#E4DFD4' },
              { label: 'Classic B&W', fg: '#000000', bg: '#FFFFFF' },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setFg(p.fg)
                  setBg(p.bg)
                }}
                className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="Vector Output"
        title="Preview"
        actions={
          <>
            <CopyButton value={svgMarkup} label="SVG" />
            <ToolButton
              variant="primary"
              size="sm"
              onClick={downloadSvg}
              disabled={!svgMarkup}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Save</span>
            </ToolButton>
          </>
        }
      >
        {error ? (
          <p className="pt-mono text-xs text-[var(--pt-danger)]">{error}</p>
        ) : svgMarkup ? (
          <div
            className="mx-auto aspect-square w-full max-w-[260px] overflow-hidden border border-[var(--pt-border)]"
            style={{ backgroundColor: bg }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="flex aspect-square items-center justify-center border border-dashed border-[var(--pt-border)] pt-mono text-xs text-[var(--pt-ink-muted)]">
            Enter content to render QR
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
