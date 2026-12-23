import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const CN_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
const CN_RADICES = ['', '拾', '佰', '仟']
const CN_BIG_RADICES = ['', '万', '亿', '兆']

const PRESETS = ['12345.67', '100800.05', '1000000', '88.50', '0.09', '9876543210.12']

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    amountLabel: string
    amountHint: string
    prefixToggle: string
    resultEyebrow: string
    resultTitle: string
    formattedNum: string
    refTitle: string
    invalidAmount: string
    clearBtn: string
  }
> = {
  en: {
    eyebrow: 'Financial Uppercase',
    title: 'Chinese RMB Uppercase Amount Converter',
    amountLabel: 'Numeric Amount (CNY / RMB)',
    amountHint: 'Supports up to 999 trillion with 2 decimal places (角 / 分)',
    prefixToggle: 'Include "人民币" prefix',
    resultEyebrow: 'Check / Invoice Format',
    resultTitle: 'Financial Chinese Uppercase',
    formattedNum: 'Formatted Numeric',
    refTitle: 'Standard Financial Characters Reference',
    invalidAmount: 'Enter a valid number between -999,999,999,999,999.99 and 999,999,999,999,999.99.',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    eyebrow: '财务票据规范',
    title: '数字金额转人民币大写工具',
    amountLabel: '阿拉伯数字金额（元）',
    amountHint: '严格遵循银行支票与报销单规范，精确到角、分',
    prefixToggle: '添加“人民币”前缀',
    resultEyebrow: '大写结果',
    resultTitle: '财务标准大写金额',
    formattedNum: '千分位格式化数字',
    refTitle: '中文财务大写数字对照表',
    invalidAmount: '请输入有效金额（范围：-999兆 至 999兆，最多两位小数）。',
    clearBtn: '清空',
  },
  ja: {
    eyebrow: '財務大字変換',
    title: '中国元 (RMB) 漢数字大字変換ツール',
    amountLabel: '金額（数値）',
    amountHint: '小切手・領収書向けの正式な大字表記（角・分対応）',
    prefixToggle: '「人民币」接頭辞を付ける',
    resultEyebrow: '変換結果',
    resultTitle: '財務大字表記',
    formattedNum: '3桁区切り数値',
    refTitle: '大字対応表',
    invalidAmount: '有効な数値を入力してください。',
    clearBtn: 'クリア',
  },
}

interface ParsedRmbAmount {
  negative: boolean
  intBig: bigint
  intStr: string
  centsTotal: number
}

function parseRmbAmount(raw: string): ParsedRmbAmount | null {
  const cleaned = raw.replace(/[,\s¥￥]/g, '')
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null

  const negative = cleaned.startsWith('-')
  const unsigned = negative ? cleaned.slice(1) : cleaned
  const [intPartRaw, decPartRaw = ''] = unsigned.split('.')

  const intTrimmed = intPartRaw.replace(/^0+/, '') || '0'
  if (intTrimmed.length > 16) return null

  // Round to 2 decimal places cleanly using string/integer arithmetic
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

function formatParsedRmbNumeric(parsed: ParsedRmbAmount | null): string {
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
      } else {
        if (chineseInt) needZero = true
      }
    }
    chineseInt += '元'
  }

  let chineseDec = ''
  if (jiao === 0 && fen === 0) {
    chineseDec = '整'
  } else {
    if (jiao > 0) {
      chineseDec += `${CN_DIGITS[jiao]}角`
    } else if (intBig > 0n) {
      chineseDec += '零'
    }
    if (fen > 0) {
      chineseDec += `${CN_DIGITS[fen]}分`
    } else {
      chineseDec += '整'
    }
  }

  const sign = negative ? '负' : ''
  return `${includePrefix ? '人民币' : ''}${sign}${chineseInt}${chineseDec}`
}

export function ChineseRmbTool() {
  const copy = useLocalizedCopy(COPY)
  const [amount, setAmount] = useState('')
  const [includePrefix, setIncludePrefix] = useState(true)

  const uppercase = useMemo(
    () => numberToChineseRmb(amount, includePrefix),
    [amount, includePrefix],
  )

  const formattedNum = useMemo(
    () => formatParsedRmbNumeric(parseRmbAmount(amount)),
    [amount],
  )

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <ToolButton key={p} size="sm" variant="ghost" onClick={() => setAmount(p)}>
                {p}
              </ToolButton>
            ))}
            <ToolButton size="sm" variant="secondary" onClick={() => setAmount('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.amountLabel} hint={copy.amountHint} className="md:col-span-2">
            <ToolInput
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="pt-mono text-base"
              placeholder="12345.67"
            />
          </ToolField>

          <StatTile label={copy.formattedNum} value={formattedNum} />
        </div>

        <div className="mt-4">
          <ToolToggle
            checked={includePrefix}
            onChange={setIncludePrefix}
            label={copy.prefixToggle}
          />
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.resultEyebrow}
        title={copy.resultTitle}
        actions={uppercase ? <CopyButton value={uppercase} /> : undefined}
      >
        {uppercase ? (
          <div className="space-y-3">
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-5 text-center text-xl font-bold tracking-wider text-[var(--pt-ink)] sm:text-2xl"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {uppercase}
            </div>
            <CodeOutput value={uppercase} />
          </div>
        ) : amount.trim() ? (
          <p className="text-xs text-[var(--pt-danger)]">{copy.invalidAmount}</p>
        ) : (
          <p className="text-xs text-[var(--pt-ink-muted)]">—</p>
        )}
      </ToolPanel>

      <ToolPanel eyebrow="Reference" title={copy.refTitle}>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {CN_DIGITS.map((ch, idx) => (
            <div
              key={ch}
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2 text-center"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">{idx}</div>
              <div className="text-lg font-bold text-[var(--pt-ink)]">{ch}</div>
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
