import { KeyRound, RefreshCw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SshKeyAlg = 'ecdsa-p256' | 'rsa-2048' | 'rsa-4096'

interface ParsedSshKey {
  keyType: string
  algorithmLabel: string
  bitSize: number
  comment: string
  sha256Fingerprint: string
  md5Fingerprint: string
  randomart: string
  blobSize: number
}

const SAMPLE_SSH_KEY =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl demo@panetool.com'

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4)
  return base64ToBytes(padded)
}

function encodeSshString(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + bytes.length)
  new DataView(out.buffer).setUint32(0, bytes.length, false)
  out.set(bytes, 4)
  return out
}

function encodeSshMpint(raw: Uint8Array): Uint8Array {
  let start = 0
  while (start < raw.length && raw[start] === 0) start++
  const trimmed = raw.slice(start)
  if (trimmed.length === 0) return encodeSshString(new Uint8Array(0))
  if (trimmed[0] & 0x80) {
    const prefixed = new Uint8Array(trimmed.length + 1)
    prefixed.set(trimmed, 1)
    return encodeSshString(prefixed)
  }
  return encodeSshString(trimmed)
}

function concatBytes(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = parts.reduce((sum, p) => sum + p.length, 0)
  const out = new Uint8Array(total)
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}

function readSshFields(blob: Uint8Array): Uint8Array[] {
  const view = new DataView(blob.buffer, blob.byteOffset, blob.byteLength)
  const fields: Uint8Array[] = []
  let offset = 0
  while (offset + 4 <= blob.length) {
    const len = view.getUint32(offset, false)
    offset += 4
    if (offset + len > blob.length) throw new Error('Truncated OpenSSH key blob')
    fields.push(blob.slice(offset, offset + len))
    offset += len
  }
  if (offset !== blob.length || fields.length === 0) {
    throw new Error('Malformed OpenSSH binary wire format')
  }
  return fields
}

/** Pure-TS RFC 1321 MD5 for legacy OpenSSH colon-hex fingerprint display. */
function md5Bytes(input: Uint8Array): Uint8Array {
  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ]
  const K = new Uint32Array(64)
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0

  const bitLen = input.length * 8
  const padLen = ((56 - ((input.length + 1) % 64)) + 64) % 64
  const msg = new Uint8Array(input.length + 1 + padLen + 8)
  msg.set(input)
  msg[input.length] = 0x80
  const dv = new DataView(msg.buffer)
  dv.setUint32(msg.length - 8, bitLen >>> 0, true)
  dv.setUint32(msg.length - 4, Math.floor(bitLen / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < msg.length; offset += 64) {
    const M = new Uint32Array(16)
    for (let j = 0; j < 16; j++) M[j] = dv.getUint32(offset + j * 4, true)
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
      const sum = (A + F + K[i] + M[g]) >>> 0
      const rot = ((sum << s[i]) | (sum >>> (32 - s[i]))) >>> 0
      A = D
      D = C
      C = B
      B = (B + rot) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const out = new Uint8Array(16)
  const outDv = new DataView(out.buffer)
  outDv.setUint32(0, a0, true)
  outDv.setUint32(4, b0, true)
  outDv.setUint32(8, c0, true)
  outDv.setUint32(12, d0, true)
  return out
}

/** OpenSSH Drunken Bishop randomart visualizer (matches `ssh-keygen -lv`). */
function buildRandomart(digest: Uint8Array, title: string, hashLabel: string): string {
  const W = 17
  const H = 9
  const field = Array.from({ length: H }, () => new Uint8Array(W))
  const startX = 8
  const startY = 4
  let x = startX
  let y = startY

  for (const byte of digest) {
    for (let shift = 0; shift < 8; shift += 2) {
      const pair = (byte >> shift) & 0x03
      const dx = pair & 1 ? 1 : -1
      const dy = pair & 2 ? 1 : -1
      x = Math.max(0, Math.min(W - 1, x + dx))
      y = Math.max(0, Math.min(H - 1, y + dy))
      field[y][x] = Math.min(14, field[y][x] + 1)
    }
  }

  const chars = ' .o+=*BOX@%&#/^'
  const headerTag = `[${title}]`
  const padTotal = Math.max(0, W - headerTag.length)
  const padLeft = Math.floor(padTotal / 2)
  const top = `+${'-'.repeat(padLeft)}${headerTag}${'-'.repeat(padTotal - padLeft)}+`

  const footerTag = `[${hashLabel}]`
  const fPad = Math.max(0, W - footerTag.length)
  const fLeft = Math.floor(fPad / 2)
  const bottom = `+${'-'.repeat(fLeft)}${footerTag}${'-'.repeat(fPad - fLeft)}+`

  const rows = field.map((row, ry) => {
    let line = '|'
    for (let rx = 0; rx < W; rx++) {
      if (rx === startX && ry === startY) line += 'S'
      else if (rx === x && ry === y) line += 'E'
      else line += chars[row[rx]] ?? '^'
    }
    return `${line}|`
  })

  return [top, ...rows, bottom].join('\n')
}

async function parseOpenSshPublicKey(rawLine: string): Promise<ParsedSshKey> {
  const trimmed = rawLine.trim()
  if (!trimmed) throw new Error('Empty key input')
  const tokens = trimmed.split(/\s+/)
  if (tokens.length < 2) {
    throw new Error('Expected format: <key-type> <base64-blob> [comment]')
  }
  const [declaredType, b64, ...commentParts] = tokens
  const blob = base64ToBytes(b64)
  const fields = readSshFields(blob)
  const embeddedType = new TextDecoder().decode(fields[0])
  if (embeddedType !== declaredType) {
    throw new Error(`Key type mismatch: header "${declaredType}" vs blob "${embeddedType}"`)
  }

  let algorithmLabel = embeddedType
  let bitSize = 0
  let artTitle = embeddedType

  if (embeddedType === 'ssh-ed25519') {
    algorithmLabel = 'ED25519'
    bitSize = (fields[1]?.length ?? 32) * 8
    artTitle = `ED25519 ${bitSize}`
  } else if (embeddedType === 'ssh-rsa') {
    algorithmLabel = 'RSA'
    const n = fields[2] ?? new Uint8Array(0)
    const stripped = n[0] === 0 ? n.slice(1) : n
    bitSize = stripped.length * 8
    artTitle = `RSA ${bitSize}`
  } else if (embeddedType.startsWith('ecdsa-sha2-nistp')) {
    const bits = Number(embeddedType.replace('ecdsa-sha2-nistp', '')) || 256
    algorithmLabel = `ECDSA P-${bits}`
    bitSize = bits
    artTitle = `ECDSA ${bits}`
  } else {
    bitSize = blob.length * 8
  }

  const sha256Buf = await crypto.subtle.digest('SHA-256', blob)
  const sha256Bytes = new Uint8Array(sha256Buf)
  const sha256Fingerprint = `SHA256:${bytesToBase64(sha256Bytes).replace(/=+$/, '')}`

  const md5 = md5Bytes(blob)
  const md5Fingerprint = `MD5:${Array.from(md5, (b) => b.toString(16).padStart(2, '0')).join(':')}`
  const randomart = buildRandomart(sha256Bytes, artTitle, 'SHA256')

  return {
    keyType: embeddedType,
    algorithmLabel,
    bitSize,
    comment: commentParts.join(' '),
    sha256Fingerprint,
    md5Fingerprint,
    randomart,
    blobSize: blob.length,
  }
}

function toPem(der: ArrayBuffer, label: string): string {
  const b64 = bytesToBase64(new Uint8Array(der))
  const lines = b64.match(/.{1,64}/g) ?? []
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

async function generateSshKeypair(
  alg: SshKeyAlg,
  comment: string,
): Promise<{ publicKeyLine: string; privatePem: string }> {
  const enc = new TextEncoder()
  const cleanComment = comment.trim()

  if (alg === 'ecdsa-p256') {
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify'],
    )
    const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
    const x = base64UrlToBytes(jwk.x!)
    const y = base64UrlToBytes(jwk.y!)
    const q = new Uint8Array(1 + x.length + y.length)
    q[0] = 0x04
    q.set(x, 1)
    q.set(y, 1 + x.length)
    const keyType = 'ecdsa-sha2-nistp256'
    const blob = concatBytes([
      encodeSshString(enc.encode(keyType)),
      encodeSshString(enc.encode('nistp256')),
      encodeSshString(q),
    ])
    const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey)
    return {
      publicKeyLine: `${keyType} ${bytesToBase64(blob)}${cleanComment ? ` ${cleanComment}` : ''}`,
      privatePem: toPem(pkcs8, 'PRIVATE KEY'),
    }
  }

  const modulusLength = alg === 'rsa-4096' ? 4096 : 2048
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  const e = base64UrlToBytes(jwk.e!)
  const n = base64UrlToBytes(jwk.n!)
  const keyType = 'ssh-rsa'
  const blob = concatBytes([
    encodeSshString(enc.encode(keyType)),
    encodeSshMpint(e),
    encodeSshMpint(n),
  ])
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey)
  return {
    publicKeyLine: `${keyType} ${bytesToBase64(blob)}${cleanComment ? ` ${cleanComment}` : ''}`,
    privatePem: toPem(pkcs8, 'PRIVATE KEY'),
  }
}

interface Copy {
  inspectEyebrow: string
  inspectTitle: string
  inputLabel: string
  inputPlaceholder: string
  loadSample: string
  algStat: string
  bitsStat: string
  blobStat: string
  commentStat: string
  noneComment: string
  sha256Label: string
  md5Label: string
  randomartLabel: string
  genEyebrow: string
  genTitle: string
  genAlgLabel: string
  genCommentLabel: string
  genButton: string
  generating: string
  generatedPubLabel: string
  generatedPrivLabel: string
  localNote: string
  clearBtn: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    inspectEyebrow: 'B-17 · OpenSSH Wire Format',
    inspectTitle: 'SSH Public Key Inspector',
    inputLabel: 'Paste OpenSSH Public Key (ssh-ed25519 / ssh-rsa / ecdsa-sha2-nistp256)',
    inputPlaceholder: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... user@host',
    loadSample: 'Load Sample',
    algStat: 'Algorithm',
    bitsStat: 'Key Size',
    blobStat: 'Blob Bytes',
    commentStat: 'Comment',
    noneComment: '(none)',
    sha256Label: 'SHA-256 Fingerprint (OpenSSH Standard)',
    md5Label: 'MD5 Fingerprint (Legacy Colon Hex)',
    randomartLabel: 'Visual Randomart (ssh-keygen -lv)',
    genEyebrow: 'Web Crypto Local Keygen',
    genTitle: 'Generate New SSH Keypair',
    genAlgLabel: 'Algorithm',
    genCommentLabel: 'Key Comment (Email / Label)',
    genButton: 'Generate Keypair',
    generating: 'Generating…',
    generatedPubLabel: 'Generated OpenSSH Public Key (authorized_keys)',
    generatedPrivLabel: 'Generated Private Key (PKCS#8 PEM)',
    localNote: 'Generated 100% locally via Web Crypto API — private keys never leave your browser.',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    inspectEyebrow: 'B-17 · OpenSSH 公钥解析',
    inspectTitle: 'SSH 公钥指纹校验器',
    inputLabel: '粘贴 OpenSSH 公钥（支持 ssh-ed25519 / ssh-rsa / ecdsa-sha2-nistp256）',
    inputPlaceholder: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... user@host',
    loadSample: '加载示例公钥',
    algStat: '密钥算法',
    bitsStat: '密钥位数',
    blobStat: '二进制长度',
    commentStat: '备注标识',
    noneComment: '（无）',
    sha256Label: 'SHA-256 指纹（OpenSSH 现代标准）',
    md5Label: 'MD5 指纹（兼容十六进制格式）',
    randomartLabel: '可视化指纹字符画（ssh-keygen -lv）',
    genEyebrow: 'Web Crypto 离线生成',
    genTitle: '本地生成 SSH 密钥对',
    genAlgLabel: '密钥算法',
    genCommentLabel: '公钥备注（邮箱或主机名）',
    genButton: '生成密钥对',
    generating: '生成中…',
    generatedPubLabel: '生成的 OpenSSH 公钥（可直接写入 authorized_keys）',
    generatedPrivLabel: '生成的私钥（PKCS#8 PEM 格式）',
    localNote: '密钥完全由浏览器 Web Crypto API 本地生成，私钥绝不上传至任何服务器。',
    clearBtn: '清空',
  },
  ja: {
    inspectEyebrow: 'B-17 · OpenSSH 鍵解析',
    inspectTitle: 'SSH 公開鍵＆フィンガープリント解析',
    inputLabel: 'OpenSSH 公開鍵を貼り付け（ssh-ed25519 / ssh-rsa / ecdsa-sha2-nistp256）',
    inputPlaceholder: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... user@host',
    loadSample: 'サンプル読込',
    algStat: 'アルゴリズム',
    bitsStat: '鍵長',
    blobStat: 'バイト数',
    commentStat: 'コメント',
    noneComment: '（なし）',
    sha256Label: 'SHA-256 フィンガープリント（標準）',
    md5Label: 'MD5 フィンガープリント（コロン区切り）',
    randomartLabel: 'ビジュアル Randomart（ssh-keygen -lv）',
    genEyebrow: 'Web Crypto ローカル鍵生成',
    genTitle: 'SSH 鍵ペアを生成',
    genAlgLabel: 'アルゴリズム',
    genCommentLabel: 'コメント（メール／ラベル）',
    genButton: '鍵ペアを生成',
    generating: '生成中…',
    generatedPubLabel: '生成された OpenSSH 公開鍵（authorized_keys 用）',
    generatedPrivLabel: '生成された秘密鍵（PKCS#8 PEM）',
    localNote: 'Web Crypto API でブラウザ内完結生成。秘密鍵が外部送信されることはありません。',
    clearBtn: 'クリア',
  },
}

export function SshKeyInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [inputKey, setInputKey] = useState('')
  const [parsed, setParsed] = useState<ParsedSshKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [genAlg, setGenAlg] = useState<SshKeyAlg>('ecdsa-p256')
  const [genComment, setGenComment] = useState('dev@panetool.local')
  const [generating, setGenerating] = useState(false)
  const [generatedPub, setGeneratedPub] = useState('')
  const [generatedPriv, setGeneratedPriv] = useState('')

  useEffect(() => {
    if (!inputKey.trim()) {
      setParsed(null)
      setError(null)
      return
    }
    let cancelled = false
    parseOpenSshPublicKey(inputKey)
      .then((res) => {
        if (!cancelled) {
          setParsed(res)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setParsed(null)
          setError(err instanceof Error ? err.message : String(err))
        }
      })
    return () => {
      cancelled = true
    }
  }, [inputKey])

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const { publicKeyLine, privatePem } = await generateSshKeypair(genAlg, genComment)
      setInputKey(publicKeyLine)
      setGeneratedPub(publicKeyLine)
      setGeneratedPriv(privatePem)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={copy.inspectEyebrow}
        title={copy.inspectTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton variant="secondary" size="sm" onClick={() => setInputKey(SAMPLE_SSH_KEY)}>
              {copy.loadSample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInputKey('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <ToolField label={copy.inputLabel}>
            <ToolTextarea
              rows={3}
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder={SAMPLE_SSH_KEY}
              className="pt-mono text-xs"
            />
          </ToolField>

          {error && <ToolBadge tone="danger">{error}</ToolBadge>}

          {parsed && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <StatTile label={copy.algStat} value={parsed.algorithmLabel} />
                <StatTile label={copy.bitsStat} value={`${parsed.bitSize} bit`} />
                <StatTile label={copy.blobStat} value={`${parsed.blobSize} B`} />
                <StatTile label={copy.commentStat} value={parsed.comment || copy.noneComment} />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,1fr)]">
                <div className="space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="pt-label">{copy.sha256Label}</span>
                      <CopyButton value={parsed.sha256Fingerprint} />
                    </div>
                    <CodeOutput value={parsed.sha256Fingerprint} />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="pt-label">{copy.md5Label}</span>
                      <CopyButton value={parsed.md5Fingerprint} />
                    </div>
                    <CodeOutput value={parsed.md5Fingerprint} />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.randomartLabel}</span>
                    <CopyButton value={parsed.randomart} />
                  </div>
                  <CodeOutput value={parsed.randomart} />
                </div>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.genEyebrow}
        title={copy.genTitle}
        actions={
          <ToolBadge tone="success">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>100% Local</span>
          </ToolBadge>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[220px_minmax(0,1fr)_auto] sm:items-end">
            <ToolField label={copy.genAlgLabel}>
              <ToolSelect value={genAlg} onChange={(e) => setGenAlg(e.target.value as SshKeyAlg)}>
                <option value="ecdsa-p256">ECDSA P-256 (ecdsa-sha2-nistp256)</option>
                <option value="rsa-2048">RSA 2048-bit (ssh-rsa)</option>
                <option value="rsa-4096">RSA 4096-bit (ssh-rsa)</option>
              </ToolSelect>
            </ToolField>
            <ToolField label={copy.genCommentLabel}>
              <ToolInput
                value={genComment}
                onChange={(e) => setGenComment(e.target.value)}
                placeholder="user@example.com"
              />
            </ToolField>
            <ToolButton variant="primary" onClick={() => void handleGenerate()} disabled={generating}>
              {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>{generating ? copy.generating : copy.genButton}</span>
            </ToolButton>
          </div>

          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.localNote}</p>

          {generatedPriv && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="pt-label">{copy.generatedPubLabel}</span>
                  <CopyButton value={generatedPub} />
                </div>
                <CodeOutput value={generatedPub} />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="pt-label">{copy.generatedPrivLabel}</span>
                  <CopyButton value={generatedPriv} />
                </div>
                <CodeOutput value={generatedPriv} />
              </div>
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
