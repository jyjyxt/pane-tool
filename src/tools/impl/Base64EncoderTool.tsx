import { Link } from '@tanstack/react-router'
import { ArrowRightLeft, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const SAMPLE_TEXT = 'PaneTool — 浮世版画 & 同人目录'

const ENCODER_COPY: Record<
  LocaleId,
  {
    eyebrowEncode: string
    titleEncode: string
    switchToDecoder: string
    loadSample: string
    clear: string
    urlSafeLabel: string
    plainText: string
    placeholderEncode: string
    base64Output: string
    bytesBadge: (bytes: number) => string
    charsBadge: (chars: number) => string
    eyebrowBinary: string
    titleFile: string
    chooseFile: string
    includeDataUriPrefix: string
    clearFile: string
  }
> = {
  en: {
    eyebrowEncode: 'UTF-8 Encoder',
    titleEncode: 'Text → Base64',
    switchToDecoder: 'Go to Decoder',
    loadSample: 'Sample',
    clear: 'Clear',
    urlSafeLabel: 'URL-safe Base64 (- and _, no padding)',
    plainText: 'Plain Text',
    placeholderEncode: 'Enter UTF-8 text to encode…',
    base64Output: 'Base64 Output',
    bytesBadge: (n) => `${n} UTF-8 B`,
    charsBadge: (n) => `${n} chars`,
    eyebrowBinary: 'Binary Asset',
    titleFile: 'File → Base64 Data URI',
    chooseFile: 'Choose any file to convert into a Base64 Data URI',
    includeDataUriPrefix: 'Include data:<mime>;base64, prefix',
    clearFile: 'Clear File',
  },
  'zh-CN': {
    eyebrowEncode: 'UTF-8 编码',
    titleEncode: '文本 → Base64',
    switchToDecoder: '前往解码器',
    loadSample: '示例',
    clear: '清空',
    urlSafeLabel: 'URL 安全 Base64（使用 - 和 _，无末尾填充）',
    plainText: '纯文本',
    placeholderEncode: '输入要编码的 UTF-8 文本…',
    base64Output: 'Base64 输出',
    bytesBadge: (n) => `${n} 字节`,
    charsBadge: (n) => `${n} 字符`,
    eyebrowBinary: '二进制文件',
    titleFile: '文件 → Base64 Data URI',
    chooseFile: '选择任意文件以转换为 Base64 Data URI',
    includeDataUriPrefix: '包含 data:<mime>;base64, 前缀',
    clearFile: '清除文件',
  },
  ja: {
    eyebrowEncode: 'UTF-8 エンコード',
    titleEncode: 'テキスト → Base64',
    switchToDecoder: 'デコーダーへ',
    loadSample: 'サンプル',
    clear: 'クリア',
    urlSafeLabel: 'URL セーフ Base64（- と _ を使用、パディングなし）',
    plainText: 'プレーンテキスト',
    placeholderEncode: 'エンコードする UTF-8 テキストを入力…',
    base64Output: 'Base64 出力',
    bytesBadge: (n) => `${n} バイト`,
    charsBadge: (n) => `${n} 文字`,
    eyebrowBinary: 'バイナリファイル',
    titleFile: 'ファイル → Base64 Data URI',
    chooseFile: '任意のファイルを選択して Base64 Data URI に変換',
    includeDataUriPrefix: 'data:<mime>;base64, プレフィックスを含める',
    clearFile: 'クリア',
  },
}

function encodeUtf8Base64(text: string, urlSafe: boolean): { value: string; byteLength: number } {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  const b64 = btoa(bin)
  const value = urlSafe
    ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    : b64
  return { value, byteLength: bytes.length }
}

export function Base64EncoderTool() {
  const copy = useLocalizedCopy(ENCODER_COPY)
  const [input, setInput] = useState('')
  useRelayedText('base64-encoder', setInput)
  const [urlSafe, setUrlSafe] = useState(false)
  const [fileDataUri, setFileDataUri] = useState('')
  const [fileName, setFileName] = useState('')
  const [includeDataUri, setIncludeDataUri] = useState(true)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const encoded = useMemo(() => {
    if (!input) return { value: '', byteLength: 0 }
    return encodeUtf8Base64(input, urlSafe)
  }, [input, urlSafe])

  const fileOutput = useMemo(() => {
    if (!fileDataUri) return ''
    if (includeDataUri) return fileDataUri
    const commaIdx = fileDataUri.indexOf(',')
    return commaIdx === -1 ? fileDataUri : fileDataUri.slice(commaIdx + 1)
  }, [fileDataUri, includeDataUri])

  const handleFile = (file: File | undefined) => {
    if (!file) return
    setFileName(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUri(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrowEncode}
        title={copy.titleEncode}
        actions={
          <>
            <Link
              to="/tools/$toolId"
              params={{ toolId: 'base64-decoder' }}
              className="pt-btn-secondary inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>{copy.switchToDecoder}</span>
            </Link>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput(SAMPLE_TEXT)}>
              {copy.loadSample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToolToggle
              checked={urlSafe}
              onChange={setUrlSafe}
              label={copy.urlSafeLabel}
            />
            {input && (
              <div className="flex items-center gap-1.5">
                <ToolBadge tone="neutral">{copy.bytesBadge(encoded.byteLength)}</ToolBadge>
                <ToolBadge tone="accent">{copy.charsBadge(encoded.value.length)}</ToolBadge>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={copy.plainText}>
              <ToolTextarea
                rows={7}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={SAMPLE_TEXT}
              />
            </ToolField>

            <ToolField label={copy.base64Output}>
              <CodeOutput value={encoded.value} className="min-h-[168px]" />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.eyebrowBinary}
        title={copy.titleFile}
        actions={
          fileDataUri ? (
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setFileDataUri('')
                setFileName('')
                if (fileInputRef.current) {
                  fileInputRef.current.value = ''
                }
              }}
            >
              {copy.clearFile}
            </ToolButton>
          ) : undefined
        }
      >
        <div className="space-y-3">
          <ToolToggle
            checked={includeDataUri}
            onChange={setIncludeDataUri}
            label={copy.includeDataUriPrefix}
          />
          <label
            className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-5 text-xs font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Upload className="h-4 w-4 text-[var(--pt-accent)]" />
            <span>{fileName || copy.chooseFile}</span>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.currentTarget.value = ''
                handleFile(file)
              }}
            />
          </label>
          {fileOutput && (
            <CodeOutput value={fileOutput} className="max-h-48 overflow-y-auto" />
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
