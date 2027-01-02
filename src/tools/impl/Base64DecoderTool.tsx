import { Link } from '@tanstack/react-router'
import { ArrowRightLeft, FileSearch } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_BASE64 = 'UGFuZVRvb2wg4oCUIOa1ruS4lueJiOeUuyAmIOWQjOS6uuebruW9lQ=='

const DECODER_COPY: Record<
  LocaleId,
  {
    eyebrowDecode: string
    switchToEncoder: string
    loadSample: string
    clear: string
    base64String: string
    placeholderDecode: string
    decodedText: string
    invalidBase64: string
    variantStandard: string
    variantUrlSafe: string
    variantDataUri: string
    bytesBadge: (bytes: number) => string
    charsBadge: (chars: number) => string
    binaryTipPrefix: string
    binaryTipLink: string
  }
> = {
  en: {
    eyebrowDecode: 'UTF-8 Decoder',
    switchToEncoder: 'Go to Encoder',
    loadSample: 'Sample',
    clear: 'Clear',
    base64String: 'Base64 / Base64URL String',
    placeholderDecode: 'Paste standard Base64, Base64URL, or Data URI string…',
    decodedText: 'Decoded UTF-8 Text',
    invalidBase64: 'Invalid Base64 input string. Check characters and padding.',
    variantStandard: 'Standard Base64',
    variantUrlSafe: 'Base64URL',
    variantDataUri: 'Data URI',
    bytesBadge: (n) => `${n} B`,
    charsBadge: (n) => `${n} chars`,
    binaryTipPrefix: 'Need to preview or download binary Base64 files (PNG, PDF, ZIP)? Try',
    binaryTipLink: 'Base64 / Data URI File Sniffer',
  },
  'zh-CN': {
    eyebrowDecode: 'UTF-8 解码',
    switchToEncoder: '前往编码器',
    loadSample: '示例',
    clear: '清空',
    base64String: 'Base64 / Base64URL 字符串',
    placeholderDecode: '粘贴标准 Base64、Base64URL 或 Data URI 字符串…',
    decodedText: '解码后的 UTF-8 文本',
    invalidBase64: '无效的 Base64 输入字符串，请检查字符与填充符。',
    variantStandard: '标准 Base64',
    variantUrlSafe: 'Base64URL',
    variantDataUri: 'Data URI',
    bytesBadge: (n) => `${n} 字节`,
    charsBadge: (n) => `${n} 字符`,
    binaryTipPrefix: '需要还原或预览图片、PDF、ZIP 等二进制 Base64 文件？可使用',
    binaryTipLink: 'Base64 文件还原与类型嗅探',
  },
  ja: {
    eyebrowDecode: 'UTF-8 デコード',
    switchToEncoder: 'エンコーダーへ',
    loadSample: 'サンプル',
    clear: 'クリア',
    base64String: 'Base64 / Base64URL 文字列',
    placeholderDecode: '標準 Base64、Base64URL、または Data URI を貼り付け…',
    decodedText: 'デコード結果（UTF-8）',
    invalidBase64: '無効な Base64 文字列です。文字とパディングを確認してください。',
    variantStandard: '標準 Base64',
    variantUrlSafe: 'Base64URL',
    variantDataUri: 'Data URI',
    bytesBadge: (n) => `${n} バイト`,
    charsBadge: (n) => `${n} 文字`,
    binaryTipPrefix: '画像・PDF・ZIP などのバイナリ Base64 を復元・プレビューするには',
    binaryTipLink: 'Base64 / Data URI ファイル復元',
  },
}

type DetectedVariant = 'standard' | 'url-safe' | 'data-uri'

interface DecodeOutcome {
  value: string
  byteLength: number
  variant: DetectedVariant | null
  error: string | null
}

function decodeUtf8Base64(raw: string): Omit<DecodeOutcome, 'error'> {
  let payload = raw.trim()
  let variant: DetectedVariant = 'standard'

  const dataUriMatch = payload.match(/^data:[^,]*;base64,([\s\S]*)$/i)
  if (dataUriMatch) {
    variant = 'data-uri'
    payload = dataUriMatch[1]
  }

  const compact = payload.replace(/\s+/g, '')
  if (!compact) {
    return { value: '', byteLength: 0, variant: null }
  }

  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) {
    throw new Error('invalid characters')
  }

  const hasStandard = /[+/]/.test(compact)
  const hasUrlSafe = /[-_]/.test(compact)
  if (hasStandard && hasUrlSafe) {
    throw new Error('mixed alphabet')
  }

  if (variant !== 'data-uri' && hasUrlSafe) {
    variant = 'url-safe'
  }

  if (compact.includes('=') && compact.length % 4 !== 0) {
    throw new Error('invalid padding')
  }

  const normalized = compact.replace(/-/g, '+').replace(/_/g, '/')
  const unpadded = normalized.replace(/=+$/, '')
  if (unpadded.length === 0 || unpadded.length % 4 === 1) {
    throw new Error('invalid length')
  }

  const padded = unpadded + '==='.slice((unpadded.length + 3) % 4)
  const bin = atob(padded)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  const value = new TextDecoder('utf-8').decode(bytes)
  return { value, byteLength: bytes.length, variant }
}

export function Base64DecoderTool() {
  const copy = useLocalizedCopy(DECODER_COPY)
  const [input, setInput] = useState('')
  useRelayedText('base64-decoder', setInput)

  const result = useMemo<DecodeOutcome>(() => {
    if (!input.trim()) {
      return { value: '', byteLength: 0, variant: null, error: null }
    }
    try {
      const decoded = decodeUtf8Base64(input)
      return { ...decoded, error: null }
    } catch {
      return {
        value: '',
        byteLength: 0,
        variant: null,
        error: copy.invalidBase64,
      }
    }
  }, [input, copy.invalidBase64])

  const variantLabel =
    result.variant === 'data-uri'
      ? copy.variantDataUri
      : result.variant === 'url-safe'
        ? copy.variantUrlSafe
        : result.variant === 'standard'
          ? copy.variantStandard
          : null

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="flex flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex min-h-[26px] flex-wrap items-center gap-1.5">
            {variantLabel && !result.error ? (
              <>
                <ToolBadge tone="accent">{variantLabel}</ToolBadge>
                <ToolBadge tone="neutral">{copy.bytesBadge(result.byteLength)}</ToolBadge>
                <ToolBadge tone="neutral">{copy.charsBadge(result.value.length)}</ToolBadge>
              </>
            ) : (
              <span className="pt-label">{copy.eyebrowDecode}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/tools/$toolId"
              params={{ toolId: 'base64-encoder' }}
              className="pt-btn-secondary inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>{copy.switchToEncoder}</span>
            </Link>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput(SAMPLE_BASE64)}>
              {copy.loadSample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')} disabled={!input}>
              {copy.clear}
            </ToolButton>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.base64String} className="lg:min-h-0">
            <ToolTextarea
              rows={8}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_BASE64}
              className="lg:flex-1 lg:min-h-[420px] lg:resize-none"
            />
          </ToolField>

          <ToolField label={copy.decodedText} className="lg:min-h-0">
            {result.error ? (
              <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3.5 pt-mono text-xs text-[var(--pt-danger)] lg:flex-1">
                {result.error}
              </div>
            ) : (
              <CodeOutput
                value={result.value}
                className="min-h-[200px] lg:flex-1 lg:min-h-[420px] lg:max-h-[calc(100svh-20rem)] lg:overflow-y-auto"
              />
            )}
          </ToolField>
        </div>
      </ToolPanel>

      <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-[var(--pt-ink-muted)]">
        <FileSearch className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
        <span>{copy.binaryTipPrefix}</span>
        <Link
          to="/tools/$toolId"
          params={{ toolId: 'base64-file-inspector' }}
          className="font-semibold text-[var(--pt-accent)] underline underline-offset-2 hover:opacity-80"
        >
          {copy.binaryTipLink}
        </Link>
      </div>
    </div>
  )
}
