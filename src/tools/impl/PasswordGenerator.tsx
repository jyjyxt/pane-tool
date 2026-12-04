import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const PASSWORD_COPY: Record<
  LocaleId,
  {
    generatorEyebrow: string
    generatorTitle: string
    generateNew: string
    lengthLabel: (length: number) => string
    upper: string
    lower: string
    digits: string
    symbols: string
    excludeAmbiguous: string
    charsetSizeLabel: string
    charsetSizeValue: (count: number) => string
    entropyLabel: string
    entropyValue: (bits: number) => string
    strengthLabel: string
    strengthVeryStrong: string
    strengthStrong: string
    strengthModerate: string
    strengthWeak: string
    outputEyebrow: string
    outputTitle: string
    copyAll: string
    emptyError: string
  }
> = {
  en: {
    generatorEyebrow: 'Generator',
    generatorTitle: 'Token & Password Rules',
    generateNew: 'Generate New',
    lengthLabel: (length) => `Length: ${length} characters`,
    upper: 'Uppercase (A-Z)',
    lower: 'Lowercase (a-z)',
    digits: 'Digits (0-9)',
    symbols: 'Symbols (!@#…)',
    excludeAmbiguous: 'Exclude ambiguous (Il1O0)',
    charsetSizeLabel: 'Charset Size',
    charsetSizeValue: (count) => `${count} chars`,
    entropyLabel: 'Entropy',
    entropyValue: (bits) => `${bits} bits`,
    strengthLabel: 'Strength',
    strengthVeryStrong: 'Very Strong',
    strengthStrong: 'Strong',
    strengthModerate: 'Moderate',
    strengthWeak: 'Weak',
    outputEyebrow: 'Output',
    outputTitle: 'Generated Secrets',
    copyAll: 'Copy All',
    emptyError: 'Enable at least one character group to generate secrets.',
  },
  'zh-CN': {
    generatorEyebrow: '生成器',
    generatorTitle: '令牌与密码规则',
    generateNew: '重新生成',
    lengthLabel: (length) => `长度：${length} 个字符`,
    upper: '大写字母 (A-Z)',
    lower: '小写字母 (a-z)',
    digits: '数字 (0-9)',
    symbols: '符号 (!@#…)',
    excludeAmbiguous: '排除易混淆字符 (Il1O0)',
    charsetSizeLabel: '字符集大小',
    charsetSizeValue: (count) => `${count} 个字符`,
    entropyLabel: '信息熵',
    entropyValue: (bits) => `${bits} 位`,
    strengthLabel: '强度',
    strengthVeryStrong: '非常强',
    strengthStrong: '强',
    strengthModerate: '中等',
    strengthWeak: '弱',
    outputEyebrow: '输出',
    outputTitle: '已生成的密钥',
    copyAll: '全部复制',
    emptyError: '请至少启用一个字符组以生成密钥。',
  },
  ja: {
    generatorEyebrow: 'ジェネレーター',
    generatorTitle: 'トークン・パスワード設定',
    generateNew: '新規生成',
    lengthLabel: (length) => `長さ: ${length} 文字`,
    upper: '大文字 (A-Z)',
    lower: '小文字 (a-z)',
    digits: '数字 (0-9)',
    symbols: '記号 (!@#…)',
    excludeAmbiguous: '紛らわしい文字を除外 (Il1O0)',
    charsetSizeLabel: '文字セットサイズ',
    charsetSizeValue: (count) => `${count} 文字`,
    entropyLabel: 'エントロピー',
    entropyValue: (bits) => `${bits} ビット`,
    strengthLabel: '強度',
    strengthVeryStrong: '非常に強い',
    strengthStrong: '強い',
    strengthModerate: '普通',
    strengthWeak: '弱い',
    outputEyebrow: '出力',
    outputTitle: '生成されたシークレット',
    copyAll: 'すべてコピー',
    emptyError: 'シークレットを生成するには、少なくとも1つの文字グループを有効にしてください。',
  },
}

export function PasswordGenerator() {
  const copy = useLocalizedCopy(PASSWORD_COPY)
  const [length, setLength] = useState(24)
  const [upper, setUpper] = useState(true)
  const [lower, setLower] = useState(true)
  const [digits, setDigits] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true)
  const [tokens, setTokens] = useState<string[]>([])

  const charset = useMemo(() => {
    let s = ''
    if (upper) s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    if (lower) s += 'abcdefghijklmnopqrstuvwxyz'
    if (digits) s += '0123456789'
    if (symbols) s += '!@#$%^&*()-_=+[]{}|;:,.<>?'
    if (excludeAmbiguous) {
      s = s.replace(/[Il1O0o]/g, '')
    }
    return s
  }, [upper, lower, digits, symbols, excludeAmbiguous])

  const entropyBits = useMemo(() => {
    if (!charset.length) return 0
    return Math.round(length * Math.log2(charset.length))
  }, [length, charset.length])

  const strength =
    entropyBits >= 100
      ? { label: copy.strengthVeryStrong, tone: 'success' as const }
      : entropyBits >= 64
        ? { label: copy.strengthStrong, tone: 'accent2' as const }
        : entropyBits >= 40
          ? { label: copy.strengthModerate, tone: 'accent' as const }
          : { label: copy.strengthWeak, tone: 'danger' as const }

  const generate = useCallback(() => {
    if (!charset.length) {
      setTokens([])
      return
    }
    const batch: string[] = []
    for (let n = 0; n < 4; n++) {
      const rand = new Uint32Array(length)
      crypto.getRandomValues(rand)
      let out = ''
      for (let i = 0; i < length; i++) {
        out += charset[rand[i] % charset.length]
      }
      batch.push(out)
    }
    setTokens(batch)
  }, [charset, length])

  useEffect(() => {
    generate()
  }, [generate])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.generatorEyebrow}
        title={copy.generatorTitle}
        actions={
          <ToolButton variant="primary" size="sm" onClick={generate}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{copy.generateNew}</span>
          </ToolButton>
        }
      >
        <div className="space-y-4">
          <ToolField label={copy.lengthLabel(length)}>
            <input
              type="range"
              min={6}
              max={96}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <div className="flex flex-wrap gap-4">
            <ToolToggle checked={upper} onChange={setUpper} label={copy.upper} />
            <ToolToggle checked={lower} onChange={setLower} label={copy.lower} />
            <ToolToggle checked={digits} onChange={setDigits} label={copy.digits} />
            <ToolToggle checked={symbols} onChange={setSymbols} label={copy.symbols} />
            <ToolToggle
              checked={excludeAmbiguous}
              onChange={setExcludeAmbiguous}
              label={copy.excludeAmbiguous}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label={copy.charsetSizeLabel} value={copy.charsetSizeValue(charset.length)} />
            <StatTile label={copy.entropyLabel} value={copy.entropyValue(entropyBits)} />
            <div className="pt-stat-tile flex flex-col justify-between px-3 py-2.5">
              <span className="pt-label">{copy.strengthLabel}</span>
              <div className="mt-1">
                <ToolBadge tone={strength.tone}>{strength.label}</ToolBadge>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={<CopyButton value={tokens.join('\n')} label={copy.copyAll} />}
      >
        {tokens.length === 0 ? (
          <p className="text-xs text-[var(--pt-danger)]">
            {copy.emptyError}
          </p>
        ) : (
          <div className="space-y-2.5">
            {tokens.map((tok, i) => (
              <div
                key={`${tok}-${i}`}
                className="pt-row-card flex items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <span className="pt-mono text-sm font-semibold break-all text-[var(--pt-ink)]">
                  {tok}
                </span>
                <CopyButton value={tok} />
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
