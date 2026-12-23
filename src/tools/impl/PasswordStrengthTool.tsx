import { Eye, EyeOff, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const COMMON_PASSWORDS = new Set([
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', 'abc123',
  '111111', '123123', 'admin', 'letmein', 'welcome', 'monkey', 'dragon',
  'baseball', 'iloveyou', 'trustno1', 'sunshine', 'master', '1234567',
  'qwertyuiop', 'password1', '1234567890', '000000', 'root', 'passw0rd',
  'p@ssw0rd', 'admin123', 'qwerty123', 'zaq12wsx', '1qaz2wsx', '88888888',
  '666666', '5201314',
])

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', '0987654321']

const SAMPLE_PASSWORD = 'P@neT00l-Ukiyoe#2026!'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    inputLabel: string
    placeholder: string
    clear: string
    sampleWeak: string
    sampleStrong: string
    scoreLabels: [string, string, string, string, string]
    entropy: string
    charset: string
    length: string
    crackTitle: string
    crackOnline: string
    crackSlowHash: string
    crackFastGpu: string
    crackCluster: string
    checksTitle: string
    warningsTitle: string
    noWarnings: string
    chkLower: string
    chkUpper: string
    chkDigit: string
    chkSymbol: string
    chkLen12: string
    chkLen16: string
    warnCommon: string
    warnKeyboard: string
    warnRepeat: string
    warnYear: string
    warnShort: string
  }
> = {
  en: {
    eyebrow: 'Security Audit',
    title: 'Password Strength & Entropy Analyzer',
    inputLabel: 'Test Password (100% offline — never leaves your browser)',
    placeholder: 'Type or paste a password to analyze…',
    clear: 'Clear',
    sampleWeak: 'Weak Sample',
    sampleStrong: 'Strong Sample',
    scoreLabels: ['Critical', 'Weak', 'Fair', 'Strong', 'Excellent'],
    entropy: 'Effective Entropy',
    charset: 'Charset Pool',
    length: 'Length',
    crackTitle: 'Estimated Brute-Force Crack Time',
    crackOnline: 'Online Throttled (100/hr)',
    crackSlowHash: 'Offline Slow Hash (bcrypt 10k/s)',
    crackFastGpu: 'Single GPU Fast Hash (10B/s)',
    crackCluster: 'Massive GPU Rig (1T/s)',
    checksTitle: 'Composition Checklist',
    warningsTitle: 'Detected Weak Patterns',
    noWarnings: 'No obvious common dictionary or keyboard-walk patterns detected.',
    chkLower: 'Lowercase letters (a–z)',
    chkUpper: 'Uppercase letters (A–Z)',
    chkDigit: 'Digits (0–9)',
    chkSymbol: 'Special symbols (!@#$…)',
    chkLen12: 'At least 12 characters',
    chkLen16: 'At least 16 characters',
    warnCommon: 'Matches or contains a top leaked common password.',
    warnKeyboard: 'Contains a sequential keyboard walk or numeric run (e.g. qwerty, 1234).',
    warnRepeat: 'Contains repeated character runs (e.g. aaa, 111).',
    warnYear: 'Contains a likely birth year or calendar year (19xx / 20xx).',
    warnShort: 'Too short — fewer than 10 characters is vulnerable to offline cracking.',
  },
  'zh-CN': {
    eyebrow: '安全评估',
    title: '密码强度与熵值检测器',
    inputLabel: '待检测密码（100% 本地离线计算，绝不上传）',
    placeholder: '输入或粘贴密码实时评估强度…',
    clear: '清空',
    sampleWeak: '弱密码示例',
    sampleStrong: '强密码示例',
    scoreLabels: ['极危', '较弱', '一般', '较强', '极强'],
    entropy: '有效信息熵',
    charset: '字符集规模',
    length: '密码长度',
    crackTitle: '不同算力下的预估暴力破解耗时',
    crackOnline: '在线限速爆破 (100次/小时)',
    crackSlowHash: '离线慢哈希 (bcrypt 1万/秒)',
    crackFastGpu: '单卡高速哈希 (100亿/秒)',
    crackCluster: '大型 GPU 集群 (1万亿/秒)',
    checksTitle: '构成要素检查',
    warningsTitle: '风险模式预警',
    noWarnings: '未发现明显的常见弱口令、键盘顺位或重复字符模式。',
    chkLower: '包含小写字母 (a–z)',
    chkUpper: '包含大写字母 (A–Z)',
    chkDigit: '包含数字 (0–9)',
    chkSymbol: '包含特殊符号 (!@#$…)',
    chkLen12: '长度达到 12 位以上',
    chkLen16: '长度达到 16 位以上',
    warnCommon: '命中或包含高频泄露弱口令词典。',
    warnKeyboard: '包含连续键盘路径或顺子数字（如 qwerty、1234）。',
    warnRepeat: '包含连续重复字符（如 aaa、111）。',
    warnYear: '包含疑似出生年份或公历年份（19xx / 20xx）。',
    warnShort: '长度偏短（不足 10 位），在离线撞库场景下极易被破解。',
  },
  ja: {
    eyebrow: 'セキュリティ診断',
    title: 'パスワード強度・エントロピー分析',
    inputLabel: 'テスト対象パスワード（100% オフライン解析・送信なし）',
    placeholder: 'パスワードを入力して強度をチェック…',
    clear: 'クリア',
    sampleWeak: '弱い例',
    sampleStrong: '強い例',
    scoreLabels: ['非常に危険', '弱い', '普通', '強い', '非常に強い'],
    entropy: '実効エントロピー',
    charset: '文字プール',
    length: '文字数',
    crackTitle: '総当たり解読の推定時間',
    crackOnline: 'オンライン制限 (100回/時)',
    crackSlowHash: '低速ハッシュ (bcrypt 1万/秒)',
    crackFastGpu: '単体GPU高速 (100億/秒)',
    crackCluster: '大規模GPUクラスタ (1兆/秒)',
    checksTitle: '構成チェックリスト',
    warningsTitle: '検出された脆弱パターン',
    noWarnings: '一般的な辞書語やキーボード配列パターンは検出されませんでした。',
    chkLower: '小文字 (a–z)',
    chkUpper: '大文字 (A–Z)',
    chkDigit: '数字 (0–9)',
    chkSymbol: '記号 (!@#$…)',
    chkLen12: '12文字以上',
    chkLen16: '16文字以上',
    warnCommon: 'よく使われる漏洩パスワードに一致または含まれています。',
    warnKeyboard: '連続するキーボード配列や連番（qwerty, 1234等）が含まれています。',
    warnRepeat: '同一文字の連続（aaa, 111等）が含まれています。',
    warnYear: '西暦年（19xx / 20xx）のような数字列が含まれています。',
    warnShort: '10文字未満はオフライン解読に対して脆弱です。',
  },
}

function formatDuration(seconds: number, locale: LocaleId): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return locale === 'zh-CN' ? '瞬间' : locale === 'ja' ? '一瞬' : 'Instant'
  if (seconds < 1) return locale === 'zh-CN' ? '< 1 秒' : locale === 'ja' ? '1秒未満' : '< 1 sec'
  const units: Array<[number, string, string, string]> = [
    [31_557_600 * 1e9, 'B yrs', '十亿年', '十億年'],
    [31_557_600 * 1e6, 'M yrs', '百万年', '百万年'],
    [31_557_600 * 1000, 'k yrs', '千年', '千年'],
    [31_557_600, 'yrs', '年', '年'],
    [2_592_000, 'mos', '个月', 'ヶ月'],
    [86_400, 'days', '天', '日'],
    [3_600, 'hrs', '小时', '時間'],
    [60, 'mins', '分钟', '分'],
    [1, 'secs', '秒', '秒'],
  ]
  for (const [div, enU, zhU, jaU] of units) {
    if (seconds >= div) {
      const val = seconds / div
      const rounded = val >= 100 ? Math.round(val).toLocaleString() : val.toFixed(1)
      const u = locale === 'zh-CN' ? zhU : locale === 'ja' ? jaU : enU
      return `${rounded} ${u}`
    }
  }
  return `${Math.round(seconds)} s`
}

function hasKeyboardWalk(lower: string): boolean {
  for (const row of KEYBOARD_ROWS) {
    for (let i = 0; i <= row.length - 4; i++) {
      const seg = row.slice(i, i + 4)
      if (lower.includes(seg)) return true
    }
  }
  return false
}

export function PasswordStrengthTool() {
  const copy = useLocalizedCopy(COPY)
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(true)

  const analysis = useMemo(() => {
    const len = [...password].length
    if (len === 0) {
      return {
        len: 0,
        pool: 0,
        entropy: 0,
        score: 0 as 0 | 1 | 2 | 3 | 4,
        checks: { lower: false, upper: false, digit: false, symbol: false, len12: false, len16: false },
        warnings: [] as string[],
      }
    }

    const lower = /[a-z]/.test(password)
    const upper = /[A-Z]/.test(password)
    const digit = /[0-9]/.test(password)
    const symbol = /[^a-zA-Z0-9]/.test(password)

    let pool = 0
    if (lower) pool += 26
    if (upper) pool += 26
    if (digit) pool += 10
    if (symbol) pool += 33
    if (/[^\x20-\x7E]/.test(password)) pool += 64

    const lowerStr = password.toLowerCase()
    const warnings: string[] = []
    let penaltyBits = 0

    if (COMMON_PASSWORDS.has(lowerStr) || [...COMMON_PASSWORDS].some((w) => w.length >= 6 && lowerStr.includes(w))) {
      warnings.push(copy.warnCommon)
      penaltyBits += 32
    }
    if (hasKeyboardWalk(lowerStr)) {
      warnings.push(copy.warnKeyboard)
      penaltyBits += 14
    }
    if (/(.)\1{2,}/u.test(password)) {
      warnings.push(copy.warnRepeat)
      penaltyBits += 10
    }
    if (/(19\d\d|20[0-3]\d)/.test(password)) {
      warnings.push(copy.warnYear)
      penaltyBits += 8
    }
    if (len < 10) {
      warnings.push(copy.warnShort)
    }

    const uniqueCount = new Set([...password]).size
    const diversityRatio = uniqueCount / len
    const rawBits = pool > 0 ? len * Math.log2(pool) : 0
    const effectiveEntropy = Math.max(0, rawBits * (0.55 + 0.45 * diversityRatio) - penaltyBits)

    let score: 0 | 1 | 2 | 3 | 4 = 0
    if (effectiveEntropy >= 80 && len >= 14) score = 4
    else if (effectiveEntropy >= 60 && len >= 10) score = 3
    else if (effectiveEntropy >= 40) score = 2
    else if (effectiveEntropy >= 24) score = 1
    else score = 0

    return {
      len,
      pool,
      entropy: effectiveEntropy,
      score,
      checks: { lower, upper, digit, symbol, len12: len >= 12, len16: len >= 16 },
      warnings,
    }
  }, [password, copy])

  const locale: LocaleId = copy === COPY['zh-CN'] ? 'zh-CN' : copy === COPY.ja ? 'ja' : 'en'
  const guesses = analysis.entropy > 0 ? Math.pow(2, Math.min(analysis.entropy, 128)) / 2 : 0

  const barColors = [
    'bg-red-600',
    'bg-orange-500',
    'bg-amber-500',
    'bg-emerald-500',
    'bg-emerald-600',
  ]

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton size="sm" variant="ghost" onClick={() => setPassword('qwerty1998')}>
              {copy.sampleWeak}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={() => setPassword('k9$V!mPq2@Lz#8wXr')}>
              {copy.sampleStrong}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setPassword('')}>
              {copy.clear}
            </ToolButton>
          </div>
        }
      >
        <ToolField label={copy.inputLabel}>
          <div className="relative flex items-center">
            <ToolInput
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={SAMPLE_PASSWORD}
              className="w-full pr-10 pt-mono text-sm"
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className="absolute right-2.5 cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
              aria-label="Toggle visibility"
            >
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </ToolField>

        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="pt-mono uppercase text-[var(--pt-ink-muted)]">
              {password ? copy.scoreLabels[analysis.score] : '—'}
            </span>
            <span className="pt-mono text-[var(--pt-ink)]">
              {analysis.entropy.toFixed(1)} bits
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className={`h-2 transition-colors ${
                  password && idx <= analysis.score
                    ? barColors[analysis.score]
                    : 'bg-[var(--pt-surface-alt)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              />
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label={copy.entropy} value={`${analysis.entropy.toFixed(1)} bits`} />
          <StatTile label={copy.charset} value={`${analysis.pool} chars`} />
          <StatTile label={copy.length} value={`${analysis.len}`} />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Crack Time" title={copy.crackTitle}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label={copy.crackOnline} value={password ? formatDuration(guesses / (100 / 3600), locale) : '—'} />
          <StatTile label={copy.crackSlowHash} value={password ? formatDuration(guesses / 1e4, locale) : '—'} />
          <StatTile label={copy.crackFastGpu} value={password ? formatDuration(guesses / 1e10, locale) : '—'} />
          <StatTile label={copy.crackCluster} value={password ? formatDuration(guesses / 1e12, locale) : '—'} />
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel eyebrow="Checklist" title={copy.checksTitle}>
          <ul className="space-y-2 text-xs">
            {[
              [analysis.checks.lower, copy.chkLower],
              [analysis.checks.upper, copy.chkUpper],
              [analysis.checks.digit, copy.chkDigit],
              [analysis.checks.symbol, copy.chkSymbol],
              [analysis.checks.len12, copy.chkLen12],
              [analysis.checks.len16, copy.chkLen16],
            ].map(([ok, label]) => (
              <li key={String(label)} className="flex items-center gap-2">
                <span className={ok ? 'text-emerald-600' : 'text-[var(--pt-ink-muted)]'}>
                  {ok ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4 opacity-50" />}
                </span>
                <span className={ok ? 'text-[var(--pt-ink)] font-medium' : 'text-[var(--pt-ink-muted)]'}>
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </ToolPanel>

        <ToolPanel eyebrow="Patterns" title={copy.warningsTitle}>
          {analysis.warnings.length === 0 ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noWarnings}</p>
          ) : (
            <ul className="space-y-2 text-xs text-[var(--pt-danger)]">
              {analysis.warnings.map((w) => (
                <li key={w} className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
