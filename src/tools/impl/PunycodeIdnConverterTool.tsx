import {
  AlertTriangle,
  ArrowLeftRight,
  Globe2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

// RFC 3492 Punycode Bootstring parameters
const BASE = 36
const TMIN = 1
const TMAX = 26
const SKEW = 38
const DAMP = 700
const INITIAL_BIAS = 72
const INITIAL_N = 128
const DELIMITER = 0x2d // '-'
const MAX_INT = 2147483647

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1
  d += Math.floor(d / numPoints)
  let k = 0
  while (d > ((BASE - TMIN) * TMAX) >> 1) {
    d = Math.floor(d / (BASE - TMIN))
    k += BASE
  }
  return Math.floor(k + ((BASE - TMIN + 1) * d) / (d + SKEW))
}

function digitToBasic(digit: number): number {
  return digit + 22 + 75 * (digit < 26 ? 1 : 0)
}

const CHUNK_SIZE = 8192
const IDNA_LABEL_SEP = /[.\u3002\uFF0E\uFF61]/

function codeUnitsToString(codes: number[]): string {
  if (codes.length <= CHUNK_SIZE) return String.fromCharCode(...codes)
  let result = ''
  for (let i = 0; i < codes.length; i += CHUNK_SIZE) {
    result += String.fromCharCode(...codes.slice(i, i + CHUNK_SIZE))
  }
  return result
}

function codePointsToString(codes: number[]): string {
  if (codes.length <= CHUNK_SIZE) return String.fromCodePoint(...codes)
  let result = ''
  for (let i = 0; i < codes.length; i += CHUNK_SIZE) {
    result += String.fromCodePoint(...codes.slice(i, i + CHUNK_SIZE))
  }
  return result
}

function basicToDigit(cp: number): number {
  if (cp >= 48 && cp <= 57) return cp - 22
  if (cp >= 65 && cp <= 90) return cp - 65
  if (cp >= 97 && cp <= 122) return cp - 97
  return BASE
}

function punycodeEncode(unicode: string): string {
  const input = Array.from(unicode, (ch) => ch.codePointAt(0)!)
  const output: number[] = []

  for (const cp of input) {
    if (cp < 0x80) output.push(cp)
  }

  let handled = output.length
  const basicLen = output.length
  if (basicLen > 0) output.push(DELIMITER)

  let n = INITIAL_N
  let delta = 0
  let bias = INITIAL_BIAS

  while (handled < input.length) {
    let m = MAX_INT
    for (const cp of input) {
      if (cp >= n && cp < m) m = cp
    }
    if (m - n > Math.floor((MAX_INT - delta) / (handled + 1))) {
      throw new Error('Punycode overflow')
    }
    delta += (m - n) * (handled + 1)
    n = m

    for (const cp of input) {
      if (cp < n) {
        if (++delta > MAX_INT) throw new Error('Punycode overflow')
      }
      if (cp === n) {
        let q = delta
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias
          if (q < t) break
          const qMinusT = q - t
          const baseMinusT = BASE - t
          output.push(digitToBasic(t + (qMinusT % baseMinusT)))
          q = Math.floor(qMinusT / baseMinusT)
        }
        output.push(digitToBasic(q))
        bias = adapt(delta, handled + 1, handled === basicLen)
        delta = 0
        handled++
      }
    }
    delta++
    n++
  }

  return codeUnitsToString(output)
}

function punycodeDecode(ascii: string): string {
  const inputLen = ascii.length
  if (inputLen === 0) throw new Error('Empty Punycode input')
  const output: number[] = []
  const delim = ascii.lastIndexOf('-')
  if (delim === 0) throw new Error('Invalid Punycode leading delimiter')
  const basic = delim > 0 ? delim : 0

  for (let j = 0; j < basic; j++) {
    const cp = ascii.charCodeAt(j)
    if (cp >= 0x80) throw new Error('Non-ASCII character in Punycode input')
    output.push(cp)
  }

  let n = INITIAL_N
  let i = 0
  let bias = INITIAL_BIAS
  let index = delim > 0 ? delim + 1 : 0

  while (index < inputLen) {
    const oldi = i
    let w = 1
    for (let k = BASE; ; k += BASE) {
      if (index >= inputLen) throw new Error('Truncated Punycode sequence')
      const digit = basicToDigit(ascii.charCodeAt(index++))
      if (digit >= BASE) throw new Error('Invalid Punycode character')
      if (digit > Math.floor((MAX_INT - i) / w)) throw new Error('Punycode overflow')
      i += digit * w
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias
      if (digit < t) break
      const baseMinusT = BASE - t
      if (w > Math.floor(MAX_INT / baseMinusT)) throw new Error('Punycode overflow')
      w *= baseMinusT
    }
    const outLen = output.length + 1
    bias = adapt(i - oldi, outLen, oldi === 0)
    const q = Math.floor(i / outLen)
    if (q > MAX_INT - n) throw new Error('Punycode overflow')
    n += q
    if (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) {
      throw new Error('Invalid Unicode code point')
    }
    i %= outLen
    output.splice(i++, 0, n)
  }

  return codePointsToString(output)
}

function domainToAscii(domain: string): string {
  return domain
    .trim()
    .split(IDNA_LABEL_SEP)
    .map((label) => {
      if (!label) return ''
      const normalized = label.toLowerCase().normalize('NFC')
      if (/^[\x00-\x7f]*$/.test(normalized)) return normalized
      try {
        return `xn--${punycodeEncode(normalized)}`
      } catch {
        return label
      }
    })
    .join('.')
}

function domainToUnicode(domain: string): string {
  return domain
    .trim()
    .split(IDNA_LABEL_SEP)
    .map((label) => {
      const lower = label.toLowerCase()
      if (lower.startsWith('xn--') && lower.length > 4) {
        try {
          return punycodeDecode(lower.slice(4))
        } catch {
          return label
        }
      }
      return label
    })
    .join('.')
}

function detectHomographRisk(unicodeDomain: string): string | null {
  const hasLatin = /[A-Za-z]/.test(unicodeDomain)
  const hasCyrillic = /[\u0400-\u04FF]/.test(unicodeDomain)
  const hasGreek = /[\u0370-\u03FF]/.test(unicodeDomain)
  if (hasLatin && (hasCyrillic || hasGreek)) {
    return 'Mixed Latin + Cyrillic/Greek script detected (possible IDN homograph spoofing!)'
  }
  if (hasCyrillic && !hasLatin) {
    // Check Cyrillic lookalikes like а, е, о, р, с, х
    if (/[аеорсхАЕОРСХ]/.test(unicodeDomain)) {
      return 'Contains Cyrillic lookalike characters visually similar to Latin letters.'
    }
  }
  return null
}

function processLine(line: string, direction: 'to-ascii' | 'to-unicode') {
  const trimmed = line.trim()
  if (!trimmed) return null

  const fn = direction === 'to-ascii' ? domainToAscii : domainToUnicode

  // Support full URLs or email addresses gracefully
  if (/^https?:\/\//i.test(trimmed)) {
    const m = trimmed.match(/^(https?:\/\/)([^/?#]+)(.*)$/i)
    if (m) {
      const authority = m[2]
      const atIdx = authority.lastIndexOf('@')
      const userinfo = atIdx >= 0 ? authority.slice(0, atIdx + 1) : ''
      const hostPort = atIdx >= 0 ? authority.slice(atIdx + 1) : authority

      let host = hostPort
      let port = ''
      let isIpv6 = false
      if (hostPort.startsWith('[')) {
        const closeBracket = hostPort.indexOf(']')
        if (closeBracket >= 0) {
          host = hostPort.slice(0, closeBracket + 1)
          port = hostPort.slice(closeBracket + 1)
          isIpv6 = true
        }
      } else {
        const colonIdx = hostPort.lastIndexOf(':')
        if (colonIdx >= 0) {
          host = hostPort.slice(0, colonIdx)
          port = hostPort.slice(colonIdx)
        }
      }

      const convertedHost = isIpv6 ? host : fn(host)
      const unicodeHost = isIpv6
        ? host
        : direction === 'to-unicode'
          ? convertedHost
          : domainToUnicode(host)
      const asciiHost = isIpv6
        ? host
        : direction === 'to-ascii'
          ? convertedHost
          : domainToAscii(host)
      return {
        source: trimmed,
        converted: `${m[1]}${userinfo}${convertedHost}${port}${m[3]}`,
        unicodeHost,
        asciiHost,
        warning: isIpv6 ? null : detectHomographRisk(unicodeHost),
      }
    }
  }

  if (trimmed.includes('@') && !trimmed.includes(' ')) {
    const atIdx = trimmed.lastIndexOf('@')
    const local = trimmed.slice(0, atIdx)
    const host = trimmed.slice(atIdx + 1)
    const convertedHost = fn(host)
    const unicodeHost = direction === 'to-unicode' ? convertedHost : domainToUnicode(host)
    return {
      source: trimmed,
      converted: `${local}@${convertedHost}`,
      unicodeHost,
      asciiHost: direction === 'to-ascii' ? convertedHost : domainToAscii(host),
      warning: detectHomographRisk(unicodeHost),
    }
  }

  const converted = fn(trimmed)
  const unicodeHost = direction === 'to-unicode' ? converted : domainToUnicode(trimmed)
  const asciiHost = direction === 'to-ascii' ? converted : domainToAscii(trimmed)
  return {
    source: trimmed,
    converted,
    unicodeHost,
    asciiHost,
    warning: detectHomographRisk(unicodeHost),
  }
}

const SAMPLE_LINES = [
  '中文测试.中国',
  'https://日本語.jp/パス',
  'münchen.de',
  'hello@🚀panetool.com',
  'xn--fiq228c.xn--fiqs8s',
  'xn--pple-43d.com',
].join('\n')

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    outputTitle: string
    toAsciiBtn: string
    toUnicodeBtn: string
    swapBtn: string
    sampleBtn: string
    clearBtn: string
    tableTitle: string
    tableHint: string
    statLines: string
    statConverted: string
    statWarnings: string
    statStandard: string
    colUnicode: string
    colAscii: string
    colSecurity: string
    safe: string
    placeholder: string
  }
> = {
  en: {
    inputTitle: 'Domains, URLs, or Emails (one per line)',
    outputTitle: 'Converted Output',
    toAsciiBtn: 'Unicode → Punycode (xn--)',
    toUnicodeBtn: 'Punycode (xn--) → Unicode',
    swapBtn: 'Use Output as Input',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    tableTitle: 'Label Breakdown & IDN Homograph Security Check',
    tableHint: 'Automatically flags mixed Latin + Cyrillic/Greek spoofed lookalike domains (e.g. xn--pple-43d.com).',
    statLines: 'Entries',
    statConverted: 'IDN Labels',
    statWarnings: 'Spoof Alerts',
    statStandard: 'Algorithm',
    colUnicode: 'Unicode (IDN)',
    colAscii: 'Punycode (ACE)',
    colSecurity: 'Security',
    safe: 'Normal',
    placeholder: 'Enter international domains like 中文.中国, münchen.de, or xn--... labels',
  },
  'zh-CN': {
    inputTitle: '域名、完整 URL 或邮箱（每行一条）',
    outputTitle: '转换结果',
    toAsciiBtn: '中文 / Unicode → Punycode (xn--)',
    toUnicodeBtn: 'Punycode (xn--) → Unicode 域名',
    swapBtn: '结果回填为输入',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    tableTitle: '域名对照明细与 IDN 同形字钓鱼安全检测',
    tableHint: '自动预警混用拉丁字母与西里尔/希腊字母的视觉欺骗域名（如 xn--pple-43d.com）。',
    statLines: '条目数',
    statConverted: '含 IDN 域名',
    statWarnings: '同形字预警',
    statStandard: '编码标准',
    colUnicode: 'Unicode 展示域名',
    colAscii: 'DNS Punycode (ACE)',
    colSecurity: '安全检测',
    safe: '正常',
    placeholder: '输入中文/日文/Emoji 域名（如 中文测试.中国）或 xn-- 编码...',
  },
  ja: {
    inputTitle: 'ドメイン・URL・メールアドレス（1行1件）',
    outputTitle: '変換結果',
    toAsciiBtn: 'Unicode → Punycode (xn--)',
    toUnicodeBtn: 'Punycode (xn--) → Unicode',
    swapBtn: '結果を入力へ反映',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    tableTitle: 'ラベル対照表＆IDN ホモグラフ（なりすまし）検査',
    tableHint: 'ラテン文字とキリル／ギリシャ文字の混在による偽装ドメインを自動警告します。',
    statLines: '件数',
    statConverted: 'IDN 該当',
    statWarnings: '偽装警告',
    statStandard: '準拠仕様',
    colUnicode: 'Unicode (IDN)',
    colAscii: 'Punycode (ACE)',
    colSecurity: '安全性',
    safe: '正常',
    placeholder: '日本語.jp、münchen.de、または xn--... 形式を入力してください',
  },
}

export function PunycodeIdnConverterTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [direction, setDirection] = useState<'to-ascii' | 'to-unicode'>('to-ascii')

  const rows = useMemo(() => {
    const out = []
    for (const line of input.split('\n')) {
      const r = processLine(line, direction)
      if (r) out.push(r)
    }
    return out
  }, [input, direction])

  const outputText = useMemo(() => rows.map((r) => r.converted).join('\n'), [rows])
  const idnCount = useMemo(() => rows.filter((r) => r.asciiHost.includes('xn--')).length, [rows])
  const warnCount = useMemo(() => rows.filter((r) => Boolean(r.warning)).length, [rows])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statLines} value={rows.length} />
        <StatTile label={copy.statConverted} value={idnCount} />
        <StatTile label={copy.statWarnings} value={warnCount} />
        <StatTile label={copy.statStandard} value="RFC 3492" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToolButton
          variant={direction === 'to-ascii' ? 'primary' : 'secondary'}
          onClick={() => setDirection('to-ascii')}
        >
          <Globe2 className="h-3.5 w-3.5" />
          {copy.toAsciiBtn}
        </ToolButton>
        <ToolButton
          variant={direction === 'to-unicode' ? 'primary' : 'secondary'}
          onClick={() => setDirection('to-unicode')}
        >
          <Globe2 className="h-3.5 w-3.5" />
          {copy.toUnicodeBtn}
        </ToolButton>
        <ToolButton
          variant="ghost"
          onClick={() => {
            if (!outputText) return
            setInput(outputText)
            setDirection((d) => (d === 'to-ascii' ? 'to-unicode' : 'to-ascii'))
          }}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          {copy.swapBtn}
        </ToolButton>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_LINES)}>
                <Sparkles className="h-3.5 w-3.5" />
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolField label={direction === 'to-ascii' ? 'Unicode / Mixed' : 'Punycode (xn--)'}>
            <ToolTextarea
              rows={9}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_LINES}
              className="w-full pt-mono text-xs leading-relaxed"
            />
          </ToolField>
        </ToolPanel>

        <ToolPanel
          title={copy.outputTitle}
          actions={<CopyButton value={outputText} />}
        >
          <CodeOutput
            value={outputText}
            placeholder={copy.placeholder}
            copyable={false}
            className="min-h-[225px] max-h-[320px] overflow-auto"
          />
        </ToolPanel>
      </div>

      <ToolPanel title={copy.tableTitle} eyebrow={copy.tableHint}>
        <div className="overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">{copy.colUnicode}</th>
                <th className="py-2 pr-3 pt-mono">{copy.colAscii}</th>
                <th className="py-2">{copy.colSecurity}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={`${r.source}-${idx}`} className="border-b border-[var(--pt-border-subtle)]">
                  <td className="py-2 pr-3 font-medium">{r.unicodeHost}</td>
                  <td className="py-2 pr-3 pt-mono text-[var(--pt-accent)]">{r.asciiHost}</td>
                  <td className="py-2">
                    {r.warning ? (
                      <div className="flex items-center gap-1.5 text-[var(--pt-danger)]">
                        <ToolBadge tone="danger">
                          <AlertTriangle className="h-3 w-3" />
                          HOMOGRAPH
                        </ToolBadge>
                        <span>{r.warning}</span>
                      </div>
                    ) : (
                      <ToolBadge tone="success">
                        <ShieldCheck className="h-3 w-3" />
                        {copy.safe}
                      </ToolBadge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ToolPanel>
    </div>
  )
}
