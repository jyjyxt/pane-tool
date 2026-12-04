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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type IdFormat = 'uuid-v4' | 'uuid-v7' | 'nanoid'

const UUID_COPY: Record<
  LocaleId,
  {
    configEyebrow: string
    configTitle: string
    regenerate: string
    formatLabel: string
    formatUuidV4: string
    formatUuidV7: string
    formatNanoId: string
    quantityLabel: string
    uppercase: string
    stripHyphens: string
    resultsEyebrow: string
    resultsTitle: (count: number) => string
    copyAll: string
  }
> = {
  en: {
    configEyebrow: 'Configuration',
    configTitle: 'Identifier Options',
    regenerate: 'Regenerate',
    formatLabel: 'Format',
    formatUuidV4: 'UUID v4 (Random)',
    formatUuidV7: 'UUID v7 (Time-ordered)',
    formatNanoId: 'NanoID (21 chars)',
    quantityLabel: 'Quantity (1–50)',
    uppercase: 'Uppercase',
    stripHyphens: 'Strip hyphens',
    resultsEyebrow: 'Results',
    resultsTitle: (count) => `Generated IDs (${count})`,
    copyAll: 'Copy All',
  },
  'zh-CN': {
    configEyebrow: '配置',
    configTitle: '标识符选项',
    regenerate: '重新生成',
    formatLabel: '格式',
    formatUuidV4: 'UUID v4（随机）',
    formatUuidV7: 'UUID v7（时间有序）',
    formatNanoId: 'NanoID（21 字符）',
    quantityLabel: '生成数量（1–50）',
    uppercase: '大写字母',
    stripHyphens: '去除连字符',
    resultsEyebrow: '结果',
    resultsTitle: (count) => `已生成 ID（${count}）`,
    copyAll: '复制全部',
  },
  ja: {
    configEyebrow: '設定',
    configTitle: '識別子オプション',
    regenerate: '再生成',
    formatLabel: '形式',
    formatUuidV4: 'UUID v4（ランダム）',
    formatUuidV7: 'UUID v7（時系列順）',
    formatNanoId: 'NanoID（21文字）',
    quantityLabel: '生成数（1–50）',
    uppercase: '大文字',
    stripHyphens: 'ハイフンを除去',
    resultsEyebrow: '生成結果',
    resultsTitle: (count) => `生成された ID（${count}件）`,
    copyAll: 'すべてコピー',
  },
}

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
  const copy = useLocalizedCopy(UUID_COPY)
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
        eyebrow={copy.configEyebrow}
        title={copy.configTitle}
        actions={
          <ToolButton variant="primary" size="sm" onClick={regenerate}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{copy.regenerate}</span>
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label={copy.formatLabel}>
            <ToolSelect
              value={format}
              onChange={(e) => setFormat(e.target.value as IdFormat)}
            >
              <option value="uuid-v4">{copy.formatUuidV4}</option>
              <option value="uuid-v7">{copy.formatUuidV7}</option>
              <option value="nanoid">{copy.formatNanoId}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.quantityLabel}>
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
                  label={copy.uppercase}
                />
                <ToolToggle
                  checked={noHyphens}
                  onChange={setNoHyphens}
                  label={copy.stripHyphens}
                />
              </>
            )}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.resultsEyebrow}
        title={copy.resultsTitle(ids.length)}
        actions={<CopyButton value={ids.join('\n')} label={copy.copyAll} />}
      >
        <div className="space-y-2">
          {ids.map((id, idx) => (
            <div
              key={`${id}-${idx}`}
              className="pt-row-card flex items-center justify-between gap-2 px-3 py-2"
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
