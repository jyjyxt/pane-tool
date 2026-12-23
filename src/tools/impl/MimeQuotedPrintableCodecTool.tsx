import { ArrowLeftRight, Mail, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'qp' | 'rfc2047' | 'rfc5987' | 'eml'

function encodeQuotedPrintable(text: string, wrap76: boolean, lowercaseHex: boolean): string {
  const bytes = new TextEncoder().encode(text)
  const hexByte = (b: number) => {
    const h = b.toString(16).padStart(2, '0')
    return '=' + (lowercaseHex ? h.toLowerCase() : h.toUpperCase())
  }

  let out = ''
  let lineLen = 0
  const appendToken = (tok: string) => {
    if (wrap76 && lineLen + tok.length > 75) {
      out += '=\n'
      lineLen = 0
    }
    out += tok
    lineLen += tok.length
  }

  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]
    if (b === 0x0d && bytes[i + 1] === 0x0a) {
      out += '\r\n'
      lineLen = 0
      i++
      continue
    }
    if (b === 0x0a) {
      out += '\n'
      lineLen = 0
      continue
    }
    const isEndOfLine = i === bytes.length - 1 || bytes[i + 1] === 0x0a || bytes[i + 1] === 0x0d
    const isSafePrintable =
      (b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !isEndOfLine)
    appendToken(isSafePrintable ? String.fromCharCode(b) : hexByte(b))
  }
  return out
}

function decodeQuotedPrintable(input: string, charset = 'utf-8'): string {
  // Remove soft line breaks `=\r\n` or `=\n`
  const unfolded = input.replace(/=\r?\n/g, '')
  const textEncoder = new TextEncoder()
  const bytes: number[] = []
  for (let i = 0; i < unfolded.length; i++) {
    if (
      unfolded[i] === '=' &&
      i + 2 < unfolded.length &&
      /^[0-9a-fA-F]{2}$/.test(unfolded.slice(i + 1, i + 3))
    ) {
      bytes.push(Number.parseInt(unfolded.slice(i + 1, i + 3), 16))
      i += 2
    } else {
      const code = unfolded.charCodeAt(i)
      if (code < 128) {
        bytes.push(code)
      } else {
        const isSurrogatePair =
          code >= 0xd800 &&
          code <= 0xdbff &&
          i + 1 < unfolded.length &&
          unfolded.charCodeAt(i + 1) >= 0xdc00 &&
          unfolded.charCodeAt(i + 1) <= 0xdfff
        const ch = isSurrogatePair ? unfolded.slice(i, i + 2) : unfolded[i]
        if (isSurrogatePair) i++
        const utf = textEncoder.encode(ch)
        for (const u of utf) bytes.push(u)
      }
    }
  }
  return new TextDecoder(charset, { fatal: false }).decode(new Uint8Array(bytes))
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function encodeRfc2047(text: string, encoding: 'B' | 'Q'): string {
  // RFC 2047 §2 limits each encoded-word to <= 75 chars ("=?UTF-8?B?" + "?=" = 12 chars overhead -> max 63 payload chars)
  // RFC 2047 §5 requires not splitting multi-byte UTF-8 sequences across encoded-words
  const encoder = new TextEncoder()
  if (encoding === 'B') {
    const maxRawBytes = 45 // 45 bytes -> 60 base64 chars -> 72 total chars <= 75
    const words: string[] = []
    let chunk: number[] = []
    for (const ch of text) {
      const chBytes = encoder.encode(ch)
      if (chunk.length > 0 && chunk.length + chBytes.length > maxRawBytes) {
        words.push(`=?UTF-8?B?${bytesToBase64(new Uint8Array(chunk))}?=`)
        chunk = []
      }
      for (const b of chBytes) chunk.push(b)
    }
    if (chunk.length > 0 || words.length === 0) {
      words.push(`=?UTF-8?B?${bytesToBase64(new Uint8Array(chunk))}?=`)
    }
    return words.join(' ')
  }

  const maxPayloadChars = 63 // 12 + 63 = 75 total chars
  const words: string[] = []
  let chunkQ = ''
  for (const ch of text) {
    const chBytes = encoder.encode(ch)
    let encodedCh = ''
    for (const b of chBytes) {
      if (b === 0x20) {
        encodedCh += '_'
      } else if (
        (b >= 0x30 && b <= 0x39) ||
        (b >= 0x41 && b <= 0x5a) ||
        (b >= 0x61 && b <= 0x7a) ||
        b === 0x2d ||
        b === 0x2e ||
        b === 0x21 ||
        b === 0x2a ||
        b === 0x2b ||
        b === 0x2f
      ) {
        encodedCh += String.fromCharCode(b)
      } else {
        encodedCh += '=' + b.toString(16).padStart(2, '0').toUpperCase()
      }
    }
    if (chunkQ.length > 0 && chunkQ.length + encodedCh.length > maxPayloadChars) {
      words.push(`=?UTF-8?Q?${chunkQ}?=`)
      chunkQ = ''
    }
    chunkQ += encodedCh
  }
  if (chunkQ.length > 0 || words.length === 0) {
    words.push(`=?UTF-8?Q?${chunkQ}?=`)
  }
  return words.join(' ')
}

function decodeRfc2047(input: string): { decoded: string; tokensDecoded: number; charsets: string[] } {
  // Per RFC 2047, linear whitespace between adjacent encoded-words is ignored
  const normalized = input.replace(/\?=\s+=\?/g, '?==?')
  let tokensDecoded = 0
  const charsetSet = new Set<string>()

  const decoded = normalized.replace(
    /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,
    (full, charset: string, enc: string, payload: string) => {
      try {
        const cs = charset.trim().toLowerCase()
        let bytes: Uint8Array
        if (enc.toUpperCase() === 'B') {
          bytes = base64ToBytes(payload)
        } else {
          const rawBytes: number[] = []
          for (let i = 0; i < payload.length; i++) {
            if (payload[i] === '_') {
              rawBytes.push(0x20)
            } else if (
              payload[i] === '=' &&
              i + 2 < payload.length &&
              /^[0-9a-fA-F]{2}$/.test(payload.slice(i + 1, i + 3))
            ) {
              rawBytes.push(Number.parseInt(payload.slice(i + 1, i + 3), 16))
              i += 2
            } else {
              rawBytes.push(payload.charCodeAt(i))
            }
          }
          bytes = new Uint8Array(rawBytes)
        }
        tokensDecoded++
        charsetSet.add(cs.toUpperCase())
        return new TextDecoder(cs, { fatal: false }).decode(bytes)
      } catch {
        return full
      }
    },
  )

  return { decoded, tokensDecoded, charsets: Array.from(charsetSet) }
}

function encodeRfc5987(filename: string): { encodedValue: string; fullHeader: string } {
  const bytes = new TextEncoder().encode(filename)
  let pct = ''
  for (const b of bytes) {
    const ch = String.fromCharCode(b)
    if (/[A-Za-z0-9!#$&+\-.^_`|~]/.test(ch)) {
      pct += ch
    } else {
      pct += '%' + b.toString(16).padStart(2, '0').toUpperCase()
    }
  }
  const asciiFallback =
    filename
      .replace(/[^\x20-\x7e]/g, '_')
      .replaceAll('"', "'")
      .replace(/^_+|_+$/g, '') || 'download'
  const encodedValue = `UTF-8''${pct}`
  return {
    encodedValue,
    fullHeader: `Content-Disposition: attachment; filename="${asciiFallback}"; filename*=${encodedValue}`,
  }
}

function decodeRfc5987(input: string): string {
  return input.replace(/([A-Za-z0-9_-]+)'[^']*'([A-Za-z0-9%!#$&+\-.^_`|~]+)/g, (full, charset, val) => {
    try {
      const bytes: number[] = []
      for (let i = 0; i < val.length; i++) {
        if (
          val[i] === '%' &&
          i + 2 < val.length &&
          /^[0-9a-fA-F]{2}$/.test(val.slice(i + 1, i + 3))
        ) {
          bytes.push(Number.parseInt(val.slice(i + 1, i + 3), 16))
          i += 2
        } else {
          bytes.push(val.charCodeAt(i))
        }
      }
      return new TextDecoder(charset.toLowerCase(), { fatal: false }).decode(new Uint8Array(bytes))
    } catch {
      return full
    }
  })
}

const SAMPLE_EML_HEADERS = `From: =?UTF-8?B?5byg5LiJIChQYW5lVG9vbCk=?= <alice@example.com>
To: =?UTF-8?Q?=E3=82=B5=E3=83=9D=E3=83=BC=E3=83=88=E6=8B=85=E5=BD=93?= <support@example.jp>
Subject: =?UTF-8?B?44CQ6YeN6KaB44CRMjAyNuW5tDLmnIjmnIjogqXliIbmlJDmiqXlkYo=?=
Content-Disposition: attachment; filename="report.pdf"; filename*=UTF-8''2026%E5%B9%B4%E5%BA%A6%E8%B4%A2%E5%8A%A1%E6%8A%A5%E5%91%8A.pdf`

interface CopyBundle {
  modes: Record<Mode, string>
  dirLabel: string
  encodeDir: string
  decodeDir: string
  charsetLabel: string
  wrapLabel: string
  lowerHexLabel: string
  rfc2047SchemeLabel: string
  inputTitle: string
  outputTitle: string
  fullHeaderLabel: string
  emlTitle: string
  emlEyebrow: string
  emlSampleBtn: string
  statInputBytes: string
  statOutputBytes: string
  statTokens: string
  statCharsets: string
  swapBtn: string
  sampleBtn: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    modes: {
      qp: 'Quoted-Printable (RFC 2045)',
      rfc2047: 'MIME Header (RFC 2047)',
      rfc5987: 'Filename* (RFC 5987)',
      eml: 'Batch .eml Header Decoder',
    },
    dirLabel: 'Direction',
    encodeDir: 'Encode (Text → Wire)',
    decodeDir: 'Decode (Wire → Text)',
    charsetLabel: 'Decode Charset',
    wrapLabel: '76-char Soft Line Wrap (=\\n)',
    lowerHexLabel: 'Lowercase Hex (=e4 vs =E4)',
    rfc2047SchemeLabel: 'RFC 2047 Encoding',
    inputTitle: 'Input',
    outputTitle: 'Output',
    fullHeaderLabel: 'Complete HTTP Content-Disposition Header',
    emlTitle: 'Raw Email (.eml) Headers Batch Decoder',
    emlEyebrow: 'DECODES EVERY =?CHARSET?B/Q?...?= AND FILENAME*= HEADER AT ONCE',
    emlSampleBtn: 'Load Sample Headers',
    statInputBytes: 'Input Bytes',
    statOutputBytes: 'Output Bytes',
    statTokens: 'Decoded Tokens',
    statCharsets: 'Detected Charsets',
    swapBtn: 'Swap',
    sampleBtn: 'Load Sample',
  },
  'zh-CN': {
    modes: {
      qp: 'Quoted-Printable (RFC 2045)',
      rfc2047: '邮件头 MIME (RFC 2047)',
      rfc5987: '下载文件名 filename* (RFC 5987)',
      eml: '.eml 邮件头批量解码',
    },
    dirLabel: '编解码方向',
    encodeDir: '编码（明文 → 协议格式）',
    decodeDir: '解码（协议格式 → 明文）',
    charsetLabel: '解码字符集',
    wrapLabel: '76 字符自动软换行 (=\\n)',
    lowerHexLabel: '小写十六进制 (=e4)',
    rfc2047SchemeLabel: 'RFC 2047 编码方式',
    inputTitle: '输入内容',
    outputTitle: '转换结果',
    fullHeaderLabel: '完整 HTTP Content-Disposition 响应头',
    emlTitle: '原始邮件头 (.eml) 一键批量解码',
    emlEyebrow: '自动还原 Subject / From / To 中的 =?UTF-8?B/Q? 与 filename*= 乱码',
    emlSampleBtn: '加载示例邮件头',
    statInputBytes: '输入字节',
    statOutputBytes: '输出字节',
    statTokens: '解码片段数',
    statCharsets: '识别字符集',
    swapBtn: '输入输出互换',
    sampleBtn: '加载示例',
  },
  ja: {
    modes: {
      qp: 'Quoted-Printable (RFC 2045)',
      rfc2047: 'MIME ヘッダ (RFC 2047)',
      rfc5987: 'filename* (RFC 5987)',
      eml: '.eml ヘッダ一括デコード',
    },
    dirLabel: '変換方向',
    encodeDir: 'エンコード（テキスト → 符号化）',
    decodeDir: 'デコード（符号化 → テキスト）',
    charsetLabel: 'デコード文字コード',
    wrapLabel: '76 文字ソフト改行 (=\\n)',
    lowerHexLabel: '小文字 16進 (=e4)',
    rfc2047SchemeLabel: 'RFC 2047 方式',
    inputTitle: '入力',
    outputTitle: '出力',
    fullHeaderLabel: '完全な HTTP Content-Disposition ヘッダ',
    emlTitle: '生メールヘッダ (.eml) 一括デコーダー',
    emlEyebrow: 'Subject / From / filename*= に含まれる MIME 符号を一括復元',
    emlSampleBtn: 'サンプル読込',
    statInputBytes: '入力バイト',
    statOutputBytes: '出力バイト',
    statTokens: 'デコード件数',
    statCharsets: '検出文字コード',
    swapBtn: '入出力入替',
    sampleBtn: 'サンプル',
  },
}

function getModeSample(nextMode: Mode, nextDir: 'encode' | 'decode'): string {
  if (nextMode === 'qp') {
    return nextDir === 'decode'
      ? 'Hello =E4=B8=AD=E6=96=87 & =E6=97=A5=E6=9C=AC=E8=AA=9E! Price =3D $19.99=\n (soft line wrap joined cleanly)'
      : 'Hello 中文 & 日本語! Price = $19.99 — Quoted-Printable preserves ASCII while safely escaping UTF-8 bytes and equals (=) signs.'
  }
  if (nextMode === 'rfc2047') {
    return nextDir === 'decode'
      ? '=?UTF-8?B?5L2g5aW977yM5LiW55WM?= / =?UTF-8?Q?=E3=81=93=E3=82=93=E3=81=AB=E3=81=A1=E3=81=AF?='
      : '【重要】2026 Q2 季度产品发布报告 — Release Notes'
  }
  if (nextMode === 'rfc5987') {
    return nextDir === 'decode'
      ? `Content-Disposition: attachment; filename="report.pdf"; filename*=UTF-8''2026%E5%B9%B4%E5%BA%A6%E6%8A%A5%E5%91%8A.pdf`
      : '2026年度产品设计规范_v2.pdf'
  }
  return SAMPLE_EML_HEADERS
}

export function MimeQuotedPrintableCodecTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<Mode>('rfc2047')
  const [direction, setDirection] = useState<'encode' | 'decode'>('decode')
  const [charset, setCharset] = useState('utf-8')
  const [wrap76, setWrap76] = useState(true)
  const [lowercaseHex, setLowercaseHex] = useState(false)
  const [rfc2047Scheme, setRfc2047Scheme] = useState<'B' | 'Q'>('B')

  const [input, setInput] = useState('')
  const [emlInput, setEmlInput] = useState('')

  const loadModeSample = (nextMode: Mode, nextDir = direction) => {
    if (nextMode === 'eml') {
      setEmlInput(SAMPLE_EML_HEADERS)
    } else {
      setInput(getModeSample(nextMode, nextDir))
    }
  }

  const computed = useMemo(() => {
    if (mode === 'eml') {
      // RFC 5322 §2.2.3: unfold multi-line continuation headers (CRLF/LF followed by WSP)
      const unfolded = emlInput.replace(/\r?\n[ \t]+/g, ' ')
      const lines = unfolded.split(/\r?\n/)
      const rows = lines
        .filter((l) => l.trim().length > 0)
        .map((line) => {
          const colon = line.indexOf(':')
          const key = colon > 0 ? line.slice(0, colon).trim() : 'Header'
          const rawVal = colon > 0 ? line.slice(colon + 1).trim() : line
          const r2047 = decodeRfc2047(rawVal)
          const finalVal = decodeRfc5987(r2047.decoded)
          return { key, rawVal, finalVal, tokens: r2047.tokensDecoded, charsets: r2047.charsets }
        })
      const totalTokens = rows.reduce((acc, r) => acc + r.tokens, 0)
      const allCs = Array.from(new Set(rows.flatMap((r) => r.charsets)))
      const decodedBlock = rows.map((r) => `${r.key}: ${r.finalVal}`).join('\n')
      return { output: decodedBlock, extraHeader: '', tokens: totalTokens, charsets: allCs, emlRows: rows }
    }

    if (!input) {
      return { output: '', extraHeader: '', tokens: 0, charsets: [] as string[], emlRows: [] }
    }

    if (mode === 'qp') {
      const out =
        direction === 'encode'
          ? encodeQuotedPrintable(input, wrap76, lowercaseHex)
          : decodeQuotedPrintable(input, charset)
      return { output: out, extraHeader: '', tokens: 0, charsets: [charset.toUpperCase()], emlRows: [] }
    }

    if (mode === 'rfc2047') {
      if (direction === 'encode') {
        const encoded = encodeRfc2047(input, rfc2047Scheme)
        const tokenCount = encoded ? encoded.split(' ').length : 0
        return {
          output: encoded,
          extraHeader: '',
          tokens: tokenCount,
          charsets: ['UTF-8'],
          emlRows: [],
        }
      }
      const res = decodeRfc2047(input)
      return {
        output: res.decoded,
        extraHeader: '',
        tokens: res.tokensDecoded,
        charsets: res.charsets,
        emlRows: [],
      }
    }

    // rfc5987
    if (direction === 'encode') {
      const res = encodeRfc5987(input)
      return {
        output: res.encodedValue,
        extraHeader: res.fullHeader,
        tokens: 1,
        charsets: ['UTF-8'],
        emlRows: [],
      }
    }
    return {
      output: decodeRfc5987(input),
      extraHeader: '',
      tokens: 1,
      charsets: ['UTF-8'],
      emlRows: [],
    }
  }, [charset, direction, emlInput, input, lowercaseHex, mode, rfc2047Scheme, wrap76])

  const inBytes = new TextEncoder().encode(mode === 'eml' ? emlInput : input).length
  const outBytes = new TextEncoder().encode(computed.output).length

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div className="flex flex-wrap gap-2">
          {(['rfc2047', 'qp', 'rfc5987', 'eml'] as Mode[]).map((m) => (
            <ToolButton
              key={m}
              variant={mode === m ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setMode(m)
              }}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{copy.modes[m]}</span>
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statInputBytes} value={`${inBytes} B`} />
        <StatTile label={copy.statOutputBytes} value={`${outBytes} B`} />
        <StatTile label={copy.statTokens} value={computed.tokens} />
        <StatTile
          label={copy.statCharsets}
          value={computed.charsets.length > 0 ? computed.charsets.join(', ') : 'UTF-8'}
        />
      </div>

      {mode === 'eml' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolPanel
            title={copy.emlTitle}
            eyebrow={copy.emlEyebrow}
            actions={
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => setEmlInput(SAMPLE_EML_HEADERS)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.emlSampleBtn}</span>
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={10}
              value={emlInput}
              onChange={(e) => setEmlInput(e.target.value)}
              placeholder={SAMPLE_EML_HEADERS}
              className="pt-mono text-xs"
              spellCheck={false}
            />
          </ToolPanel>

          <ToolPanel title={copy.outputTitle}>
            <div className="space-y-2.5">
              {computed.emlRows.map((row, i) => (
                <div
                  key={i}
                  className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 text-xs"
                >
                  <div className="mb-1 flex items-center gap-2">
                    <ToolBadge tone="accent">{row.key}</ToolBadge>
                    {row.tokens > 0 && <ToolBadge tone="success">{row.tokens} decoded</ToolBadge>}
                  </div>
                  <div className="font-semibold text-[var(--pt-ink)] break-all">{row.finalVal}</div>
                </div>
              ))}
              <CodeOutput value={computed.output} />
            </div>
          </ToolPanel>
        </div>
      ) : (
        <div className="space-y-4">
          <ToolPanel>
            <div className="flex flex-wrap items-end gap-4">
              <ToolField label={copy.dirLabel}>
                <ToolSelect
                  value={direction}
                  onChange={(e) => {
                    const next = e.target.value as 'encode' | 'decode'
                    setDirection(next)
                  }}
                >
                  <option value="encode">{copy.encodeDir}</option>
                  <option value="decode">{copy.decodeDir}</option>
                </ToolSelect>
              </ToolField>

              {mode === 'qp' && direction === 'decode' && (
                <ToolField label={copy.charsetLabel}>
                  <ToolSelect value={charset} onChange={(e) => setCharset(e.target.value)}>
                    <option value="utf-8">UTF-8</option>
                    <option value="gbk">GBK / GB18030</option>
                    <option value="shift_jis">Shift_JIS</option>
                    <option value="euc-jp">EUC-JP</option>
                    <option value="big5">Big5</option>
                    <option value="iso-8859-1">ISO-8859-1 (Latin-1)</option>
                  </ToolSelect>
                </ToolField>
              )}

              {mode === 'rfc2047' && direction === 'encode' && (
                <ToolField label={copy.rfc2047SchemeLabel}>
                  <ToolSelect
                    value={rfc2047Scheme}
                    onChange={(e) => setRfc2047Scheme(e.target.value as 'B' | 'Q')}
                  >
                    <option value="B">Base64 (?B? — compact for CJK)</option>
                    <option value="Q">Quoted-Printable (?Q? — compact for Latin)</option>
                  </ToolSelect>
                </ToolField>
              )}

              {mode === 'qp' && direction === 'encode' && (
                <div className="flex flex-wrap items-center gap-4 pb-1">
                  <ToolToggle checked={wrap76} onChange={setWrap76} label={copy.wrapLabel} />
                  <ToolToggle
                    checked={lowercaseHex}
                    onChange={setLowercaseHex}
                    label={copy.lowerHexLabel}
                  />
                </div>
              )}

              <div className="ml-auto flex items-center gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => loadModeSample(mode, direction)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.sampleBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setInput(computed.output)
                    setDirection((d) => (d === 'encode' ? 'decode' : 'encode'))
                  }}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{copy.swapBtn}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel title={copy.inputTitle}>
              {mode === 'rfc5987' ? (
                <ToolInput
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={getModeSample(mode, direction)}
                  className="pt-mono text-xs"
                />
              ) : (
                <ToolTextarea
                  rows={8}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={getModeSample(mode, direction)}
                  className="pt-mono text-xs"
                  spellCheck={false}
                />
              )}
            </ToolPanel>

            <ToolPanel title={copy.outputTitle}>
              <div className="space-y-3">
                <CodeOutput value={computed.output} />
                {computed.extraHeader && (
                  <ToolField label={copy.fullHeaderLabel}>
                    <CodeOutput value={computed.extraHeader} />
                  </ToolField>
                )}
              </div>
            </ToolPanel>
          </div>
        </div>
      )}
    </div>
  )
}
