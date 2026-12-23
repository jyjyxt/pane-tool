import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

// GF(256) arithmetic with AES irreducible polynomial x^8 + x^4 + x^3 + x + 1 (0x11b)
function gfMul(a: number, b: number): number {
  let x = a & 0xff
  let y = b & 0xff
  let p = 0
  for (let i = 0; i < 8; i++) {
    if (y & 1) p ^= x
    const hi = x & 0x80
    x = (x << 1) & 0xff
    if (hi) x ^= 0x1b
    y >>= 1
  }
  return p
}

function gfPow(base: number, exp: number): number {
  let result = 1
  let b = base & 0xff
  let e = exp
  while (e > 0) {
    if (e & 1) result = gfMul(result, b)
    b = gfMul(b, b)
    e >>= 1
  }
  return result
}

function gfInv(a: number): number {
  if (a === 0) throw new Error('GF(256) division by zero')
  return gfPow(a, 254)
}

function crc16Ccitt(bytes: Uint8Array): number {
  let crc = 0xffff
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff
      else crc = (crc << 1) & 0xffff
    }
  }
  return crc
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

interface ParsedShare {
  version: number
  threshold: number
  total: number
  x: number
  y: Uint8Array
}

function splitSecret(secretText: string, threshold: number, total: number): string[] {
  const safeTotal = Math.max(2, Math.min(255, Math.floor(Number.isFinite(total) ? total : 2)))
  const safeThreshold = Math.max(
    2,
    Math.min(safeTotal, Math.floor(Number.isFinite(threshold) ? threshold : 2)),
  )
  const encoder = new TextEncoder()
  const raw = encoder.encode(secretText)
  // Append 2-byte CRC16 INSIDE the secret payload so information-theoretic secrecy is preserved
  const crc = crc16Ccitt(raw)
  const payload = new Uint8Array(raw.length + 2)
  payload.set(raw, 0)
  payload[raw.length] = (crc >> 8) & 0xff
  payload[raw.length + 1] = crc & 0xff

  const shareBuffers: Uint8Array[] = Array.from(
    { length: safeTotal },
    () => new Uint8Array(payload.length),
  )
  const randomCoeffs = new Uint8Array(payload.length * (safeThreshold - 1))
  for (let off = 0; off < randomCoeffs.length; off += 65536) {
    crypto.getRandomValues(randomCoeffs.subarray(off, Math.min(off + 65536, randomCoeffs.length)))
  }

  let rndCursor = 0
  for (let byteIdx = 0; byteIdx < payload.length; byteIdx++) {
    const coeffs = new Uint8Array(safeThreshold)
    coeffs[0] = payload[byteIdx]
    for (let c = 1; c < safeThreshold; c++) {
      coeffs[c] = randomCoeffs[rndCursor++]
    }
    for (let s = 0; s < safeTotal; s++) {
      const x = s + 1 // 1..safeTotal (never 0)
      let y = 0
      for (let c = safeThreshold - 1; c >= 0; c--) {
        y = gfMul(y, x) ^ coeffs[c]
      }
      shareBuffers[s][byteIdx] = y
    }
  }

  return shareBuffers.map((buf, idx) => {
    const xHex = String(idx + 1).padStart(2, '0')
    return `sss1-${safeThreshold}of${safeTotal}-${xHex}-${bytesToBase64Url(buf)}`
  })
}

function parseShareToken(line: string): ParsedShare | null {
  const trimmed = line.trim()
  const m = trimmed.match(/^sss(\d+)-(\d+)of(\d+)-(\d{2})-([A-Za-z0-9_-]+)$/)
  if (!m) return null
  const version = Number(m[1])
  const threshold = Number(m[2])
  const total = Number(m[3])
  const x = Number(m[4])
  if (version !== 1 || threshold < 2 || total < threshold || x < 1 || x > 255) return null
  try {
    const y = base64UrlToBytes(m[5])
    if (y.length < 3) return null
    return { version, threshold, total, x, y }
  } catch {
    return null
  }
}

function combineShares(shares: ParsedShare[]): {
  ok: boolean
  secret?: string
  checksumVerified?: boolean
  error?: string
} {
  if (shares.length < 2) {
    return { ok: false, error: 'Provide at least 2 valid share tokens.' }
  }
  const expectedLen = shares[0].y.length
  const expectedThreshold = shares[0].threshold
  const seenX = new Set<number>()
  for (const sh of shares) {
    if (sh.y.length !== expectedLen) {
      return { ok: false, error: 'Share payload lengths do not match (shares from different secrets?).' }
    }
    if (seenX.has(sh.x)) {
      return { ok: false, error: `Duplicate share index #${sh.x} detected.` }
    }
    seenX.add(sh.x)
  }

  if (shares.length < expectedThreshold) {
    return {
      ok: false,
      error: `Need at least ${expectedThreshold} distinct shares (currently have ${shares.length}).`,
    }
  }

  const subset = shares.slice(0, expectedThreshold)
  const k = subset.length

  // Precompute Lagrange basis multipliers L_j(0) = prod_{m != j} x_m / (x_m ^ x_j)
  const lagrange: number[] = []
  for (let j = 0; j < k; j++) {
    let num = 1
    let den = 1
    for (let m = 0; m < k; m++) {
      if (m === j) continue
      num = gfMul(num, subset[m].x)
      den = gfMul(den, subset[m].x ^ subset[j].x)
    }
    lagrange.push(gfMul(num, gfInv(den)))
  }

  const recovered = new Uint8Array(expectedLen)
  for (let byteIdx = 0; byteIdx < expectedLen; byteIdx++) {
    let val = 0
    for (let j = 0; j < k; j++) {
      val ^= gfMul(subset[j].y[byteIdx], lagrange[j])
    }
    recovered[byteIdx] = val
  }

  const data = recovered.subarray(0, expectedLen - 2)
  const storedCrc = (recovered[expectedLen - 2] << 8) | recovered[expectedLen - 1]
  const actualCrc = crc16Ccitt(data)
  const checksumVerified = storedCrc === actualCrc

  if (!checksumVerified) {
    return {
      ok: false,
      checksumVerified: false,
      error: 'Integrity check failed: shares appear corrupted, altered, or belong to different secrets.',
    }
  }

  try {
    const secret = new TextDecoder('utf-8', { fatal: true }).decode(data)
    return { ok: true, secret, checksumVerified: true }
  } catch {
    return { ok: false, checksumVerified: false, error: 'Recovered bytes are not valid UTF-8.' }
  }
}

const SAMPLE_SECRET = 'panetool-vault-master-key-2026-alpha'

const COPY: Record<
  LocaleId,
  {
    tabSplit: string
    tabCombine: string
    secretLabel: string
    secretPlaceholder: string
    thresholdLabel: string
    totalLabel: string
    generateBtn: string
    sharesTitle: string
    sharesHint: string
    copyAllBtn: string
    testCombineBtn: string
    combineInputTitle: string
    combineHint: string
    recoveredTitle: string
    statScheme: string
    statBytes: string
    statField: string
    statStatus: string
    verifiedBadge: string
    failedBadge: string
    securityNote: string
    sharePrefix: string
    validSharesCount: string
    sampleBtn: string
    clearBtn: string
    combineEmptyHint: string
    readyBadge: string
  }
> = {
  en: {
    tabSplit: 'Split Secret (M-of-N)',
    tabCombine: 'Reconstruct Secret',
    secretLabel: 'Secret Message / Seed Phrase / Recovery Key',
    secretPlaceholder: 'Enter sensitive text, API key, or recovery phrase...',
    thresholdLabel: 'Threshold M (Required to Recover)',
    totalLabel: 'Total Shares N (Generated)',
    generateBtn: 'Generate New Shares',
    sharesTitle: 'Generated Shamir Shares',
    sharesHint: 'Distribute each share to a separate trustee or vault. Any M shares reconstruct the secret; fewer than M reveal zero bits.',
    copyAllBtn: 'Copy All',
    testCombineBtn: 'Test Recovery with First M Shares',
    combineInputTitle: 'Paste Any M Shares (one per line)',
    combineHint: 'Order does not matter. Internal CRC-16 verifies authentic reconstruction.',
    recoveredTitle: 'Reconstructed Secret',
    statScheme: 'Threshold Scheme',
    statBytes: 'Secret Length',
    statField: 'Finite Field',
    statStatus: 'Integrity',
    verifiedBadge: 'CRC-16 Verified',
    failedBadge: 'Mismatch / Incomplete',
    securityNote: '100% local GF(256) arithmetic using Web Crypto CSPRNG. No secret ever leaves your browser.',
    sharePrefix: 'Share',
    validSharesCount: 'Valid Shares Parsed',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    combineEmptyHint: 'Paste at least M share tokens on the left to reconstruct the original secret.',
    readyBadge: 'Ready',
  },
  'zh-CN': {
    tabSplit: '拆分密钥（M-of-N 门限）',
    tabCombine: '恢复原始密钥',
    secretLabel: '待拆分的敏感文本 / 助记词 / 恢复密钥',
    secretPlaceholder: '输入 API 密钥、钱包助记词、主密码或机密备忘...',
    thresholdLabel: '恢复门限 M（最少需要几份）',
    totalLabel: '总分片数 N（共生成几份）',
    generateBtn: '重新随机生成分片',
    sharesTitle: '已生成的 Shamir 密钥分片',
    sharesHint: '请将各分片交由不同保管人或物理介质保存。凑齐任意 M 份即可恢复，少于 M 份在信息论上零泄露。',
    copyAllBtn: '复制全部',
    testCombineBtn: '用前 M 份测试还原',
    combineInputTitle: '粘贴任意 M 份分片码（每行一份）',
    combineHint: '分片顺序不限；内置于密文内的 CRC-16 校验码可自动验证还原真伪。',
    recoveredTitle: '还原结果',
    statScheme: '门限方案',
    statBytes: '明文字节',
    statField: '有限域',
    statStatus: '完整性',
    verifiedBadge: 'CRC-16 校验通过',
    failedBadge: '分片不足或被篡改',
    securityNote: '基于浏览器原生 Web Crypto CSPRNG 与 GF(256) 有限域本地运算，绝不上传任何数据。',
    sharePrefix: '分片',
    validSharesCount: '已识别有效分片',
    sampleBtn: '示例',
    clearBtn: '清空',
    combineEmptyHint: '请在左侧粘贴至少 M 份分片码以还原原始密钥。',
    readyBadge: '待输入',
  },
  ja: {
    tabSplit: '秘密を分散（M-of-N）',
    tabCombine: '秘密を復元',
    secretLabel: '分割する秘密情報・シードフレーズ・APIキー',
    secretPlaceholder: 'シードフレーズやマスターパスワードを入力...',
    thresholdLabel: '復元しきい値 M（必要シェア数）',
    totalLabel: '総シェア数 N（発行枚数）',
    generateBtn: '新しいシェアを生成',
    sharesTitle: '生成された Shamir シェア',
    sharesHint: '各シェアを別の保管場所へ分散してください。任意の M 枚で復元でき、M 枚未満では情報理論的に一切漏洩しません。',
    copyAllBtn: 'すべてコピー',
    testCombineBtn: '最初の M 枚で復元テスト',
    combineInputTitle: '任意の M 枚のシェアを貼り付け（1行1枚）',
    combineHint: '順不同。ペイロード内蔵 CRC-16 により改ざん・誤入力を自動検証します。',
    recoveredTitle: '復元された秘密情報',
    statScheme: 'しきい値方式',
    statBytes: '秘密バイト長',
    statField: '有限体',
    statStatus: '検証結果',
    verifiedBadge: 'CRC-16 検証OK',
    failedBadge: '不足または不一致',
    securityNote: 'Web Crypto CSPRNG と GF(256) 有限体による完全ローカル計算。通信ゼロで動作します。',
    sharePrefix: 'シェア',
    validSharesCount: '有効シェア認識数',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    combineEmptyHint: '左側に M 枚以上のシェアを貼り付けて元の秘密を復元してください。',
    readyBadge: '待機中',
  },
}

export function ShamirSecretSharingTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<'split' | 'combine'>('split')
  const [secret, setSecret] = useState('')
  const [threshold, setThreshold] = useState(3)
  const [total, setTotal] = useState(5)
  const [nonce, setNonce] = useState(0)
  const [combineInput, setCombineInput] = useState('')

  const safeTotal = Math.max(2, Math.min(20, Math.floor(Number.isFinite(total) ? total : 2)))
  const safeThreshold = Math.max(
    2,
    Math.min(safeTotal, Math.floor(Number.isFinite(threshold) ? threshold : 2)),
  )

  const shares = useMemo(() => {
    void nonce
    if (!secret) return []
    return splitSecret(secret, safeThreshold, safeTotal)
  }, [secret, safeThreshold, safeTotal, nonce])

  const parsedCombineShares = useMemo(() => {
    const out: ParsedShare[] = []
    for (const line of combineInput.split('\n')) {
      const p = parseShareToken(line)
      if (p) out.push(p)
    }
    return out
  }, [combineInput])

  const combineResult = useMemo(
    () => combineShares(parsedCombineShares),
    [parsedCombineShares],
  )

  const secretByteLen = useMemo(() => new TextEncoder().encode(secret).length, [secret])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statScheme} value={`${safeThreshold} of ${safeTotal}`} />
        <StatTile label={copy.statBytes} value={`${secretByteLen} B`} />
        <StatTile label={copy.statField} value="GF(2⁸) 0x11B" />
        <StatTile
          label={copy.statStatus}
          value={
            mode === 'split'
              ? `${shares.length} shares`
              : combineResult.ok
                ? copy.verifiedBadge
                : `${parsedCombineShares.length} parsed`
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ToolButton
            variant={mode === 'split' ? 'primary' : 'secondary'}
            onClick={() => setMode('split')}
          >
            <Lock className="h-3.5 w-3.5" />
            {copy.tabSplit}
          </ToolButton>
          <ToolButton
            variant={mode === 'combine' ? 'primary' : 'secondary'}
            onClick={() => setMode('combine')}
          >
            <Unlock className="h-3.5 w-3.5" />
            {copy.tabCombine}
          </ToolButton>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--pt-accent)]" />
          <span>{copy.securityNote}</span>
        </div>
      </div>

      {mode === 'split' ? (
        <div className="grid gap-4 lg:grid-cols-5">
          <ToolPanel
            title={copy.tabSplit}
            className="lg:col-span-2"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton size="sm" variant="ghost" onClick={() => setSecret(SAMPLE_SECRET)}>
                  {copy.sampleBtn}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => setSecret('')}>
                  {copy.clearBtn}
                </ToolButton>
                <ToolButton size="sm" variant="primary" onClick={() => setNonce((n) => n + 1)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  {copy.generateBtn}
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-3.5">
              <ToolField label={copy.secretLabel}>
                <ToolTextarea
                  rows={5}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={SAMPLE_SECRET}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.thresholdLabel} hint="2–20">
                  <ToolInput
                    type="number"
                    min={2}
                    max={safeTotal}
                    value={safeThreshold}
                    onChange={(e) => {
                      const parsed = Number(e.target.value)
                      const val = Math.max(
                        2,
                        Math.min(20, Math.floor(Number.isFinite(parsed) ? parsed : 2)),
                      )
                      setThreshold(val)
                      if (val > total) setTotal(val)
                    }}
                    className="w-full pt-mono"
                  />
                </ToolField>
                <ToolField label={copy.totalLabel} hint="2–20">
                  <ToolInput
                    type="number"
                    min={2}
                    max={20}
                    value={safeTotal}
                    onChange={(e) => {
                      const parsed = Number(e.target.value)
                      const val = Math.max(
                        2,
                        Math.min(20, Math.floor(Number.isFinite(parsed) ? parsed : 2)),
                      )
                      setTotal(val)
                      if (threshold > val) setThreshold(val)
                    }}
                    className="w-full pt-mono"
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  [2, 3],
                  [3, 5],
                  [4, 7],
                  [5, 9],
                ].map(([m, n]) => (
                  <ToolButton
                    key={`${m}-${n}`}
                    size="sm"
                    variant={safeThreshold === m && safeTotal === n ? 'primary' : 'ghost'}
                    onClick={() => {
                      setThreshold(m)
                      setTotal(n)
                    }}
                  >
                    {m}-of-{n}
                  </ToolButton>
                ))}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.sharesTitle}
            eyebrow={copy.sharesHint}
            className="lg:col-span-3"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="secondary"
                  disabled={shares.length < safeThreshold}
                  onClick={() => {
                    setCombineInput(shares.slice(0, safeThreshold).join('\n'))
                    setMode('combine')
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {copy.testCombineBtn}
                </ToolButton>
                <CopyButton value={shares.join('\n')} label={copy.copyAllBtn} />
              </div>
            }
          >
            <div className="space-y-2">
              {shares.map((token, idx) => (
                <div
                  key={`${idx}-${token.slice(0, 18)}`}
                  className="flex items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-center gap-1.5">
                      <ToolBadge tone="accent">
                        {copy.sharePrefix} #{idx + 1}
                      </ToolBadge>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        x = {idx + 1}
                      </span>
                    </div>
                    <div className="truncate pt-mono text-xs text-[var(--pt-ink)]">{token}</div>
                  </div>
                  <CopyButton value={token} />
                </div>
              ))}
            </div>
          </ToolPanel>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolPanel
            title={copy.combineInputTitle}
            eyebrow={copy.combineHint}
            actions={
              <ToolBadge tone={parsedCombineShares.length >= 2 ? 'accent' : 'neutral'}>
                {copy.validSharesCount}: {parsedCombineShares.length}
              </ToolBadge>
            }
          >
            <ToolTextarea
              rows={9}
              value={combineInput}
              onChange={(e) => setCombineInput(e.target.value)}
              placeholder="sss1-3of5-01-..."
              className="w-full pt-mono text-xs leading-relaxed"
            />
          </ToolPanel>

          <ToolPanel
            title={copy.recoveredTitle}
            actions={
              combineResult.ok ? (
                <ToolBadge tone="success">
                  <CheckCircle2 className="h-3 w-3" />
                  {copy.verifiedBadge}
                </ToolBadge>
              ) : !combineInput.trim() ? (
                <ToolBadge tone="neutral">{copy.readyBadge}</ToolBadge>
              ) : (
                <ToolBadge tone="danger">
                  <AlertTriangle className="h-3 w-3" />
                  {copy.failedBadge}
                </ToolBadge>
              )
            }
          >
            {combineResult.ok ? (
              <CodeOutput value={combineResult.secret ?? ''} className="min-h-[180px]" />
            ) : !combineInput.trim() ? (
              <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-dashed border-[var(--pt-border)] p-4 text-center text-xs text-[var(--pt-ink-muted)]">
                <span>{copy.combineEmptyHint}</span>
              </div>
            ) : (
              <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-dashed border-[var(--pt-border)] p-4 text-center text-xs text-[var(--pt-ink-muted)]">
                <AlertTriangle className="h-5 w-5 text-[var(--pt-danger)]" />
                <span>{combineResult.error}</span>
              </div>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
