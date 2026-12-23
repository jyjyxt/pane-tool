import { Download, FileUp, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'decode' | 'encode'

interface SniffResult {
  mime: string
  ext: string
  label: string
  previewKind: 'image' | 'text' | 'binary'
}

function sniffMagic(bytes: Uint8Array, declaredMime?: string): SniffResult {
  const b = bytes
  const hexHead = (n: number) =>
    Array.from(b.slice(0, n), (x) => x.toString(16).padStart(2, '0')).join('')

  if (b.length >= 8 && hexHead(8) === '89504e470d0a1a0a') {
    return { mime: 'image/png', ext: 'png', label: 'PNG Image', previewKind: 'image' }
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg', label: 'JPEG Image', previewKind: 'image' }
  }
  if (b.length >= 6 && (hexHead(6) === '474946383961' || hexHead(6) === '474946383761')) {
    return { mime: 'image/gif', ext: 'gif', label: 'GIF Image', previewKind: 'image' }
  }
  if (b.length >= 12 && hexHead(4) === '52494646' && hexHead(12).slice(16) === '57454250') {
    return { mime: 'image/webp', ext: 'webp', label: 'WebP Image', previewKind: 'image' }
  }
  if (b.length >= 4 && hexHead(4) === '25504446') {
    return { mime: 'application/pdf', ext: 'pdf', label: 'PDF Document', previewKind: 'binary' }
  }
  if (b.length >= 4 && hexHead(4) === '504b0304') {
    return { mime: 'application/zip', ext: 'zip', label: 'ZIP / Office Archive', previewKind: 'binary' }
  }
  if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b) {
    return { mime: 'application/gzip', ext: 'gz', label: 'GZIP Archive', previewKind: 'binary' }
  }
  if (b.length >= 4 && hexHead(4) === '0061736d') {
    return { mime: 'application/wasm', ext: 'wasm', label: 'WebAssembly Module', previewKind: 'binary' }
  }
  if (b.length >= 4 && hexHead(4) === '7f454c46') {
    return { mime: 'application/x-elf', ext: 'elf', label: 'ELF Executable', previewKind: 'binary' }
  }
  if (b.length >= 4 && hexHead(4) === '00000100') {
    return { mime: 'image/x-icon', ext: 'ico', label: 'ICO Icon', previewKind: 'image' }
  }

  // Try UTF-8 text / HTML / JSON / SVG check
  try {
    const text = new TextDecoder('utf-8', { fatal: true })
      .decode(b.subarray(0, 4096), { stream: b.length > 4096 })
      .replace(/^\uFEFF/, '')
      .trim()
    if (/^<!doctype\s+html\b/i.test(text) || /^<html(?:\s|>|$)/i.test(text)) {
      return { mime: 'text/html', ext: 'html', label: 'HTML Document', previewKind: 'text' }
    }
    if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
      return { mime: 'application/json', ext: 'json', label: 'JSON Data', previewKind: 'text' }
    }
    const svgHead = text
      .replace(/^<\?xml[\s\S]*?\?>\s*/i, '')
      .replace(/^(?:<!--[\s\S]*?-->\s*)*/, '')
      .replace(/^<!doctype\s+svg\b[^>]*>\s*/i, '')
      .replace(/^(?:<!--[\s\S]*?-->\s*)*/, '')
    if (/^<svg(?:\s|>|$)/i.test(svgHead)) {
      return { mime: 'image/svg+xml', ext: 'svg', label: 'SVG Vector Graphic', previewKind: 'image' }
    }
    return { mime: declaredMime || 'text/plain', ext: 'txt', label: 'UTF-8 Plain Text', previewKind: 'text' }
  } catch {
    return {
      mime: declaredMime || 'application/octet-stream',
      ext: 'bin',
      label: 'Binary Stream',
      previewKind: 'binary',
    }
  }
}

function decodeBase64Input(raw: string): {
  bytes: Uint8Array
  declaredMime?: string
  cleanBase64: string
} {
  let declaredMime: string | undefined
  let payload = raw.trim()
  const dataUriMatch = payload.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,([\s\S]+)$/i)
  if (dataUriMatch) {
    declaredMime = dataUriMatch[1]
    payload = dataUriMatch[2]
  }
  const normalized = payload.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) {
    throw new Error('Input contains invalid Base64 characters')
  }
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return { bytes, declaredMime, cleanBase64: padded }
}

const SAMPLE_SVG_DATA_URI =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCAxMjAgNDgiPjxyZWN0IHdpZHRoPSIxMjAiIGhlaWdodD0iNDgiIHJ4PSIxMiIgZmlsbD0iI0Y1MzI2RiIvPjx0ZXh0IHg9IjYwIiB5PSIzMCIgZmlsbD0iI2ZmZiIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZvbnQtd2VpZ2h0PSI3MDAiIHRleHQtYW5jaG9yPSJtaWRkbGUiPlBhbmVUb29sPC90ZXh0Pjwvc3ZnPg=='

const COPY: Record<
  LocaleId,
  {
    tabDecode: string
    tabEncode: string
    decodeInputTitle: string
    loadSample: string
    clearBtn: string
    statType: string
    statMime: string
    statSize: string
    statMagic: string
    previewTitle: string
    downloadRestored: string
    copyDataUri: string
    dropTitle: string
    dropHint: string
    pickFile: string
    dataUriTitle: string
    rawBase64Title: string
  }
> = {
  en: {
    tabDecode: 'Base64 / Data URI → File',
    tabEncode: 'File → Base64 / Data URI',
    decodeInputTitle: 'Paste Raw Base64 or data:...;base64,... URI',
    loadSample: 'Load SVG Sample',
    clearBtn: 'Clear',
    statType: 'Sniffed Format',
    statMime: 'MIME Type',
    statSize: 'Decoded Size',
    statMagic: 'Magic Bytes (Hex)',
    previewTitle: 'Restored File Preview & Download',
    downloadRestored: 'Download Restored File',
    copyDataUri: 'Copy Data URI',
    dropTitle: 'Select or Drop Any Local File',
    dropHint: 'Convert images, fonts, PDFs, or binaries into Base64 & Data URI locally',
    pickFile: 'Choose File',
    dataUriTitle: 'Data URI Output',
    rawBase64Title: 'Raw Base64 Output',
  },
  'zh-CN': {
    tabDecode: 'Base64 / Data URI 还原文件',
    tabEncode: '本地文件转 Base64 / Data URI',
    decodeInputTitle: '粘贴纯 Base64 或 data:...;base64,... 字符串',
    loadSample: '载入 SVG 示例',
    clearBtn: '清空',
    statType: '魔数识别类型',
    statMime: 'MIME 类型',
    statSize: '解码字节数',
    statMagic: '文件头魔数 (Hex)',
    previewTitle: '文件预览与原格式下载',
    downloadRestored: '下载还原文件',
    copyDataUri: '复制 Data URI',
    dropTitle: '选择或拖入任意本地文件',
    dropHint: '纯本地将图片、字体、PDF 或任意二进制文件编码为 Base64 与 Data URI',
    pickFile: '选择文件',
    dataUriTitle: 'Data URI 输出',
    rawBase64Title: '纯 Base64 编码输出',
  },
  ja: {
    tabDecode: 'Base64 / Data URI → ファイル復元',
    tabEncode: 'ファイル → Base64 / Data URI',
    decodeInputTitle: 'Base64 または data:...;base64,... を貼り付け',
    loadSample: 'SVG サンプル',
    clearBtn: 'クリア',
    statType: '自動判定形式',
    statMime: 'MIME タイプ',
    statSize: '復元サイズ',
    statMagic: 'マジックバイト (Hex)',
    previewTitle: '復元プレビュー＆ダウンロード',
    downloadRestored: 'ファイルを保存',
    copyDataUri: 'Data URI コピー',
    dropTitle: 'ローカルファイルを選択・ドロップ',
    dropHint: '画像・フォント・PDF をブラウザ内で Base64 / Data URI へ変換します',
    pickFile: 'ファイル選択',
    dataUriTitle: 'Data URI 出力',
    rawBase64Title: '生 Base64 出力',
  },
}

export function Base64FileInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<Mode>('decode')
  const [rawInput, setRawInput] = useState('')

  // File -> Base64 state
  const [encodedFile, setEncodedFile] = useState<{
    name: string
    mime: string
    size: number
    dataUri: string
    rawBase64: string
  } | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const decoded = useMemo(() => {
    if (!rawInput.trim()) return null
    try {
      const { bytes, declaredMime, cleanBase64 } = decodeBase64Input(rawInput)
      const sniff = sniffMagic(bytes, declaredMime)
      const magicHex = Array.from(bytes.slice(0, 8), (b) => b.toString(16).padStart(2, '0'))
        .join(' ')
        .toUpperCase()
      const dataUri = `data:${sniff.mime};base64,${cleanBase64}`
      const textPreview =
        sniff.previewKind === 'text'
          ? new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 8192), {
              stream: bytes.length > 8192,
            })
          : null
      return { error: null as string | null, bytes, sniff, magicHex, dataUri, textPreview }
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : String(e),
        bytes: new Uint8Array(),
        sniff: null,
        magicHex: '',
        dataUri: '',
        textPreview: null,
      }
    }
  }, [rawInput])

  const handleDownloadRestored = () => {
    if (!decoded || decoded.error || !decoded.sniff) return
    const blob = new Blob([decoded.bytes.slice()], { type: decoded.sniff.mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `restored.${decoded.sniff.ext}`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleEncodeFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUri = typeof reader.result === 'string' ? reader.result : ''
      const comma = dataUri.indexOf(',')
      const rawBase64 = comma >= 0 ? dataUri.slice(comma + 1) : dataUri
      setEncodedFile({
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        dataUri,
        rawBase64,
      })
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToolButton
          variant={mode === 'decode' ? 'primary' : 'secondary'}
          onClick={() => setMode('decode')}
        >
          <Download className="h-3.5 w-3.5" />
          {copy.tabDecode}
        </ToolButton>
        <ToolButton
          variant={mode === 'encode' ? 'primary' : 'secondary'}
          onClick={() => setMode('encode')}
        >
          <FileUp className="h-3.5 w-3.5" />
          {copy.tabEncode}
        </ToolButton>
      </div>

      {mode === 'decode' ? (
        <>
          <ToolPanel
            eyebrow="BASE64 / DATA URI"
            title={copy.decodeInputTitle}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setRawInput(SAMPLE_SVG_DATA_URI)}
                >
                  {copy.loadSample}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => setRawInput('')}>
                  <Trash2 className="h-3.5 w-3.5" />
                  {copy.clearBtn}
                </ToolButton>
              </div>
            }
          >
            <ToolTextarea
              rows={6}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={SAMPLE_SVG_DATA_URI}
              className="pt-mono text-xs"
            />
          </ToolPanel>

          {decoded?.error && (
            <ToolPanel>
              <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {decoded.error}
              </div>
            </ToolPanel>
          )}

          {decoded && !decoded.error && decoded.sniff && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={copy.statType} value={decoded.sniff.label} />
                <StatTile label={copy.statMime} value={decoded.sniff.mime} />
                <StatTile
                  label={copy.statSize}
                  value={`${decoded.bytes.length.toLocaleString()} B`}
                />
                <StatTile label={copy.statMagic} value={decoded.magicHex || '—'} />
              </div>

              <ToolPanel
                eyebrow={`.${decoded.sniff.ext.toUpperCase()}`}
                title={copy.previewTitle}
                actions={
                  <div className="flex items-center gap-2">
                    <ToolBadge tone="accent">restored.{decoded.sniff.ext}</ToolBadge>
                    <CopyButton value={decoded.dataUri} label={copy.copyDataUri} />
                    <ToolButton size="sm" onClick={handleDownloadRestored}>
                      <Download className="h-3.5 w-3.5" />
                      {copy.downloadRestored}
                    </ToolButton>
                  </div>
                }
              >
                {decoded.sniff.previewKind === 'image' ? (
                  <div className="flex items-center justify-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-6">
                    <img
                      src={decoded.dataUri}
                      alt="Decoded Base64 preview"
                      className="max-h-72 max-w-full rounded-lg object-contain"
                    />
                  </div>
                ) : decoded.textPreview !== null ? (
                  <CodeOutput value={decoded.textPreview} className="max-h-72 overflow-auto" />
                ) : (
                  <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center text-xs text-[var(--pt-ink-muted)]">
                    {decoded.sniff.label} ({decoded.bytes.length.toLocaleString()} bytes) — ready to
                    download as <code>restored.{decoded.sniff.ext}</code>.
                  </div>
                )}
              </ToolPanel>
            </>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <ToolPanel
            eyebrow="LOCAL ENCODER"
            title={copy.dropTitle}
            actions={
              <ToolButton size="sm" onClick={() => fileRef.current?.click()}>
                <FileUp className="h-3.5 w-3.5" />
                {copy.pickFile}
              </ToolButton>
            }
          >
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleEncodeFile(f)
                e.target.value = ''
              }}
            />
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files?.[0]
                if (f) handleEncodeFile(f)
              }}
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]/70 px-4 py-6 text-center hover:border-[var(--pt-accent)]"
            >
              <FileUp className="h-6 w-6 text-[var(--pt-accent)]" />
              <div className="text-xs font-semibold text-[var(--pt-ink)]">{copy.dropHint}</div>
            </div>
          </ToolPanel>

          {encodedFile && (
            <div className="grid gap-4 lg:grid-cols-2">
              <ToolPanel
                eyebrow={encodedFile.mime}
                title={copy.dataUriTitle}
                actions={<CopyButton value={encodedFile.dataUri} />}
              >
                <CodeOutput
                  value={encodedFile.dataUri}
                  copyable={false}
                  className="max-h-64 overflow-auto"
                />
              </ToolPanel>

              <ToolPanel
                eyebrow={`${encodedFile.rawBase64.length.toLocaleString()} chars`}
                title={copy.rawBase64Title}
                actions={<CopyButton value={encodedFile.rawBase64} />}
              >
                <CodeOutput
                  value={encodedFile.rawBase64}
                  copyable={false}
                  className="max-h-64 overflow-auto"
                />
              </ToolPanel>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
