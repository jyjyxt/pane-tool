const CN_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
const CN_RADICES = ['', '拾', '佰', '仟']
const CN_BIG_RADICES = ['', '万', '亿', '兆']

export interface ParsedRmbAmount {
  negative: boolean
  intBig: bigint
  intStr: string
  centsTotal: number
}

export function parseRmbAmount(raw: string): ParsedRmbAmount | null {
  const cleaned = raw.replace(/[,\s¥￥]/g, '')
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null

  const negative = cleaned.startsWith('-')
  const unsigned = negative ? cleaned.slice(1) : cleaned
  const [intPartRaw, decPartRaw = ''] = unsigned.split('.')

  const intTrimmed = intPartRaw.replace(/^0+/, '') || '0'
  if (intTrimmed.length > 16) return null

  const paddedDec = (decPartRaw + '000').slice(0, 3)
  let centsTotal = Number(paddedDec.slice(0, 2))
  if (Number(paddedDec[2]) >= 5) centsTotal += 1

  let intBig = BigInt(intTrimmed)
  if (centsTotal >= 100) {
    intBig += 1n
    centsTotal -= 100
  }
  const intStr = intBig.toString()
  if (intStr.length > 16) return null

  return { negative, intBig, intStr, centsTotal }
}

export function formatParsedRmbNumeric(parsed: ParsedRmbAmount | null): string {
  if (!parsed) return '—'
  const { negative, intBig, intStr, centsTotal } = parsed
  const isZero = intBig === 0n && centsTotal === 0
  const groupedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const decStr = String(centsTotal).padStart(2, '0')
  const sign = negative && !isZero ? '-' : ''
  return `¥ ${sign}${groupedInt}.${decStr}`
}

export function numberToChineseRmb(raw: string, includePrefix: boolean): string | null {
  const parsed = parseRmbAmount(raw)
  if (!parsed) return null

  const { negative, intBig, intStr, centsTotal } = parsed
  const jiao = Math.floor(centsTotal / 10)
  const fen = centsTotal % 10

  if (intBig === 0n && jiao === 0 && fen === 0) {
    return `${includePrefix ? '人民币' : ''}零元整`
  }

  let chineseInt = ''
  if (intBig > 0n) {
    const groups: string[] = []
    for (let i = intStr.length; i > 0; i -= 4) {
      groups.unshift(intStr.slice(Math.max(0, i - 4), i))
    }

    let needZero = false
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      const group = groups[gIdx]
      const bigUnit = CN_BIG_RADICES[groups.length - 1 - gIdx]
      let groupOut = ''
      let groupZero = false

      for (let i = 0; i < group.length; i++) {
        const d = Number(group[i])
        const pos = group.length - 1 - i
        if (d === 0) {
          groupZero = true
        } else {
          if (groupZero || (needZero && groupOut === '')) {
            groupOut += '零'
          }
          groupOut += CN_DIGITS[d] + CN_RADICES[pos]
          groupZero = false
          needZero = false
        }
      }

      if (groupOut) {
        chineseInt += groupOut + bigUnit
        needZero = groupZero
      } else if (chineseInt) {
        needZero = true
      }
    }
    chineseInt += '元'
  }

  let chineseDec = ''
  if (jiao === 0 && fen === 0) {
    chineseDec = '整'
  } else {
    if (jiao > 0) chineseDec += `${CN_DIGITS[jiao]}角`
    else if (intBig > 0n) chineseDec += '零'
    chineseDec += fen > 0 ? `${CN_DIGITS[fen]}分` : '整'
  }

  return `${includePrefix ? '人民币' : ''}${negative ? '负' : ''}${chineseInt}${chineseDec}`
}
