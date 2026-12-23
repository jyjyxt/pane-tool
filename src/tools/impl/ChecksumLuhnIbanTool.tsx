import { CheckCircle2, CreditCard, Globe, IdCard, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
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

type ValidatorTab = 'luhn' | 'iban' | 'cnid' | 'isbn'

const SAMPLE_LUHN = '4532 0151 1283 0366'
const SAMPLE_IBAN = 'DE89 3704 0044 0532 0130 00'
const SAMPLE_CNID = '110105199003074210'
const SAMPLE_ISBN = '978-0-13-468599-1'

// ---------- Luhn (Credit / Debit Card & IMEI) ----------
function luhnCheckDigit(digitsWithoutCheck: string): number {
  let sum = 0
  let doubleNext = true
  for (let i = digitsWithoutCheck.length - 1; i >= 0; i--) {
    let d = digitsWithoutCheck.charCodeAt(i) - 48
    if (doubleNext) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
    doubleNext = !doubleNext
  }
  return (10 - (sum % 10)) % 10
}

function validateLuhn(raw: string): {
  digits: string
  valid: boolean
  sum: number
  expectedCheck: number
  actualCheck: number
  network: string
} | null {
  const digits = raw.replace(/[\s-]/g, '')
  if (!/^\d{2,24}$/.test(digits)) return null
  let sum = 0
  let doubleNext = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48
    if (doubleNext) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
    doubleNext = !doubleNext
  }
  const expectedCheck = luhnCheckDigit(digits.slice(0, -1))
  const actualCheck = Number(digits[digits.length - 1])
  let network = 'Generic / Other'
  if (/^4\d{12}(\d{3})?(\d{3})?$/.test(digits)) network = 'Visa'
  else if (/^(5[1-5]\d{14}|2(2[2-9][1-9]|2[3-9]\d|[3-6]\d{2}|7[01]\d|720)\d{12})$/.test(digits))
    network = 'Mastercard'
  else if (/^3[47]\d{13}$/.test(digits)) network = 'American Express'
  else if (/^62\d{14,17}$/.test(digits)) network = 'UnionPay (银联)'
  else if (/^35(2[89]|[3-8]\d)\d{12}$/.test(digits)) network = 'JCB'
  else if (/^6(?:011|5\d{2})\d{12}$/.test(digits)) network = 'Discover'
  else if (digits.length === 15) network = 'IMEI / 15-digit ID'

  return {
    digits,
    valid: sum % 10 === 0,
    sum,
    expectedCheck,
    actualCheck,
    network,
  }
}

function generateTestCard(prefix: string, totalLen: number): string {
  const bodyLen = totalLen - 1
  let out = prefix
  const buf = new Uint8Array(Math.max(0, bodyLen - prefix.length))
  crypto.getRandomValues(buf)
  for (let i = 0; i < buf.length; i++) {
    out += String(buf[i] % 10)
  }
  out = out.slice(0, bodyLen)
  const full = out + String(luhnCheckDigit(out))
  return full.replace(/(.{4})/g, '$1 ').trim()
}

// ---------- IBAN (ISO 13616 MOD 97-10) ----------
const IBAN_LENGTHS: Record<string, [number, string]> = {
  AL: [28, 'Albania'], AD: [24, 'Andorra'], AT: [20, 'Austria'], AZ: [28, 'Azerbaijan'],
  BH: [22, 'Bahrain'], BE: [16, 'Belgium'], BA: [20, 'Bosnia & Herzegovina'], BR: [29, 'Brazil'],
  BG: [22, 'Bulgaria'], HR: [21, 'Croatia'], CY: [28, 'Cyprus'], CZ: [24, 'Czechia'],
  DK: [18, 'Denmark'], EE: [20, 'Estonia'], FI: [18, 'Finland'], FR: [27, 'France'],
  GE: [22, 'Georgia'], DE: [22, 'Germany'], GI: [23, 'Gibraltar'], GR: [27, 'Greece'],
  HU: [28, 'Hungary'], IS: [26, 'Iceland'], IE: [22, 'Ireland'], IL: [23, 'Israel'],
  IT: [27, 'Italy'], JP: [0, 'Japan (N/A)'], KZ: [20, 'Kazakhstan'], KW: [30, 'Kuwait'],
  LV: [21, 'Latvia'], LI: [21, 'Liechtenstein'], LT: [20, 'Lithuania'], LU: [20, 'Luxembourg'],
  MT: [31, 'Malta'], MC: [27, 'Monaco'], ME: [22, 'Montenegro'], NL: [18, 'Netherlands'],
  NO: [15, 'Norway'], PK: [24, 'Pakistan'], PL: [28, 'Poland'], PT: [25, 'Portugal'],
  QA: [29, 'Qatar'], RO: [24, 'Romania'], SA: [24, 'Saudi Arabia'], RS: [22, 'Serbia'],
  SK: [24, 'Slovakia'], SI: [19, 'Slovenia'], ES: [24, 'Spain'], SE: [24, 'Sweden'],
  CH: [21, 'Switzerland'], TR: [26, 'Turkey'], UA: [29, 'Ukraine'], AE: [23, 'UAE'],
  GB: [22, 'United Kingdom'],
}

function ibanMod97(rearranged: string): number {
  let rem = 0
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i)
    if (ch >= 48 && ch <= 57) {
      rem = (rem * 10 + (ch - 48)) % 97
    } else {
      const val = ch - 55 // A=10..Z=35
      rem = (rem * 100 + val) % 97
    }
  }
  return rem
}

function validateIban(raw: string): {
  normalized: string
  formatted: string
  countryCode: string
  countryName: string
  checkDigits: string
  expectedCheckDigits: string
  bban: string
  expectedLength: number | null
  lengthOk: boolean
  mod97Ok: boolean
  valid: boolean
} | null {
  const normalized = raw.replace(/[\s-]/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(normalized)) return null
  const countryCode = normalized.slice(0, 2)
  const checkDigits = normalized.slice(2, 4)
  const bban = normalized.slice(4)
  const info = IBAN_LENGTHS[countryCode]
  const isNonIbanCountry = Boolean(info && info[0] === 0)
  const expectedLength = info && info[0] > 0 ? info[0] : null
  const countryName = info ? info[1] : 'Unknown'
  const lengthOk = isNonIbanCountry
    ? false
    : expectedLength
      ? normalized.length === expectedLength
      : true
  const expectedNum = 98 - ibanMod97(`${bban}${countryCode}00`)
  const expectedCheckDigits = String(expectedNum).padStart(2, '0')
  const mod97 = ibanMod97(bban + countryCode + checkDigits)
  const mod97Ok = mod97 === 1 && checkDigits === expectedCheckDigits
  return {
    normalized,
    formatted: normalized.replace(/(.{4})/g, '$1 ').trim(),
    countryCode,
    countryName,
    checkDigits,
    expectedCheckDigits,
    bban,
    expectedLength,
    lengthOk,
    mod97Ok,
    valid: lengthOk && mod97Ok,
  }
}

// ---------- China 18-digit Resident ID (GB 11643-1999 / ISO 7064 MOD 11-2) ----------
const CN_PROVINCES: Record<string, string> = {
  '11': '北京', '12': '天津', '13': '河北', '14': '山西', '15': '内蒙古',
  '21': '辽宁', '22': '吉林', '23': '黑龙江', '31': '上海', '32': '江苏',
  '33': '浙江', '34': '安徽', '35': '福建', '36': '江西', '37': '山东',
  '41': '河南', '42': '湖北', '43': '湖南', '44': '广东', '45': '广西',
  '46': '海南', '50': '重庆', '51': '四川', '52': '贵州', '53': '云南',
  '54': '西藏', '61': '陕西', '62': '甘肃', '63': '青海', '64': '宁夏',
  '65': '新疆', '71': '台湾', '81': '香港', '82': '澳门',
}
const CN_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
const CN_CHECKS = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']

function calcCnIdCheck(prefix17: string): string {
  let sum = 0
  for (let i = 0; i < 17; i++) {
    sum += (prefix17.charCodeAt(i) - 48) * CN_WEIGHTS[i]
  }
  return CN_CHECKS[sum % 11]
}

function validateCnId(raw: string): {
  clean: string
  valid: boolean
  dateValid: boolean
  checksumValid: boolean
  province: string
  birthDate: string
  gender: 'M' | 'F'
  expectedCheck: string
  actualCheck: string
} | null {
  const clean = raw.replace(/[\s-]/g, '').toUpperCase()
  if (!/^\d{17}[\dX]$/.test(clean)) return null
  const provCode = clean.slice(0, 2)
  const province = CN_PROVINCES[provCode] ?? 'Unknown'
  const y = Number(clean.slice(6, 10))
  const m = Number(clean.slice(10, 12))
  const d = Number(clean.slice(12, 14))
  const dt = new Date(Date.UTC(y, m - 1, d))
  const dateValid =
    y >= 1900 &&
    y <= 2100 &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  const expectedCheck = calcCnIdCheck(clean.slice(0, 17))
  const actualCheck = clean[17]
  const checksumValid = expectedCheck === actualCheck
  const seq = Number(clean.slice(14, 17))
  return {
    clean,
    valid: Boolean(CN_PROVINCES[provCode]) && dateValid && checksumValid,
    dateValid,
    checksumValid,
    province,
    birthDate: `${clean.slice(6, 10)}-${clean.slice(10, 12)}-${clean.slice(12, 14)}`,
    gender: seq % 2 === 1 ? 'M' : 'F',
    expectedCheck,
    actualCheck,
  }
}

// ---------- ISBN-10 / ISBN-13 / EAN-13 ----------
function validateIsbnEan(raw: string): {
  clean: string
  kind: 'ISBN-10' | 'ISBN-13 / EAN-13' | 'UPC-A (12)'
  valid: boolean
  expectedCheck: string
  actualCheck: string
  convertedIsbn13?: string
} | null {
  const clean = raw.replace(/[\s-]/g, '').toUpperCase()
  if (/^\d{9}[\dX]$/.test(clean)) {
    let sum = 0
    for (let i = 0; i < 9; i++) sum += (10 - i) * (clean.charCodeAt(i) - 48)
    const rem = (11 - (sum % 11)) % 11
    const expectedCheck = rem === 10 ? 'X' : String(rem)
    const actualCheck = clean[9]
    const base12 = '978' + clean.slice(0, 9)
    let sum13 = 0
    for (let i = 0; i < 12; i++) sum13 += (base12.charCodeAt(i) - 48) * (i % 2 === 0 ? 1 : 3)
    const chk13 = (10 - (sum13 % 10)) % 10
    return {
      clean,
      kind: 'ISBN-10',
      valid: expectedCheck === actualCheck,
      expectedCheck,
      actualCheck,
      convertedIsbn13: base12 + String(chk13),
    }
  }
  if (/^\d{13}$/.test(clean)) {
    let sum = 0
    for (let i = 0; i < 12; i++) sum += (clean.charCodeAt(i) - 48) * (i % 2 === 0 ? 1 : 3)
    const expectedCheck = String((10 - (sum % 10)) % 10)
    const actualCheck = clean[12]
    return {
      clean,
      kind: 'ISBN-13 / EAN-13',
      valid: expectedCheck === actualCheck,
      expectedCheck,
      actualCheck,
    }
  }
  if (/^\d{12}$/.test(clean)) {
    let sum = 0
    for (let i = 0; i < 11; i++) sum += (clean.charCodeAt(i) - 48) * (i % 2 === 0 ? 3 : 1)
    const expectedCheck = String((10 - (sum % 10)) % 10)
    const actualCheck = clean[11]
    return {
      clean,
      kind: 'UPC-A (12)',
      valid: expectedCheck === actualCheck,
      expectedCheck,
      actualCheck,
    }
  }
  return null
}

const COPY: Record<
  LocaleId,
  {
    tabs: Record<ValidatorTab, string>
    privacyNote: string
    valid: string
    invalid: string
    luhnTitle: string
    luhnInput: string
    luhnGenTitle: string
    network: string
    digits: string
    checkDigit: string
    luhnSum: string
    ibanTitle: string
    ibanInput: string
    country: string
    length: string
    bban: string
    cnidTitle: string
    cnidInput: string
    province: string
    birthDate: string
    gender: string
    male: string
    female: string
    isbnTitle: string
    isbnInput: string
    format: string
    converted13: string
    expected: string
    incomplete: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    tabs: {
      luhn: 'Card / Luhn',
      iban: 'IBAN (MOD-97)',
      cnid: 'CN Resident ID',
      isbn: 'ISBN / EAN / UPC',
    },
    privacyNote: '100% local validation — numbers never leave your browser.',
    valid: 'VALID',
    invalid: 'INVALID',
    luhnTitle: 'Luhn Mod-10 Validator & Test Card Generator',
    luhnInput: 'Card Number / IMEI / Luhn Number',
    luhnGenTitle: 'Generate Luhn-Valid Test Number',
    network: 'Detected Network',
    digits: 'Digit Length',
    checkDigit: 'Check Digit (Actual / Expected)',
    luhnSum: 'Luhn Weighted Sum',
    ibanTitle: 'International Bank Account Number (ISO 13616)',
    ibanInput: 'IBAN (spaces allowed)',
    country: 'Country',
    length: 'Length Check',
    bban: 'BBAN Payload',
    cnidTitle: 'China 18-Digit Resident ID (GB 11643-1999)',
    cnidInput: '18-Digit ID Number (sample data only)',
    province: 'Province / Region',
    birthDate: 'Birth Date',
    gender: 'Gender',
    male: 'Male',
    female: 'Female',
    isbnTitle: 'ISBN-10 / ISBN-13 / EAN-13 / UPC-A Checksum',
    isbnInput: 'ISBN, EAN-13, or UPC-A Code',
    format: 'Detected Standard',
    converted13: 'Converted ISBN-13',
    expected: 'Expected',
    incomplete: 'Enter a complete number to validate.',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    tabs: {
      luhn: '银行卡 / Luhn',
      iban: 'IBAN 国际账号',
      cnid: '中国 18 位身份证',
      isbn: 'ISBN / EAN / UPC',
    },
    privacyNote: '100% 浏览器本地离线校验，敏感号码绝不上传。',
    valid: '校验通过',
    invalid: '校验失败',
    luhnTitle: '银行卡 Luhn (Mod-10) 算法校验与测试卡号生成',
    luhnInput: '银行卡号 / IMEI / Luhn 编号',
    luhnGenTitle: '生成符合 Luhn 校验的测试卡号',
    network: '识别卡组织 / 类型',
    digits: '数字位数',
    checkDigit: '末位校验码（当前 / 应为）',
    luhnSum: 'Luhn 加权和',
    ibanTitle: '国际银行账号 IBAN (ISO 13616 MOD-97) 校验',
    ibanInput: 'IBAN 账号（支持空格分隔）',
    country: '所属国家 / 地区',
    length: '长度校验',
    bban: 'BBAN 基本账号段',
    cnidTitle: '中国居民身份证 18 位校验码验证 (GB 11643-1999)',
    cnidInput: '18 位身份证号（建议使用测试样本号）',
    province: '发证省市',
    birthDate: '出生日期',
    gender: '性别',
    male: '男',
    female: '女',
    isbnTitle: 'ISBN-10 / ISBN-13 / EAN-13 / UPC-A 条码校验',
    isbnInput: '输入 ISBN、EAN-13 或 UPC-A 编码',
    format: '识别标准',
    converted13: '换算为 ISBN-13',
    expected: '应为',
    incomplete: '请输入完整编号以实时校验。',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    tabs: {
      luhn: 'カード / Luhn',
      iban: 'IBAN (MOD-97)',
      cnid: '中国 18桁ID',
      isbn: 'ISBN / EAN / UPC',
    },
    privacyNote: '100% ローカル検証 — 入力番号は外部送信されません。',
    valid: '有効',
    invalid: '無効',
    luhnTitle: 'Luhn Mod-10 検証＆テスト番号生成',
    luhnInput: 'カード番号 / IMEI / Luhn 番号',
    luhnGenTitle: 'Luhn 有効なテスト番号を生成',
    network: 'カードブランド / 種別',
    digits: '桁数',
    checkDigit: 'チェックデジット（現在 / 正解）',
    luhnSum: 'Luhn 合計値',
    ibanTitle: '国際銀行口座番号 IBAN (ISO 13616) 検証',
    ibanInput: 'IBAN コード（スペース可）',
    country: '国 / 地域',
    length: '桁数チェック',
    bban: 'BBAN 部',
    cnidTitle: '中国 18桁身分証チェックサム (ISO 7064 MOD 11-2)',
    cnidInput: '18桁番号（テストデータ推奨）',
    province: '地域',
    birthDate: '生年月日',
    gender: '性別',
    male: '男性',
    female: '女性',
    isbnTitle: 'ISBN-10 / ISBN-13 / EAN-13 / UPC-A 検証',
    isbnInput: 'ISBN / EAN-13 / UPC-A コード',
    format: '検出規格',
    converted13: 'ISBN-13 変換',
    expected: '正解',
    incomplete: '検証する番号を入力してください。',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

export function ChecksumLuhnIbanTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ValidatorTab>('luhn')
  const [luhnInput, setLuhnInput] = useState('')
  const [ibanInput, setIbanInput] = useState('')
  const [cnIdInput, setCnIdInput] = useState('')
  const [isbnInput, setIsbnInput] = useState('')

  const luhnRes = useMemo(() => validateLuhn(luhnInput), [luhnInput])
  const ibanRes = useMemo(() => validateIban(ibanInput), [ibanInput])
  const cnIdRes = useMemo(() => validateCnId(cnIdInput), [cnIdInput])
  const isbnRes = useMemo(() => validateIsbnEan(isbnInput), [isbnInput])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['luhn', 'iban', 'cnid', 'isbn'] as ValidatorTab[]).map((t) => (
            <ToolButton
              key={t}
              size="sm"
              variant={tab === t ? 'primary' : 'secondary'}
              onClick={() => setTab(t)}
            >
              {t === 'luhn' && <CreditCard className="h-3.5 w-3.5" />}
              {t === 'iban' && <Globe className="h-3.5 w-3.5" />}
              {t === 'cnid' && <IdCard className="h-3.5 w-3.5" />}
              {t === 'isbn' && <ShieldCheck className="h-3.5 w-3.5" />}
              {copy.tabs[t]}
            </ToolButton>
          ))}
        </div>
        <ToolBadge tone="neutral">{copy.privacyNote}</ToolBadge>
      </div>

      {tab === 'luhn' && (
        <ToolPanel
          eyebrow="LUHN MOD-10"
          title={copy.luhnTitle}
          actions={
            luhnRes && (
              <ToolBadge tone={luhnRes.valid ? 'success' : 'danger'}>
                {luhnRes.valid ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {luhnRes.valid ? copy.valid : copy.invalid}
              </ToolBadge>
            )
          }
        >
          <div className="space-y-4">
            <ToolField
              label={copy.luhnInput}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton size="sm" variant="ghost" onClick={() => setLuhnInput(SAMPLE_LUHN)}>
                    {copy.sampleBtn}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => setLuhnInput('')}>
                    {copy.clearBtn}
                  </ToolButton>
                  <CopyButton value={luhnInput.replace(/\s+/g, '')} />
                </div>
              }
            >
              <ToolInput
                className="pt-mono text-base"
                value={luhnInput}
                onChange={(e) => setLuhnInput(e.target.value)}
                placeholder={SAMPLE_LUHN}
              />
            </ToolField>

            <div className="flex flex-wrap items-center gap-2">
              <span className="pt-label">{copy.luhnGenTitle}:</span>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setLuhnInput(generateTestCard('4532', 16))}
              >
                <RefreshCw className="h-3 w-3" /> Visa (16)
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setLuhnInput(generateTestCard('5425', 16))}
              >
                <RefreshCw className="h-3 w-3" /> Mastercard (16)
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setLuhnInput(generateTestCard('3782', 15))}
              >
                <RefreshCw className="h-3 w-3" /> Amex (15)
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => setLuhnInput(generateTestCard('6222', 16))}
              >
                <RefreshCw className="h-3 w-3" /> UnionPay (16)
              </ToolButton>
            </div>

            {luhnRes ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={copy.network} value={luhnRes.network} />
                <StatTile label={copy.digits} value={luhnRes.digits.length} />
                <StatTile
                  label={copy.checkDigit}
                  value={`${luhnRes.actualCheck} / ${luhnRes.expectedCheck}`}
                  sub={luhnRes.valid ? copy.valid : `${copy.expected}: ${luhnRes.expectedCheck}`}
                />
                <StatTile
                  label={copy.luhnSum}
                  value={luhnRes.sum}
                  sub={`mod 10 = ${luhnRes.sum % 10}`}
                />
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.incomplete}</p>
            )}
          </div>
        </ToolPanel>
      )}

      {tab === 'iban' && (
        <ToolPanel
          eyebrow="ISO 13616 MOD-97"
          title={copy.ibanTitle}
          actions={
            ibanRes && (
              <ToolBadge tone={ibanRes.valid ? 'success' : 'danger'}>
                {ibanRes.valid ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {ibanRes.valid ? copy.valid : copy.invalid}
              </ToolBadge>
            )
          }
        >
          <div className="space-y-4">
            <ToolField
              label={copy.ibanInput}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton size="sm" variant="ghost" onClick={() => setIbanInput(SAMPLE_IBAN)}>
                    {copy.sampleBtn}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => setIbanInput('')}>
                    {copy.clearBtn}
                  </ToolButton>
                  {ibanRes && <CopyButton value={ibanRes.formatted} />}
                </div>
              }
            >
              <ToolInput
                className="pt-mono text-base uppercase"
                value={ibanInput}
                onChange={(e) => setIbanInput(e.target.value)}
                placeholder={SAMPLE_IBAN}
              />
            </ToolField>

            <div className="flex flex-wrap gap-1.5">
              {[
                ['DE', 'DE89 3704 0044 0532 0130 00'],
                ['GB', 'GB29 NWBK 6016 1331 9268 19'],
                ['FR', 'FR76 3000 6000 0112 3456 7890 189'],
                ['NL', 'NL91 ABNA 0417 1643 00'],
                ['CH', 'CH93 0076 2011 6238 5295 7'],
              ].map(([label, sample]) => (
                <ToolButton
                  key={label}
                  size="sm"
                  variant="ghost"
                  onClick={() => setIbanInput(sample)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>

            {ibanRes ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile
                  label={copy.country}
                  value={`${ibanRes.countryCode} · ${ibanRes.countryName}`}
                />
                <StatTile
                  label={copy.length}
                  value={`${ibanRes.normalized.length}${ibanRes.expectedLength ? ` / ${ibanRes.expectedLength}` : ''}`}
                  sub={ibanRes.lengthOk ? copy.valid : copy.invalid}
                />
                <StatTile
                  label={copy.checkDigit}
                  value={`${ibanRes.checkDigits} / ${ibanRes.expectedCheckDigits}`}
                  sub={ibanRes.mod97Ok ? 'MOD 97 = 1' : copy.invalid}
                />
                <StatTile label={copy.bban} value={ibanRes.bban} />
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.incomplete}</p>
            )}
          </div>
        </ToolPanel>
      )}

      {tab === 'cnid' && (
        <ToolPanel
          eyebrow="GB 11643-1999 · MOD 11-2"
          title={copy.cnidTitle}
          actions={
            cnIdRes && (
              <ToolBadge tone={cnIdRes.valid ? 'success' : 'danger'}>
                {cnIdRes.valid ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {cnIdRes.valid ? copy.valid : copy.invalid}
              </ToolBadge>
            )
          }
        >
          <div className="space-y-4">
            <ToolField
              label={copy.cnidInput}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton size="sm" variant="ghost" onClick={() => setCnIdInput(SAMPLE_CNID)}>
                    {copy.sampleBtn}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => setCnIdInput('')}>
                    {copy.clearBtn}
                  </ToolButton>
                  <CopyButton value={cnIdInput.trim().toUpperCase()} />
                </div>
              }
            >
              <ToolInput
                className="pt-mono text-base uppercase"
                value={cnIdInput}
                onChange={(e) => setCnIdInput(e.target.value)}
                placeholder={SAMPLE_CNID}
              />
            </ToolField>

            <div className="flex flex-wrap gap-1.5">
              {[
                ['北京测试样本', '110105199003074210'],
                ['上海测试样本', '310101199510240027'],
                ['深圳测试样本', '440304200001015619'],
              ].map(([label, sample]) => (
                <ToolButton
                  key={sample}
                  size="sm"
                  variant="ghost"
                  onClick={() => setCnIdInput(sample)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>

            {cnIdRes ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={copy.province} value={cnIdRes.province} />
                <StatTile
                  label={copy.birthDate}
                  value={cnIdRes.birthDate}
                  sub={cnIdRes.dateValid ? copy.valid : copy.invalid}
                />
                <StatTile
                  label={copy.gender}
                  value={cnIdRes.gender === 'M' ? copy.male : copy.female}
                />
                <StatTile
                  label={copy.checkDigit}
                  value={`${cnIdRes.actualCheck} / ${cnIdRes.expectedCheck}`}
                  sub={
                    cnIdRes.checksumValid
                      ? copy.valid
                      : `${copy.expected}: ${cnIdRes.expectedCheck}`
                  }
                />
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.incomplete}</p>
            )}
          </div>
        </ToolPanel>
      )}

      {tab === 'isbn' && (
        <ToolPanel
          eyebrow="ISBN / EAN / UPC"
          title={copy.isbnTitle}
          actions={
            isbnRes && (
              <ToolBadge tone={isbnRes.valid ? 'success' : 'danger'}>
                {isbnRes.valid ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {isbnRes.valid ? copy.valid : copy.invalid}
              </ToolBadge>
            )
          }
        >
          <div className="space-y-4">
            <ToolField
              label={copy.isbnInput}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton size="sm" variant="ghost" onClick={() => setIsbnInput(SAMPLE_ISBN)}>
                    {copy.sampleBtn}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => setIsbnInput('')}>
                    {copy.clearBtn}
                  </ToolButton>
                </div>
              }
            >
              <ToolInput
                className="pt-mono text-base uppercase"
                value={isbnInput}
                onChange={(e) => setIsbnInput(e.target.value)}
                placeholder={SAMPLE_ISBN}
              />
            </ToolField>

            <div className="flex flex-wrap gap-1.5">
              {[
                ['ISBN-13', '978-0-13-468599-1'],
                ['ISBN-10', '0-201-63361-2'],
                ['EAN-13', '4006381333931'],
                ['UPC-A', '036000291452'],
              ].map(([label, sample]) => (
                <ToolButton
                  key={label}
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsbnInput(sample)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>

            {isbnRes ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatTile label={copy.format} value={isbnRes.kind} />
                <StatTile
                  label={copy.checkDigit}
                  value={`${isbnRes.actualCheck} / ${isbnRes.expectedCheck}`}
                  sub={
                    isbnRes.valid ? copy.valid : `${copy.expected}: ${isbnRes.expectedCheck}`
                  }
                />
                {isbnRes.convertedIsbn13 && (
                  <StatTile label={copy.converted13} value={isbnRes.convertedIsbn13} />
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.incomplete}</p>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
