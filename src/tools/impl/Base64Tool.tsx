import { ArrowLeftRight, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const BASE64_COPY: Record<
  LocaleId,
  {
    eyebrowCodec: string
    titleEncode: string
    titleDecode: string
    swapMode: string
    clear: string
    urlSafeLabel: string
    plainText: string
    base64String: string
    placeholderEncode: string
    placeholderDecode: string
    base64Output: string
    decodedText: string
    invalidBase64: string
    eyebrowBinary: string
    titleFile: string
    chooseFile: string
  }
> = {
  en: {
    eyebrowCodec: 'UTF-8 Codec',
    titleEncode: 'Text → Base64',
    titleDecode: 'Base64 → Text',
    swapMode: 'Swap Mode',
    clear: 'Clear',
    urlSafeLabel: 'URL-safe Base64 (- and _, no padding)',
    plainText: 'Plain Text',
    base64String: 'Base64 String',
    placeholderEncode: 'Enter UTF-8 text…',
    placeholderDecode: 'Paste Base64 string…',
    base64Output: 'Base64 Output',
    decodedText: 'Decoded Text',
    invalidBase64: 'Invalid Base64 input string. Check padding and characters.',
    eyebrowBinary: 'Binary Asset',
    titleFile: 'File → Base64 Data URI',
    chooseFile: 'Choose any file to convert into a Base64 Data URI',
  },
  'zh-CN': {
    eyebrowCodec: 'UTF-8 编解码',
    titleEncode: '文本 → Base64',
    titleDecode: 'Base64 → 文本',
    swapMode: '切换方向',
    clear: '清空',
    urlSafeLabel: 'URL 安全 Base64（使用 - 和 _，无末尾填充）',
    plainText: '纯文本',
    base64String: 'Base64 字符串',
    placeholderEncode: '输入 UTF-8 文本…',
    placeholderDecode: '粘贴 Base64 字符串…',
    base64Output: 'Base64 输出',
    decodedText: '解码文本',
    invalidBase64: '无效的 Base64 输入字符串，请检查字符与填充符。',
    eyebrowBinary: '二进制文件',
    titleFile: '文件 → Base64 Data URI',
    chooseFile: '选择任意文件以转换为 Base64 Data URI',
  },
  ja: {
    eyebrowCodec: 'UTF-8 エンコード / デコード',
    titleEncode: 'テキスト → Base64',
    titleDecode: 'Base64 → テキスト',
    swapMode: '変換方向を反転',
    clear: 'クリア',
    urlSafeLabel: 'URL セーフ Base64（- と _ を使用、パディングなし）',
    plainText: 'プレーンテキスト',
    base64String: 'Base64 文字列',
    placeholderEncode: 'UTF-8 テキストを入力…',
    placeholderDecode: 'Base64 文字列を貼り付け…',
    base64Output: 'Base64 出力',
    decodedText: 'デコード結果',
    invalidBase64: '無効な Base64 文字列です。文字とパディングを確認してください。',
    eyebrowBinary: 'バイナリファイル',
    titleFile: 'ファイル → Base64 Data URI',
    chooseFile: '任意のファイルを選択して Base64 Data URI に変換',
  },
}

function encodeUtf8Base64(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  const b64 = btoa(bin)
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64
}

function decodeUtf8Base64(b64: string): string {
  const normalized = b64.trim().replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '==='.slice((normalized.length + 3) % 4)
  const bin = atob(padded)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function Base64Tool() {
  const copy = useLocalizedCopy(BASE64_COPY)
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [input, setInput] = useState('PaneTool — 浮世版画 & 同人目录')
  const [urlSafe, setUrlSafe] = useState(false)
  const [fileDataUri, setFileDataUri] = useState('')
  const [fileName, setFileName] = useState('')

  const result = useMemo(() => {
    if (!input) return { value: '', error: null }
    try {
      const value =
        mode === 'encode'
          ? encodeUtf8Base64(input, urlSafe)
          : decodeUtf8Base64(input)
      return { value, error: null }
    } catch {
      return {
        value: '',
        error: copy.invalidBase64,
      }
    }
  }, [input, mode, urlSafe, copy.invalidBase64])

  const swap = () => {
    if (result.value) {
      setInput(result.value)
    }
    setMode((m) => (m === 'encode' ? 'decode' : 'encode'))
  }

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
        eyebrow={copy.eyebrowCodec}
        title={mode === 'encode' ? copy.titleEncode : copy.titleDecode}
        actions={
          <>
            <ToolButton variant="secondary" size="sm" onClick={swap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.swapMode}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <div className="space-y-4">
          {mode === 'encode' && (
            <ToolToggle
              checked={urlSafe}
              onChange={setUrlSafe}
              label={copy.urlSafeLabel}
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={mode === 'encode' ? copy.plainText : copy.base64String}>
              <ToolTextarea
                rows={7}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  mode === 'encode' ? copy.placeholderEncode : copy.placeholderDecode
                }
              />
            </ToolField>

            <ToolField label={mode === 'encode' ? copy.base64Output : copy.decodedText}>
              {result.error ? (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs text-[var(--pt-danger)]">
                  {result.error}
                </div>
              ) : (
                <CodeOutput value={result.value} className="min-h-[168px]" />
              )}
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.eyebrowBinary} title={copy.titleFile}>
        <div className="space-y-3">
          <label
            className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-5 text-xs font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Upload className="h-4 w-4 text-[var(--pt-accent)]" />
            <span>
              {fileName || copy.chooseFile}
            </span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
          {fileDataUri && (
            <CodeOutput value={fileDataUri} className="max-h-48 overflow-y-auto" />
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
