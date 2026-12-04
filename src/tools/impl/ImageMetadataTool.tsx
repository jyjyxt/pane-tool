import { Download, MapPin, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
} from '#/components/ui/Primitives'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  inspectImageMetadata,
  loadImageFromFile,
  revokeLoadedImage,
  stripJpegMetadataLossless,
} from '#/tools/image/imageUtils'
import type { ImageMetadataReport, LoadedImage } from '#/tools/image/imageUtils'

function gcd(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

export function ImageMetadataTool() {
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [report, setReport] = useState<ImageMetadataReport | null>(null)
  const [dataUri, setDataUri] = useState('')
  const [embedTab, setEmbedTab] = useState<'datauri' | 'html' | 'css'>('datauri')
  const [strippedInfo, setStrippedInfo] = useState<{
    blob: Blob
    method: string
    savedBytes: number
  } | null>(null)
  const [stripping, setStripping] = useState(false)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
    setStrippedInfo(null)
    const meta = await inspectImageMetadata(file, loaded.element)
    setReport(meta)

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setDataUri(reader.result)
    }
    reader.readAsDataURL(file)
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  const handleStripMetadata = async () => {
    if (!source) return
    setStripping(true)
    try {
      const buffer = await source.file.arrayBuffer()
      const losslessJpeg = stripJpegMetadataLossless(buffer)
      if (losslessJpeg) {
        setStrippedInfo({
          blob: losslessJpeg,
          method: 'Lossless JPEG segment strip (zero re-encoding)',
          savedBytes: Math.max(0, source.size - losslessJpeg.size),
        })
      } else {
        // Re-encode via canvas to cleanly strip all metadata chunks
        const canvas = document.createElement('canvas')
        canvas.width = source.width
        canvas.height = source.height
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(source.element, 0, 0)
        const fmt = source.type === 'image/webp' ? 'image/webp' : 'image/png'
        const blob = await canvasToBlob(canvas, fmt, 0.95)
        setStrippedInfo({
          blob,
          method: `Clean ${fmt === 'image/webp' ? 'WebP' : 'PNG'} re-encode (metadata removed)`,
          savedBytes: Math.max(0, source.size - blob.size),
        })
      }
    } finally {
      setStripping(false)
    }
  }

  const downloadClean = () => {
    if (!source || !strippedInfo) return
    const ext =
      strippedInfo.blob.type === 'image/jpeg'
        ? 'jpg'
        : strippedInfo.blob.type === 'image/webp'
          ? 'webp'
          : 'png'
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(strippedInfo.blob, `${base}-clean.${ext}`)
  }

  const aspectStr = useMemo(() => {
    if (!source) return ''
    const g = gcd(source.width, source.height)
    return `${source.width / g}:${source.height / g}`
  }, [source])

  const embedValue = useMemo(() => {
    if (!dataUri || !source) return ''
    if (embedTab === 'html') {
      return `<img src="${dataUri}" width="${source.width}" height="${source.height}" alt="${source.name}" />`
    }
    if (embedTab === 'css') {
      return `background-image: url("${dataUri}");`
    }
    return dataUri
  }, [dataUri, embedTab, source])

  const exifEntries = report ? Object.entries(report.exif) : []
  const pngTextEntries = report ? Object.entries(report.pngText) : []

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(source)}
        currentImage={source}
        title="Drop an image to inspect EXIF, GPS, chunks, or strip metadata"
        subtitle="Reads JPEG EXIF/GPS & PNG/WebP headers locally — also generates Base64 Data URIs"
        onClear={() => {
          setSource((prev) => {
            revokeLoadedImage(prev)
            return null
          })
          setReport(null)
          setDataUri('')
          setStrippedInfo(null)
        }}
      />

      {source && report && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Dimensions"
              value={`${source.width} × ${source.height}`}
              sub={`Aspect ${aspectStr} · ${((source.width * source.height) / 1_000_000).toFixed(2)} MP`}
            />
            <StatTile
              label="File Size"
              value={formatBytes(source.size)}
              sub={report.format}
            />
            <StatTile
              label="Transparency"
              value={report.hasAlpha ? 'Has Alpha' : 'Opaque'}
              sub={source.type || 'unknown'}
            />
            <StatTile
              label="Privacy Status"
              value={report.hasGps ? 'GPS Found' : report.hasExif ? 'EXIF Found' : 'Clean'}
              sub={`${exifEntries.length + pngTextEntries.length} metadata fields`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolPanel
              eyebrow="Privacy Scrub"
              title="EXIF & Metadata Stripper"
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleStripMetadata}
                  disabled={stripping}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{stripping ? 'Cleaning…' : 'Strip All Metadata'}</span>
                </ToolButton>
              }
            >
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  Removes hidden camera EXIF tags, GPS coordinates, software tags, and text
                  comments. For JPEG files, PaneTool strips APP1–APP13 &amp; COM segments
                  losslessly without re-compressing pixels.
                </p>

                {report.gps && (
                  <div className="flex items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 text-[var(--pt-danger)]">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="pt-mono font-bold">
                        GPS: {report.gps.lat.toFixed(6)}, {report.gps.lng.toFixed(6)}
                      </span>
                    </div>
                    <ToolBadge tone="danger">Location Exposed</ToolBadge>
                  </div>
                )}

                {strippedInfo && (
                  <div className="pt-row-card space-y-2.5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ToolBadge tone="success">Metadata Stripped</ToolBadge>
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {formatBytes(source.size)} → {formatBytes(strippedInfo.blob.size)}
                        {strippedInfo.savedBytes > 0
                          ? ` (-${formatBytes(strippedInfo.savedBytes)})`
                          : ''}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--pt-ink-muted)]">
                      {strippedInfo.method}
                    </div>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={downloadClean}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Clean Image</span>
                    </ToolButton>
                  </div>
                )}

                <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="pt-label mb-2">Detected Metadata Fields</div>
                  {exifEntries.length === 0 && pngTextEntries.length === 0 ? (
                    <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      No camera EXIF or embedded text metadata found in this file.
                    </div>
                  ) : (
                    <div className="max-h-64 space-y-1.5 overflow-y-auto">
                      {[...exifEntries, ...pngTextEntries].map(([k, v]) => (
                        <div
                          key={k}
                          className="pt-row-card flex items-center justify-between gap-3 px-3 py-1.5 text-xs"
                        >
                          <span className="pt-label shrink-0">{k}</span>
                          <span className="truncate pt-mono font-semibold text-[var(--pt-ink)]">
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {report.segments.length > 0 && (
                  <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="pt-label mb-1.5">Binary Segments / Chunks</div>
                    <div className="flex flex-wrap gap-1.5">
                      {report.segments.slice(0, 20).map((seg, i) => (
                        <span key={`${seg}-${i}`} className="pt-chip px-2 py-0.5 text-[10px]">
                          {seg}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow="Base64 & Embed"
              title="Image → Data URI / Code"
              actions={
                <div className="flex gap-1">
                  {(
                    [
                      ['datauri', 'Data URI'],
                      ['html', '<img>'],
                      ['css', 'CSS'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-active={embedTab === id}
                      onClick={() => setEmbedTab(id)}
                      className="pt-tab cursor-pointer px-2 py-0.5 text-[11px]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                  <span>Base64 payload length</span>
                  <span>{embedValue.length.toLocaleString()} chars</span>
                </div>
                <CodeOutput
                  value={embedValue}
                  className="max-h-[380px] overflow-y-auto"
                />
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
