import { RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const SAMPLE_SECRET = 'JBSWY3DPEHPK3PXP'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    secretLabel: string
    secretHint: string
    digitsLabel: string
    periodLabel: string
    algoLabel: string
    randomSecret: string
    currentCodeEyebrow: string
    currentCodeTitle: string
    remaining: string
    prevCode: string
    nextCode: string
    otpUriLabel: string
    invalidSecret: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    eyebrow: 'RFC 6238 Authenticator',
    title: 'TOTP 2FA Code Generator',
    secretLabel: 'Base32 Secret or otpauth:// URI',
    secretHint: '100% local Web Crypto HMAC — never synced',
    digitsLabel: 'Digits',
    periodLabel: 'Period (seconds)',
    algoLabel: 'Algorithm',
    randomSecret: 'Random Secret',
    currentCodeEyebrow: 'Live Token',
    currentCodeTitle: 'Current Verification Code',
    remaining: 'Refreshes in',
    prevCode: 'Previous Window',
    nextCode: 'Next Window',
    otpUriLabel: 'Standard otpauth:// URI',
    invalidSecret: 'Invalid Base32 secret. Use characters A–Z and 2–7.',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    eyebrow: 'RFC 6238 动态令牌',
    title: 'TOTP 2FA 双因素验证码生成器',
    secretLabel: 'Base32 密钥或 otpauth:// 链接',
    secretHint: '纯本地 Web Crypto 计算，绝不上传密钥',
    digitsLabel: '验证码位数',
    periodLabel: '刷新周期（秒）',
    algoLabel: '哈希算法',
    randomSecret: '随机生成密钥',
    currentCodeEyebrow: '实时令牌',
    currentCodeTitle: '当前动态验证码',
    remaining: '距离下次刷新',
    prevCode: '上一周期',
    nextCode: '下一周期',
    otpUriLabel: '标准 otpauth:// 链接',
    invalidSecret: 'Base32 密钥无效，请仅使用字母 A–Z 与数字 2–7。',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    eyebrow: 'RFC 6238 認証コード',
    title: 'TOTP 2FA ワンタイムパスワード生成',
    secretLabel: 'Base32 シークレットまたは otpauth:// URI',
    secretHint: '完全ローカル Web Crypto 計算',
    digitsLabel: '桁数',
    periodLabel: '更新周期（秒）',
    algoLabel: 'アルゴリズム',
    randomSecret: 'ランダム鍵生成',
    currentCodeEyebrow: 'ライブトークン',
    currentCodeTitle: '現在の認証コード',
    remaining: '残り時間',
    prevCode: '前のコード',
    nextCode: '次のコード',
    otpUriLabel: '標準 otpauth:// URI',
    invalidSecret: 'Base32 シークレットが不正です（A–Z、2–7 のみ有効）。',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

function decodeBase32(raw: string): Uint8Array | null {
  const clean = raw.toUpperCase().replace(/[\s=-]+/g, '')
  if (!clean) return null
  let bits = 0
  let value = 0
  const bytes: number[] = []
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch)
    if (idx === -1) return null
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  if (bytes.length === 0) return null
  return new Uint8Array(bytes)
}

type TotpAlgo = 'SHA-1' | 'SHA-256' | 'SHA-512'

function parseOtpAuthUri(trimmed: string): {
  secret: string
  digits: number
  period: number
  algo: TotpAlgo
} | null {
  if (!trimmed.toLowerCase().startsWith('otpauth://')) return null
  try {
    const u = new URL(trimmed)
    const sec = u.searchParams.get('secret') || ''
    const d = Number(u.searchParams.get('digits'))
    const rawPeriod = u.searchParams.get('period')
    const p = rawPeriod !== null && rawPeriod.trim() !== '' ? Number(rawPeriod) : 30
    const a = (u.searchParams.get('algorithm') || '').toUpperCase()
    const mappedAlgo: TotpAlgo =
      a === 'SHA256' || a === 'SHA-256'
        ? 'SHA-256'
        : a === 'SHA512' || a === 'SHA-512'
          ? 'SHA-512'
          : 'SHA-1'
    return {
      secret: sec,
      digits: d === 8 ? 8 : 6,
      period: Number.isFinite(p) && p >= 5 && p <= 300 ? Math.round(p) : 30,
      algo: mappedAlgo,
    }
  } catch {
    return null
  }
}

function generateRandomBase32(len = 32): string {
  const arr = crypto.getRandomValues(new Uint8Array(len))
  let out = ''
  for (const b of arr) out += BASE32_ALPHABET[b % 32]
  return out
}

async function computeHotp(
  secretBytes: Uint8Array,
  counter: number,
  digits: number,
  algo: 'SHA-1' | 'SHA-256' | 'SHA-512',
): Promise<string> {
  const msg = new Uint8Array(8)
  let c = Math.floor(counter)
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff
    c = Math.floor(c / 256)
  }
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes as BufferSource,
    { name: 'HMAC', hash: algo },
    false,
    ['sign'],
  )
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg))
  const offset = hmac[hmac.length - 1] & 0x0f
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  const mod = 10 ** digits
  return String(binary % mod).padStart(digits, '0')
}

export function TotpGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawInput, setRawInput] = useState('')
  const [digits, setDigits] = useState(6)
  const [period, setPeriod] = useState(30)
  const [periodInput, setPeriodInput] = useState('30')
  const [algo, setAlgo] = useState<TotpAlgo>('SHA-1')
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000))
  const [codes, setCodes] = useState<{ prev: string; curr: string; next: string } | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 250)
    return () => window.clearInterval(id)
  }, [])

  const syncRawUriParam = (key: 'digits' | 'period' | 'algorithm', value: string) => {
    setRawInput((prev) => {
      const trimmed = prev.trim()
      if (!trimmed.toLowerCase().startsWith('otpauth://')) return prev
      try {
        const u = new URL(trimmed)
        u.searchParams.set(key, value)
        return u.toString()
      } catch {
        return prev
      }
    })
  }

  const handleRawInputChange = (nextValue: string) => {
    setRawInput(nextValue)
    const uri = parseOtpAuthUri(nextValue.trim())
    if (uri) {
      setDigits(uri.digits)
      setPeriod(uri.period)
      setPeriodInput(String(uri.period))
      setAlgo(uri.algo)
    }
  }

  const parsed = useMemo(() => {
    const trimmed = rawInput.trim()
    if (trimmed.toLowerCase().startsWith('otpauth://')) {
      const uri = parseOtpAuthUri(trimmed)
      return { secret: uri ? uri.secret : '', digits, period, algo }
    }
    return { secret: trimmed, digits, period, algo }
  }, [rawInput, digits, period, algo])

  const secretBytes = useMemo(() => decodeBase32(parsed.secret), [parsed.secret])
  const step = Math.floor(nowSec / parsed.period)
  const remaining = parsed.period - (nowSec % parsed.period)
  const pct = (remaining / parsed.period) * 100

  useEffect(() => {
    let alive = true
    if (!secretBytes || secretBytes.length === 0) {
      setCodes(null)
      return
    }
    Promise.all([
      computeHotp(secretBytes, step - 1, parsed.digits, parsed.algo),
      computeHotp(secretBytes, step, parsed.digits, parsed.algo),
      computeHotp(secretBytes, step + 1, parsed.digits, parsed.algo),
    ])
      .then(([prev, curr, next]) => {
        if (alive) setCodes({ prev, curr, next })
      })
      .catch(() => {
        if (alive) setCodes(null)
      })
    return () => {
      alive = false
    }
  }, [secretBytes, step, parsed.digits, parsed.algo])

  const formatCode = (code: string) =>
    code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : `${code.slice(0, 4)} ${code.slice(4)}`

  const normalizedSecret = parsed.secret.toUpperCase().replace(/[\s=-]+/g, '')
  const otpUri =
    secretBytes && secretBytes.length > 0 && normalizedSecret
      ? `otpauth://totp/PaneTool:demo?secret=${normalizedSecret}&issuer=PaneTool&algorithm=${parsed.algo.replace('-', '')}&digits=${parsed.digits}&period=${parsed.period}`
      : ''

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setRawInput(SAMPLE_SECRET)}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setRawInput('')}
            >
              {copy.clearBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => setRawInput(generateRandomBase32(32))}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{copy.randomSecret}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <ToolField label={copy.secretLabel} hint={copy.secretHint}>
            <ToolInput
              value={rawInput}
              onChange={(e) => handleRawInputChange(e.target.value)}
              className="pt-mono"
              placeholder={SAMPLE_SECRET}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ToolField label={copy.digitsLabel}>
              <ToolSelect
                value={digits}
                onChange={(e) => {
                  const nextDigits = Number(e.target.value) === 8 ? 8 : 6
                  setDigits(nextDigits)
                  syncRawUriParam('digits', String(nextDigits))
                }}
              >
                <option value={6}>6</option>
                <option value={8}>8</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.periodLabel}>
              <ToolInput
                type="number"
                min={5}
                max={300}
                step={1}
                value={periodInput}
                onChange={(e) => {
                  const val = e.target.value
                  setPeriodInput(val)
                  const num = Number(val)
                  if (val.trim() !== '' && Number.isFinite(num)) {
                    const rounded = Math.round(num)
                    if (rounded >= 5 && rounded <= 300) {
                      setPeriod(rounded)
                      syncRawUriParam('period', String(rounded))
                    }
                  }
                }}
                onBlur={() => {
                  const num = Number(periodInput)
                  const committed =
                    periodInput.trim() !== '' && Number.isFinite(num)
                      ? Math.max(5, Math.min(300, Math.round(num)))
                      : 30
                  setPeriod(committed)
                  setPeriodInput(String(committed))
                  syncRawUriParam('period', String(committed))
                }}
              />
            </ToolField>

            <ToolField label={copy.algoLabel}>
              <ToolSelect
                value={algo}
                onChange={(e) => {
                  const nextAlgo = e.target.value as TotpAlgo
                  setAlgo(nextAlgo)
                  syncRawUriParam('algorithm', nextAlgo.replace('-', ''))
                }}
              >
                <option value="SHA-1">SHA-1 (Standard)</option>
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-512">SHA-512</option>
              </ToolSelect>
            </ToolField>
          </div>

          {(!secretBytes || secretBytes.length === 0) && rawInput.trim() && (
            <p className="text-xs text-[var(--pt-danger)]">{copy.invalidSecret}</p>
          )}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.currentCodeEyebrow}
        title={copy.currentCodeTitle}
        actions={codes ? <CopyButton value={codes.curr} /> : undefined}
      >
        <div className="flex flex-col items-center justify-center py-4 text-center">
          <div className="pt-mono text-4xl font-bold tracking-[0.22em] text-[var(--pt-ink)] sm:text-5xl">
            {codes ? formatCode(codes.curr) : '--- ---'}
          </div>
          <div className="mt-4 w-full max-w-md space-y-1.5">
            <div className="flex justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
              <span>{copy.remaining}</span>
              <span className={remaining <= 5 ? 'font-bold text-[var(--pt-danger)]' : ''}>
                {remaining}s / {parsed.period}s
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden bg-[var(--pt-surface-alt)]" style={{ borderRadius: 'var(--pt-radius-input)' }}>
              <div
                className="h-full bg-[var(--pt-accent)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <StatTile label={copy.prevCode} value={codes ? formatCode(codes.prev) : '—'} />
          <StatTile label={copy.nextCode} value={codes ? formatCode(codes.next) : '—'} />
        </div>

        {otpUri && (
          <div className="mt-4">
            <ToolField label={copy.otpUriLabel} actions={<CopyButton value={otpUri} />}>
              <ToolInput readOnly value={otpUri} className="pt-mono text-xs" />
            </ToolField>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
