import { Camera, Download, Sparkles, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { canvasToBlob, downloadBlob } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

type FrameStyle = 'leica-bar' | 'polaroid' | 'museum-mat' | 'film-35mm' | 'frosted-blur'
type ExportFormat = 'image/jpeg' | 'image/png'

interface ExifInfo {
  make: string
  model: string
  lens: string
  focalLength: string
  aperture: string
  shutter: string
  iso: string
  dateText: string
  caption: string
}

const DEFAULT_EXIF: ExifInfo = {
  make: 'LEICA CAMERA AG',
  model: 'LEICA Q3',
  lens: 'SUMMILUX 1:1.7/28 ASPH.',
  focalLength: '28mm',
  aperture: 'f/2.0',
  shutter: '1/500s',
  iso: 'ISO 100',
  dateText: '2026.12.12',
  caption: 'Morning light across the harbor',
}

// Lightweight zero-dependency JPEG EXIF reader (APP1/TIFF IFD0 + ExifIFD)
function parseJpegExif(buffer: ArrayBuffer): Partial<ExifInfo> {
  const view = new DataView(buffer)
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return {}

  let offset = 2
  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break
    const marker = view.getUint8(offset + 1)
    if (marker === 0xda || marker === 0xd9) break
    const size = view.getUint16(offset + 2, false)
    if (size < 2 || offset + 2 + size > view.byteLength) break

    if (marker === 0xe1) {
      // Check "Exif\0\0"
      const headerStart = offset + 4
      if (
        headerStart + 6 <= view.byteLength &&
        view.getUint32(headerStart, false) === 0x45786966 &&
        view.getUint16(headerStart + 4, false) === 0x0000
      ) {
        const tiffStart = headerStart + 6
        if (tiffStart + 8 > view.byteLength) return {}
        const le = view.getUint16(tiffStart, false) === 0x4949
        if (!le && view.getUint16(tiffStart, false) !== 0x4d4d) return {}
        const firstIfdOffset = view.getUint32(tiffStart + 4, le)

        const readAscii = (valOffset: number, count: number): string => {
          const start = count <= 4 ? valOffset : tiffStart + view.getUint32(valOffset, le)
          if (start < 0 || start + count > view.byteLength) return ''
          let s = ''
          for (let i = 0; i < count; i++) {
            const c = view.getUint8(start + i)
            if (c === 0) break
            s += String.fromCharCode(c)
          }
          return s.trim()
        }

        const readRational = (valOffset: number): number | null => {
          const start = tiffStart + view.getUint32(valOffset, le)
          if (start < 0 || start + 8 > view.byteLength) return null
          const num = view.getUint32(start, le)
          const den = view.getUint32(start + 4, le)
          if (!den) return null
          return num / den
        }

        const result: Partial<ExifInfo> = {}
        let exifIfdPtr = 0

        const scanIfd = (ifdRelOffset: number, isExifSub: boolean) => {
          const dirStart = tiffStart + ifdRelOffset
          if (dirStart < tiffStart || dirStart + 2 > view.byteLength) return
          const entries = view.getUint16(dirStart, le)
          for (let i = 0; i < entries; i++) {
            const entryOff = dirStart + 2 + i * 12
            if (entryOff + 12 > view.byteLength) break
            const tag = view.getUint16(entryOff, le)
            const type = view.getUint16(entryOff + 2, le)
            const count = view.getUint32(entryOff + 4, le)
            const valField = entryOff + 8

            if (!isExifSub) {
              if (tag === 0x010f && type === 2) result.make = readAscii(valField, count)
              else if (tag === 0x0110 && type === 2) result.model = readAscii(valField, count)
              else if (tag === 0x0132 && type === 2) {
                const raw = readAscii(valField, count)
                if (raw) result.dateText = raw.slice(0, 10).replace(/:/g, '.')
              } else if (tag === 0x8769) {
                exifIfdPtr = view.getUint32(valField, le)
              }
            } else {
              if (tag === 0x829a && type === 5) {
                const exp = readRational(valField)
                if (exp && exp > 0) {
                  result.shutter = exp >= 1 ? `${Number(exp.toFixed(1))}s` : `1/${Math.round(1 / exp)}s`
                }
              } else if (tag === 0x829d && type === 5) {
                const fnum = readRational(valField)
                if (fnum && fnum > 0) result.aperture = `f/${Number(fnum.toFixed(1))}`
              } else if (tag === 0x8827 && type === 3) {
                const iso = view.getUint16(valField, le)
                if (iso > 0) result.iso = `ISO ${iso}`
              } else if (tag === 0x920a && type === 5) {
                const fl = readRational(valField)
                if (fl && fl > 0) result.focalLength = `${Math.round(fl)}mm`
              } else if (tag === 0x9003 && type === 2) {
                const raw = readAscii(valField, count)
                if (raw) result.dateText = raw.slice(0, 10).replace(/:/g, '.')
              } else if (tag === 0xa434 && type === 2) {
                const lens = readAscii(valField, count)
                if (lens) result.lens = lens
              }
            }
          }
        }

        scanIfd(firstIfdOffset, false)
        if (exifIfdPtr > 0) scanIfd(exifIfdPtr, true)
        return result
      }
    }
    offset += 2 + size
  }
  return {}
}

const DEMO_PHOTO_URL = '/demo/tools/exif-frame-harbor.webp'

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image()
    el.decoding = 'async'
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('decode'))
    el.src = src
  })
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    replacePhoto: string
    clearPhoto: string
    exifDetected: string
    exifNotFound: string
    styleTitle: string
    styles: Record<FrameStyle, string>
    darkTheme: string
    showDate: string
    showShadow: string
    borderScale: string
    exifTitle: string
    cameraModel: string
    lensLabel: string
    focal: string
    aperture: string
    shutter: string
    iso: string
    dateLabel: string
    captionLabel: string
    previewTitle: string
    exportFormat: string
    downloadBtn: string
    resetDemo: string
    loadError: string
  }
> = {
  en: {
    eyebrow: 'EXIF Watermark Frame',
    replacePhoto: 'Replace Photo',
    clearPhoto: 'Clear',
    exifDetected: 'EXIF metadata detected',
    exifNotFound: 'No EXIF found — editable manually below',
    styleTitle: 'Frame Style & Layout',
    styles: {
      'leica-bar': 'Camera EXIF Bar',
      polaroid: 'Classic Polaroid',
      'museum-mat': 'Gallery Mat',
      'film-35mm': '35mm Film Strip',
      'frosted-blur': 'Frosted Blur',
    },
    darkTheme: 'Dark Frame Mode',
    showDate: 'Show Shoot Date',
    showShadow: 'Inner Photo Shadow',
    borderScale: 'Border Margin',
    exifTitle: 'Camera & Shooting Parameters',
    cameraModel: 'Camera Model',
    lensLabel: 'Lens / Brand Subtitle',
    focal: 'Focal Length',
    aperture: 'Aperture',
    shutter: 'Shutter',
    iso: 'ISO',
    dateLabel: 'Date Stamp',
    captionLabel: 'Caption (Polaroid / Gallery)',
    previewTitle: 'Framed Photo Preview',
    exportFormat: 'Format',
    downloadBtn: 'Download Framed Photo',
    resetDemo: 'Sample Photo',
    loadError: 'Unable to decode this photo.',
  },
  'zh-CN': {
    eyebrow: '相机 EXIF 相框',
    replacePhoto: '更换照片',
    clearPhoto: '清空',
    exifDetected: '已自动读取 EXIF 拍摄参数',
    exifNotFound: '未检测到 EXIF（可在下方手动填写）',
    styleTitle: '相框模板与版式',
    styles: {
      'leica-bar': '徕卡底部参数框',
      polaroid: '经典拍立得',
      'museum-mat': '画廊宽白装裱',
      'film-35mm': '35mm 胶片齿孔',
      'frosted-blur': '毛玻璃弥散悬浮',
    },
    darkTheme: '深色暗黑相框',
    showDate: '显示拍摄日期',
    showShadow: '照片立体投影',
    borderScale: '边框留白比例',
    exifTitle: '相机与拍摄参数（可微调）',
    cameraModel: '相机型号',
    lensLabel: '镜头 / 品牌副标',
    focal: '焦段',
    aperture: '光圈',
    shutter: '快门',
    iso: '感光度 ISO',
    dateLabel: '拍摄日期',
    captionLabel: '底部配文（拍立得 / 画廊模式）',
    previewTitle: '相框实时预览',
    exportFormat: '导出格式',
    downloadBtn: '导出高清成图',
    resetDemo: '示例样图',
    loadError: '无法读取该照片文件。',
  },
  ja: {
    eyebrow: 'カメラ EXIF フレーム',
    replacePhoto: '写真を変更',
    clearPhoto: 'クリア',
    exifDetected: 'EXIF 情報を自動取得しました',
    exifNotFound: 'EXIF なし（下記で手動編集できます）',
    styleTitle: 'フレームデザイン',
    styles: {
      'leica-bar': 'EXIF バー（ライカ風）',
      polaroid: 'ポラロイド',
      'museum-mat': 'ギャラリー額装',
      'film-35mm': '35mm フィルム',
      'frosted-blur': 'すりガラス背景',
    },
    darkTheme: 'ダークフレーム',
    showDate: '撮影日を表示',
    showShadow: 'ドロップシャドウ',
    borderScale: '余白サイズ',
    exifTitle: 'カメラ・撮影パラメータ編集',
    cameraModel: 'カメラ機種名',
    lensLabel: 'レンズ / ブランド表記',
    focal: '焦点距離',
    aperture: '絞り (F値)',
    shutter: 'シャッター',
    iso: 'ISO 感度',
    dateLabel: '撮影日付',
    captionLabel: 'キャプション（ポラロイド / 額装）',
    previewTitle: 'フレームプレビュー',
    exportFormat: '出力形式',
    downloadBtn: '高画質画像を保存',
    resetDemo: 'サンプル写真',
    loadError: '写真を読み込めませんでした。',
  },
}

function supportsCanvasFilter(ctx: CanvasRenderingContext2D): boolean {
  if (!('filter' in ctx) || typeof ctx.filter !== 'string') return false
  const prev = ctx.filter
  try {
    ctx.filter = 'blur(1px)'
    const supported = ctx.filter !== 'none' && ctx.filter.includes('blur')
    ctx.filter = prev
    return supported
  } catch {
    return false
  }
}

function drawFrostedFallbackBackground(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  outW: number,
  outH: number,
) {
  const bw = Math.max(24, Math.min(96, Math.round(outW / 18)))
  const bh = Math.max(24, Math.min(96, Math.round(outH / 18)))
  const off = document.createElement('canvas')
  off.width = bw
  off.height = bh
  const octx = off.getContext('2d')
  if (!octx) {
    ctx.drawImage(source, -40, -40, outW + 80, outH + 80)
    return
  }

  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'
  octx.drawImage(source, 0, 0, bw, bh)

  try {
    const imgData = octx.getImageData(0, 0, bw, bh)
    const data = imgData.data
    const tmp = new Uint8ClampedArray(data.length)
    const radius = 3

    for (let pass = 0; pass < 3; pass++) {
      // Horizontal box blur
      for (let y = 0; y < bh; y++) {
        const rowOff = y * bw
        for (let x = 0; x < bw; x++) {
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          let count = 0
          for (let dx = -radius; dx <= radius; dx++) {
            const xx = Math.min(bw - 1, Math.max(0, x + dx))
            const idx = (rowOff + xx) * 4
            r += data[idx]
            g += data[idx + 1]
            b += data[idx + 2]
            a += data[idx + 3]
            count++
          }
          const outIdx = (rowOff + x) * 4
          tmp[outIdx] = r / count
          tmp[outIdx + 1] = g / count
          tmp[outIdx + 2] = b / count
          tmp[outIdx + 3] = a / count
        }
      }
      // Vertical box blur
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          let count = 0
          for (let dy = -radius; dy <= radius; dy++) {
            const yy = Math.min(bh - 1, Math.max(0, y + dy))
            const idx = (yy * bw + x) * 4
            r += tmp[idx]
            g += tmp[idx + 1]
            b += tmp[idx + 2]
            a += tmp[idx + 3]
            count++
          }
          const outIdx = (y * bw + x) * 4
          data[outIdx] = r / count
          data[outIdx + 1] = g / count
          data[outIdx + 2] = b / count
          data[outIdx + 3] = a / count
        }
      }
    }

    // Approximate saturate(1.25) brightness(0.85)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
      data[i] = Math.max(0, Math.min(255, (luma + (r - luma) * 1.25) * 0.85))
      data[i + 1] = Math.max(0, Math.min(255, (luma + (g - luma) * 1.25) * 0.85))
      data[i + 2] = Math.max(0, Math.min(255, (luma + (b - luma) * 1.25) * 0.85))
    }

    octx.putImageData(imgData, 0, 0)
  } catch {
    // Fallback gracefully to downscale/upscale smoothing alone
  }

  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(off, -40, -40, outW + 80, outH + 80)
  ctx.restore()
}

function renderFramedPhoto(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLCanvasElement,
  style: FrameStyle,
  exif: ExifInfo,
  opts: { dark: boolean; showDate: boolean; showShadow: boolean; borderPct: number; maxDim: number },
) {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height
  if (!srcW || !srcH) return

  const scale = Math.min(1, opts.maxDim / Math.max(srcW, srcH))
  const imgW = Math.round(srcW * scale)
  const imgH = Math.round(srcH * scale)
  const baseUnit = Math.min(imgW, imgH)
  const pad = Math.round(baseUnit * (opts.borderPct / 100))

  const bg = opts.dark ? '#111317' : '#ffffff'
  const fg = opts.dark ? '#f8fafc' : '#111827'
  const muted = opts.dark ? '#94a3b8' : '#64748b'
  const accent = '#dc2626'

  let padL = pad
  let padR = pad
  let padT = pad
  let padB = Math.round(baseUnit * 0.16)

  if (style === 'polaroid') {
    padL = Math.round(baseUnit * 0.065)
    padR = padL
    padT = padL
    padB = Math.round(baseUnit * 0.24)
  } else if (style === 'museum-mat') {
    padL = Math.round(baseUnit * 0.14)
    padR = padL
    padT = Math.round(baseUnit * 0.14)
    padB = Math.round(baseUnit * 0.21)
  } else if (style === 'film-35mm') {
    padL = Math.round(baseUnit * 0.04)
    padR = padL
    padT = Math.round(baseUnit * 0.11)
    padB = Math.round(baseUnit * 0.13)
  } else if (style === 'frosted-blur') {
    padL = Math.round(baseUnit * 0.1)
    padR = padL
    padT = Math.round(baseUnit * 0.1)
    padB = Math.round(baseUnit * 0.19)
  } else {
    padB = Math.max(Math.round(baseUnit * 0.155), 76)
  }

  const outW = imgW + padL + padR
  const outH = imgH + padT + padB
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // 1. Frame background
  if (style === 'frosted-blur') {
    if (supportsCanvasFilter(ctx)) {
      ctx.save()
      ctx.filter = 'blur(36px) saturate(1.25) brightness(0.85)'
      ctx.drawImage(source, -40, -40, outW + 80, outH + 80)
      ctx.restore()
    } else {
      drawFrostedFallbackBackground(ctx, source, outW, outH)
    }
    ctx.fillStyle = opts.dark ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.35)'
    ctx.fillRect(0, 0, outW, outH)
  } else if (style === 'film-35mm') {
    ctx.fillStyle = '#141416'
    ctx.fillRect(0, 0, outW, outH)
    // Sprocket holes top & bottom
    const holeW = Math.max(12, Math.round(baseUnit * 0.032))
    const holeH = Math.max(16, Math.round(padT * 0.48))
    const step = Math.round(holeW * 2.15)
    ctx.fillStyle = '#e5e7eb'
    for (let x = Math.round(step * 0.4); x < outW - holeW; x += step) {
      ctx.beginPath()
      ctx.roundRect(x, Math.round((padT - holeH) / 2), holeW, holeH, 3)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(x, outH - padB + Math.round((padB - holeH) / 2), holeW, holeH, 3)
      ctx.fill()
    }
  } else {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, outW, outH)
  }

  // 2. Draw photo
  ctx.save()
  if (style === 'frosted-blur') {
    const r = Math.round(baseUnit * 0.022)
    // Paint an opaque rounded silhouette with shadow BEFORE clipping so the exterior drop shadow is not clipped away
    ctx.save()
    ctx.shadowColor = opts.showShadow ? 'rgba(0, 0, 0, 0.38)' : 'rgba(0, 0, 0, 0.28)'
    ctx.shadowBlur = Math.round(baseUnit * (opts.showShadow ? 0.055 : 0.045))
    ctx.shadowOffsetY = Math.round(baseUnit * (opts.showShadow ? 0.02 : 0.015))
    ctx.fillStyle = opts.dark ? '#111317' : '#ffffff'
    ctx.beginPath()
    ctx.roundRect(padL, padT, imgW, imgH, r)
    ctx.fill()
    ctx.restore()

    ctx.beginPath()
    ctx.roundRect(padL, padT, imgW, imgH, r)
    ctx.clip()
    ctx.drawImage(source, padL, padT, imgW, imgH)
  } else {
    if (opts.showShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)'
      ctx.shadowBlur = Math.round(baseUnit * 0.045)
      ctx.shadowOffsetY = Math.round(baseUnit * 0.015)
    }
    ctx.drawImage(source, padL, padT, imgW, imgH)
  }
  ctx.restore()

  // Subtle photo hairline border on museum/polaroid
  if (style === 'polaroid' || style === 'museum-mat') {
    ctx.strokeStyle = opts.dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
    ctx.lineWidth = Math.max(1, Math.round(baseUnit * 0.0018))
    ctx.strokeRect(padL, padT, imgW, imgH)
  }

  // 3. Draw typography / EXIF footer
  const specParts = [exif.focalLength, exif.aperture, exif.shutter, exif.iso].filter(Boolean)
  const specLine = specParts.join('  ·  ')
  const titleSize = Math.max(14, Math.round(baseUnit * 0.032))
  const subSize = Math.max(11, Math.round(baseUnit * 0.022))

  if (style === 'leica-bar' || style === 'frosted-blur') {
    const textFg = style === 'frosted-blur' ? '#ffffff' : fg
    const textMuted = style === 'frosted-blur' ? 'rgba(255,255,255,0.82)' : muted
    const barCenterY = padT + imgH + padB / 2

    // Left: Red dot badge + Camera model & lens
    const leftX = padL
    const dotR = Math.round(titleSize * 0.42)
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(leftX + dotR, barCenterY - subSize * 0.32, dotR, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = textFg
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`
    ctx.fillText(exif.model || 'CAMERA', leftX + dotR * 2.7, barCenterY - subSize * 0.38)

    ctx.fillStyle = textMuted
    ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.fillText(exif.lens || exif.make, leftX + dotR * 2.7, barCenterY + titleSize * 0.56)

    // Right: Exposure triangle + Date
    const rightX = outW - padR
    ctx.textAlign = 'right'
    ctx.fillStyle = textFg
    ctx.font = `700 ${Math.round(titleSize * 0.88)}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.fillText(specLine, rightX, barCenterY - (opts.showDate && exif.dateText ? subSize * 0.42 : 0))

    if (opts.showDate && exif.dateText) {
      ctx.fillStyle = textMuted
      ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
      ctx.fillText(exif.dateText, rightX, barCenterY + titleSize * 0.54)
    }
  } else if (style === 'polaroid') {
    const midX = outW / 2
    const cy = padT + imgH + padB * 0.44
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = fg
    ctx.font = `italic 600 ${Math.round(titleSize * 1.1)}px Georgia, "Songti SC", serif`
    ctx.fillText(exif.caption || exif.model, midX, cy)
    ctx.fillStyle = muted
    ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    const sub = [exif.model, specLine, opts.showDate ? exif.dateText : ''].filter(Boolean).join('  /  ')
    ctx.fillText(sub, midX, cy + titleSize * 1.35)
  } else if (style === 'museum-mat') {
    const midX = outW / 2
    const cy = padT + imgH + padB * 0.48
    const captionText = exif.caption.trim()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = fg
    ctx.font = `600 ${Math.round(titleSize * 0.92)}px Georgia, "Songti SC", serif`
    ctx.fillText(captionText || exif.model.toUpperCase(), midX, cy - subSize * 0.55)
    ctx.fillStyle = muted
    ctx.font = `400 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    const meta = [
      captionText ? exif.model.toUpperCase() : '',
      specLine,
      opts.showDate ? exif.dateText : '',
    ]
      .filter(Boolean)
      .join('   |   ')
    ctx.fillText(meta, midX, cy + subSize * 0.85)
  } else if (style === 'film-35mm') {
    // Film edge markings in warm amber
    ctx.fillStyle = '#f59e0b'
    ctx.font = `700 ${Math.max(11, Math.round(baseUnit * 0.021))}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(`◀ 36A   ${exif.model || 'KODAK PORTRA 400'}`, padL, padT * 0.24)
    ctx.textAlign = 'right'
    ctx.fillText(`${specLine}   ${opts.showDate ? exif.dateText : ''}`, outW - padR, outH - padB * 0.2)
  }
}

export function PhotoExifFrameTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const landingCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const loadGenRef = useRef(0)

  const [demoImg, setDemoImg] = useState<HTMLImageElement | null>(null)
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | HTMLCanvasElement | null>(null)
  const [photoName, setPhotoName] = useState<string>('demo-harbor.jpg')
  const [exifStatus, setExifStatus] = useState<'demo' | 'found' | 'missing'>('demo')
  const [exif, setExif] = useState<ExifInfo>(DEFAULT_EXIF)
  const [error, setError] = useState<string | null>(null)

  const [style, setStyle] = useState<FrameStyle>('leica-bar')
  const [dark, setDark] = useState(false)
  const [showDate, setShowDate] = useState(true)
  const [showShadow, setShowShadow] = useState(false)
  const [borderPct, setBorderPct] = useState(5)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/jpeg')

  const handleFiles = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      const gen = ++loadGenRef.current
      setError(null)
      try {
        const buf = await file.arrayBuffer()
        if (loadGenRef.current !== gen) return
        const parsed = parseJpegExif(buf)
        const foundAny = Boolean(
          parsed.model || parsed.aperture || parsed.shutter || parsed.iso || parsed.focalLength,
        )

        const url = URL.createObjectURL(file)
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload = () => {
            URL.revokeObjectURL(url)
            resolve(el)
          }
          el.onerror = () => {
            URL.revokeObjectURL(url)
            reject(new Error('decode'))
          }
          el.src = url
        })
        if (loadGenRef.current !== gen) return

        setPhotoName(file.name)
        setExifStatus(foundAny ? 'found' : 'missing')
        if (foundAny) {
          setExif((prev) => ({
            ...prev,
            make: parsed.make ?? prev.make,
            model: parsed.model ?? prev.model,
            lens: parsed.lens ?? (parsed.make || ''),
            focalLength: parsed.focalLength ?? '',
            aperture: parsed.aperture ?? '',
            shutter: parsed.shutter ?? '',
            iso: parsed.iso ?? '',
            dateText: parsed.dateText ?? prev.dateText,
          }))
        }
        setSourceImg(img)
      } catch {
        if (loadGenRef.current === gen) setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  // Preload real sample photo for the Landing Deck & Sample Photo button
  useEffect(() => {
    let active = true
    void loadImageElement(DEMO_PHOTO_URL)
      .then((img) => {
        if (active) setDemoImg(img)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const handleLoadSamplePhoto = useCallback(async () => {
    const gen = ++loadGenRef.current
    setError(null)
    try {
      const img = demoImg ?? (await loadImageElement(DEMO_PHOTO_URL))
      if (loadGenRef.current !== gen) return
      setDemoImg(img)
      setSourceImg(img)
      setPhotoName('demo-harbor.jpg')
      setExif(DEFAULT_EXIF)
      setExifStatus('demo')
    } catch {
      if (loadGenRef.current === gen) setError(copy.loadError)
    }
  }, [copy.loadError, demoImg])

  // Render live miniature frame preview on the empty Landing Deck
  useEffect(() => {
    if (sourceImg || !demoImg) return
    const canvas = landingCanvasRef.current
    if (!canvas) return
    renderFramedPhoto(canvas, demoImg, style, exif, {
      dark,
      showDate,
      showShadow,
      borderPct,
      maxDim: 680,
    })
  }, [sourceImg, demoImg, style, exif, dark, showDate, showShadow, borderPct])

  // Render active workspace preview
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !sourceImg) return
    renderFramedPhoto(canvas, sourceImg, style, exif, {
      dark,
      showDate,
      showShadow,
      borderPct,
      maxDim: 1100,
    })
  }, [sourceImg, style, exif, dark, showDate, showShadow, borderPct])

  const handleDownload = async () => {
    const src = sourceImg ?? demoImg
    if (!src) return
    const out = document.createElement('canvas')
    renderFramedPhoto(out, src, style, exif, {
      dark,
      showDate,
      showShadow,
      borderPct,
      maxDim: 3600,
    })
    const ext = exportFormat === 'image/png' ? 'png' : 'jpg'
    const blob = await canvasToBlob(out, exportFormat, 0.95)
    downloadBlob(blob, `${photoName.replace(/\.[^.]+$/, '')}-framed.${ext}`)
  }

  const updateExif = (key: keyof ExifInfo, val: string) =>
    setExif((prev) => ({ ...prev, [key]: val }))

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(sourceImg),
  })

  const frameStyles = Object.keys(copy.styles) as FrameStyle[]

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Camera className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Camera EXIF Frame Landing Deck */}
      {!sourceImg && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Canvas Preview of Active EXIF Frame */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Camera className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {copy.styles[style]}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <canvas
                  ref={landingCanvasRef}
                  className="max-h-full max-w-full border border-[var(--pt-border)] shadow-md"
                />
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{stage.stageCopy.dropOrPasteHint}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Camera className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                AUTO EXIF · {getImageFormatLabel(exportFormat)}
              </span>
            </div>

            {/* RIGHT CARD — Frame Style & Options Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.styleTitle}>
                <div className="flex flex-wrap gap-1.5">
                  {frameStyles.map((k) => (
                    <ToolButton
                      key={k}
                      size="sm"
                      variant={style === k ? 'primary' : 'secondary'}
                      onClick={() => setStyle(k)}
                    >
                      {copy.styles[k]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {style !== 'film-35mm' && (
                  <ToolToggle checked={dark} onChange={setDark} label={copy.darkTheme} />
                )}
                <ToolToggle checked={showDate} onChange={setShowDate} label={copy.showDate} />
                <ToolToggle checked={showShadow} onChange={setShowShadow} label={copy.showShadow} />
              </div>

              <ToolField label={copy.exportFormat}>
                <ImageFormatPicker
                  value={exportFormat}
                  onChange={setExportFormat}
                  formats={['image/jpeg', 'image/png']}
                  ariaLabel={copy.exportFormat}
                />
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Camera className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="flex flex-wrap gap-1.5">
              {frameStyles.map((k) => (
                <ToolButton
                  key={k}
                  size="sm"
                  variant={style === k ? 'primary' : 'secondary'}
                  onClick={() => setStyle(k)}
                >
                  {copy.styles[k]}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={handleLoadSamplePhoto}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.resetDemo}</span>
            </ToolButton>
          </div>

          {error && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — EXIF Frame Studio */}
      {sourceImg && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <Camera className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
              <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                {photoName}
              </span>
              {exifStatus !== 'demo' && (
                <ToolBadge tone={exifStatus === 'found' ? 'success' : 'neutral'}>
                  <span>{exifStatus === 'found' ? copy.exifDetected : copy.exifNotFound}</span>
                </ToolBadge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton variant="secondary" size="sm" onClick={stage.openFilePicker}>
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.replacePhoto}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={handleLoadSamplePhoto}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.resetDemo}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  loadGenRef.current += 1
                  setSourceImg(null)
                  setError(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearPhoto}</span>
              </ToolButton>
            </div>
          </div>

          {error && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(330px,0.88fr)_minmax(0,1.12fr)]">
            {/* Left: Controls */}
            <div className="flex flex-col gap-5">
              <ToolPanel title={copy.styleTitle}>
                <div className="space-y-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {frameStyles.map((k) => (
                      <ToolButton
                        key={k}
                        size="sm"
                        variant={style === k ? 'primary' : 'secondary'}
                        onClick={() => setStyle(k)}
                      >
                        {copy.styles[k]}
                      </ToolButton>
                    ))}
                  </div>

                  {style === 'leica-bar' && (
                    <ToolField label={`${copy.borderScale}: ${borderPct}%`}>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        value={borderPct}
                        onChange={(e) => setBorderPct(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  <div className="flex flex-wrap gap-x-5 gap-y-2.5 pt-1">
                    {style !== 'film-35mm' && (
                      <ToolToggle checked={dark} onChange={setDark} label={copy.darkTheme} />
                    )}
                    <ToolToggle checked={showDate} onChange={setShowDate} label={copy.showDate} />
                    <ToolToggle
                      checked={showShadow}
                      onChange={setShowShadow}
                      label={copy.showShadow}
                    />
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.exifTitle}>
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={copy.cameraModel}>
                      <ToolInput
                        size="sm"
                        value={exif.model}
                        onChange={(e) => updateExif('model', e.target.value)}
                      />
                    </ToolField>
                    <ToolField label={copy.lensLabel}>
                      <ToolInput
                        size="sm"
                        value={exif.lens}
                        onChange={(e) => updateExif('lens', e.target.value)}
                      />
                    </ToolField>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <ToolField label={copy.focal}>
                      <ToolInput
                        size="sm"
                        value={exif.focalLength}
                        onChange={(e) => updateExif('focalLength', e.target.value)}
                        className="pt-mono"
                      />
                    </ToolField>
                    <ToolField label={copy.aperture}>
                      <ToolInput
                        size="sm"
                        value={exif.aperture}
                        onChange={(e) => updateExif('aperture', e.target.value)}
                        className="pt-mono"
                      />
                    </ToolField>
                    <ToolField label={copy.shutter}>
                      <ToolInput
                        size="sm"
                        value={exif.shutter}
                        onChange={(e) => updateExif('shutter', e.target.value)}
                        className="pt-mono"
                      />
                    </ToolField>
                    <ToolField label={copy.iso}>
                      <ToolInput
                        size="sm"
                        value={exif.iso}
                        onChange={(e) => updateExif('iso', e.target.value)}
                        className="pt-mono"
                      />
                    </ToolField>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={copy.dateLabel}>
                      <ToolInput
                        size="sm"
                        value={exif.dateText}
                        onChange={(e) => updateExif('dateText', e.target.value)}
                        className="pt-mono"
                      />
                    </ToolField>
                    <ToolField label={copy.captionLabel}>
                      <ToolInput
                        size="sm"
                        value={exif.caption}
                        onChange={(e) => updateExif('caption', e.target.value)}
                      />
                    </ToolField>
                  </div>
                </div>
              </ToolPanel>
            </div>

            {/* Right: Live Preview */}
            <ToolPanel
              title={copy.previewTitle}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ImageFormatPicker
                    value={exportFormat}
                    onChange={setExportFormat}
                    formats={['image/jpeg', 'image/png']}
                    ariaLabel={copy.exportFormat}
                  />
                  <ToolButton variant="primary" size="sm" onClick={() => void handleDownload()}>
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {copy.downloadBtn} {getImageFormatLabel(exportFormat)}
                    </span>
                  </ToolButton>
                  <ShareToXButton
                    toolId="photo-exif-frame"
                    disabled={!(sourceImg ?? demoImg)}
                    getImageBlob={() => {
                      const src = sourceImg ?? demoImg
                      if (!src) return null
                      const out = document.createElement('canvas')
                      renderFramedPhoto(out, src, style, exif, {
                        dark,
                        showDate,
                        showShadow,
                        borderPct,
                        maxDim: 2000,
                      })
                      return canvasToBlob(out, 'image/png', 1)
                    }}
                  />
                </div>
              }
            >
              <div className="flex items-center justify-center bg-[var(--pt-surface-alt)] p-4">
                <canvas
                  ref={previewCanvasRef}
                  className="h-auto max-h-[68svh] w-auto max-w-full border border-[var(--pt-border)] shadow-lg"
                  data-locale={locale}
                />
              </div>
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
