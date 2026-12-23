import { Network, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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

const MAX_128 = (1n << 128n) - 1n

function parseIpv6ToBigInt(raw: string): bigint {
  const s = raw.trim().toLowerCase()
  if (!s) throw new Error('Empty IPv6 address')

  // Handle IPv4-embedded suffix (e.g. ::ffff:192.0.2.128)
  let working = s
  const v4Match = working.match(/:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (v4Match) {
    const octets = v4Match.slice(1).map(Number)
    if (octets.some((o) => o < 0 || o > 255)) throw new Error('Invalid embedded IPv4 octet')
    const hi = ((octets[0] << 8) | octets[1]).toString(16)
    const lo = ((octets[2] << 8) | octets[3]).toString(16)
    working = working.slice(0, v4Match.index) + `:${hi}:${lo}`
  }

  const doubleColonParts = working.split('::')
  if (doubleColonParts.length > 2) throw new Error('Multiple "::" compressions are invalid')

  let groups: string[]
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : []
    const right = doubleColonParts[1] ? doubleColonParts[1].split(':') : []
    const missing = 8 - (left.length + right.length)
    if (missing < 1) throw new Error('Too many 16-bit groups for "::" expansion')
    groups = [...left, ...Array(missing).fill('0'), ...right]
  } else {
    groups = working.split(':')
    if (groups.length !== 8) throw new Error(`Expected 8 groups, got ${groups.length}`)
  }

  let acc = 0n
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error(`Invalid hex group "${g}"`)
    acc = (acc << 16n) | BigInt(parseInt(g, 16))
  }
  return acc
}

function toExpandedIpv6(n: bigint): string {
  const groups: string[] = []
  for (let i = 7; i >= 0; i--) {
    const g = Number((n >> BigInt(i * 16)) & 0xffffn)
    groups.push(g.toString(16).padStart(4, '0'))
  }
  return groups.join(':')
}

function toCompressedIpv6(n: bigint): string {
  const nums: number[] = []
  for (let i = 7; i >= 0; i--) {
    nums.push(Number((n >> BigInt(i * 16)) & 0xffffn))
  }
  // Find longest run of consecutive 0s (length >= 2) per RFC 5952
  let bestStart = -1
  let bestLen = 0
  let curStart = -1
  let curLen = 0
  for (let i = 0; i < 8; i++) {
    if (nums[i] === 0) {
      if (curStart === -1) curStart = i
      curLen++
      if (curLen > bestLen) {
        bestLen = curLen
        bestStart = curStart
      }
    } else {
      curStart = -1
      curLen = 0
    }
  }
  const hex = nums.map((x) => x.toString(16))
  if (bestLen < 2) return hex.join(':')
  const left = hex.slice(0, bestStart).join(':')
  const right = hex.slice(bestStart + bestLen).join(':')
  return `${left}::${right}`
}

function classifyIpv6(n: bigint): string {
  if (n === 0n) return 'Unspecified (::/128)'
  if (n === 1n) return 'Loopback (::1/128)'
  const top16 = Number(n >> 112n)
  if ((top16 & 0xfe00) === 0xfc00) return 'Unique Local ULA (fc00::/7)'
  if ((top16 & 0xffc0) === 0xfe80) return 'Link-Local (fe80::/10)'
  if ((top16 & 0xff00) === 0xff00) return 'Multicast (ff00::/8)'
  if ((top16 & 0xe000) === 0x2000) {
    if (n >> 96n === 0x20010db8n) return 'Documentation (2001:db8::/32)'
    return 'Global Unicast (2000::/3)'
  }
  if (n >> 32n === 0xffffn) return 'IPv4-Mapped (::ffff:0:0/96)'
  return 'Reserved / Special'
}

function generateUlaPrefix(): { prefix48: string; first64: string; gateway: string } {
  const bytes = new Uint8Array(5)
  crypto.getRandomValues(bytes)
  const g1 = (0xfd00 | bytes[0]).toString(16).padStart(4, '0')
  const g2 = ((bytes[1] << 8) | bytes[2]).toString(16).padStart(4, '0')
  const g3 = ((bytes[3] << 8) | bytes[4]).toString(16).padStart(4, '0')
  return {
    prefix48: `${g1}:${g2}:${g3}::/48`,
    first64: `${g1}:${g2}:${g3}:0001::/64`,
    gateway: `${g1}:${g2}:${g3}:0001::1`,
  }
}

function formatBigCount(bits: number): string {
  if (bits === 0) return '1'
  if (bits <= 40) return (1n << BigInt(bits)).toLocaleString()
  return `2^${bits} (≈ ${(Math.pow(2, bits)).toExponential(2)})`
}

const SAMPLE_IPV6_CIDR = '2001:db8:acad::1/48'

const PRESETS = [
  { label: 'Docs /48', value: '2001:db8:acad::1/48' },
  { label: 'Home /56', value: '2409:8a1e:7420:100::1/56' },
  { label: 'LAN /64', value: 'fe80::1ff:fe23:4567:890a/64' },
  { label: 'ULA /48', value: 'fd12:3456:789a::/48' },
  { label: 'Loopback /128', value: '::1/128' },
]

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    cidrLabel: string
    splitLabel: string
    statScope: string
    statPrefix: string
    statSlash64: string
    statHosts: string
    detailsTitle: string
    compressed: string
    expanded: string
    network: string
    lastAddr: string
    netmask: string
    arpa: string
    subnetsTitle: string
    ulaTitle: string
    ulaGenBtn: string
    ulaDesc: string
    sampleBtn: string
  }
> = {
  en: {
    inputTitle: 'IPv6 Address / CIDR Input',
    cidrLabel: 'IPv6 CIDR (e.g. 2001:db8:acad::1/48)',
    splitLabel: 'Split Into Target Prefix',
    statScope: 'Address Scope',
    statPrefix: 'Prefix Length',
    statSlash64: '/64 Subnets',
    statHosts: 'Total Addresses',
    detailsTitle: 'Canonical Expansion & Range',
    compressed: 'RFC 5952 Compressed',
    expanded: 'Full 128-Bit Expanded',
    network: 'Network Start (First)',
    lastAddr: 'Range End (Last)',
    netmask: 'Subnet Mask',
    arpa: 'Reverse DNS (ip6.arpa)',
    subnetsTitle: 'Child Subnet Preview (first 8)',
    ulaTitle: 'RFC 4193 Random ULA (/48) Private Prefix Generator',
    ulaGenBtn: 'Generate New ULA',
    ulaDesc: 'Generates a cryptographically random fd00::/8 Global ID for private IPv6 networks.',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    inputTitle: 'IPv6 地址与 CIDR 网段输入',
    cidrLabel: 'IPv6 CIDR（如 2001:db8:acad::1/48）',
    splitLabel: '子网切分目标前缀',
    statScope: '地址归属类型',
    statPrefix: '前缀长度',
    statSlash64: '可含 /64 子网数',
    statHosts: '地址空间总量',
    detailsTitle: '标准缩写、全展开与网段范围',
    compressed: 'RFC 5952 标准缩写',
    expanded: '128 位完整展开',
    network: '网段起始地址 (First)',
    lastAddr: '网段结束地址 (Last)',
    netmask: '前缀子网掩码',
    arpa: '反向解析域名 (ip6.arpa)',
    subnetsTitle: '子网切分预览（前 8 段）',
    ulaTitle: 'RFC 4193 内网 ULA (/48) 随机前缀生成器',
    ulaGenBtn: '生成新 ULA 前缀',
    ulaDesc: '使用密码学随机数生成符合 RFC 4193 规范的 fd00::/8 私有 IPv6 /48 地址段。',
    sampleBtn: '示例',
  },
  ja: {
    inputTitle: 'IPv6 アドレス / CIDR 入力',
    cidrLabel: 'IPv6 CIDR（例: 2001:db8:acad::1/48）',
    splitLabel: '分割先プレフィックス',
    statScope: 'アドレス種別',
    statPrefix: 'プレフィックス長',
    statSlash64: '/64 サブネット数',
    statHosts: '総アドレス数',
    detailsTitle: '正規化・展開・レンジ詳細',
    compressed: 'RFC 5952 省略表記',
    expanded: '128ビット完全展開',
    network: 'ネットワーク開始',
    lastAddr: 'レンジ終端',
    netmask: 'サブネットマスク',
    arpa: '逆引き DNS (ip6.arpa)',
    subnetsTitle: 'サブネット分割プレビュー（先頭8件）',
    ulaTitle: 'RFC 4193 ランダム ULA (/48) 生成器',
    ulaGenBtn: 'ULA を再生成',
    ulaDesc: 'プライベート IPv6 ネットワーク向けのランダムな fd00::/8 /48 プレフィックスを生成します。',
    sampleBtn: 'サンプル',
  },
}

export function Ipv6SubnetTool() {
  const copy = useLocalizedCopy(COPY)
  const [cidrInput, setCidrInput] = useState('')
  const [splitPrefix, setSplitPrefix] = useState(56)
  const [ula, setUla] = useState(() => ({
    prefix48: 'fd42:9a1c:7e03::/48',
    first64: 'fd42:9a1c:7e03:0001::/64',
    gateway: 'fd42:9a1c:7e03:0001::1',
  }))

  const calc = useMemo(() => {
    const trimmed = cidrInput.trim()
    if (!trimmed) {
      return { empty: true as const, error: null as string | null }
    }
    try {
      const parts = trimmed.split('/')
      if (parts.length > 2) {
        throw new Error('Invalid CIDR notation: multiple "/" separators')
      }
      const addrStr = parts[0]
      let prefix = 64
      if (parts[1] !== undefined && parts[1] !== '') {
        if (!/^\d{1,3}$/.test(parts[1])) {
          throw new Error('Prefix length must be a decimal integer between 0 and 128')
        }
        prefix = Number(parts[1])
      }
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
        throw new Error('Prefix length must be an integer between 0 and 128')
      }
      const ip = parseIpv6ToBigInt(addrStr)
      const hostBits = 128 - prefix
      const mask = prefix === 0 ? 0n : (MAX_128 << BigInt(hostBits)) & MAX_128
      const network = ip & mask
      const last = network | (MAX_128 ^ mask)

      const expandedNoColons = toExpandedIpv6(ip).replace(/:/g, '')
      const arpa = `${expandedNoColons.split('').reverse().join('.')}.ip6.arpa`

      const slash64Count = prefix <= 64 ? formatBigCount(64 - prefix) : '< 1 (/64)'

      // Child subnets if splitPrefix > prefix
      const childSubnets: string[] = []
      const targetP = Math.max(prefix, Math.min(128, splitPrefix))
      if (targetP > prefix) {
        const totalChildren = 1n << BigInt(Math.min(30, targetP - prefix))
        const step = 1n << BigInt(128 - targetP)
        const limit = totalChildren < 8n ? Number(totalChildren) : 8
        for (let i = 0; i < limit; i++) {
          const subNet = network + step * BigInt(i)
          childSubnets.push(`${toCompressedIpv6(subNet)}/${targetP}`)
        }
      }

      return {
        empty: false as const,
        error: null as string | null,
        prefix,
        scope: classifyIpv6(ip),
        compressed: toCompressedIpv6(ip),
        expanded: toExpandedIpv6(ip),
        networkStr: `${toCompressedIpv6(network)}/${prefix}`,
        lastStr: toCompressedIpv6(last),
        maskStr: toExpandedIpv6(mask),
        arpa,
        slash64Count,
        hostCount: formatBigCount(hostBits),
        childSubnets,
      }
    } catch (e) {
      return { empty: false as const, error: e instanceof Error ? e.message : String(e) }
    }
  }, [cidrInput, splitPrefix])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map((p) => (
          <ToolButton
            key={p.label}
            size="sm"
            variant="secondary"
            onClick={() => setCidrInput(p.value)}
          >
            {p.label}
          </ToolButton>
        ))}
      </div>

      <ToolPanel
        eyebrow="IPV6 CIDR"
        title={copy.inputTitle}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={() => setCidrInput(SAMPLE_IPV6_CIDR)}>
            {copy.sampleBtn}
          </ToolButton>
        }
      >
        <div className="grid gap-3 sm:grid-cols-12">
          <ToolField label={copy.cidrLabel} className="sm:col-span-8">
            <ToolInput
              value={cidrInput}
              onChange={(e) => setCidrInput(e.target.value)}
              placeholder={SAMPLE_IPV6_CIDR}
              className="pt-mono text-sm"
            />
          </ToolField>

          <ToolField label={copy.splitLabel} className="sm:col-span-4">
            <ToolSelect
              value={splitPrefix}
              onChange={(e) => setSplitPrefix(Number(e.target.value))}
            >
              {[48, 52, 56, 60, 64, 80, 96, 112, 120].map((p) => (
                <option key={p} value={p}>
                  /{p}
                </option>
              ))}
            </ToolSelect>
          </ToolField>
        </div>

        {calc.error && (
          <div className="mt-3 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {calc.error}
          </div>
        )}
      </ToolPanel>

      {!calc.error && !calc.empty && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statScope} value={calc.scope ?? '—'} />
            <StatTile label={copy.statPrefix} value={`/${calc.prefix}`} />
            <StatTile label={copy.statSlash64} value={calc.slash64Count ?? '—'} />
            <StatTile label={copy.statHosts} value={calc.hostCount ?? '—'} />
          </div>

          <ToolPanel eyebrow="128-BIT BIGINT" title={copy.detailsTitle}>
            <div className="space-y-2.5">
              {(
                [
                  [copy.compressed, calc.compressed],
                  [copy.expanded, calc.expanded],
                  [copy.network, calc.networkStr],
                  [copy.lastAddr, calc.lastStr],
                  [copy.netmask, calc.maskStr],
                  [copy.arpa, calc.arpa],
                ] as Array<[string, string | undefined]>
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="pt-label">{label}</div>
                    <div className="pt-mono mt-0.5 break-all text-xs font-semibold text-[var(--pt-ink)]">
                      {val}
                    </div>
                  </div>
                  <CopyButton value={val ?? ''} />
                </div>
              ))}
            </div>
          </ToolPanel>

          {calc.childSubnets && calc.childSubnets.length > 0 && (
            <ToolPanel eyebrow={`/${calc.prefix} → /${splitPrefix}`} title={copy.subnetsTitle}>
              <div className="grid gap-2 sm:grid-cols-2">
                {calc.childSubnets.map((sub, idx) => (
                  <div
                    key={sub}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <ToolBadge tone="neutral">#{idx + 1}</ToolBadge>
                      <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                        {sub}
                      </span>
                    </div>
                    <CopyButton value={sub} />
                  </div>
                ))}
              </div>
            </ToolPanel>
          )}
        </>
      )}

      <ToolPanel
        eyebrow="RFC 4193"
        title={copy.ulaTitle}
        actions={
          <ToolButton size="sm" onClick={() => setUla(generateUlaPrefix())}>
            <RefreshCw className="h-3.5 w-3.5" />
            {copy.ulaGenBtn}
          </ToolButton>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.ulaDesc}</p>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <div>
              <div className="pt-label flex items-center gap-1">
                <Network className="h-3 w-3" />
                Site /48
              </div>
              <div className="pt-mono mt-0.5 text-xs font-bold text-[var(--pt-ink)]">
                {ula.prefix48}
              </div>
            </div>
            <CopyButton value={ula.prefix48} />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <div>
              <div className="pt-label">Subnet #1 (/64)</div>
              <div className="pt-mono mt-0.5 text-xs font-bold text-[var(--pt-ink)]">
                {ula.first64}
              </div>
            </div>
            <CopyButton value={ula.first64} />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <div>
              <div className="pt-label">Sample Gateway</div>
              <div className="pt-mono mt-0.5 text-xs font-bold text-[var(--pt-ink)]">
                {ula.gateway}
              </div>
            </div>
            <CopyButton value={ula.gateway} />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
