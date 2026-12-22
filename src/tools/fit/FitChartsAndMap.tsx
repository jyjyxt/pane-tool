import { useEffect, useMemo, useRef, useState } from 'react'
import { formatDuration } from './fitEngine'
import type { FitRecordPoint, ParsedFitFile } from './fitTypes'

export type RouteColorMetric = 'solid' | 'speed' | 'heartRate' | 'power' | 'altitude'

const COMPARE_COLORS = ['#ef4444', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899']

function latToMercatorY(lat: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat))
  const rad = (clamped * Math.PI) / 180
  return Math.log(Math.tan(Math.PI / 4 + rad / 2))
}

function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom
}

function latToTileY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat))
  const rad = (clamped * Math.PI) / 180
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom
}

function metricHeatColor(ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio))
  // Blue -> Cyan -> Emerald -> Amber -> Red
  const stops: ReadonlyArray<[number, number, number]> = [
    [37, 99, 235],
    [16, 185, 129],
    [245, 158, 11],
    [220, 38, 38],
  ]
  const scaled = t * (stops.length - 1)
  const idx = Math.min(stops.length - 2, Math.floor(scaled))
  const localT = scaled - idx
  const c0 = stops[idx]
  const c1 = stops[idx + 1]
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * localT)
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * localT)
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * localT)
  return `rgb(${r},${g},${b})`
}

function getPointMetricValue(r: FitRecordPoint, metric: RouteColorMetric): number | undefined {
  switch (metric) {
    case 'speed':
      return r.speed !== undefined ? r.speed * 3.6 : undefined
    case 'heartRate':
      return r.heartRate
    case 'power':
      return r.power
    case 'altitude':
      return r.altitude
    default:
      return undefined
  }
}

export function FitRouteMap({
  preTrimRecords,
  trimStartIdx,
  trimEndIdx,
  hoverIdx,
  onHoverIdx,
  colorMetric,
  showOsmTiles,
  compareFiles,
  emptyLabel,
}: {
  preTrimRecords: FitRecordPoint[]
  trimStartIdx: number
  trimEndIdx: number
  hoverIdx: number | null
  onHoverIdx: (idx: number | null) => void
  colorMetric: RouteColorMetric
  showOsmTiles: boolean
  compareFiles?: ParsedFitFile[]
  emptyLabel: string
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tileCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const [tileRenderTick, setTileRenderTick] = useState(0)

  const gpsBounds = useMemo(() => {
    let minLat = Infinity
    let maxLat = -Infinity
    let minLon = Infinity
    let maxLon = -Infinity

    const scan = (recs: FitRecordPoint[]) => {
      for (const r of recs) {
        if (r.lat === undefined || r.lon === undefined) continue
        if (Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001) continue
        if (r.lat < minLat) minLat = r.lat
        if (r.lat > maxLat) maxLat = r.lat
        if (r.lon < minLon) minLon = r.lon
        if (r.lon > maxLon) maxLon = r.lon
      }
    }

    scan(preTrimRecords)
    if (compareFiles) {
      for (const f of compareFiles) scan(f.records)
    }

    if (!Number.isFinite(minLat)) return null

    // Pad small bounding boxes
    const latSpan = Math.max(0.001, maxLat - minLat)
    const lonSpan = Math.max(0.001, maxLon - minLon)
    return {
      minLat: minLat - latSpan * 0.08,
      maxLat: maxLat + latSpan * 0.08,
      minLon: minLon - lonSpan * 0.08,
      maxLon: maxLon + lonSpan * 0.08,
    }
  }, [preTrimRecords, compareFiles])

  const metricRange = useMemo(() => {
    if (colorMetric === 'solid') return { min: 0, max: 1 }
    let min = Infinity
    let max = -Infinity
    for (let i = trimStartIdx; i <= trimEndIdx && i < preTrimRecords.length; i++) {
      const v = getPointMetricValue(preTrimRecords[i], colorMetric)
      if (v !== undefined) {
        if (v < min) min = v
        if (v > max) max = v
      }
    }
    if (!Number.isFinite(min) || max <= min) return { min: 0, max: 1 }
    return { min, max }
  }, [preTrimRecords, trimStartIdx, trimEndIdx, colorMetric])

  // Project GPS -> canvas CSS coordinates
  const projectFn = useMemo(() => {
    if (!gpsBounds) return null
    const minY = latToMercatorY(gpsBounds.minLat)
    const maxY = latToMercatorY(gpsBounds.maxLat)
    const minX = (gpsBounds.minLon * Math.PI) / 180
    const maxX = (gpsBounds.maxLon * Math.PI) / 180
    const spanX = Math.max(1e-6, maxX - minX)
    const spanY = Math.max(1e-6, maxY - minY)

    return (lat: number, lon: number, width: number, height: number) => {
      const pad = 26
      const drawW = width - pad * 2
      const drawH = height - pad * 2
      const scale = Math.min(drawW / spanX, drawH / spanY)
      const offsetX = (width - spanX * scale) / 2
      const offsetY = (height - spanY * scale) / 2
      const mx = (lon * Math.PI) / 180
      const my = latToMercatorY(lat)
      return {
        x: offsetX + (mx - minX) * scale,
        y: offsetY + (maxY - my) * scale,
      }
    }
  }, [gpsBounds])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !gpsBounds || !projectFn) return

    const rect = canvas.getBoundingClientRect()
    const width = Math.max(240, Math.round(rect.width))
    const height = Math.max(220, Math.round(rect.height))
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.scale(dpr, dpr)

    // Background
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, width, height)

    // Subtle offline coordinate grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)'
    ctx.lineWidth = 1
    for (let x = 32; x < width; x += 44) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 32; y < height; y += 44) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Optional OSM tile underlay
    if (showOsmTiles) {
      const lonDiff = Math.max(0.0005, gpsBounds.maxLon - gpsBounds.minLon)
      const idealZoom = Math.floor(Math.log2((360 * (width / 256)) / lonDiff))
      const zoom = Math.max(2, Math.min(16, idealZoom))

      const minTx = Math.floor(lonToTileX(gpsBounds.minLon, zoom)) - 1
      const maxTx = Math.floor(lonToTileX(gpsBounds.maxLon, zoom)) + 1
      const minTy = Math.floor(latToTileY(gpsBounds.maxLat, zoom)) - 1
      const maxTy = Math.floor(latToTileY(gpsBounds.minLat, zoom)) + 1
      const nTiles = 2 ** zoom

      // Compute pixel corners of each tile via projectFn so tracks and tiles align accurately
      for (let tx = minTx; tx <= maxTx; tx++) {
        for (let ty = minTy; ty <= maxTy; ty++) {
          if (ty < 0 || ty >= nTiles) continue
          const wrappedTx = ((tx % nTiles) + nTiles) % nTiles
          const key = `${zoom}/${wrappedTx}/${ty}`
          let img = tileCacheRef.current.get(key)
          if (!img) {
            img = new Image()
            img.crossOrigin = 'anonymous'
            img.onload = () => setTileRenderTick((t) => t + 1)
            img.src = `https://tile.openstreetmap.org/${zoom}/${wrappedTx}/${ty}.png`
            tileCacheRef.current.set(key, img)
          }
          if (img.complete && img.naturalWidth > 0) {
            const lonLeft = (tx / nTiles) * 360 - 180
            const lonRight = ((tx + 1) / nTiles) * 360 - 180
            const latTop =
              (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / nTiles))) * 180) / Math.PI
            const latBottom =
              (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / nTiles))) * 180) / Math.PI
            const pTL = projectFn(latTop, lonLeft, width, height)
            const pBR = projectFn(latBottom, lonRight, width, height)
            ctx.globalAlpha = 0.45
            ctx.drawImage(img, pTL.x, pTL.y, pBR.x - pTL.x + 0.5, pBR.y - pTL.y + 0.5)
            ctx.globalAlpha = 1
          }
        }
      }
    }

    // Draw comparison overlay files if in compare mode
    if (compareFiles && compareFiles.length > 1) {
      compareFiles.forEach((f, fileIdx) => {
        ctx.save()
        ctx.strokeStyle = COMPARE_COLORS[fileIdx % COMPARE_COLORS.length]
        ctx.lineWidth = fileIdx === 0 ? 3 : 2.2
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        let started = false
        for (const r of f.records) {
          if (r.lat === undefined || r.lon === undefined) continue
          if (Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001) continue
          const pt = projectFn(r.lat, r.lon, width, height)
          if (!started) {
            ctx.moveTo(pt.x, pt.y)
            started = true
          } else {
            ctx.lineTo(pt.x, pt.y)
          }
        }
        ctx.stroke()
        ctx.restore()
      })
    } else {
      // Single / edited track: draw trimmed-out segments dashed gray, kept segments vivid
      const step = Math.max(1, Math.floor(preTrimRecords.length / 2200))
      let prevPt: { x: number; y: number } | null = null
      let prevIdx = -1

      for (let i = 0; i < preTrimRecords.length; i += step) {
        const r = preTrimRecords[i]
        if (r.lat === undefined || r.lon === undefined) {
          prevPt = null
          continue
        }
        if (Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001) {
          prevPt = null
          continue
        }
        const pt = projectFn(r.lat, r.lon, width, height)
        if (prevPt && prevIdx >= 0) {
          const inTrim = i >= trimStartIdx && i <= trimEndIdx
          ctx.beginPath()
          ctx.moveTo(prevPt.x, prevPt.y)
          ctx.lineTo(pt.x, pt.y)
          if (!inTrim) {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
            ctx.lineWidth = 2
            ctx.setLineDash([4, 4])
          } else {
            ctx.setLineDash([])
            ctx.lineWidth = 3.2
            ctx.lineCap = 'round'
            if (colorMetric === 'solid') {
              ctx.strokeStyle = '#f97316'
            } else {
              const v = getPointMetricValue(r, colorMetric)
              const ratio =
                v !== undefined
                  ? (v - metricRange.min) / Math.max(1e-6, metricRange.max - metricRange.min)
                  : 0.5
              ctx.strokeStyle = metricHeatColor(ratio)
            }
          }
          ctx.stroke()
        }
        prevPt = pt
        prevIdx = i
      }
      ctx.setLineDash([])

      // Start & Finish markers on kept range
      let startRec: FitRecordPoint | undefined
      let endRec: FitRecordPoint | undefined
      for (let i = trimStartIdx; i <= trimEndIdx && i < preTrimRecords.length; i++) {
        const r = preTrimRecords[i]
        if (r.lat !== undefined && r.lon !== undefined && !(Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001)) {
          if (!startRec) startRec = r
          endRec = r
        }
      }

      if (startRec && startRec.lat !== undefined && startRec.lon !== undefined) {
        const sp = projectFn(startRec.lat, startRec.lon, width, height)
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2)
        ctx.fillStyle = '#10b981'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
      }
      if (endRec && endRec.lat !== undefined && endRec.lon !== undefined) {
        const ep = projectFn(endRec.lat, endRec.lon, width, height)
        ctx.beginPath()
        ctx.arc(ep.x, ep.y, 6, 0, Math.PI * 2)
        ctx.fillStyle = '#ef4444'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
      }
    }

    // Hover marker synced with chart
    if (hoverIdx !== null && preTrimRecords[hoverIdx]) {
      const hr = preTrimRecords[hoverIdx]
      if (hr.lat !== undefined && hr.lon !== undefined && !(Math.abs(hr.lat) < 0.001 && Math.abs(hr.lon) < 0.001)) {
        const hp = projectFn(hr.lat, hr.lon, width, height)
        ctx.beginPath()
        ctx.arc(hp.x, hp.y, 10, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2)
        ctx.fillStyle = '#facc15'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = '#0f172a'
        ctx.stroke()
      }
    }

    ctx.restore()
  }, [
    gpsBounds,
    projectFn,
    preTrimRecords,
    trimStartIdx,
    trimEndIdx,
    hoverIdx,
    colorMetric,
    metricRange,
    showOsmTiles,
    tileRenderTick,
    compareFiles,
  ])

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !projectFn || preTrimRecords.length === 0) return
    const rect = canvas.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const step = Math.max(1, Math.floor(preTrimRecords.length / 800))
    let bestIdx: number | null = null
    let bestDistSq = 28 * 28

    for (let i = 0; i < preTrimRecords.length; i += step) {
      const r = preTrimRecords[i]
      if (r.lat === undefined || r.lon === undefined) continue
      const pt = projectFn(r.lat, r.lon, rect.width, rect.height)
      const dx = pt.x - mx
      const dy = pt.y - my
      const dSq = dx * dx + dy * dy
      if (dSq < bestDistSq) {
        bestDistSq = dSq
        bestIdx = i
      }
    }
    onHoverIdx(bestIdx)
  }

  if (!gpsBounds) {
    return (
      <div className="flex h-[280px] items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-xs text-[var(--pt-ink-muted)]">
        {emptyLabel}
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden border border-[var(--pt-border)] bg-[#0f172a]">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => onHoverIdx(null)}
        className="block h-[290px] w-full cursor-crosshair sm:h-[320px]"
      />
      {colorMetric !== 'solid' && !(compareFiles && compareFiles.length > 1) && (
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 flex items-center gap-2 rounded bg-slate-900/85 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur-xs">
          <span className="pt-mono">{metricRange.min.toFixed(0)}</span>
          <span
            className="h-2 w-20 rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgb(37,99,235), rgb(16,185,129), rgb(245,158,11), rgb(220,38,38))',
            }}
          />
          <span className="pt-mono">{metricRange.max.toFixed(0)}</span>
        </div>
      )}
      {compareFiles && compareFiles.length > 1 && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {compareFiles.map((f, i) => (
            <span
              key={f.id}
              className="inline-flex items-center gap-1.5 rounded bg-slate-900/85 px-2 py-0.5 pt-mono text-[11px] text-slate-100"
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: COMPARE_COLORS[i % COMPARE_COLORS.length] }}
              />
              {f.fileName}
            </span>
          ))}
        </div>
      )}
      {showOsmTiles && (
        <div className="pointer-events-none absolute bottom-1 left-2 text-[10px] text-slate-400">
          © OpenStreetMap
        </div>
      )}
    </div>
  )
}

export interface ChartSeriesVisibility {
  altitude: boolean
  heartRate: boolean
  power: boolean
  speed: boolean
  cadence: boolean
}

export function FitTelemetryChart({
  preTrimRecords,
  trimStartIdx,
  trimEndIdx,
  hoverIdx,
  onHoverIdx,
  visibility,
}: {
  preTrimRecords: FitRecordPoint[]
  trimStartIdx: number
  trimEndIdx: number
  hoverIdx: number | null
  onHoverIdx: (idx: number | null) => void
  visibility: ChartSeriesVisibility
}) {
  const width = 920
  const height = 220
  const padL = 12
  const padR = 12
  const padT = 14
  const padB = 26
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const sampled = useMemo(() => {
    const n = preTrimRecords.length
    if (n === 0) return []
    const maxPts = 420
    const step = Math.max(1, Math.floor(n / maxPts))
    const out: Array<{ origIdx: number; rec: FitRecordPoint }> = []
    for (let i = 0; i < n; i += step) {
      out.push({ origIdx: i, rec: preTrimRecords[i] })
    }
    if (out[out.length - 1]?.origIdx !== n - 1) {
      out.push({ origIdx: n - 1, rec: preTrimRecords[n - 1] })
    }
    return out
  }, [preTrimRecords])

  const seriesPaths = useMemo(() => {
    const n = Math.max(1, preTrimRecords.length - 1)
    const xOf = (idx: number) => padL + (idx / n) * plotW

    const buildPath = (
      getter: (r: FitRecordPoint) => number | undefined,
      asArea = false,
    ): { d: string; min: number; max: number } | null => {
      let min = Infinity
      let max = -Infinity
      for (const s of sampled) {
        const v = getter(s.rec)
        if (v !== undefined) {
          if (v < min) min = v
          if (v > max) max = v
        }
      }
      if (!Number.isFinite(min)) return null
      const span = Math.max(1e-3, max - min)
      let d = ''
      let firstX = 0
      let lastX = 0
      let hasAny = false

      for (const s of sampled) {
        const v = getter(s.rec)
        if (v === undefined) continue
        const x = xOf(s.origIdx)
        const y = padT + plotH - ((v - min) / span) * plotH
        if (!hasAny) {
          d += `M ${x.toFixed(1)} ${y.toFixed(1)}`
          firstX = x
          hasAny = true
        } else {
          d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`
        }
        lastX = x
      }
      if (!hasAny) return null
      if (asArea) {
        const bottom = padT + plotH
        d += ` L ${lastX.toFixed(1)} ${bottom} L ${firstX.toFixed(1)} ${bottom} Z`
      }
      return { d, min, max }
    }

    return {
      altitude: visibility.altitude ? buildPath((r) => r.altitude, true) : null,
      heartRate: visibility.heartRate ? buildPath((r) => r.heartRate) : null,
      power: visibility.power ? buildPath((r) => r.power) : null,
      speed: visibility.speed
        ? buildPath((r) => (r.speed !== undefined ? r.speed * 3.6 : undefined))
        : null,
      cadence: visibility.cadence ? buildPath((r) => r.cadence) : null,
    }
  }, [preTrimRecords.length, sampled, visibility, plotW, plotH])

  if (preTrimRecords.length === 0) return null

  const denom = Math.max(1, preTrimRecords.length - 1)
  const trimLeftX = padL + (trimStartIdx / denom) * plotW
  const trimRightX = padL + (trimEndIdx / denom) * plotW
  const hoverX = hoverIdx !== null ? padL + (hoverIdx / denom) * plotW : null
  const hoverRec = hoverIdx !== null ? preTrimRecords[hoverIdx] : null

  const totalSec = preTrimRecords[preTrimRecords.length - 1]?.elapsedSec ?? 0
  const ticks = [0, 0.25, 0.5, 0.75, 1]

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const relX = ((e.clientX - rect.left) / rect.width) * width
    const ratio = Math.max(0, Math.min(1, (relX - padL) / plotW))
    onHoverIdx(Math.round(ratio * denom))
  }

  return (
    <div className="relative border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[200px] w-full cursor-crosshair select-none sm:h-[225px]"
        onMouseMove={handleMove}
        onMouseLeave={() => onHoverIdx(null)}
      >
        {/* Horizontal guide lines */}
        {[0.25, 0.5, 0.75].map((f) => {
          const y = padT + plotH * f
          return (
            <line
              key={f}
              x1={padL}
              x2={width - padR}
              y1={y}
              y2={y}
              stroke="var(--pt-border)"
              strokeDasharray="3 4"
              strokeWidth={1}
              opacity={0.55}
            />
          )
        })}

        {/* Elevation filled area */}
        {seriesPaths.altitude && (
          <path d={seriesPaths.altitude.d} fill="rgba(100, 116, 139, 0.22)" />
        )}

        {/* Metric lines */}
        {seriesPaths.speed && (
          <path d={seriesPaths.speed.d} fill="none" stroke="#3b82f6" strokeWidth={1.6} />
        )}
        {seriesPaths.cadence && (
          <path d={seriesPaths.cadence.d} fill="none" stroke="#10b981" strokeWidth={1.5} />
        )}
        {seriesPaths.power && (
          <path d={seriesPaths.power.d} fill="none" stroke="#f59e0b" strokeWidth={1.7} />
        )}
        {seriesPaths.heartRate && (
          <path d={seriesPaths.heartRate.d} fill="none" stroke="#ef4444" strokeWidth={1.9} />
        )}

        {/* Shaded trimmed-out regions */}
        {trimStartIdx > 0 && (
          <rect
            x={padL}
            y={padT}
            width={Math.max(0, trimLeftX - padL)}
            height={plotH}
            fill="rgba(15, 23, 42, 0.35)"
          />
        )}
        {trimEndIdx < preTrimRecords.length - 1 && (
          <rect
            x={trimRightX}
            y={padT}
            width={Math.max(0, padL + plotW - trimRightX)}
            height={plotH}
            fill="rgba(15, 23, 42, 0.35)"
          />
        )}

        {/* Trim boundary lines */}
        {trimStartIdx > 0 && (
          <line
            x1={trimLeftX}
            x2={trimLeftX}
            y1={padT}
            y2={padT + plotH}
            stroke="#f97316"
            strokeWidth={2}
          />
        )}
        {trimEndIdx < preTrimRecords.length - 1 && (
          <line
            x1={trimRightX}
            x2={trimRightX}
            y1={padT}
            y2={padT + plotH}
            stroke="#f97316"
            strokeWidth={2}
          />
        )}

        {/* Hover crosshair */}
        {hoverX !== null && (
          <line
            x1={hoverX}
            x2={hoverX}
            y1={padT}
            y2={padT + plotH}
            stroke="var(--pt-ink)"
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
        )}

        {/* Bottom time axis ticks */}
        {ticks.map((t) => {
          const x = padL + t * plotW
          return (
            <text
              key={t}
              x={x}
              y={height - 7}
              textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
              fontSize="10"
              fill="var(--pt-ink-muted)"
              className="pt-mono"
            >
              {formatDuration(totalSec * t)}
            </text>
          )
        })}
      </svg>

      {/* Live hover telemetry strip */}
      {hoverRec && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 pt-mono text-[11px] text-[var(--pt-ink)]">
          <span>t={formatDuration(hoverRec.elapsedSec)}</span>
          {hoverRec.distance !== undefined && (
            <span>{(hoverRec.distance / 1000).toFixed(2)} km</span>
          )}
          {hoverRec.heartRate !== undefined && (
            <span className="text-red-500">HR {Math.round(hoverRec.heartRate)} bpm</span>
          )}
          {hoverRec.power !== undefined && (
            <span className="text-amber-600 dark:text-amber-400">PWR {Math.round(hoverRec.power)} W</span>
          )}
          {hoverRec.speed !== undefined && (
            <span className="text-blue-600 dark:text-blue-400">
              {(hoverRec.speed * 3.6).toFixed(1)} km/h
            </span>
          )}
          {hoverRec.cadence !== undefined && (
            <span className="text-emerald-600 dark:text-emerald-400">
              CAD {Math.round(hoverRec.cadence)}
            </span>
          )}
          {hoverRec.altitude !== undefined && (
            <span className="text-[var(--pt-ink-muted)]">ALT {hoverRec.altitude.toFixed(1)} m</span>
          )}
        </div>
      )}
    </div>
  )
}
