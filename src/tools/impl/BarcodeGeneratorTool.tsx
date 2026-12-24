import { Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BarcodeFormat = 'CODE128' | 'EAN13' | 'UPCA' | 'CODE39'

// Standard Code 128 patterns (values 0..106)
const CODE128_PATTERNS: readonly string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
]

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111']
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100']
const EAN13_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']

const CODE39_MAP: Record<string, string> = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn',
  '6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw',
  'C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn',
  'I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww',
  'O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
  'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn',
  '-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn',
  '%':'nnnwnwnwn','*':'nwnnwnwnn',
}

function encodeCode128B(text: string): { bits: string; display: string } | { error: string } {
  if (!text) return { error: 'Enter text to encode.' }
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    if (code < 32 || code > 126) {
      return { error: `Code 128B supports printable ASCII (32–126). Invalid char: "${ch}"` }
    }
  }
  const codes: number[] = [104] // Start B
  let checksum = 104
  for (let i = 0; i < text.length; i++) {
    const val = text.charCodeAt(i) - 32
    codes.push(val)
    checksum += val * (i + 1)
  }
  codes.push(checksum % 103)
  codes.push(106) // Stop

  let bits = ''
  for (const c of codes) {
    const pat = CODE128_PATTERNS[c]
    for (let i = 0; i < pat.length; i++) {
      bits += (i % 2 === 0 ? '1' : '0').repeat(Number(pat[i]))
    }
  }
  return { bits, display: text }
}

function computeEanCheckDigit(digits: string): number {
  let sum = 0
  const len = digits.length
  for (let i = 0; i < len; i++) {
    const d = Number(digits[len - 1 - i])
    sum += d * (i % 2 === 0 ? 3 : 1)
  }
  return (10 - (sum % 10)) % 10
}

function encodeEan13(raw: string): { bits: string; display: string } | { error: string } {
  const digits = raw.replace(/\s+/g, '')
  if (!/^\d{12,13}$/.test(digits)) {
    return { error: 'EAN-13 requires 12 digits (auto check digit) or 13 valid digits.' }
  }
  const expectedCheck = computeEanCheckDigit(digits.slice(0, 12))
  if (digits.length === 13 && Number(digits[12]) !== expectedCheck) {
    return { error: `Invalid EAN-13 check digit. Expected ${expectedCheck}, got ${digits[12]}.` }
  }
  const full = digits.slice(0, 12) + String(expectedCheck)
  const parity = EAN13_PARITY[Number(full[0])]
  let bits = '101'
  for (let i = 1; i <= 6; i++) {
    const d = Number(full[i])
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d]
  }
  bits += '01010'
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(full[i])]
  }
  bits += '101'
  return { bits, display: full }
}

function encodeUpcA(raw: string): { bits: string; display: string } | { error: string } {
  const digits = raw.replace(/\s+/g, '')
  if (!/^\d{11,12}$/.test(digits)) {
    return { error: 'UPC-A requires 11 digits (auto check digit) or 12 valid digits.' }
  }
  const expectedCheck = computeEanCheckDigit(digits.slice(0, 11))
  if (digits.length === 12 && Number(digits[11]) !== expectedCheck) {
    return { error: `Invalid UPC-A check digit. Expected ${expectedCheck}, got ${digits[11]}.` }
  }
  const full = digits.slice(0, 11) + String(expectedCheck)
  let bits = '101'
  for (let i = 0; i < 6; i++) bits += EAN_L[Number(full[i])]
  bits += '01010'
  for (let i = 6; i < 12; i++) bits += EAN_R[Number(full[i])]
  bits += '101'
  return { bits, display: full }
}

function encodeCode39(raw: string): { bits: string; display: string } | { error: string } {
  const upper = raw.toUpperCase()
  if (!upper) return { error: 'Enter text to encode.' }
  for (const ch of upper) {
    if (!CODE39_MAP[ch] || ch === '*') {
      return { error: `Code 39 allows A–Z, 0–9, space, and - . $ / + %. Invalid char: "${ch}"` }
    }
  }
  const wrapped = `*${upper}*`
  const charBits = wrapped.split('').map((ch) => {
    const pat = CODE39_MAP[ch]
    let seg = ''
    for (let i = 0; i < pat.length; i++) {
      const bit = i % 2 === 0 ? '1' : '0'
      seg += bit.repeat(pat[i] === 'w' ? 3 : 1)
    }
    return seg
  })
  return { bits: charBits.join('0'), display: upper }
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    formatLabel: string
    valueLabel: string
    barWidth: string
    barHeight: string
    fgColor: string
    bgColor: string
    showText: string
    downloadSvg: string
    downloadPng: string
    svgCodeTitle: string
  }
> = {
  en: {
    eyebrow: '1D Vector Barcode',
    title: 'Barcode Generator (Code128 / EAN-13 / UPC-A / Code39)',
    formatLabel: 'Symbology',
    valueLabel: 'Barcode Data',
    barWidth: 'Bar Width',
    barHeight: 'Bar Height',
    fgColor: 'Bar Color',
    bgColor: 'Background',
    showText: 'Show human-readable text',
    downloadSvg: 'Download SVG',
    downloadPng: 'Download PNG',
    svgCodeTitle: 'Vector SVG Markup',
  },
  'zh-CN': {
    eyebrow: '矢量一维码',
    title: '条形码生成器 (Code128 / EAN-13 / UPC-A / Code39)',
    formatLabel: '条码制式',
    valueLabel: '条码内容',
    barWidth: '单条宽度',
    barHeight: '条码高度',
    fgColor: '条码颜色',
    bgColor: '背景颜色',
    showText: '显示底部可读数字 / 文本',
    downloadSvg: '下载 SVG',
    downloadPng: '下载高清 PNG',
    svgCodeTitle: '矢量 SVG 代码',
  },
  ja: {
    eyebrow: '1D バーコード生成',
    title: 'バーコード生成器 (Code128 / EAN-13 / UPC-A / Code39)',
    formatLabel: '規格',
    valueLabel: 'バーコードデータ',
    barWidth: 'バー幅',
    barHeight: 'バー高さ',
    fgColor: 'バー色',
    bgColor: '背景色',
    showText: '下部テキストを表示',
    downloadSvg: 'SVG 保存',
    downloadPng: 'PNG 保存',
    svgCodeTitle: 'SVG マークアップ',
  },
}

const FORMAT_SAMPLES: Record<BarcodeFormat, string> = {
  CODE128: 'PANETOOL-2026',
  EAN13: '690123456789',
  UPCA: '03600029145',
  CODE39: 'PT-H09-2026',
}

export function BarcodeGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [format, setFormat] = useState<BarcodeFormat>('CODE128')
  const [value, setValue] = useState('')
  const [barWidth, setBarWidth] = useState(2)
  const [barHeight, setBarHeight] = useState(90)
  const [fgColor, setFgColor] = useState('#111827')
  const [bgColor, setBgColor] = useState('#ffffff')
  const [showText, setShowText] = useState(true)

  const handleFormatChange = (next: BarcodeFormat) => {
    setFormat(next)
  }

  const encoded = useMemo(() => {
    if (!value.trim()) return null
    if (format === 'CODE128') return encodeCode128B(value)
    if (format === 'EAN13') return encodeEan13(value)
    if (format === 'UPCA') return encodeUpcA(value)
    return encodeCode39(value)
  }, [format, value])

  const svgMarkup = useMemo(() => {
    if (!encoded || 'error' in encoded) return ''
    const quiet = 10
    const totalModules = encoded.bits.length + quiet * 2
    const svgW = totalModules * barWidth
    const textH = showText ? 26 : 0
    const padY = 12
    const svgH = barHeight + textH + padY * 2

    const rects: string[] = []
    let i = 0
    while (i < encoded.bits.length) {
      if (encoded.bits[i] === '1') {
        let j = i
        while (j < encoded.bits.length && encoded.bits[j] === '1') j++
        const x = (quiet + i) * barWidth
        const w = (j - i) * barWidth
        rects.push(`<rect x="${x}" y="${padY}" width="${w}" height="${barHeight}" />`)
        i = j
      } else {
        i++
      }
    }

    const escapedLabel = encoded.display
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <rect width="100%" height="100%" fill="${bgColor}" />
  <g fill="${fgColor}">
    ${rects.join('\n    ')}
  </g>${
    showText
      ? `\n  <text x="${svgW / 2}" y="${padY + barHeight + 19}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="600" fill="${fgColor}">${escapedLabel}</text>`
      : ''
  }
</svg>`
  }, [encoded, barWidth, barHeight, fgColor, bgColor, showText])

  const handleDownloadSvg = () => {
    if (!svgMarkup) return
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `barcode-${format.toLowerCase()}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDownloadPng = () => {
    if (!svgMarkup) return
    const img = new Image()
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    img.onload = () => {
      const scale = 2
      const canvas = document.createElement('canvas')
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.scale(scale, scale)
        ctx.drawImage(img, 0, 0)
        const a = document.createElement('a')
        a.href = canvas.toDataURL('image/png')
        a.download = `barcode-${format.toLowerCase()}.png`
        a.click()
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton size="sm" variant="secondary" onClick={handleDownloadSvg} disabled={!svgMarkup}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadSvg}</span>
            </ToolButton>
            <ToolButton size="sm" variant="primary" onClick={handleDownloadPng} disabled={!svgMarkup}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadPng}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.formatLabel}>
            <ToolSelect
              value={format}
              onChange={(e) => handleFormatChange(e.target.value as BarcodeFormat)}
            >
              <option value="CODE128">Code 128B (ASCII)</option>
              <option value="EAN13">EAN-13 (12–13 digits)</option>
              <option value="UPCA">UPC-A (11–12 digits)</option>
              <option value="CODE39">Code 39 (A–Z, 0–9)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.valueLabel} className="md:col-span-2">
            <ToolInput
              value={value}
              placeholder={FORMAT_SAMPLES[format]}
              onChange={(e) => setValue(e.target.value)}
              className="pt-mono"
            />
          </ToolField>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <ToolField label={`${copy.barWidth}: ${barWidth}px`}>
            <input
              type="range"
              min={1}
              max={5}
              value={barWidth}
              onChange={(e) => setBarWidth(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={`${copy.barHeight}: ${barHeight}px`}>
            <input
              type="range"
              min={40}
              max={180}
              value={barHeight}
              onChange={(e) => setBarHeight(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={copy.fgColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
              />
              <span className="pt-mono text-xs">{fgColor}</span>
            </div>
          </ToolField>

          <ToolField label={copy.bgColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-8 w-10 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
              />
              <span className="pt-mono text-xs">{bgColor}</span>
            </div>
          </ToolField>
        </div>

        <div className="mt-4">
          <ToolToggle checked={showText} onChange={setShowText} label={copy.showText} />
        </div>

        <div
          className="mt-5 flex min-h-[160px] items-center justify-center overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-6"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {!encoded ? (
            <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {FORMAT_SAMPLES[format]}
            </p>
          ) : 'error' in encoded ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{encoded.error}</p>
          ) : (
            <div
              className="max-w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          )}
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="SVG" title={copy.svgCodeTitle}>
        <CodeOutput value={svgMarkup} />
      </ToolPanel>
    </div>
  )
}
