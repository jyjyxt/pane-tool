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
        error: 'Invalid Base64 input string. Check padding and characters.',
      }
    }
  }, [input, mode, urlSafe])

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
        eyebrow="UTF-8 Codec"
        title={mode === 'encode' ? 'Text → Base64' : 'Base64 → Text'}
        actions={
          <>
            <ToolButton variant="secondary" size="sm" onClick={swap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Swap Mode</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
              Clear
            </ToolButton>
          </>
        }
      >
        <div className="space-y-4">
          {mode === 'encode' && (
            <ToolToggle
              checked={urlSafe}
              onChange={setUrlSafe}
              label="URL-safe Base64 (- and _, no padding)"
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={mode === 'encode' ? 'Plain Text' : 'Base64 String'}>
              <ToolTextarea
                rows={7}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  mode === 'encode' ? 'Enter UTF-8 text…' : 'Paste Base64 string…'
                }
              />
            </ToolField>

            <ToolField label={mode === 'encode' ? 'Base64 Output' : 'Decoded Text'}>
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

      <ToolPanel eyebrow="Binary Asset" title="File → Base64 Data URI">
        <div className="space-y-3">
          <label
            className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-5 text-xs font-semibold text-[var(--pt-ink)] hover:border-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Upload className="h-4 w-4 text-[var(--pt-accent)]" />
            <span>
              {fileName || 'Choose any file to convert into a Base64 Data URI'}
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
