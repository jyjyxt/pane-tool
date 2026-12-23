import {
  CheckCircle2,
  Copy,
  Download,
  FileSearch,
  FolderOpen,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ScannedFile {
  id: string
  name: string
  path: string
  size: number
  lastModified: number
  hash?: string
}

interface DuplicateGroup {
  hash: string
  size: number
  files: ScannedFile[]
}

type KeepRule = 'first' | 'newest' | 'oldest' | 'shortest-path'

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const val = bytes / 1024 ** i
  return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[i]}`
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buf)
  const bytes = new Uint8Array(digest)
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

function escapeShellPath(p: string): string {
  return `'${p.replace(/'/g, "'\\''")}'`
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropHint: string
    selectFiles: string
    selectFolder: string
    clearBtn: string
    privacyNote: string
    scanning: string
    statTotalFiles: string
    statGroups: string
    statRedundant: string
    statReclaimable: string
    controlsTitle: string
    filterPlaceholder: string
    keepRuleLabel: string
    ruleFirst: string
    ruleNewest: string
    ruleOldest: string
    ruleShortest: string
    groupsTitle: string
    noFiles: string
    noDupes: string
    keepBadge: string
    removeBadge: string
    toggleKeep: string
    exportTitle: string
    downloadCsv: string
    downloadJson: string
    shellPreviewLabel: string
    readErrorNote: (count: number) => string
  }
> = {
  en: {
    dropTitle: 'Select Local Files or Folder to Scan',
    dropHint: 'Drop multiple files here, or pick an entire folder. Two-pass engine: groups by exact byte size first, then hashes only matching candidates with SHA-256.',
    selectFiles: 'Select Files',
    selectFolder: 'Select Folder',
    clearBtn: 'Clear',
    privacyNote: '100% local in-browser Web Crypto SHA-256 — zero files ever leave your device.',
    scanning: 'Hashing candidate files...',
    statTotalFiles: 'Scanned Files',
    statGroups: 'Duplicate Groups',
    statRedundant: 'Redundant Copies',
    statReclaimable: 'Reclaimable Space',
    controlsTitle: 'Selection Policy & Filter',
    filterPlaceholder: 'Filter by filename, path, or SHA-256 prefix...',
    keepRuleLabel: 'Auto-Keep Rule:',
    ruleFirst: 'Keep First',
    ruleNewest: 'Keep Newest',
    ruleOldest: 'Keep Oldest',
    ruleShortest: 'Shortest Path',
    groupsTitle: 'Exact Duplicate Groups (SHA-256 Verified)',
    noFiles: 'Load a folder or batch of files above to detect byte-identical duplicates.',
    noDupes: 'All scanned files are unique — no byte-identical duplicates found.',
    keepBadge: 'KEEP',
    removeBadge: 'DUPLICATE',
    toggleKeep: 'Click to mark as Keep',
    exportTitle: 'Cleanup Report & Safe Shell Preview',
    downloadCsv: 'Download CSV Report',
    downloadJson: 'Download JSON',
    shellPreviewLabel: 'Review-Only Shell Commands (Marked Duplicates)',
    readErrorNote: (count) =>
      `Skipped ${count} unreadable item${count === 1 ? '' : 's'} (e.g., dropped folders or restricted files). Use "Select Folder" to scan directories.`,
  },
  'zh-CN': {
    dropTitle: '选择本地文件或整个文件夹扫描',
    dropHint: '支持拖入批量文件或直接选择本地目录。两阶段极速去重：先按精确字节大小预分组，仅对同体积文件计算 SHA-256 指纹。',
    selectFiles: '选择多个文件',
    selectFolder: '选择整个文件夹',
    clearBtn: '清空结果',
    privacyNote: '纯浏览器 Web Crypto 本地计算 SHA-256，文件绝不上传服务器。',
    scanning: '正在计算候选文件 SHA-256 指纹...',
    statTotalFiles: '已扫描文件',
    statGroups: '重复分组数',
    statRedundant: '冗余副本数',
    statReclaimable: '可释放空间',
    controlsTitle: '保留策略与筛选',
    filterPlaceholder: '按文件名、路径或 SHA-256 前缀筛选...',
    keepRuleLabel: '一键保留策略：',
    ruleFirst: '保留首个',
    ruleNewest: '保留最新修改',
    ruleOldest: '保留最早修改',
    ruleShortest: '保留最短路径',
    groupsTitle: '完全相同的重复文件分组（SHA-256 校验）',
    noFiles: '请先选择文件夹或拖入多个文件，自动揪出内容一模一样的重复文件。',
    noDupes: '已扫描的全部文件均独一无二，未发现完全重复的副本。',
    keepBadge: '保留',
    removeBadge: '重复待删',
    toggleKeep: '点击切换为保留项',
    exportTitle: '清理清单导出与终端脚本预览',
    downloadCsv: '导出 CSV 清单',
    downloadJson: '导出 JSON',
    shellPreviewLabel: '待清理副本命令行预览（请核对后再在本地执行）',
    readErrorNote: (count) =>
      `已跳过 ${count} 个无法读取的项目（如拖入的文件夹或无权限文件）。扫描目录请使用「选择整个文件夹」。`,
  },
  ja: {
    dropTitle: 'ローカルファイル・フォルダをスキャン',
    dropHint: '複数ファイルのドロップまたはフォルダ選択に対応。サイズ一致のみ SHA-256 計算する高速2段階スキャン。',
    selectFiles: 'ファイルを選択',
    selectFolder: 'フォルダを選択',
    clearBtn: 'クリア',
    privacyNote: 'Web Crypto API による100%ローカル SHA-256 判定。外部送信は一切行いません。',
    scanning: '候補ファイルの SHA-256 を計算中...',
    statTotalFiles: 'スキャン済',
    statGroups: '重複グループ',
    statRedundant: '重複コピー数',
    statReclaimable: '削減可能容量',
    controlsTitle: '残すファイルの自動ルール＆絞り込み',
    filterPlaceholder: 'ファイル名・パス・SHA-256 先頭で検索...',
    keepRuleLabel: '自動保持ルール:',
    ruleFirst: '先頭を残す',
    ruleNewest: '最新を残す',
    ruleOldest: '最古を残す',
    ruleShortest: '最短パスを残す',
    groupsTitle: '完全一致重複グループ (SHA-256 検証済)',
    noFiles: 'フォルダまたは複数ファイルを読み込んで重複を検出してください。',
    noDupes: 'すべてのファイルは一意です。完全一致する重複は見つかりませんでした。',
    keepBadge: '保持',
    removeBadge: '重複',
    toggleKeep: 'クリックして保持対象に切替',
    exportTitle: 'レポート出力＆削除コマンドプレビュー',
    downloadCsv: 'CSV 出力',
    downloadJson: 'JSON 出力',
    shellPreviewLabel: '重複削除コマンド例（内容を確認の上ご利用ください）',
    readErrorNote: (count) =>
      `読み取れない項目を ${count} 件スキップしました（ドロップされたフォルダや権限不足ファイル等）。フォルダ全体のスキャンは「フォルダを選択」をご利用ください。`,
  },
}

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DuplicateFileFinderTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const folderInputRef = useRef<HTMLInputElement | null>(null)
  const scanRunRef = useRef(0)

  const [totalScanned, setTotalScanned] = useState(0)
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [keepMap, setKeepMap] = useState<Record<string, string>>({})
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [readErrors, setReadErrors] = useState(0)
  const [filter, setFilter] = useState('')
  const [dragging, setDragging] = useState(false)

  const applyKeepRule = useCallback((targetGroups: DuplicateGroup[], rule: KeepRule) => {
    const next: Record<string, string> = {}
    for (const g of targetGroups) {
      let chosen = g.files[0]
      if (rule === 'newest') {
        chosen = g.files.reduce((best, f) => (f.lastModified > best.lastModified ? f : best), g.files[0])
      } else if (rule === 'oldest') {
        chosen = g.files.reduce((best, f) => (f.lastModified < best.lastModified ? f : best), g.files[0])
      } else if (rule === 'shortest-path') {
        chosen = g.files.reduce((best, f) => (f.path.length < best.path.length ? f : best), g.files[0])
      }
      next[g.hash] = chosen.id
    }
    setKeepMap(next)
  }, [])

  const scanFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const allFiles = Array.from(fileList)
      if (allFiles.length === 0) return

      const runId = ++scanRunRef.current
      setScanning(true)
      setTotalScanned(allFiles.length)
      setGroups([])
      setKeepMap({})
      setReadErrors(0)

      try {
        // Pass 1: group by exact byte size
        const bySize = new Map<number, File[]>()
        for (const f of allFiles) {
          const list = bySize.get(f.size) ?? []
          list.push(f)
          bySize.set(f.size, list)
        }

        const candidates: File[] = []
        for (const list of bySize.values()) {
          if (list.length > 1) candidates.push(...list)
        }

        setProgress({ done: 0, total: candidates.length })

        // Pass 2: SHA-256 only candidates with colliding sizes
        const byHash = new Map<string, ScannedFile[]>()
        let done = 0
        let failedCount = 0
        for (const file of candidates) {
          if (scanRunRef.current !== runId) return
          try {
            const hash = await sha256Hex(file)
            if (scanRunRef.current !== runId) return
            const relPath =
              (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
            const entry: ScannedFile = {
              id: `${done}-${relPath}`,
              name: file.name,
              path: relPath,
              size: file.size,
              lastModified: file.lastModified,
              hash,
            }
            const list = byHash.get(hash) ?? []
            list.push(entry)
            byHash.set(hash, list)
          } catch {
            failedCount++
          }
          done++
          if (done % 10 === 0 || done === candidates.length) {
            if (scanRunRef.current !== runId) return
            setProgress({ done, total: candidates.length })
          }
        }

        if (scanRunRef.current !== runId) return

        const dupGroups: DuplicateGroup[] = []
        for (const [hash, list] of byHash.entries()) {
          if (list.length > 1) {
            dupGroups.push({ hash, size: list[0].size, files: list })
          }
        }
        dupGroups.sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1))

        setReadErrors(failedCount)
        setGroups(dupGroups)
        applyKeepRule(dupGroups, 'shortest-path')
      } finally {
        if (scanRunRef.current === runId) {
          setScanning(false)
        }
      }
    },
    [applyKeepRule],
  )

  const filteredGroups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return groups
    return groups.filter(
      (g) =>
        g.hash.toLowerCase().includes(q) ||
        g.files.some((f) => f.path.toLowerCase().includes(q) || f.name.toLowerCase().includes(q)),
    )
  }, [groups, filter])

  const stats = useMemo(() => {
    let redundantCount = 0
    let reclaimableBytes = 0
    for (const g of groups) {
      redundantCount += g.files.length - 1
      reclaimableBytes += g.size * (g.files.length - 1)
    }
    return { redundantCount, reclaimableBytes }
  }, [groups])

  const duplicatePaths = useMemo(() => {
    const list: Array<{ hash: string; size: number; keepPath: string; removePath: string }> = []
    for (const g of groups) {
      const keepId = keepMap[g.hash] ?? g.files[0].id
      const keepFile = g.files.find((f) => f.id === keepId) ?? g.files[0]
      for (const f of g.files) {
        if (f.id !== keepFile.id) {
          list.push({
            hash: g.hash,
            size: g.size,
            keepPath: keepFile.path,
            removePath: f.path,
          })
        }
      }
    }
    return list
  }, [groups, keepMap])

  const shellScript = useMemo(() => {
    if (duplicatePaths.length === 0) return ''
    const lines = [
      '# Review carefully before running in the parent directory of your scanned folder',
      ...duplicatePaths.map(
        (d) =>
          `rm -i -- ${escapeShellPath(d.removePath)} # dup of ${d.keepPath.replace(/[\r\n]+/g, ' ')}`,
      ),
    ]
    return lines.join('\n')
  }, [duplicatePaths])

  const exportCsv = () => {
    const header = 'sha256,size_bytes,keep_path,duplicate_path'
    const rows = duplicatePaths.map(
      (d) =>
        `${d.hash},${d.size},"${d.keepPath.replace(/"/g, '""')}","${d.removePath.replace(/"/g, '""')}"`,
    )
    downloadText([header, ...rows].join('\n'), 'duplicate-files-report.csv', 'text/csv;charset=utf-8')
  }

  const exportJson = () => {
    downloadText(
      JSON.stringify(
        {
          totalScanned,
          duplicateGroups: groups.length,
          redundantFiles: stats.redundantCount,
          reclaimableBytes: stats.reclaimableBytes,
          duplicates: duplicatePaths,
        },
        null,
        2,
      ),
      'duplicate-files-report.json',
      'application/json;charset=utf-8',
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={copy.statTotalFiles} value={totalScanned} />
        <StatTile label={copy.statGroups} value={groups.length} />
        <StatTile label={copy.statRedundant} value={stats.redundantCount} />
        <StatTile label={copy.statReclaimable} value={formatBytes(stats.reclaimableBytes)} />
      </div>

      <ToolPanel
        title={copy.dropTitle}
        actions={
          totalScanned > 0 ? (
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                scanRunRef.current++
                setScanning(false)
                setProgress({ done: 0, total: 0 })
                setTotalScanned(0)
                setGroups([])
                setKeepMap({})
                setFilter('')
                setReadErrors(0)
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          ) : undefined
        }
      >
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            if (e.dataTransfer.files.length > 0) void scanFiles(e.dataTransfer.files)
          }}
          className="flex flex-col items-center justify-center gap-3 rounded-[var(--pt-radius-input)] border border-dashed p-6 text-center transition-colors"
          style={{
            borderColor: dragging ? 'var(--pt-accent)' : 'var(--pt-border-strong)',
            background: dragging ? 'var(--pt-accent-soft)' : 'var(--pt-surface-alt)',
          }}
        >
          <FileSearch className="h-7 w-7 text-[var(--pt-accent)]" />
          <p className="max-w-xl text-xs text-[var(--pt-ink-soft)]">{copy.dropHint}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <ToolButton variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.selectFiles}
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => folderInputRef.current?.click()}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {copy.selectFolder}
            </ToolButton>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-success)]" />
            {copy.privacyNote}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void scanFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void scanFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {scanning && (
          <div className="mt-3 flex items-center justify-between rounded-[var(--pt-radius-input)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
            <span className="font-medium text-[var(--pt-ink)]">{copy.scanning}</span>
            <span className="pt-mono text-[var(--pt-accent)]">
              {progress.done} / {progress.total}
            </span>
          </div>
        )}

        {!scanning && readErrors > 0 && (
          <div className="mt-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            {copy.readErrorNote(readErrors)}
          </div>
        )}
      </ToolPanel>

      {groups.length > 0 && (
        <ToolPanel title={copy.controlsTitle}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--pt-ink-muted)]">
                {copy.keepRuleLabel}
              </span>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => applyKeepRule(groups, 'shortest-path')}
              >
                {copy.ruleShortest}
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => applyKeepRule(groups, 'newest')}
              >
                {copy.ruleNewest}
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => applyKeepRule(groups, 'oldest')}
              >
                {copy.ruleOldest}
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => applyKeepRule(groups, 'first')}
              >
                {copy.ruleFirst}
              </ToolButton>
            </div>
            <div className="sm:w-72">
              <ToolInput
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={copy.filterPlaceholder}
              />
            </div>
          </div>
        </ToolPanel>
      )}

      <ToolPanel title={copy.groupsTitle}>
        {totalScanned === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">{copy.noFiles}</div>
        ) : groups.length === 0 && !scanning ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-xs text-[var(--pt-success)]">
            <CheckCircle2 className="h-6 w-6" />
            <span>{copy.noDupes}</span>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredGroups.map((group) => {
              const keepId = keepMap[group.hash] ?? group.files[0].id
              const wasted = group.size * (group.files.length - 1)
              return (
                <div
                  key={group.hash}
                  className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolBadge tone="accent">×{group.files.length}</ToolBadge>
                      <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                        {formatBytes(group.size)}
                      </span>
                      <span className="text-xs text-[var(--pt-ink-muted)]">
                        (-{formatBytes(wasted)})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        SHA-256: {group.hash.slice(0, 16)}…
                      </span>
                      <CopyButton value={group.hash} size="sm" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {group.files.map((file) => {
                      const isKeep = file.id === keepId
                      return (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => setKeepMap((prev) => ({ ...prev, [group.hash]: file.id }))}
                          title={copy.toggleKeep}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs transition-colors"
                          style={{
                            borderColor: isKeep ? 'var(--pt-success)' : 'var(--pt-border-subtle)',
                            background: isKeep ? 'var(--pt-surface-elevated)' : 'transparent',
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-[var(--pt-ink)]">
                              {file.path}
                            </div>
                            <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                              {new Date(file.lastModified).toLocaleString()}
                            </div>
                          </div>
                          <ToolBadge tone={isKeep ? 'success' : 'accent'}>
                            {isKeep ? copy.keepBadge : copy.removeBadge}
                          </ToolBadge>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ToolPanel>

      {duplicatePaths.length > 0 && (
        <ToolPanel
          title={copy.exportTitle}
          actions={
            <div className="flex flex-wrap gap-2">
              <ToolButton variant="secondary" size="sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" />
                {copy.downloadCsv}
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={exportJson}>
                <Copy className="h-3.5 w-3.5" />
                {copy.downloadJson}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--pt-ink-muted)]">
              {copy.shellPreviewLabel}
            </div>
            <CodeOutput value={shellScript} className="max-h-[220px]" />
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
