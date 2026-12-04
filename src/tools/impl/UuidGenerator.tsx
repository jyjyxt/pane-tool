import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'

type IdFormat = 'uuid-v4' | 'uuid-v7' | 'nanoid'

function randomBytes(len: number): Uint8Array {
  const arr = new Uint8Array(len)
  crypto.getRandomValues(arr)
  return arr
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const b = randomBytes(16)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = bytesToHex(b)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function generateUuidV7(): string {
  const b = randomBytes(16)
  const ts = BigInt(Date.now())
  b[0] = Number((ts >> 40n) & 0xffn)
  b[1] = Number((ts >> 32n) & 0xffn)
  b[2] = Number((ts >> 24n) & 0xffn)
  b[3] = Number((ts >> 16n) & 0xffn)
  b[4] = Number((ts >> 8n) & 0xffn)
  b[5] = Number(ts & 0xffn)
  b[6] = (b[6] & 0x0f) | 0x70
  b[8] = (b[8] & 0x3f) | 0x80
  const h = bytesToHex(b)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const NANO_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-'

function generateNanoId(size = 21): string {
  const bytes = randomBytes(size)
  let out = ''
  for (let i = 0; i < size; i++) {
    out += NANO_ALPHABET[bytes[i] & 63]
  }
  return out
}

export function UuidGenerator() {
  const [format, setFormat] = useState<IdFormat>('uuid-v4')
  const [count, setCount] = useState(5)
  const [uppercase, setUppercase] = useState(false)
  const [noHyphens, setNoHyphens] = useState(false)
  const [ids, setIds] = useState<string[]>([])

  const regenerate = useCallback(() => {
    const safeCount = Math.min(50, Math.max(1, count))
    const list: string[] = []
    for (let i = 0; i < safeCount; i++) {
      let val =
        format === 'uuid-v4'
          ? generateUuidV4()
          : format === 'uuid-v7'
            ? generateUuidV7()
            : generateNanoId(21)
      if (format !== 'nanoid') {
        if (noHyphens) val = val.replace(/-/g, '')
        if (uppercase) val = val.toUpperCase()
      }
      list.push(val)
    }
    setIds(list)
  }, [format, count, uppercase, noHyphens])

  useEffect(() => {
    regenerate()
  }, [regenerate])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="Configuration"
        title="Identifier Options"
        actions={
          <ToolButton variant="primary" size="sm" onClick={regenerate}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Regenerate</span>
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label="Format">
            <ToolSelect
              value={format}
              onChange={(e) => setFormat(e.target.value as IdFormat)}
            >
              <option value="uuid-v4">UUID v4 (Random)</option>
              <option value="uuid-v7">UUID v7 (Time-ordered)</option>
              <option value="nanoid">NanoID (21 chars)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label="Quantity (1–50)">
            <ToolInput
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value) || 1)}
            />
          </ToolField>

          <div className="flex flex-col justify-end gap-2 pb-1">
            {format !== 'nanoid' && (
              <>
                <ToolToggle
                  checked={uppercase}
                  onChange={setUppercase}
                  label="Uppercase"
                />
                <ToolToggle
                  checked={noHyphens}
                  onChange={setNoHyphens}
                  label="Strip hyphens"
                />
              </>
            )}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="Results"
        title={`Generated IDs (${ids.length})`}
        actions={<CopyButton value={ids.join('\n')} label="Copy All" />}
      >
        <div className="space-y-2">
          {ids.map((id, idx) => (
            <div
              key={`${id}-${idx}`}
              className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="pt-mono text-xs break-all text-[var(--pt-ink)]">
                {id}
              </span>
              <CopyButton value={id} />
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
