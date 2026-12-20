import { CheckCircle2, FileUp, Hash, ShieldAlert, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface FileHashResult {
  name: string
  size: number
  type: string
  elapsedMs: number
  crc32: string
  sha1: string
  sha256: string
  sha384: string
  sha512: string
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function computeCrc32(bytes: Uint8Array): string {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0')
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

async function hashFile(file: File): Promise<FileHashResult> {
  const t0 = performance.now()
  const arrayBuffer = await file.arrayBuffer()
  const bytes = new Uint8Array(arrayBuffer)
  const crc32 = computeCrc32(bytes)

  const [sha1Buf, sha256Buf, sha384Buf, sha512Buf] = await Promise.all([
    crypto.subtle.digest('SHA-1', arrayBuffer),
    crypto.subtle.digest('SHA-256', arrayBuffer),
    crypto.subtle.digest('SHA-384', arrayBuffer),
    crypto.subtle.digest('SHA-512', arrayBuffer),
  ])

  return {
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
    crc32,
    sha1: bufferToHex(sha1Buf),
    sha256: bufferToHex(sha256Buf),
    sha384: bufferToHex(sha384Buf),
    sha512: bufferToHex(sha512Buf),
  }
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(2)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropHint: string
    pickPrimary: string
    pickCompare: string
    clearBtn: string
    computing: string
    statFile: string
    statSize: string
    statMime: string
    statTime: string
    verifyTitle: string
    verifyLabel: string
    verifyPlaceholder: string
    matchText: string
    mismatchText: string
    compareTitle: string
    compareMatch: string
    compareMismatch: string
    hashesTitle: string
    copySumLine: string
    uppercase: string
  }
> = {
  en: {
    dropTitle: 'Select or Drop a Local File to Hash',
    dropHint: '100% local Web Crypto SHA-1 / SHA-256 / SHA-384 / SHA-512 & CRC32 — your file never leaves this device',
    pickPrimary: 'Choose File',
    pickCompare: 'Compare 2nd File',
    clearBtn: 'Clear',
    computing: 'Computing cryptographic checksums...',
    statFile: 'File Name',
    statSize: 'File Size',
    statMime: 'MIME Type',
    statTime: 'Hash Time',
    verifyTitle: 'Checksum Verification',
    verifyLabel: 'Paste Expected Hash or sha256sum Line',
    verifyPlaceholder: 'Paste CRC32 / SHA-1 / SHA-256 / SHA-384 / SHA-512 digest here...',
    matchText: 'VERIFIED MATCH',
    mismatchText: 'MISMATCH — Digest does not match any computed algorithm',
    compareTitle: 'Two-File Comparison',
    compareMatch: 'Files are bit-for-bit identical (SHA-256 & CRC32 match)',
    compareMismatch: 'Files differ (SHA-256 mismatch)',
    hashesTitle: 'Computed Checksums',
    copySumLine: 'Copy sha256sum line',
    uppercase: 'UPPERCASE',
  },
  'zh-CN': {
    dropTitle: '拖入或选择本地文件计算校验和',
    dropHint: '本地调用 Web Crypto 同步计算 SHA-1 / SHA-256 / SHA-384 / SHA-512 与 CRC32，文件绝不上传',
    pickPrimary: '选择文件',
    pickCompare: '对比第二个文件',
    clearBtn: '清空',
    computing: '正在本地计算哈希校验和…',
    statFile: '文件名',
    statSize: '文件大小',
    statMime: '文件类型',
    statTime: '计算耗时',
    verifyTitle: '校验和真伪比对',
    verifyLabel: '粘贴官方公布的校验值或 sha256sum 整行',
    verifyPlaceholder: '粘贴 CRC32 / SHA-1 / SHA-256 / SHA-384 / SHA-512 摘要…',
    matchText: '校验一致 · MATCH',
    mismatchText: '校验不匹配 — 与所有已计算摘要均不一致',
    compareTitle: '双文件字节级比对结果',
    compareMatch: '两个文件逐字节完全一致（SHA-256 与 CRC32 均相同）',
    compareMismatch: '两个文件内容不一致（SHA-256 不同）',
    hashesTitle: '全部哈希校验和结果',
    copySumLine: '复制 sha256sum 行',
    uppercase: '大写显示',
  },
  ja: {
    dropTitle: 'ローカルファイルを選択またはドロップ',
    dropHint: 'Web Crypto により SHA-1 / SHA-256 / SHA-384 / SHA-512・CRC32 をローカル計算（アップロード不要）',
    pickPrimary: 'ファイルを選択',
    pickCompare: '2つ目のファイルと比較',
    clearBtn: 'クリア',
    computing: 'ハッシュ値を計算中...',
    statFile: 'ファイル名',
    statSize: 'サイズ',
    statMime: 'MIME タイプ',
    statTime: '計算時間',
    verifyTitle: 'チェックサム照合',
    verifyLabel: '期待するハッシュ値または sha256sum 行を貼り付け',
    verifyPlaceholder: 'CRC32 / SHA-1 / SHA-256 / SHA-384 / SHA-512 を入力...',
    matchText: '一致確認 (MATCH)',
    mismatchText: '不一致 — どのアルゴリズムのハッシュとも一致しません',
    compareTitle: '2ファイル比較結果',
    compareMatch: '2つのファイルは完全に同一です（SHA-256・CRC32 一致）',
    compareMismatch: 'ファイルの内容が異なります（SHA-256 不一致）',
    hashesTitle: '算出チェックサム一覧',
    copySumLine: 'sha256sum 行をコピー',
    uppercase: '大文字表示',
  },
}

export function FileChecksumVerifierTool() {
  const copy = useLocalizedCopy(COPY)
  const [primary, setPrimary] = useState<FileHashResult | null>(null)
  const [secondary, setSecondary] = useState<FileHashResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [expected, setExpected] = useState('')
  const [upper, setUpper] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const primaryRef = useRef<HTMLInputElement | null>(null)
  const compareRef = useRef<HTMLInputElement | null>(null)

  const processFile = async (file: File, target: 'primary' | 'secondary') => {
    setBusy(true)
    setError(null)
    try {
      const res = await hashFile(file)
      if (target === 'primary') setPrimary(res)
      else setSecondary(res)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const fmt = (h: string) => (upper ? h.toUpperCase() : h)

  const verifyMatch = useMemo(() => {
    if (!primary || !expected.trim()) return null
    // Extract first hex token of length >= 8 (supports full "hash  filename" sha256sum format)
    const token = expected.trim().split(/\s+/)[0].replace(/^0x/i, '').toLowerCase()
    if (!token) return null
    const pairs: Array<[string, string]> = [
      ['CRC32', primary.crc32],
      ['SHA-1', primary.sha1],
      ['SHA-256', primary.sha256],
      ['SHA-384', primary.sha384],
      ['SHA-512', primary.sha512],
    ]
    const matched = pairs.find(([, val]) => val === token)
    return matched ? { ok: true, algo: matched[0] } : { ok: false, algo: null }
  }, [primary, expected])

  const filesIdentical =
    primary && secondary ? primary.sha256 === secondary.sha256 && primary.crc32 === secondary.crc32 : null

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="WEB CRYPTO FILE HASH"
        title={copy.dropTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton size="sm" onClick={() => primaryRef.current?.click()} disabled={busy}>
              <FileUp className="h-3.5 w-3.5" />
              {copy.pickPrimary}
            </ToolButton>
            {primary && (
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() => compareRef.current?.click()}
                disabled={busy}
              >
                <Hash className="h-3.5 w-3.5" />
                {copy.pickCompare}
              </ToolButton>
            )}
            {(primary || secondary) && (
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPrimary(null)
                  setSecondary(null)
                  setExpected('')
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            )}
          </div>
        }
      >
        <input
          ref={primaryRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void processFile(f, 'primary')
            e.target.value = ''
          }}
        />
        <input
          ref={compareRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void processFile(f, 'secondary')
            e.target.value = ''
          }}
        />

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files?.[0]
            if (f) void processFile(f, primary ? 'secondary' : 'primary')
          }}
          onClick={() => primaryRef.current?.click()}
          className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/70 px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
        >
          <FileUp className="h-6 w-6 text-[var(--pt-accent)]" />
          <div className="text-xs font-semibold text-[var(--pt-ink)]">
            {busy ? copy.computing : copy.dropHint}
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </div>
        )}
      </ToolPanel>

      {primary && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statFile} value={primary.name} />
            <StatTile label={copy.statSize} value={formatBytes(primary.size)} sub={`${primary.size.toLocaleString()} B`} />
            <StatTile label={copy.statMime} value={primary.type} />
            <StatTile label={copy.statTime} value={`${primary.elapsedMs} ms`} />
          </div>

          <ToolPanel
            eyebrow="DIGESTS"
            title={copy.hashesTitle}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  size="sm"
                  variant={upper ? 'primary' : 'ghost'}
                  onClick={() => setUpper((u) => !u)}
                >
                  {copy.uppercase}
                </ToolButton>
                <CopyButton
                  value={`${fmt(primary.sha256)}  ${primary.name}`}
                  label={copy.copySumLine}
                />
              </div>
            }
          >
            <div className="space-y-2.5">
              {(
                [
                  ['CRC32', primary.crc32],
                  ['SHA-1', primary.sha1],
                  ['SHA-256', primary.sha256],
                  ['SHA-384', primary.sha384],
                  ['SHA-512', primary.sha512],
                ] as const
              ).map(([algo, val]) => (
                <div
                  key={algo}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <ToolBadge tone={algo === 'SHA-256' ? 'accent' : 'neutral'}>{algo}</ToolBadge>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {val.length * 4} bits
                      </span>
                    </div>
                    <div className="pt-mono mt-1 break-all text-xs text-[var(--pt-ink)]">
                      {fmt(val)}
                    </div>
                  </div>
                  <CopyButton value={fmt(val)} />
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel eyebrow="VERIFY" title={copy.verifyTitle}>
            <div className="space-y-3">
              <ToolField label={copy.verifyLabel}>
                <ToolInput
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                  placeholder={copy.verifyPlaceholder}
                  className="pt-mono text-xs"
                />
              </ToolField>

              {verifyMatch && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    verifyMatch.ok
                      ? 'border-[var(--pt-success)]/45 bg-[var(--pt-success)]/10 text-[var(--pt-ink)]'
                      : 'border-[var(--pt-danger)]/45 bg-[var(--pt-danger)]/10 text-[var(--pt-danger)]'
                  }`}
                >
                  {verifyMatch.ok ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[var(--pt-success)]" />
                      <span>
                        {copy.matchText} ({verifyMatch.algo})
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-4 w-4 text-[var(--pt-danger)]" />
                      <span>{copy.mismatchText}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </ToolPanel>
        </>
      )}

      {primary && secondary && filesIdentical !== null && (
        <ToolPanel eyebrow="DIFF" title={copy.compareTitle}>
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs font-semibold ${
              filesIdentical
                ? 'border-[var(--pt-success)]/45 bg-[var(--pt-success)]/10 text-[var(--pt-ink)]'
                : 'border-[var(--pt-danger)]/45 bg-[var(--pt-danger)]/10 text-[var(--pt-danger)]'
            }`}
          >
            {filesIdentical ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--pt-success)]" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-[var(--pt-danger)]" />
            )}
            <span>
              {primary.name} vs {secondary.name}:{' '}
              {filesIdentical ? copy.compareMatch : copy.compareMismatch}
            </span>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
