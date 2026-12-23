import {
  Download,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const MAGIC = new Uint8Array([0x50, 0x54, 0x45, 0x4e, 0x43, 0x31]) // "PTENC1"
const HEADER_LEN = 6 + 4 + 16 + 12 // 38 bytes

interface EnvelopeInfo {
  isEncryptedEnvelope: boolean
  iterations: number
  saltHex: string
  ivHex: string
  ciphertextBytes: number
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function inspectEnvelope(bytes: Uint8Array): EnvelopeInfo | null {
  if (bytes.byteLength < HEADER_LEN + 16) return null
  for (let i = 0; i < MAGIC.length; i++) {
    if (bytes[i] !== MAGIC[i]) return null
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const iterations = view.getUint32(6, false)
  const salt = bytes.subarray(10, 26)
  const iv = bytes.subarray(26, 38)
  return {
    isEncryptedEnvelope: true,
    iterations,
    saltHex: toHex(salt),
    ivHex: toHex(iv),
    ciphertextBytes: bytes.byteLength - HEADER_LEN,
  }
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  )
}

async function encryptFilePayload(
  fileBytes: Uint8Array,
  fileName: string,
  mimeType: string,
  password: string,
  iterations: number,
): Promise<{ outBytes: Uint8Array; saltHex: string; ivHex: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKey(password, salt, iterations, ['encrypt'])

  const metaJson = new TextEncoder().encode(
    JSON.stringify({ name: fileName, type: mimeType || 'application/octet-stream', size: fileBytes.byteLength }),
  )
  const plaintext = new Uint8Array(4 + metaJson.byteLength + fileBytes.byteLength)
  new DataView(plaintext.buffer).setUint32(0, metaJson.byteLength, false)
  plaintext.set(metaJson, 4)
  plaintext.set(fileBytes, 4 + metaJson.byteLength)

  const header = new Uint8Array(HEADER_LEN)
  header.set(MAGIC, 0)
  new DataView(header.buffer).setUint32(6, iterations, false)
  header.set(salt, 10)
  header.set(iv, 26)

  // Authenticate the entire 38-byte header as AAD so tampering with header fails GCM verification
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: header as BufferSource },
    key,
    plaintext as BufferSource,
  )
  const cipherBytes = new Uint8Array(cipherBuf)
  const outBytes = new Uint8Array(HEADER_LEN + cipherBytes.byteLength)
  outBytes.set(header, 0)
  outBytes.set(cipherBytes, HEADER_LEN)

  return { outBytes, saltHex: toHex(salt), ivHex: toHex(iv) }
}

async function decryptFilePayload(
  envelopeBytes: Uint8Array,
  password: string,
): Promise<{ fileBytes: Uint8Array; fileName: string; mimeType: string; iterations: number }> {
  const info = inspectEnvelope(envelopeBytes)
  if (!info) throw new Error('INVALID_HEADER')

  const header = envelopeBytes.subarray(0, HEADER_LEN)
  const salt = envelopeBytes.subarray(10, 26)
  const iv = envelopeBytes.subarray(26, 38)
  const ciphertext = envelopeBytes.subarray(HEADER_LEN)

  const key = await deriveAesKey(password, salt, info.iterations, ['decrypt'])
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: header as BufferSource },
    key,
    ciphertext as BufferSource,
  )
  const plain = new Uint8Array(plainBuf)
  if (plain.byteLength < 4) throw new Error('CORRUPT_PAYLOAD')
  const metaLen = new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getUint32(0, false)
  if (4 + metaLen > plain.byteLength) throw new Error('CORRUPT_PAYLOAD')
  const metaStr = new TextDecoder().decode(plain.subarray(4, 4 + metaLen))
  const meta = JSON.parse(metaStr) as { name?: string; type?: string }
  const fileBytes = plain.slice(4 + metaLen)

  return {
    fileBytes,
    fileName: meta.name || 'decrypted-file.bin',
    mimeType: meta.type || 'application/octet-stream',
    iterations: info.iterations,
  }
}

function generateStrongPassphrase(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*'
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

function scorePassword(pw: string): { level: 'weak' | 'fair' | 'strong'; bits: number } {
  if (!pw) return { level: 'weak', bits: 0 }
  let pool = 0
  if (/[a-z]/.test(pw)) pool += 26
  if (/[A-Z]/.test(pw)) pool += 26
  if (/[0-9]/.test(pw)) pool += 10
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 32
  const bits = Math.round(pw.length * Math.log2(Math.max(1, pool)))
  if (bits >= 80 && pw.length >= 12) return { level: 'strong', bits }
  if (bits >= 50 && pw.length >= 8) return { level: 'fair', bits }
  return { level: 'weak', bits }
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickFile: string
    loadDemo: string
    modeEncrypt: string
    modeDecrypt: string
    controlsTitle: string
    controlsEyebrow: string
    passLabel: string
    passPlaceholder: string
    genPassBtn: string
    iterLabel: string
    encryptBtn: string
    decryptBtn: string
    workingBtn: string
    downloadLastBtn: string
    loadLastEncryptedBtn: string
    statFileSize: string
    statCipher: string
    statKdf: string
    statEntropy: string
    envelopeTitle: string
    envelopeEyebrow: string
    strengthWeak: string
    strengthFair: string
    strengthStrong: string
    detectedPtenc: string
    detectedPlain: string
    doneEncrypt: (name: string, size: string) => string
    doneDecrypt: (name: string, size: string) => string
    errNoFile: string
    errNoPass: string
    errDecryptFail: string
    errNotEnvelope: string
  }
> = {
  en: {
    dropTitle: 'Drop any local file to encrypt (.ptenc) or drop a .ptenc file to decrypt',
    dropSub: 'Uses native Web Crypto AES-256-GCM + PBKDF2-SHA256 with random salt/IV, header AAD verification, and encrypted original filename — 100% offline',
    pickFile: 'Choose File',
    loadDemo: 'Load Sample Secret Note',
    modeEncrypt: 'Encrypt File',
    modeDecrypt: 'Decrypt .ptenc File',
    controlsTitle: 'Passphrase & KDF Parameters',
    controlsEyebrow: 'AES-256-GCM (AEAD) · PBKDF2-HMAC-SHA256 · ZERO METADATA LEAK',
    passLabel: 'Encryption / Decryption Passphrase',
    passPlaceholder: 'Enter a strong passphrase (at least 12 characters recommended)',
    genPassBtn: 'Generate Strong Passphrase',
    iterLabel: 'PBKDF2 Iterations (Encrypt)',
    encryptBtn: 'Encrypt & Download .ptenc',
    decryptBtn: 'Decrypt & Restore Original File',
    workingBtn: 'Running Web Crypto…',
    downloadLastBtn: 'Download Result Again',
    loadLastEncryptedBtn: 'Load Encrypted File to Test Decrypt',
    statFileSize: 'Input Size',
    statCipher: 'Cipher Suite',
    statKdf: 'PBKDF2 Rounds',
    statEntropy: 'Passphrase Entropy',
    envelopeTitle: 'Cryptographic Container Inspection',
    envelopeEyebrow: 'PTENC1 BINARY HEADER (AUTHENTICATED VIA AES-GCM AAD)',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthStrong: 'Strong',
    detectedPtenc: 'Detected PTENC1 Encrypted Envelope',
    detectedPlain: 'Standard File (Ready to Encrypt)',
    doneEncrypt: (name, size) => `Encrypted into ${name} (${size}). Original filename is sealed inside ciphertext.`,
    doneDecrypt: (name, size) => `GCM Auth Tag verified! Restored original file "${name}" (${size}).`,
    errNoFile: 'Please select or drop a file first.',
    errNoPass: 'Please enter a passphrase.',
    errDecryptFail: 'Decryption failed: wrong passphrase or the file was tampered with (GCM tag mismatch).',
    errNotEnvelope: 'This file is not a valid PTENC1 encrypted container.',
  },
  'zh-CN': {
    dropTitle: '拖入任意本地文件离线加密（.ptenc），或拖入 .ptenc 文件还原解密',
    dropSub: '基于浏览器原生 Web Crypto API（AES-256-GCM + PBKDF2-SHA256），随机 128-bit 盐值与 96-bit IV，连原始文件名也一并密文保护',
    pickFile: '选择本地文件',
    loadDemo: '载入示例机密文档',
    modeEncrypt: '加密文件',
    modeDecrypt: '解密 .ptenc 文件',
    controlsTitle: '加密口令与密钥派生参数',
    controlsEyebrow: 'AES-256-GCM 认证加密 · PBKDF2-SHA256 · 防篡改 AAD 校验',
    passLabel: '加密 / 解密口令',
    passPlaceholder: '请输入高强度口令（建议 12 位以上）',
    genPassBtn: '生成随机强口令',
    iterLabel: 'PBKDF2 迭代轮数（加密时）',
    encryptBtn: '本地加密并下载 .ptenc',
    decryptBtn: '校验并解密还原原文件',
    workingBtn: '正在执行 Web Crypto 运算…',
    downloadLastBtn: '重新下载结果文件',
    loadLastEncryptedBtn: '将刚加密的文件载入以测试解密',
    statFileSize: '输入文件大小',
    statCipher: '加密算法',
    statKdf: 'PBKDF2 轮数',
    statEntropy: '口令熵值',
    envelopeTitle: '密文容器二进制头剖析',
    envelopeEyebrow: 'PTENC1 格式头（已绑定 AES-GCM AAD 防篡改）',
    strengthWeak: '较弱',
    strengthFair: '中等',
    strengthStrong: '高强度',
    detectedPtenc: '已识别为 PTENC1 加密容器',
    detectedPlain: '普通文件（待加密）',
    doneEncrypt: (name, size) => `已本地加密输出 ${name}（${size}），原始文件名已封装进密文。`,
    doneDecrypt: (name, size) => `GCM 认证标签校验通过！已无损还原原文件「${name}」（${size}）。`,
    errNoFile: '请先选择或拖入需要处理的文件。',
    errNoPass: '请先输入加密或解密口令。',
    errDecryptFail: '解密失败：口令错误，或密文已被篡改（AES-GCM 认证标签校验未通过）。',
    errNotEnvelope: '该文件不是有效的 PTENC1 加密容器格式。',
  },
  ja: {
    dropTitle: 'ローカルファイルをドロップして AES-256-GCM 暗号化（.ptenc）／復号',
    dropSub: 'ブラウザ標準 Web Crypto API（AES-256-GCM + PBKDF2-SHA256）で完全オフライン暗号化。元のファイル名も暗号文内に秘匿されます',
    pickFile: 'ファイルを選択',
    loadDemo: 'サンプル機密文書を読込',
    modeEncrypt: 'ファイルを暗号化',
    modeDecrypt: '.ptenc を復号',
    controlsTitle: 'パスフレーズ＆KDF パラメータ',
    controlsEyebrow: 'AES-256-GCM (AEAD) · PBKDF2-SHA256 · 改ざん検知対応',
    passLabel: '暗号化／復号パスフレーズ',
    passPlaceholder: '強力なパスフレーズを入力（12文字以上推奨）',
    genPassBtn: '強力パスフレーズ生成',
    iterLabel: 'PBKDF2 反復回数（暗号化時）',
    encryptBtn: '暗号化して .ptenc を保存',
    decryptBtn: '認証＆元ファイルへ復号',
    workingBtn: 'Web Crypto 処理中…',
    downloadLastBtn: '結果を再ダウンロード',
    loadLastEncryptedBtn: '暗号化済みファイルを読み込んで復号テスト',
    statFileSize: '入力サイズ',
    statCipher: '暗号スイート',
    statKdf: 'PBKDF2 回数',
    statEntropy: 'エントロピー',
    envelopeTitle: '暗号化コンテナヘッダー解析',
    envelopeEyebrow: 'PTENC1 ヘッダー（AES-GCM AAD で改ざん保護）',
    strengthWeak: '弱い',
    strengthFair: '標準',
    strengthStrong: '強力',
    detectedPtenc: 'PTENC1 暗号化コンテナを検出',
    detectedPlain: '通常ファイル（暗号化可能）',
    doneEncrypt: (name, size) => `${name}（${size}）へ暗号化しました。元ファイル名も暗号文内に保護済みです。`,
    doneDecrypt: (name, size) => `GCM 認証タグ検証に成功！元ファイル「${name}」（${size}）を復元しました。`,
    errNoFile: '先にファイルを選択またはドロップしてください。',
    errNoPass: 'パスフレーズを入力してください。',
    errDecryptFail: '復号に失敗しました。パスフレーズが違うか、ファイルが改ざんされています。',
    errNotEnvelope: '有効な PTENC1 暗号化コンテナではありません。',
  },
}

export function AesFileEncryptorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt')
  const [fileName, setFileName] = useState('')
  const [fileMime, setFileMime] = useState('')
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null)
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [iterations, setIterations] = useState(250000)

  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<{
    bytes: Uint8Array
    name: string
    mime: string
    wasEncrypt: boolean
    metaSummary: string
  } | null>(null)

  const envelopeInfo = useMemo(
    () => (fileBytes ? inspectEnvelope(fileBytes) : null),
    [fileBytes],
  )
  const pwScore = useMemo(() => scorePassword(password), [password])

  const loadBytes = (name: string, mime: string, bytes: Uint8Array) => {
    setFileName(name)
    setFileMime(mime)
    setFileBytes(bytes)
    setLastResult(null)
    setErrorMsg(null)
    setStatusMsg(null)
    const detected = inspectEnvelope(bytes)
    setMode(detected ? 'decrypt' : 'encrypt')
  }

  const handleFilePick = async (file: File) => {
    const ab = await file.arrayBuffer()
    loadBytes(file.name, file.type || 'application/octet-stream', new Uint8Array(ab))
  }

  const loadDemoFile = () => {
    const sample = [
      '=== CONFIDENTIAL BACKUP NOTE ===',
      `Timestamp: ${new Date().toISOString()}`,
      'Vault ID: PANETOOL-LOCAL-DEMO',
      'Recovery Hint: Encrypted 100% inside your browser via Web Crypto AES-256-GCM.',
      'Try encrypting this file, then click "Load Encrypted File to Test Decrypt"!',
    ].join('\n')
    const bytes = new TextEncoder().encode(sample)
    loadBytes('secret-recovery-note.txt', 'text/plain', bytes)
    if (!password) setPassword(generateStrongPassphrase())
  }

  const runAction = async () => {
    setErrorMsg(null)
    setStatusMsg(null)
    if (!fileBytes) {
      setErrorMsg(copy.errNoFile)
      return
    }
    if (!password) {
      setErrorMsg(copy.errNoPass)
      return
    }

    setBusy(true)
    try {
      if (mode === 'encrypt') {
        const { outBytes, saltHex, ivHex } = await encryptFilePayload(
          fileBytes,
          fileName || 'file.bin',
          fileMime,
          password,
          iterations,
        )
        const outName = `${fileName || 'file'}.ptenc`
        const blob = new Blob([outBytes.buffer as ArrayBuffer], {
          type: 'application/octet-stream',
        })
        downloadBlob(blob, outName)
        const summary = [
          `Magic:        PTENC1 (50 54 45 4e 43 31)`,
          `KDF:          PBKDF2-HMAC-SHA256 (${iterations.toLocaleString()} iterations)`,
          `Salt (128b):  ${saltHex}`,
          `IV   (96b):   ${ivHex}`,
          `Cipher:       AES-256-GCM (AAD = 38-byte binary header)`,
          `Output Size:  ${formatBytes(outBytes.byteLength)} (${outBytes.byteLength} bytes)`,
        ].join('\n')
        setLastResult({
          bytes: outBytes,
          name: outName,
          mime: 'application/octet-stream',
          wasEncrypt: true,
          metaSummary: summary,
        })
        setStatusMsg(copy.doneEncrypt(outName, formatBytes(outBytes.byteLength)))
      } else {
        if (!envelopeInfo) {
          setErrorMsg(copy.errNotEnvelope)
          return
        }
        const dec = await decryptFilePayload(fileBytes, password)
        const blob = new Blob([dec.fileBytes.buffer as ArrayBuffer], { type: dec.mimeType })
        downloadBlob(blob, dec.fileName)
        const summary = [
          `Status:       VERIFIED (AES-256-GCM 128-bit Auth Tag OK)`,
          `Restored:     ${dec.fileName}`,
          `MIME Type:    ${dec.mimeType}`,
          `KDF Rounds:   ${dec.iterations.toLocaleString()}`,
          `Plain Size:   ${formatBytes(dec.fileBytes.byteLength)} (${dec.fileBytes.byteLength} bytes)`,
        ].join('\n')
        setLastResult({
          bytes: dec.fileBytes,
          name: dec.fileName,
          mime: dec.mimeType,
          wasEncrypt: false,
          metaSummary: summary,
        })
        setStatusMsg(copy.doneDecrypt(dec.fileName, formatBytes(dec.fileBytes.byteLength)))
      }
    } catch {
      setErrorMsg(copy.errDecryptFail)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const file = e.dataTransfer.files?.[0]
            if (file) void handleFilePick(file)
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
            dragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
          }`}
        >
          <FileKey2 className="mb-2 h-8 w-8 text-[var(--pt-accent)]" />
          <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
          <div className="mt-1 max-w-2xl text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleFilePick(file)
                e.currentTarget.value = ''
              }}
            />
            <ToolButton variant="primary" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.pickFile}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={loadDemoFile}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>
          {fileName && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <ToolBadge tone="accent">{fileName}</ToolBadge>
              <ToolBadge tone={envelopeInfo ? 'accent2' : 'neutral'}>
                {envelopeInfo ? copy.detectedPtenc : copy.detectedPlain}
              </ToolBadge>
            </div>
          )}
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statFileSize} value={fileBytes ? formatBytes(fileBytes.byteLength) : '—'} />
        <StatTile label={copy.statCipher} value="AES-256-GCM" />
        <StatTile
          label={copy.statKdf}
          value={(envelopeInfo ? envelopeInfo.iterations : iterations).toLocaleString()}
        />
        <StatTile
          label={copy.statEntropy}
          value={
            password
              ? `${pwScore.bits} bits · ${
                  pwScore.level === 'strong'
                    ? copy.strengthStrong
                    : pwScore.level === 'fair'
                      ? copy.strengthFair
                      : copy.strengthWeak
                }`
              : '—'
          }
        />
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-danger)]">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-success)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-success)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
          {lastResult && (
            <div className="flex flex-wrap gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  downloadBlob(
                    new Blob([lastResult.bytes.buffer as ArrayBuffer], { type: lastResult.mime }),
                    lastResult.name,
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadLastBtn}</span>
              </ToolButton>
              {lastResult.wasEncrypt && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => loadBytes(lastResult.name, lastResult.mime, lastResult.bytes)}
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>{copy.loadLastEncryptedBtn}</span>
                </ToolButton>
              )}
            </div>
          )}
        </div>
      )}

      <ToolPanel
        title={copy.controlsTitle}
        eyebrow={copy.controlsEyebrow}
        actions={
          <div className="flex gap-1.5">
            <ToolButton
              variant={mode === 'encrypt' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setMode('encrypt')}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{copy.modeEncrypt}</span>
            </ToolButton>
            <ToolButton
              variant={mode === 'decrypt' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setMode('decrypt')}
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>{copy.modeDecrypt}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-8">
            <ToolField
              label={copy.passLabel}
              actions={
                <div className="flex items-center gap-1.5">
                  {password && <CopyButton value={password} />}
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setPassword(generateStrongPassphrase())}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{copy.genPassBtn}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="relative">
                <ToolInput
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  placeholder={copy.passPlaceholder}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-10 pt-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </ToolField>
          </div>

          <div className="md:col-span-4">
            <ToolField label={copy.iterLabel}>
              <ToolSelect
                value={String(iterations)}
                disabled={mode === 'decrypt'}
                onChange={(e) => setIterations(Number(e.target.value))}
              >
                <option value="100000">100,000 (Fast)</option>
                <option value="250000">250,000 (Balanced · Default)</option>
                <option value="600000">600,000 (OWASP High Security)</option>
              </ToolSelect>
            </ToolField>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <ToolButton
            variant="primary"
            onClick={() => void runAction()}
            disabled={busy || !fileBytes || !password}
          >
            {mode === 'encrypt' ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>
              {busy
                ? copy.workingBtn
                : mode === 'encrypt'
                  ? copy.encryptBtn
                  : copy.decryptBtn}
            </span>
          </ToolButton>
        </div>
      </ToolPanel>

      {(envelopeInfo || lastResult) && (
        <ToolPanel title={copy.envelopeTitle} eyebrow={copy.envelopeEyebrow}>
          <CodeOutput
            value={
              lastResult?.metaSummary ||
              [
                `Magic:            PTENC1`,
                `PBKDF2 Rounds:    ${envelopeInfo?.iterations.toLocaleString()}`,
                `Salt (16 bytes):  ${envelopeInfo?.saltHex}`,
                `IV   (12 bytes):  ${envelopeInfo?.ivHex}`,
                `Ciphertext + Tag: ${envelopeInfo ? formatBytes(envelopeInfo.ciphertextBytes) : '—'}`,
              ].join('\n')
            }
          />
        </ToolPanel>
      )}
    </div>
  )
}
