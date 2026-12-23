import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_CIDR = '192.168.10.42/24'

const IPV4_SUBNET_COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    cidrLabel: string
    invalidCidr: string
    networkAddress: string
    broadcast: string
    usableHosts: string
    totalSub: (total: string) => string
    subnetMask: string
    detailsEyebrow: string
    detailsTitle: string
    firstUsableHost: string
    lastUsableHost: string
    wildcardMask: string
    ipBinary: string
    maskBinary: string
    sampleBtn: string
  }
> = {
  en: {
    inputEyebrow: 'CIDR Input',
    inputTitle: 'IPv4 Address & Prefix',
    cidrLabel: 'IPv4 / CIDR Block',
    invalidCidr:
      'Enter a valid IPv4 CIDR block such as 192.168.1.0/24 or 10.0.0.1/16.',
    networkAddress: 'Network Address',
    broadcast: 'Broadcast',
    usableHosts: 'Usable Hosts',
    totalSub: (total) => `of ${total} total`,
    subnetMask: 'Subnet Mask',
    detailsEyebrow: 'Details',
    detailsTitle: 'Address Boundaries & Binary',
    firstUsableHost: 'First Usable Host',
    lastUsableHost: 'Last Usable Host',
    wildcardMask: 'Wildcard Mask',
    ipBinary: 'IP Binary',
    maskBinary: 'Mask Binary',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    inputEyebrow: 'CIDR 输入',
    inputTitle: 'IPv4 地址与前缀',
    cidrLabel: 'IPv4 / CIDR 网段',
    invalidCidr:
      '请输入有效的 IPv4 CIDR 网段，例如 192.168.1.0/24 或 10.0.0.1/16。',
    networkAddress: '网络地址',
    broadcast: '广播地址',
    usableHosts: '可用主机数',
    totalSub: (total) => `共 ${total} 个地址`,
    subnetMask: '子网掩码',
    detailsEyebrow: '详细信息',
    detailsTitle: '地址边界与二进制表示',
    firstUsableHost: '首个可用主机',
    lastUsableHost: '末个可用主机',
    wildcardMask: '通配符掩码',
    ipBinary: 'IP 二进制',
    maskBinary: '掩码二进制',
    sampleBtn: '示例',
  },
  ja: {
    inputEyebrow: 'CIDR 入力',
    inputTitle: 'IPv4 アドレスとプレフィックス',
    cidrLabel: 'IPv4 / CIDR ブロック',
    invalidCidr:
      '192.168.1.0/24 や 10.0.0.1/16 のような有効な IPv4 CIDR ブロックを入力してください。',
    networkAddress: 'ネットワークアドレス',
    broadcast: 'ブロードキャスト',
    usableHosts: '利用可能ホスト数',
    totalSub: (total) => `全 ${total} アドレス中`,
    subnetMask: 'サブネットマスク',
    detailsEyebrow: '詳細',
    detailsTitle: 'アドレス範囲と 2 進表記',
    firstUsableHost: '最初の利用可能ホスト',
    lastUsableHost: '最後の利用可能ホスト',
    wildcardMask: 'ワイルドカードマスク',
    ipBinary: 'IP（2 進表記）',
    maskBinary: 'マスク（2 進表記）',
    sampleBtn: 'サンプル',
  },
}

function ipToUint32(ip: string): number | null {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return null
  let acc = 0
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null
    const n = Number(part)
    if (n < 0 || n > 255) return null
    acc = (acc * 256 + n) >>> 0
  }
  return acc >>> 0
}

function uint32ToIp(n: number): string {
  return [
    (n >>> 24) & 255,
    (n >>> 16) & 255,
    (n >>> 8) & 255,
    n & 255,
  ].join('.')
}

function uint32ToBinary(n: number): string {
  return [
    ((n >>> 24) & 255).toString(2).padStart(8, '0'),
    ((n >>> 16) & 255).toString(2).padStart(8, '0'),
    ((n >>> 8) & 255).toString(2).padStart(8, '0'),
    (n & 255).toString(2).padStart(8, '0'),
  ].join('.')
}

export function Ipv4SubnetTool() {
  const copy = useLocalizedCopy(IPV4_SUBNET_COPY)
  const [cidr, setCidr] = useState('')
  useRelayedText('ipv4-subnet', setCidr)

  const parsed = useMemo(() => {
    const trimmed = cidr.trim()
    if (!trimmed) {
      return {
        ok: false as const,
        empty: true as const,
        error: '',
      }
    }
    const parts = trimmed.split('/')
    if (parts.length > 2) {
      return {
        ok: false as const,
        empty: false as const,
        error: copy.invalidCidr,
      }
    }
    const [ipStr, rawPrefixStr] = parts
    const ip = ipToUint32(ipStr ?? '')
    let prefix = 24
    if (parts.length === 2) {
      const prefixStr = (rawPrefixStr ?? '').trim()
      if (!/^\d+$/.test(prefixStr)) {
        return {
          ok: false as const,
          empty: false as const,
          error: copy.invalidCidr,
        }
      }
      prefix = Number(prefixStr)
    }
    if (ip === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return {
        ok: false as const,
        empty: false as const,
        error: copy.invalidCidr,
      }
    }
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
    const wildcard = (~mask) >>> 0
    const network = (ip & mask) >>> 0
    const broadcast = (network | wildcard) >>> 0
    const totalAddresses = 2 ** (32 - prefix)
    const usableHosts =
      prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2)
    const firstHost = prefix >= 31 ? network : (network + 1) >>> 0
    const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0

    return {
      ok: true as const,
      prefix,
      network: uint32ToIp(network),
      broadcast: uint32ToIp(broadcast),
      mask: uint32ToIp(mask),
      wildcard: uint32ToIp(wildcard),
      firstHost: uint32ToIp(firstHost),
      lastHost: uint32ToIp(lastHost),
      totalAddresses,
      usableHosts,
      ipBinary: uint32ToBinary(ip),
      maskBinary: uint32ToBinary(mask),
    }
  }, [cidr, copy.invalidCidr])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={() => setCidr(SAMPLE_CIDR)}>
            {copy.sampleBtn}
          </ToolButton>
        }
      >
        <div className="space-y-3">
          <ToolField label={copy.cidrLabel}>
            <ToolInput
              value={cidr}
              onChange={(e) => setCidr(e.target.value)}
              placeholder={SAMPLE_CIDR}
            />
          </ToolField>
          <div className="flex flex-wrap gap-1.5">
            {['192.168.10.42/24', '10.24.0.1/16', '172.16.5.12/28', '203.0.113.5/30'].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCidr(preset)}
                  className="pt-chip px-2.5 py-1"
                >
                  {preset}
                </button>
              ),
            )}
          </div>
          {!parsed.ok && !parsed.empty && (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{parsed.error}</p>
          )}
        </div>
      </ToolPanel>

      {parsed.ok && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.networkAddress} value={`${parsed.network}/${parsed.prefix}`} />
            <StatTile label={copy.broadcast} value={parsed.broadcast} />
            <StatTile
              label={copy.usableHosts}
              value={parsed.usableHosts.toLocaleString()}
              sub={copy.totalSub(parsed.totalAddresses.toLocaleString())}
            />
            <StatTile label={copy.subnetMask} value={parsed.mask} />
          </div>

          <ToolPanel eyebrow={copy.detailsEyebrow} title={copy.detailsTitle}>
            <div className="space-y-2.5">
              {(
                [
                  ['firstHost', copy.firstUsableHost, parsed.firstHost],
                  ['lastHost', copy.lastUsableHost, parsed.lastHost],
                  ['wildcard', copy.wildcardMask, parsed.wildcard],
                  ['ipBinary', copy.ipBinary, parsed.ipBinary],
                  ['maskBinary', copy.maskBinary, parsed.maskBinary],
                ] as const
              ).map(([key, label, val]) => (
                <div
                  key={key}
                  className="pt-row-card flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="pt-label">{label}</div>
                    <div className="pt-mono text-xs font-bold">{val}</div>
                  </div>
                  <CopyButton value={String(val)} />
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
