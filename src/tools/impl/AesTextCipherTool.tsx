import { Eye, EyeOff, Lock, Unlock } from 'lucide-react'
import { useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    encryptTab: string
    decryptTab: string
    passphraseLabel: string
    passphrasePlaceholder: string
    iterationsLabel: string
    plaintextLabel: string
    plaintextPlaceholder: string
    ciphertextLabel: string
    ciphertextPlaceholder: string
    encryptBtn: string
    decryptBtn: string
    swapBtn: string
    clearBtn: string
    outputEyebrow: string
    outputTitle: string
    algoStat: string
    kdfStat: string
    sizeStat: string
    errEmptyPass: string
    errEmptyInput: string
    errEncryptFail: string
    errDecryptFail: string
    errBadFormat: string
  }
> = {
  en: {
    eyebrow: 'Web Crypto API',
    title: 'AES-256-GCM Authenticated Encryption',
    encryptTab: 'Encrypt Text',
    decryptTab: 'Decrypt Payload',
    passphraseLabel: 'Secret Passphrase',
    passphrasePlaceholder: 'Enter a strong passphrase…',
    iterationsLabel: 'PBKDF2 Iterations',
    plaintextLabel: 'Plaintext Message',
    plaintextPlaceholder: 'Type sensitive text, recovery notes, or API keys to encrypt…',
    ciphertextLabel: 'Encrypted Payload (PT1:...)',
    ciphertextPlaceholder: 'Paste PT1:... ciphertext here to decrypt…',
    encryptBtn: 'Encrypt Locally',
    decryptBtn: 'Decrypt Locally',
    swapBtn: 'Move Output to Input',
    clearBtn: 'Clear',
    outputEyebrow: 'Result',
    outputTitle: 'Output Payload',
    algoStat: 'Cipher',
    kdfStat: 'Key Derivation',
    sizeStat: 'Output Length',
    errEmptyPass: 'Please enter a passphrase.',
    errEmptyInput: 'Please enter text to process.',
    errEncryptFail: 'Encryption failed. Please check your input or browser Web Crypto support.',
    errDecryptFail: 'Decryption failed. Passphrase is incorrect or ciphertext was tampered with.',
    errBadFormat: 'Invalid payload format. Expected PT1:<iterations>:<salt>:<iv>:<ciphertext>.',
  },
  'zh-CN': {
    eyebrow: 'Web Crypto 引擎',
    title: 'AES-256-GCM 认证加解密',
    encryptTab: '加密明文',
    decryptTab: '解密密文',
    passphraseLabel: '加密口令',
    passphrasePlaceholder: '请输入高强度口令…',
    iterationsLabel: 'PBKDF2 迭代轮数',
    plaintextLabel: '原始明文',
    plaintextPlaceholder: '输入需要加密的敏感笔记、密钥或配置内容…',
    ciphertextLabel: '密文载荷 (PT1:...)',
    ciphertextPlaceholder: '粘贴 PT1:... 格式的密文进行解密…',
    encryptBtn: '本地加密',
    decryptBtn: '本地解密',
    swapBtn: '结果转入输入',
    clearBtn: '清空',
    outputEyebrow: '输出',
    outputTitle: '处理结果',
    algoStat: '加密算法',
    kdfStat: '密钥派生',
    sizeStat: '输出字符数',
    errEmptyPass: '请输入加密口令。',
    errEmptyInput: '请输入需要处理的内容。',
    errEncryptFail: '加密失败，请检查输入参数或浏览器 Web Crypto API 支持情况。',
    errDecryptFail: '解密失败：口令错误或密文已被篡改。',
    errBadFormat: '密文格式无效，需为 PT1:<迭代数>:<salt>:<iv>:<密文> 格式。',
  },
  ja: {
    eyebrow: 'Web Crypto API',
    title: 'AES-256-GCM 認証付き暗号化・復号',
    encryptTab: '暗号化',
    decryptTab: '復号',
    passphraseLabel: 'パスフレーズ',
    passphrasePlaceholder: '強力なパスフレーズを入力…',
    iterationsLabel: 'PBKDF2 反復回数',
    plaintextLabel: '平文テキスト',
    plaintextPlaceholder: '暗号化したい機密メモやAPIキーを入力…',
    ciphertextLabel: '暗号文ペイロード (PT1:...)',
    ciphertextPlaceholder: 'PT1:... 形式の暗号文を貼り付け…',
    encryptBtn: 'ローカル暗号化',
    decryptBtn: 'ローカル復号',
    swapBtn: '出力を入力へ移動',
    clearBtn: 'クリア',
    outputEyebrow: '結果',
    outputTitle: '出力ペイロード',
    algoStat: '暗号方式',
    kdfStat: '鍵導出',
    sizeStat: '出力文字数',
    errEmptyPass: 'パスフレーズを入力してください。',
    errEmptyInput: '処理するテキストを入力してください。',
    errEncryptFail: '暗号化に失敗しました。入力値またはブラウザの Web Crypto API 対応状況を確認してください。',
    errDecryptFail: '復号に失敗しました。パスフレーズが違うかデータが改ざんされています。',
    errBadFormat: 'ペイロード形式が不正です（PT1:<回数>:<salt>:<iv>:<cipher>）。',
  },
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.trim())
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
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
    ['encrypt', 'decrypt'],
  )
}

const MIN_ITERATIONS = 10_000
const MAX_ITERATIONS = 1_000_000
const DEFAULT_ITERATIONS = 100_000

function clampIterations(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_ITERATIONS
  return Math.max(MIN_ITERATIONS, Math.min(MAX_ITERATIONS, Math.trunc(value)))
}

export function AesTextCipherTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt')
  const [passphrase, setPassphrase] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [iterationsInput, setIterationsInput] = useState(String(DEFAULT_ITERATIONS))
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const iterations = clampIterations(
    iterationsInput.trim() === '' ? DEFAULT_ITERATIONS : Number(iterationsInput),
  )

  const handleRun = async () => {
    setError(null)
    if (!passphrase) {
      setError(copy.errEmptyPass)
      return
    }
    if (!input.trim()) {
      setError(copy.errEmptyInput)
      return
    }

    setBusy(true)
    try {
      if (mode === 'encrypt') {
        const clampedIterations = clampIterations(
          iterationsInput.trim() === '' ? DEFAULT_ITERATIONS : Number(iterationsInput),
        )
        setIterationsInput(String(clampedIterations))
        const salt = crypto.getRandomValues(new Uint8Array(16))
        const iv = crypto.getRandomValues(new Uint8Array(12))
        const key = await deriveAesKey(passphrase, salt, clampedIterations)
        const encrypted = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          new TextEncoder().encode(input),
        )
        const payload = `PT1:${clampedIterations}:${bytesToBase64(salt)}:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(encrypted))}`
        setOutput(payload)
      } else {
        const parts = input.trim().split(':')
        if (parts.length !== 5 || parts[0] !== 'PT1') {
          setError(copy.errBadFormat)
          setOutput('')
          return
        }
        const parsedIter = Number.parseInt(parts[1], 10)
        if (!Number.isFinite(parsedIter) || parsedIter < 1000 || parsedIter > 5_000_000) {
          setError(copy.errBadFormat)
          setOutput('')
          return
        }
        const salt = base64ToBytes(parts[2])
        const iv = base64ToBytes(parts[3])
        const cipherBytes = base64ToBytes(parts[4])
        const key = await deriveAesKey(passphrase, salt, parsedIter)
        const decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          cipherBytes as BufferSource,
        )
        setOutput(new TextDecoder().decode(decrypted))
      }
    } catch {
      setError(mode === 'encrypt' ? copy.errEncryptFail : copy.errDecryptFail)
      setOutput('')
    } finally {
      setBusy(false)
    }
  }

  const handleSwap = () => {
    if (!output) return
    setInput(output)
    setOutput('')
    setError(null)
    setMode((m) => (m === 'encrypt' ? 'decrypt' : 'encrypt'))
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={mode === 'encrypt' ? 'primary' : 'ghost'}
              onClick={() => {
                setMode('encrypt')
                setError(null)
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{copy.encryptTab}</span>
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mode === 'decrypt' ? 'primary' : 'ghost'}
              onClick={() => {
                setMode('decrypt')
                setError(null)
              }}
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>{copy.decryptTab}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.passphraseLabel} className="md:col-span-2">
            <div className="relative flex items-center">
              <ToolInput
                type={showPass ? 'text' : 'password'}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={copy.passphrasePlaceholder}
                className="w-full pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                aria-label="Toggle passphrase visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </ToolField>

          <ToolField label={copy.iterationsLabel}>
            <ToolInput
              type="number"
              min={MIN_ITERATIONS}
              max={MAX_ITERATIONS}
              step={10000}
              value={iterationsInput}
              disabled={mode === 'decrypt'}
              onChange={(e) => setIterationsInput(e.target.value)}
              onBlur={() => setIterationsInput(String(iterations))}
            />
          </ToolField>
        </div>

        <div className="mt-4">
          <ToolField label={mode === 'encrypt' ? copy.plaintextLabel : copy.ciphertextLabel}>
            <ToolTextarea
              rows={6}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'encrypt' ? copy.plaintextPlaceholder : copy.ciphertextPlaceholder
              }
            />
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ToolButton variant="primary" onClick={handleRun} disabled={busy}>
            {mode === 'encrypt' ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>{mode === 'encrypt' ? copy.encryptBtn : copy.decryptBtn}</span>
          </ToolButton>
          {output && (
            <ToolButton variant="secondary" onClick={handleSwap}>
              {copy.swapBtn}
            </ToolButton>
          )}
          <ToolButton
            variant="ghost"
            onClick={() => {
              setInput('')
              setOutput('')
              setError(null)
            }}
          >
            {copy.clearBtn}
          </ToolButton>
        </div>

        {error && (
          <p className="mt-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </p>
        )}
      </ToolPanel>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label={copy.algoStat} value="AES-256-GCM" sub="128-bit auth tag · 96-bit IV" />
        <StatTile label={copy.kdfStat} value="PBKDF2-SHA256" sub={`${iterations.toLocaleString()} rounds · 128-bit salt`} />
        <StatTile label={copy.sizeStat} value={`${output.length} chars`} />
      </div>

      <ToolPanel eyebrow={copy.outputEyebrow} title={copy.outputTitle}>
        <CodeOutput value={output} />
      </ToolPanel>
    </div>
  )
}
