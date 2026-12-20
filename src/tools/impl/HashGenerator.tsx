import { useEffect, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_TEXT = 'Hello, PaneTool!'

const HASH_COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    sample: string
    clear: string
    inputPlaceholder: string
    digestFormatLabel: string
    encodingHex: string
    encodingBase64: string
    uppercaseHex: string
    digestsEyebrow: string
    digestsTitle: string
  }
> = {
  en: {
    inputEyebrow: 'Input',
    inputTitle: 'Source Text',
    sample: 'Sample',
    clear: 'Clear',
    inputPlaceholder: 'Enter text to hash…',
    digestFormatLabel: 'Digest Format',
    encodingHex: 'Hexadecimal',
    encodingBase64: 'Base64',
    uppercaseHex: 'Uppercase HEX',
    digestsEyebrow: 'Digests',
    digestsTitle: 'Generated Hashes',
  },
  'zh-CN': {
    inputEyebrow: '输入',
    inputTitle: '源文本',
    sample: '示例',
    clear: '清空',
    inputPlaceholder: '输入要计算哈希的文本…',
    digestFormatLabel: '摘要格式',
    encodingHex: '十六进制 (Hex)',
    encodingBase64: 'Base64',
    uppercaseHex: '大写 HEX',
    digestsEyebrow: '摘要结果',
    digestsTitle: '生成的哈希值',
  },
  ja: {
    inputEyebrow: '入力',
    inputTitle: '入力テキスト',
    sample: 'サンプル',
    clear: 'クリア',
    inputPlaceholder: 'ハッシュ化するテキストを入力…',
    digestFormatLabel: 'ダイジェスト形式',
    encodingHex: '16進数 (Hex)',
    encodingBase64: 'Base64',
    uppercaseHex: '大文字 HEX',
    digestsEyebrow: 'ダイジェスト',
    digestsTitle: '生成されたハッシュ',
  },
}

// Lightweight pure-JS MD5 implementation for UTF-8 strings
function md5Bytes(input: Uint8Array): Uint8Array {
  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ]
  const k = new Uint32Array(64)
  for (let i = 0; i < 64; i++) {
    k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
  }

  const origLen = input.length
  const bitLen = origLen * 8
  const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64
  const buf = new Uint8Array(origLen + 1 + padLen + 8)
  buf.set(input)
  buf[origLen] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(buf.length - 8, bitLen >>> 0, true)
  view.setUint32(buf.length - 4, Math.floor(bitLen / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const M = new Uint32Array(16)
  for (let offset = 0; offset < buf.length; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true)
    }
    let A = a0
    let B = b0
    let C = c0
    let D = d0
    for (let i = 0; i < 64; i++) {
      let F = 0
      let g = 0
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      const sum = (A + F + k[i] + M[g]) >>> 0
      A = D
      D = C
      C = B
      const rot = (sum << s[i]) | (sum >>> (32 - s[i]))
      B = (B + rot) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const out = new Uint8Array(16)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, a0, true)
  outView.setUint32(4, b0, true)
  outView.setUint32(8, c0, true)
  outView.setUint32(12, d0, true)
  return out
}

function formatDigest(bytes: Uint8Array, encoding: 'hex' | 'base64', upper: boolean): string {
  if (encoding === 'base64') {
    let bin = ''
    for (const b of bytes) bin += String.fromCharCode(b)
    return btoa(bin)
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return upper ? hex.toUpperCase() : hex
}

const ALGOS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const

export function HashGenerator() {
  const copy = useLocalizedCopy(HASH_COPY)
  const [text, setText] = useState('')
  const [encoding, setEncoding] = useState<'hex' | 'base64'>('hex')
  const [uppercase, setUppercase] = useState(false)
  const [hashes, setHashes] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!text) {
      setHashes({})
      return
    }
    let active = true
    const compute = async () => {
      const data = new TextEncoder().encode(text)
      const results: Record<string, string> = {
        MD5: formatDigest(md5Bytes(data), encoding, uppercase),
      }
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        for (const algo of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const) {
          const digest = await crypto.subtle.digest(algo, data)
          results[algo] = formatDigest(new Uint8Array(digest), encoding, uppercase)
        }
      }
      if (active) setHashes(results)
    }
    compute()
    return () => {
      active = false
    }
  }, [text, encoding, uppercase])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setText(SAMPLE_TEXT)}>
              {copy.sample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setText('')}>
              {copy.clear}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <ToolTextarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SAMPLE_TEXT}
          />

          <div className="flex flex-wrap items-center gap-4">
            <div className="w-40">
              <ToolField label={copy.digestFormatLabel}>
                <ToolSelect
                  value={encoding}
                  onChange={(e) => setEncoding(e.target.value as 'hex' | 'base64')}
                >
                  <option value="hex">{copy.encodingHex}</option>
                  <option value="base64">{copy.encodingBase64}</option>
                </ToolSelect>
              </ToolField>
            </div>
            {encoding === 'hex' && (
              <div className="pt-4">
                <ToolToggle
                  checked={uppercase}
                  onChange={setUppercase}
                  label={copy.uppercaseHex}
                />
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.digestsEyebrow} title={copy.digestsTitle}>
        <div className="space-y-3">
          {ALGOS.map((algo) => (
            <div
              key={algo}
              className="pt-row-card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="pt-label mb-1">{algo}</div>
                <div className="pt-mono text-xs break-all text-[var(--pt-ink)]">
                  {hashes[algo] ?? '—'}
                </div>
              </div>
              <CopyButton value={hashes[algo] ?? ''} />
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
