import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'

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
  const [cidr, setCidr] = useState('192.168.10.42/24')

  const parsed = useMemo(() => {
    const [ipStr, prefixStr] = cidr.trim().split('/')
    const ip = ipToUint32(ipStr ?? '')
    const prefix = prefixStr !== undefined ? Number(prefixStr) : 24
    if (ip === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return {
        ok: false as const,
        error: 'Enter a valid IPv4 CIDR block such as 192.168.1.0/24 or 10.0.0.1/16.',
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
  }, [cidr])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="CIDR Input" title="IPv4 Address & Prefix">
        <div className="space-y-3">
          <ToolField label="IPv4 / CIDR Block">
            <ToolInput
              value={cidr}
              onChange={(e) => setCidr(e.target.value)}
              placeholder="192.168.1.0/24"
            />
          </ToolField>
          <div className="flex flex-wrap gap-1.5">
            {['192.168.10.42/24', '10.24.0.1/16', '172.16.5.12/28', '203.0.113.5/30'].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCidr(preset)}
                  className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {preset}
                </button>
              ),
            )}
          </div>
          {!parsed.ok && (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{parsed.error}</p>
          )}
        </div>
      </ToolPanel>

      {parsed.ok && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Network Address" value={`${parsed.network}/${parsed.prefix}`} />
            <StatTile label="Broadcast" value={parsed.broadcast} />
            <StatTile
              label="Usable Hosts"
              value={parsed.usableHosts.toLocaleString()}
              sub={`of ${parsed.totalAddresses.toLocaleString()} total`}
            />
            <StatTile label="Subnet Mask" value={parsed.mask} />
          </div>

          <ToolPanel eyebrow="Details" title="Address Boundaries & Binary">
            <div className="space-y-2.5">
              {[
                ['First Usable Host', parsed.firstHost],
                ['Last Usable Host', parsed.lastHost],
                ['Wildcard Mask', parsed.wildcard],
                ['IP Binary', parsed.ipBinary],
                ['Mask Binary', parsed.maskBinary],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex flex-col gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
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
