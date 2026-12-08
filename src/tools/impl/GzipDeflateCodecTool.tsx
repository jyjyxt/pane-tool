import { Archive, ArrowLeftRight, FileUp, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type CodecMode = 'compress' | 'decompress'
type StreamFormat = 'gzip' | 'deflate' | 'deflate-raw'
type BinaryEncoding = 'base64' | 'base64url' | 'hex'

function bytesToBase64(bytes: Uint8Array, urlSafe: boolean): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  const b64 = btoa(bin)
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64
}

function base64ToBytes(input: string): Uint8Array {
  const normalized = input.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(input: string): Uint8Array {
  const clean = input.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  if (clean.length % 2 !== 0) throw new Error('Hex string must have an even number of digits')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

async function runStream(
  input: Uint8Array,
  direction: CodecMode,
  format: StreamFormat,
): Promise<Uint8Array> {
  const StreamCtor =
    direction === 'compress'
      ? (globalThis as { CompressionStream?: new (f: StreamFormat) => TransformStream }).CompressionStream
      : (globalThis as { DecompressionStream?: new (f: StreamFormat) => TransformStream }).DecompressionStream

  if (!StreamCtor) {
    throw new Error('Browser CompressionStream / DecompressionStream API is unavailable')
  }

  const cs = new StreamCtor(format)
  const writer = cs.writable.getWriter()
  const writePromise = writer
    .write(input)
    .then(() => writer.close())
  const reader = cs.readable.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = value instanceof Uint8Array ? value : new Uint8Array(value)
    chunks.push(chunk)
    total += chunk.length
  }
  await writePromise

  const merged = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.length
  }
  return merged
}

const SAMPLE_TEXT = JSON.stringify(
  {
    service: 'panetool-edge',
    description: 'Browser-native CompressionStream test payload with repeated keys for compression ratio verification.',
    items: Array.from({ length: 8 }, (_, i) => ({
      id: `item-${i + 1}`,
      status: 'active',
      tags: ['local', 'privacy-first', 'gzip', 'deflate'],
    })),
  },
  null,
  2,
)

const COPY: Record<
  LocaleId,
  {
    modeCompress: string
    modeDecompress: string
    formatLabel: string
    encodingLabel: string
    swapBtn: string
    sampleBtn: string
    clearBtn: string
    inputTitleCompress: string
    inputTitleDecompress: string
    outputTitleCompress: string
    outputTitleDecompress: string
    statRaw: string
    statCompressed: string
    statRatio: string
    statSaved: string
    note: string
  }
> = {
  en: {
    modeCompress: 'Compress',
    modeDecompress: 'Decompress',
    formatLabel: 'Algorithm',
    encodingLabel: 'Binary Encoding',
    swapBtn: 'Swap Input ↔ Output',
    sampleBtn: 'Load JSON Sample',
    clearBtn: 'Clear',
    inputTitleCompress: 'Plaintext Input (UTF-8)',
    inputTitleDecompress: 'Compressed Payload (Base64 / Base64URL / Hex)',
    outputTitleCompress: 'Compressed Encoded Output',
    outputTitleDecompress: 'Decompressed UTF-8 Text',
    statRaw: 'Uncompressed',
    statCompressed: 'Compressed',
    statRatio: 'Compression Ratio',
    statSaved: 'Space Saved',
    note: 'Uses native browser CompressionStream / DecompressionStream — zero uploads.',
  },
  'zh-CN': {
    modeCompress: '压缩 (Compress)',
    modeDecompress: '解压 (Decompress)',
    formatLabel: '压缩算法',
    encodingLabel: '二进制编码格式',
    swapBtn: '互换输入输出并切换方向',
    sampleBtn: '载入 JSON 示例',
    clearBtn: '清空',
    inputTitleCompress: '原始文本输入 (UTF-8)',
    inputTitleDecompress: '待解压密文 (Base64 / Base64URL / Hex)',
    outputTitleCompress: '压缩编码结果',
    outputTitleDecompress: '解压还原文本 (UTF-8)',
    statRaw: '原始字节数',
    statCompressed: '压缩后字节数',
    statRatio: '压缩率',
    statSaved: '节省空间',
    note: '基于浏览器原生 CompressionStream / DecompressionStream API，零依赖纯本地运算。',
  },
  ja: {
    modeCompress: '圧縮 (Compress)',
    modeDecompress: '展開 (Decompress)',
    formatLabel: '圧縮形式',
    encodingLabel: 'バイナリ表現',
    swapBtn: '入出力を入れ替えて反転',
    sampleBtn: 'JSON サンプル読込',
    clearBtn: 'クリア',
    inputTitleCompress: '入力テキスト (UTF-8)',
    inputTitleDecompress: '圧縮データ入力 (Base64 / Base64URL / Hex)',
    outputTitleCompress: '圧縮エンコード出力',
    outputTitleDecompress: '展開された UTF-8 テキスト',
    statRaw: '元のサイズ',
    statCompressed: '圧縮後サイズ',
    statRatio: '圧縮比',
    statSaved: '削減率',
    note: 'ブラウザ標準の CompressionStream / DecompressionStream で完全ローカル処理します。',
  },
}

export function GzipDeflateCodecTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<CodecMode>('compress')
  const [format, setFormat] = useState<StreamFormat>('gzip')
  const [encoding, setEncoding] = useState<BinaryEncoding>('base64')
  const [input, setInput] = useState(SAMPLE_TEXT)

  const [output, setOutput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [rawBytes, setRawBytes] = useState(0)
  const [compressedBytes, setCompressedBytes] = useState(0)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!input.trim()) {
        if (!cancelled) {
          setOutput('')
          setError(null)
          setRawBytes(0)
          setCompressedBytes(0)
        }
        return
      }

      try {
        if (mode === 'compress') {
          const encoded = new TextEncoder().encode(input)
          const compressed = await runStream(encoded, 'compress', format)
          const textOut =
            encoding === 'hex'
              ? bytesToHex(compressed)
              : bytesToBase64(compressed, encoding === 'base64url')
          if (!cancelled) {
            setRawBytes(encoded.length)
            setCompressedBytes(compressed.length)
            setOutput(textOut)
            setError(null)
          }
        } else {
          const compBytes =
            encoding === 'hex' ? hexToBytes(input) : base64ToBytes(input)
          const decompressed = await runStream(compBytes, 'decompress', format)
          const textOut = new TextDecoder().decode(decompressed)
          if (!cancelled) {
            setCompressedBytes(compBytes.length)
            setRawBytes(decompressed.length)
            setOutput(textOut)
            setError(null)
          }
        }
      } catch (e) {
        if (!cancelled) {
          setOutput('')
          setError(e instanceof Error ? e.message : String(e))
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [input, mode, format, encoding])

  const ratioPct = rawBytes > 0 ? Math.round((compressedBytes / rawBytes) * 100) : 0
  const savedPct = rawBytes > 0 ? Math.round(((rawBytes - compressedBytes) / rawBytes) * 100) : 0

  const handleSwap = () => {
    if (!output) return
    setInput(output)
    setMode((m) => (m === 'compress' ? 'decompress' : 'compress'))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            variant={mode === 'compress' ? 'primary' : 'secondary'}
            onClick={() => setMode('compress')}
          >
            <Archive className="h-3.5 w-3.5" />
            {copy.modeCompress}
          </ToolButton>
          <ToolButton
            variant={mode === 'decompress' ? 'primary' : 'secondary'}
            onClick={() => setMode('decompress')}
          >
            <FileUp className="h-3.5 w-3.5" />
            {copy.modeDecompress}
          </ToolButton>
          <ToolButton variant="ghost" size="sm" onClick={handleSwap} disabled={!output}>
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {copy.swapBtn}
          </ToolButton>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToolField label={copy.formatLabel} className="w-36">
            <ToolSelect
              value={format}
              onChange={(e) => setFormat(e.target.value as StreamFormat)}
              className="py-1.5 text-xs"
            >
              <option value="gzip">Gzip (RFC 1952)</option>
              <option value="deflate">Deflate (zlib)</option>
              <option value="deflate-raw">Deflate Raw (SAML)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.encodingLabel} className="w-36">
            <ToolSelect
              value={encoding}
              onChange={(e) => setEncoding(e.target.value as BinaryEncoding)}
              className="py-1.5 text-xs"
            >
              <option value="base64">Base64</option>
              <option value="base64url">Base64URL</option>
              <option value="hex">Hex</option>
            </ToolSelect>
          </ToolField>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statRaw} value={`${rawBytes.toLocaleString()} B`} />
        <StatTile label={copy.statCompressed} value={`${compressedBytes.toLocaleString()} B`} />
        <StatTile label={copy.statRatio} value={`${ratioPct}%`} />
        <StatTile label={copy.statSaved} value={`${savedPct > 0 ? '-' : ''}${Math.abs(savedPct)}%`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={mode === 'compress' ? 'UTF-8' : encoding.toUpperCase()}
          title={mode === 'compress' ? copy.inputTitleCompress : copy.inputTitleDecompress}
          actions={
            <div className="flex items-center gap-2">
              {mode === 'compress' && (
                <ToolButton size="sm" variant="ghost" onClick={() => setInput(SAMPLE_TEXT)}>
                  {copy.sampleBtn}
                </ToolButton>
              )}
              <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={14}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow={format.toUpperCase()}
          title={mode === 'compress' ? copy.outputTitleCompress : copy.outputTitleDecompress}
          actions={
            <div className="flex items-center gap-2">
              <ToolBadge tone={error ? 'danger' : 'success'}>
                {error ? 'ERROR' : format.toUpperCase()}
              </ToolBadge>
              <CopyButton value={output} />
            </div>
          }
        >
          {error ? (
            <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2.5 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          ) : (
            <CodeOutput
              value={output}
              copyable={false}
              className="min-h-[300px] max-h-[460px] overflow-auto"
            />
          )}
          <p className="mt-2.5 text-[11px] text-[var(--pt-ink-muted)]">{copy.note}</p>
        </ToolPanel>
      </div>
    </div>
  )
}
