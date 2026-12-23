import { CheckCircle2, FileCode2, ShieldAlert, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type AlgoId = 'SHA-256' | 'SHA-384' | 'SHA-512'
type TagKind = 'script' | 'stylesheet'
type CrossOriginMode = 'anonymous' | 'use-credentials' | 'none'

const SRI_ALGO_PRIORITY = {
  sha256: 1,
  sha384: 2,
  sha512: 3,
} as const

type SriAlgoKey = keyof typeof SRI_ALGO_PRIORITY

function parseSriToken(token: string): { algo: SriAlgoKey; digest: string } | null {
  const qIdx = token.indexOf('?')
  const hashExpr = qIdx === -1 ? token : token.slice(0, qIdx)
  const match = /^(sha256|sha384|sha512)-([A-Za-z0-9+/_-]+={0,2})$/i.exec(hashExpr)
  if (!match) return null
  return {
    algo: match[1].toLowerCase() as SriAlgoKey,
    digest: match[2].replace(/-/g, '+').replace(/_/g, '/'),
  }
}

interface ComputedSri {
  sha256: string
  sha384: string
  sha512: string
  sizeBytes: number
}

interface BatchFileEntry {
  id: string
  name: string
  sri: ComputedSri
}

const SAMPLE_SNIPPET = `/* Example CDN library bundle */
(function (global) {
  "use strict";
  global.PaneToolDemo = {
    version: "1.0.0",
    verify: function () { return true; }
  };
})(typeof window !== "undefined" ? window : globalThis);`

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

async function computeAllSri(bytes: Uint8Array): Promise<ComputedSri> {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const [d256, d384, d512] = await Promise.all([
    crypto.subtle.digest('SHA-256', buf),
    crypto.subtle.digest('SHA-384', buf),
    crypto.subtle.digest('SHA-512', buf),
  ])
  return {
    sha256: `sha256-${arrayBufferToBase64(d256)}`,
    sha384: `sha384-${arrayBufferToBase64(d384)}`,
    sha512: `sha512-${arrayBufferToBase64(d512)}`,
    sizeBytes: bytes.byteLength,
  }
}

function buildHtmlTag(
  kind: TagKind,
  url: string,
  integrity: string,
  crossOrigin: CrossOriginMode,
): string {
  const coAttr = crossOrigin === 'none' ? '' : ` crossorigin="${crossOrigin}"`
  const safeUrl = url.trim() || (kind === 'script' ? 'https://cdn.example.com/app.min.js' : 'https://cdn.example.com/app.min.css')
  if (kind === 'stylesheet') {
    return `<link rel="stylesheet" href="${safeUrl}" integrity="${integrity}"${coAttr} referrerpolicy="no-referrer" />`
  }
  return `<script src="${safeUrl}" integrity="${integrity}"${coAttr} referrerpolicy="no-referrer"></script>`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    hashesTitle: string
    tagTitle: string
    verifyTitle: string
    batchTitle: string
    sourceText: string
    uploadFiles: string
    resourceUrl: string
    tagKind: string
    tagScript: string
    tagStyle: string
    preferredAlgo: string
    crossOrigin: string
    verifyInput: string
    verifyPlaceholder: string
    verifyMatch: string
    verifyMismatch: string
    verifyEmpty: string
    recommended: string
    clearBatch: string
    fileSize: string
    multiAlgo: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    inputTitle: 'Asset Content or Local Files',
    hashesTitle: 'Subresource Integrity (SRI) Digests',
    tagTitle: 'Ready-to-Paste HTML Tag',
    verifyTitle: 'Verify Existing Integrity Attribute',
    batchTitle: 'Batch Local Files',
    sourceText: 'Paste JS / CSS / Bundle Content (UTF-8)',
    uploadFiles: 'Drop or Upload Local Files',
    resourceUrl: 'CDN / Asset URL (for HTML tag)',
    tagKind: 'HTML Element',
    tagScript: '<script> (JavaScript)',
    tagStyle: '<link rel="stylesheet"> (CSS)',
    preferredAlgo: 'Primary Hash Algorithm',
    crossOrigin: 'crossorigin Attribute',
    verifyInput: 'Expected integrity="..." value',
    verifyPlaceholder: 'Paste sha256-..., sha384-..., or sha512-... (space-separated tokens supported)',
    verifyMatch: 'MATCH — Input matches the expected SRI integrity token.',
    verifyMismatch: 'MISMATCH — None of the expected SRI tokens match the current content.',
    verifyEmpty: 'Paste an expected integrity hash above to verify the current asset.',
    recommended: 'Recommended',
    clearBatch: 'Clear Files',
    fileSize: 'Payload Size',
    multiAlgo: 'Combine SHA-384 + SHA-512',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    inputTitle: '脚本 / 样式内容或本地文件',
    hashesTitle: 'Subresource Integrity (SRI) 完整性哈希',
    tagTitle: '可直接粘贴的 HTML 标签',
    verifyTitle: '校验已有 integrity 属性',
    batchTitle: '批量本地文件 SRI 列表',
    sourceText: '粘贴 JS / CSS / 文本内容（按 UTF-8 字节计算）',
    uploadFiles: '上传单个或多个本地文件',
    resourceUrl: '资源 CDN 链接（用于生成标签）',
    tagKind: 'HTML 标签类型',
    tagScript: '<script> 脚本标签',
    tagStyle: '<link rel="stylesheet"> 样式标签',
    preferredAlgo: '首选哈希算法',
    crossOrigin: 'crossorigin 属性',
    verifyInput: '输入待比对的 integrity 值',
    verifyPlaceholder: '粘贴 sha256-... / sha384-... / sha512-...（支持空格分隔多哈希）',
    verifyMatch: '校验通过 — 当前内容与预期的 SRI 哈希完全一致。',
    verifyMismatch: '校验不匹配 — 当前内容哈希与输入值不一致，资源可能被篡改。',
    verifyEmpty: '在上方粘贴官方提供的 integrity 值，即可离线验证内容一致性。',
    recommended: '官方推荐',
    clearBatch: '清空文件',
    fileSize: '载荷大小',
    multiAlgo: '组合 SHA-384 + SHA-512',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    inputTitle: 'アセット本文またはローカルファイル',
    hashesTitle: 'Subresource Integrity (SRI) ハッシュ一覧',
    tagTitle: '貼り付け用 HTML タグ',
    verifyTitle: '既存 integrity 属性の検証',
    batchTitle: '一括ローカルファイル結果',
    sourceText: 'JS / CSS ソースコードを貼り付け (UTF-8)',
    uploadFiles: 'ローカルファイルを選択（複数可）',
    resourceUrl: 'CDN / アセット URL（タグ生成用）',
    tagKind: 'HTML 要素タイプ',
    tagScript: '<script> (JavaScript)',
    tagStyle: '<link rel="stylesheet"> (CSS)',
    preferredAlgo: '使用するハッシュアルゴリズム',
    crossOrigin: 'crossorigin 属性',
    verifyInput: '期待される integrity 属性値',
    verifyPlaceholder: 'sha256-... / sha384-... / sha512-... を貼り付け（スペース区切り複数対応）',
    verifyMatch: '一致しました — 現在のコンテンツは期待される SRI トークンと一致しています。',
    verifyMismatch: '不一致 — 現在のコンテンツは指定された SRI ハッシュと一致しません。',
    verifyEmpty: '検証したい integrity ハッシュを上に入力すると即時照合します。',
    recommended: '推奨',
    clearBatch: 'クリア',
    fileSize: 'バイトサイズ',
    multiAlgo: 'SHA-384 + SHA-512 併用',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

export function SriHashGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [sourceText, setSourceText] = useState('')
  const [textSri, setTextSri] = useState<ComputedSri | null>(null)
  const [batchFiles, setBatchFiles] = useState<BatchFileEntry[]>([])
  const [activeFileId, setActiveFileId] = useState<string | null>(null)

  const [resourceUrl, setResourceUrl] = useState('https://cdn.example.com/lib/panetool-demo.min.js')
  const [tagKind, setTagKind] = useState<TagKind>('script')
  const [algo, setAlgo] = useState<AlgoId | 'BOTH'>('SHA-384')
  const [crossOrigin, setCrossOrigin] = useState<CrossOriginMode>('anonymous')
  const [expectedIntegrity, setExpectedIntegrity] = useState('')

  useEffect(() => {
    if (!sourceText) {
      setTextSri(null)
      return
    }
    let cancelled = false
    const bytes = new TextEncoder().encode(sourceText)
    void computeAllSri(bytes).then((res) => {
      if (!cancelled) setTextSri(res)
    })
    return () => {
      cancelled = true
    }
  }, [sourceText])

  const activeSri = useMemo(() => {
    if (activeFileId) {
      const found = batchFiles.find((f) => f.id === activeFileId)
      if (found) return found.sri
    }
    return textSri
  }, [activeFileId, batchFiles, textSri])

  const selectedIntegrity = useMemo(() => {
    if (!activeSri) return ''
    if (algo === 'SHA-256') return activeSri.sha256
    if (algo === 'SHA-384') return activeSri.sha384
    if (algo === 'SHA-512') return activeSri.sha512
    return `${activeSri.sha384} ${activeSri.sha512}`
  }, [activeSri, algo])

  const htmlTag = useMemo(
    () => (selectedIntegrity ? buildHtmlTag(tagKind, resourceUrl, selectedIntegrity, crossOrigin) : ''),
    [tagKind, resourceUrl, selectedIntegrity, crossOrigin],
  )

  const verifyResult = useMemo<'empty' | 'match' | 'mismatch'>(() => {
    const raw = expectedIntegrity.trim()
    if (!raw || !activeSri) return 'empty'
    const parsedTokens = raw
      .split(/\s+/)
      .filter(Boolean)
      .map(parseSriToken)
      .filter((tok): tok is { algo: SriAlgoKey; digest: string } => tok !== null)
    if (parsedTokens.length === 0) return 'mismatch'

    let maxPriority = 0
    for (const tok of parsedTokens) {
      const priority = SRI_ALGO_PRIORITY[tok.algo]
      if (priority > maxPriority) maxPriority = priority
    }

    const strongestTokens = parsedTokens.filter((tok) => SRI_ALGO_PRIORITY[tok.algo] === maxPriority)
    return strongestTokens.some((tok) => `${tok.algo}-${tok.digest}` === activeSri[tok.algo])
      ? 'match'
      : 'mismatch'
  }, [expectedIntegrity, activeSri])

  const handleFiles = async (files: FileList | File[] | null) => {
    const fileArray = files ? Array.from(files) : []
    if (fileArray.length === 0) return
    const nextEntries: BatchFileEntry[] = []
    for (const file of fileArray) {
      const buf = await file.arrayBuffer()
      const sri = await computeAllSri(new Uint8Array(buf))
      nextEntries.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        name: file.name,
        sri,
      })
    }
    setBatchFiles((prev) => [...nextEntries, ...prev])
    if (nextEntries[0]) {
      setActiveFileId(nextEntries[0].id)
      const isCss = nextEntries[0].name.toLowerCase().endsWith('.css')
      setTagKind(isCss ? 'stylesheet' : 'script')
      setResourceUrl(`https://cdn.example.com/${nextEntries[0].name}`)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.inputTitle}
          className="lg:col-span-6"
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {activeSri && (
                <ToolBadge tone="neutral">{`${copy.fileSize}: ${formatBytes(activeSri.sizeBytes)}`}</ToolBadge>
              )}
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActiveFileId(null)
                  setSourceText(SAMPLE_SNIPPET)
                }}
              >
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActiveFileId(null)
                  setSourceText('')
                }}
              >
                {copy.clearBtn}
              </ToolButton>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files ? Array.from(e.target.files) : []
                  e.target.value = ''
                  if (selected.length > 0) void handleFiles(selected)
                }}
              />
              <ToolButton variant="primary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.uploadFiles}</span>
              </ToolButton>
            </div>
          }
        >
          <ToolField label={copy.sourceText}>
            <ToolTextarea
              rows={9}
              value={sourceText}
              onChange={(e) => {
                setActiveFileId(null)
                setSourceText(e.target.value)
              }}
              placeholder={SAMPLE_SNIPPET}
              spellCheck={false}
              className="pt-mono text-xs leading-relaxed"
            />
          </ToolField>

          {batchFiles.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-[var(--pt-border)] pt-3">
              <div className="flex items-center justify-between">
                <span className="pt-label">{`${copy.batchTitle} (${batchFiles.length})`}</span>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setBatchFiles([])
                    setActiveFileId(null)
                    if (fileRef.current) fileRef.current.value = ''
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearBatch}</span>
                </ToolButton>
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {batchFiles.map((entry) => {
                  const selected = entry.id === activeFileId
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setActiveFileId(entry.id)
                        setResourceUrl(`https://cdn.example.com/${entry.name}`)
                        setTagKind(entry.name.toLowerCase().endsWith('.css') ? 'stylesheet' : 'script')
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 border px-2.5 py-1.5 text-left text-xs ${
                        selected
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate font-semibold">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="shrink-0 pt-mono text-[0.75rem] opacity-80">
                        {formatBytes(entry.sri.sizeBytes)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </ToolPanel>

        <ToolPanel title={copy.hashesTitle} className="lg:col-span-6">
          <div className="space-y-3">
            <ToolField
              label="SHA-384"
              hint={copy.recommended}
              actions={<CopyButton value={activeSri?.sha384 ?? ''} />}
            >
              <CodeOutput value={activeSri?.sha384 ?? ''} copyable={false} />
            </ToolField>

            <ToolField label="SHA-256" actions={<CopyButton value={activeSri?.sha256 ?? ''} />}>
              <CodeOutput value={activeSri?.sha256 ?? ''} copyable={false} />
            </ToolField>

            <ToolField label="SHA-512" actions={<CopyButton value={activeSri?.sha512 ?? ''} />}>
              <CodeOutput value={activeSri?.sha512 ?? ''} copyable={false} />
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.tagTitle}
        actions={<CopyButton value={htmlTag} />}
      >
        <div className="mb-3 grid gap-3 sm:grid-cols-12">
          <ToolField label={copy.resourceUrl} className="sm:col-span-5">
            <ToolInput value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} />
          </ToolField>
          <ToolField label={copy.tagKind} className="sm:col-span-3">
            <ToolSelect value={tagKind} onChange={(e) => setTagKind(e.target.value as TagKind)}>
              <option value="script">{copy.tagScript}</option>
              <option value="stylesheet">{copy.tagStyle}</option>
            </ToolSelect>
          </ToolField>
          <ToolField label={copy.preferredAlgo} className="sm:col-span-2">
            <ToolSelect
              value={algo}
              onChange={(e) => setAlgo(e.target.value as AlgoId | 'BOTH')}
            >
              <option value="SHA-384">SHA-384</option>
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
              <option value="BOTH">{copy.multiAlgo}</option>
            </ToolSelect>
          </ToolField>
          <ToolField label={copy.crossOrigin} className="sm:col-span-2">
            <ToolSelect
              value={crossOrigin}
              onChange={(e) => setCrossOrigin(e.target.value as CrossOriginMode)}
            >
              <option value="anonymous">anonymous</option>
              <option value="use-credentials">use-credentials</option>
              <option value="none">(omit)</option>
            </ToolSelect>
          </ToolField>
        </div>
        <CodeOutput value={htmlTag} copyable={false} />
      </ToolPanel>

      <ToolPanel title={copy.verifyTitle}>
        <div className="space-y-3">
          <ToolField label={copy.verifyInput}>
            <ToolInput
              value={expectedIntegrity}
              onChange={(e) => setExpectedIntegrity(e.target.value)}
              placeholder={copy.verifyPlaceholder}
              className="pt-mono text-xs"
            />
          </ToolField>
          {verifyResult === 'empty' ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.verifyEmpty}</p>
          ) : verifyResult === 'match' ? (
            <div className="flex items-center gap-2 border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs font-semibold text-[var(--pt-ink)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
              <span>{copy.verifyMatch}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs font-semibold text-[var(--pt-ink)]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
              <span>{copy.verifyMismatch}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Web Crypto API (SubtleCrypto) · 100% offline local computation</span>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
