export const SAMPLE_PHOTO_FILENAME = 'panetool-sample-photo.png'

let cachedSampleFile: File | null = null

/**
 * Generates a realistic 1200x800 editorial landscape PNG in memory via Canvas
 * so users can immediately test Omni Desk's local image routing (compress, AI cutout,
 * resize, EXIF strip, watermark, recipe pipeline, AirPane) with zero network requests.
 */
export async function createSamplePhotoFile(): Promise<File> {
  if (cachedSampleFile) return cachedSampleFile

  const width = 1200
  const height = 800
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  // 1. Warm twilight-to-sunset sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.72)
  sky.addColorStop(0, '#1B2845')
  sky.addColorStop(0.42, '#4A3F6B')
  sky.addColorStop(0.75, '#D96B43')
  sky.addColorStop(1, '#F7B267')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  // 2. Soft glowing sun disc & atmospheric halo
  const sunX = width * 0.66
  const sunY = height * 0.42
  const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 260)
  halo.addColorStop(0, 'rgba(255, 244, 214, 0.96)')
  halo.addColorStop(0.28, 'rgba(255, 198, 128, 0.55)')
  halo.addColorStop(1, 'rgba(255, 140, 82, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(sunX, sunY, 260, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#FFF6DF'
  ctx.beginPath()
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2)
  ctx.fill()

  // 3. Distant mountain ridge
  ctx.fillStyle = '#3B3154'
  ctx.beginPath()
  ctx.moveTo(0, height * 0.68)
  ctx.lineTo(180, height * 0.52)
  ctx.lineTo(390, height * 0.61)
  ctx.lineTo(620, height * 0.46)
  ctx.lineTo(860, height * 0.59)
  ctx.lineTo(1060, height * 0.49)
  ctx.lineTo(width, height * 0.58)
  ctx.lineTo(width, height)
  ctx.lineTo(0, height)
  ctx.closePath()
  ctx.fill()

  // 4. Midground ridge
  ctx.fillStyle = '#241F3A'
  ctx.beginPath()
  ctx.moveTo(0, height * 0.74)
  ctx.lineTo(240, height * 0.6)
  ctx.lineTo(470, height * 0.7)
  ctx.lineTo(740, height * 0.56)
  ctx.lineTo(980, height * 0.68)
  ctx.lineTo(width, height * 0.62)
  ctx.lineTo(width, height)
  ctx.lineTo(0, height)
  ctx.closePath()
  ctx.fill()

  // 5. Calm reflective lake band at the bottom
  const waterTop = height * 0.72
  const water = ctx.createLinearGradient(0, waterTop, 0, height)
  water.addColorStop(0, '#2B2444')
  water.addColorStop(0.5, '#1A182E')
  water.addColorStop(1, '#100F1E')
  ctx.fillStyle = water
  ctx.fillRect(0, waterTop, width, height - waterTop)

  // Warm sun shimmer ripples across the water
  for (let i = 0; i < 18; i++) {
    const t = i / 18
    const y = waterTop + 14 + t * (height - waterTop - 28)
    const halfW = (1 - t * 0.55) * 95
    const alpha = (1 - t) * 0.52
    ctx.fillStyle = `rgba(255, 206, 140, ${alpha.toFixed(3)})`
    ctx.fillRect(sunX - halfW, y, halfW * 2, 3.5)
  }

  // 6. Clean editorial caption card (also great for trying OCR / Redact / Watermark)
  ctx.fillStyle = 'rgba(15, 18, 32, 0.56)'
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.lineWidth = 1.5
  const cardX = 56
  const cardY = 56
  const cardW = 360
  const cardH = 112
  ctx.beginPath()
  ctx.roundRect(cardX, cardY, cardW, cardH, 14)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#F7B267'
  ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText('PANETOOL · SAMPLE PHOTO', cardX + 24, cardY + 40)

  ctx.fillStyle = '#F8FAFC'
  ctx.font = '600 22px system-ui, -apple-system, sans-serif'
  ctx.fillText('Golden Hour Studio Test', cardX + 24, cardY + 74)

  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)'
  ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText('1200 × 800 PNG · 100% Local Canvas', cardX + 24, cardY + 98)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b)
      else reject(new Error('Failed to encode sample PNG'))
    }, 'image/png')
  })

  cachedSampleFile = new File([blob], SAMPLE_PHOTO_FILENAME, {
    type: 'image/png',
    lastModified: Date.now(),
  })
  return cachedSampleFile
}
