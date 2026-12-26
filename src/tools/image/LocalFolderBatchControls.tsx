import {
  CheckCircle2,
  FolderOpen,
  FolderSync,
  Radio,
  Square,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolBadge, ToolButton } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  DEFAULT_OUTPUT_SUBDIR,
  deduplicateFilename,
  getOrCreateSubdirectory,
  isFileSystemAccessSupported,
  pickLocalDirectory,
  scanDirectoryImages,
  writeBlobToDirectory,
  type FsDirectoryHandle,
} from './localFolderFs'

const FOLDER_CTRL_COPY: Record<
  LocaleId,
  {
    saveToFolder: (n: number) => string
    saving: (cur: number, total: number) => string
    savedNotice: (count: number, dirName: string, subdir: string) => string
    watchFolder: string
    stopWatch: string
    watchingBadge: string
    watchingStatus: (dirName: string, subdir: string, processed: number) => string
    watchingIdleHint: string
    recentOutput: (name: string) => string
    permissionError: string
    unsupportedHint: string
    processExistingLabel: string
  }
> = {
  en: {
    saveToFolder: (n) => `Save to Folder (${n})`,
    saving: (cur, tot) => `Writing ${cur} / ${tot}…`,
    savedNotice: (count, dirName, subdir) =>
      `Saved ${count} file(s) directly to ${dirName}/${subdir}/`,
    watchFolder: 'Watch Folder',
    stopWatch: 'Stop Watching',
    watchingBadge: 'WATCHING',
    watchingStatus: (dirName, subdir, processed) =>
      `Watching "${dirName}" → writing to ${subdir}/ · ${processed} processed`,
    watchingIdleHint:
      'Drop new images into this local folder — they will be processed automatically every 2s.',
    recentOutput: (name) => `Latest: ${name}`,
    permissionError: 'Folder write permission was denied or failed.',
    unsupportedHint:
      'Local folder direct-write works in Chrome / Edge. Other browsers use ZIP export.',
    processExistingLabel: 'Also process existing files',
  },
  'zh-CN': {
    saveToFolder: (n) => `直接保存到文件夹（${n}）`,
    saving: (cur, tot) => `正在写入 ${cur} / ${tot}…`,
    savedNotice: (count, dirName, subdir) =>
      `已直接保存 ${count} 个文件到「${dirName}/${subdir}/」（无需解压）`,
    watchFolder: '监听文件夹',
    stopWatch: '停止监听',
    watchingBadge: '监听中',
    watchingStatus: (dirName, subdir, processed) =>
      `正在监听「${dirName}」→ 自动输出至 ${subdir}/ · 已处理 ${processed} 个`,
    watchingIdleHint:
      '保持页面打开，往该文件夹拖入新图片后，每 2 秒自动按当前参数处理并落盘。',
    recentOutput: (name) => `最近输出：${name}`,
    permissionError: '文件夹写入权限未授予或写入失败。',
    unsupportedHint:
      '本地文件夹直接写入需 Chrome / Edge 浏览器，其他浏览器请使用 ZIP 导出。',
    processExistingLabel: '同时处理文件夹内现有图片',
  },
  ja: {
    saveToFolder: (n) => `フォルダへ直接保存（${n}）`,
    saving: (cur, tot) => `書き込み中 ${cur} / ${tot}…`,
    savedNotice: (count, dirName, subdir) =>
      `${count} 件を「${dirName}/${subdir}/」へ直接保存しました`,
    watchFolder: 'フォルダ監視',
    stopWatch: '監視を停止',
    watchingBadge: '監視中',
    watchingStatus: (dirName, subdir, processed) =>
      `「${dirName}」を監視中 → ${subdir}/ へ出力 · 処理済み ${processed} 件`,
    watchingIdleHint:
      'このページを開いたままフォルダに画像を追加すると、2秒ごとに自動処理されます。',
    recentOutput: (name) => `最新出力: ${name}`,
    permissionError: 'フォルダへの書き込み権限が拒否されたか失敗しました。',
    unsupportedHint:
      'ローカルフォルダ直接保存は Chrome / Edge に対応しています（他ブラウザは ZIP 書き出し）。',
    processExistingLabel: '既存ファイルも処理する',
  },
}

export interface LocalFolderBatchProps {
  itemCount: number
  /** Produce output { name, blob } for each queued item (0..itemCount-1) */
  processQueuedItem: (index: number) => Promise<{ name: string; blob: Blob } | null>
  /** Produce output { name, blob } directly from a raw File (used by Watch Folder mode) */
  processRawFile?: (file: File) => Promise<{ name: string; blob: Blob } | null>
  outputSubdir?: string
  disabled?: boolean
  includeHeic?: boolean
}

/**
 * Reusable buttons + status strip for File System Access API:
 * 1) Save queued batch directly to a chosen local directory's output subfolder
 * 2) Watch a local directory and auto-process newly dropped images
 */
export function useLocalFolderSupport(): boolean {
  const [supported, setSupported] = useState(false)
  useEffect(() => {
    setSupported(isFileSystemAccessSupported())
  }, [])
  return supported
}

export function LocalFolderActionButtons({
  itemCount,
  processQueuedItem,
  processRawFile,
  outputSubdir = DEFAULT_OUTPUT_SUBDIR,
  disabled = false,
  includeHeic = false,
}: LocalFolderBatchProps) {
  const supported = useLocalFolderSupport()
  const copy = useLocalizedCopy(FOLDER_CTRL_COPY)

  const [saveProgress, setSaveProgress] = useState<{ cur: number; total: number } | null>(
    null,
  )
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Watch folder state
  const [watchingDir, setWatchingDir] = useState<FsDirectoryHandle | null>(null)
  const [watchProcessedCount, setWatchProcessedCount] = useState(0)
  const [lastOutputName, setLastOutputName] = useState<string | null>(null)
  const [processExistingOnWatch, setProcessExistingOnWatch] = useState(true)

  const processRawFileRef = useRef(processRawFile)
  processRawFileRef.current = processRawFile
  const seenFingerprintsRef = useRef<Set<string>>(new Set())
  const pendingSettleRef = useRef<Map<string, string>>(new Map())
  const watchBusyRef = useRef(false)

  const handleSaveToFolder = useCallback(async () => {
    if (itemCount <= 0) return
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const rootDir = await pickLocalDirectory({
        mode: 'readwrite',
        id: 'panetool-export',
      })
      if (!rootDir) return

      const outDir = await getOrCreateSubdirectory(rootDir, outputSubdir)
      const usedNames = new Map<string, number>()
      let written = 0

      setSaveProgress({ cur: 0, total: itemCount })
      for (let i = 0; i < itemCount; i++) {
        setSaveProgress({ cur: i + 1, total: itemCount })
        const res = await processQueuedItem(i)
        if (!res) continue
        const uniqueName = deduplicateFilename(res.name, usedNames)
        await writeBlobToDirectory(outDir, uniqueName, res.blob)
        written++
      }

      setStatusMessage(copy.savedNotice(written, rootDir.name, outputSubdir))
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : copy.permissionError,
      )
    } finally {
      setSaveProgress(null)
    }
  }, [itemCount, outputSubdir, processQueuedItem, copy])

  const handleStartWatch = useCallback(async () => {
    if (!processRawFileRef.current) return
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const dir = await pickLocalDirectory({
        mode: 'readwrite',
        id: 'panetool-watch',
      })
      if (!dir) return

      // Ensure we can create output subdir upfront
      await getOrCreateSubdirectory(dir, outputSubdir)

      const initialFiles = await scanDirectoryImages(dir, { includeHeic })
      const seen = new Set<string>()
      if (!processExistingOnWatch) {
        for (const item of initialFiles) {
          seen.add(item.fingerprint)
        }
      }
      seenFingerprintsRef.current = seen
      pendingSettleRef.current = new Map()
      setWatchProcessedCount(0)
      setLastOutputName(null)
      setWatchingDir(dir)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : copy.permissionError,
      )
    }
  }, [outputSubdir, processExistingOnWatch, includeHeic, copy.permissionError])

  const handleStopWatch = useCallback(() => {
    setWatchingDir(null)
    pendingSettleRef.current.clear()
  }, [])

  // Polling loop with settle check so half-copied files are never read prematurely
  useEffect(() => {
    if (!watchingDir) return
    let cancelled = false
    let firstPass = true

    const pollOnce = async () => {
      if (cancelled || watchBusyRef.current || !processRawFileRef.current) return
      watchBusyRef.current = true
      try {
        const scanned = await scanDirectoryImages(watchingDir, { includeHeic })
        if (cancelled) return

        const readyFiles: File[] = []
        const activeNames = new Set<string>()

        for (const entry of scanned) {
          activeNames.add(entry.file.name)
          if (seenFingerprintsRef.current.has(entry.fingerprint)) {
            pendingSettleRef.current.delete(entry.file.name)
            continue
          }

          if (firstPass) {
            // Existing files on initial scan are already settled
            readyFiles.push(entry.file)
            seenFingerprintsRef.current.add(entry.fingerprint)
          } else {
            const prevFp = pendingSettleRef.current.get(entry.file.name)
            if (prevFp === entry.fingerprint) {
              // Unchanged across two consecutive polls -> file finished writing
              pendingSettleRef.current.delete(entry.file.name)
              seenFingerprintsRef.current.add(entry.fingerprint)
              readyFiles.push(entry.file)
            } else {
              pendingSettleRef.current.set(entry.file.name, entry.fingerprint)
            }
          }
        }

        // Prune removed files from settle map
        for (const name of pendingSettleRef.current.keys()) {
          if (!activeNames.has(name)) {
            pendingSettleRef.current.delete(name)
          }
        }

        firstPass = false

        if (readyFiles.length > 0) {
          const outDir = await getOrCreateSubdirectory(watchingDir, outputSubdir)
          const usedNames = new Map<string, number>()
          for (const file of readyFiles) {
            if (cancelled || !processRawFileRef.current) break
            try {
              const out = await processRawFileRef.current(file)
              if (!out) continue
              const finalName = deduplicateFilename(out.name, usedNames)
              await writeBlobToDirectory(outDir, finalName, out.blob)
              if (!cancelled) {
                setWatchProcessedCount((c) => c + 1)
                setLastOutputName(finalName)
              }
            } catch {
              // Keep watching even if one corrupt file fails
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : copy.permissionError,
          )
          setWatchingDir(null)
        }
      } finally {
        watchBusyRef.current = false
      }
    }

    void pollOnce()
    const interval = window.setInterval(() => {
      void pollOnce()
    }, 2000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [watchingDir, outputSubdir, includeHeic, copy.permissionError])

  if (!supported) return null

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {itemCount > 0 && (
          <ToolButton
            variant="secondary"
            size="sm"
            disabled={disabled || saveProgress !== null}
            onClick={() => void handleSaveToFolder()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>
              {saveProgress
                ? copy.saving(saveProgress.cur, saveProgress.total)
                : copy.saveToFolder(itemCount)}
            </span>
          </ToolButton>
        )}

        {processRawFile &&
          (watchingDir ? (
            <ToolButton
              variant="primary"
              size="sm"
              onClick={handleStopWatch}
            >
              <Square className="h-3 w-3 fill-current" />
              <span>{copy.stopWatch}</span>
            </ToolButton>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={disabled || saveProgress !== null}
                onClick={() => void handleStartWatch()}
              >
                <FolderSync className="h-3.5 w-3.5" />
                <span>{copy.watchFolder}</span>
              </ToolButton>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--pt-ink-muted)] select-none">
                <input
                  type="checkbox"
                  checked={processExistingOnWatch}
                  onChange={(e) => setProcessExistingOnWatch(e.target.checked)}
                  className="accent-[var(--pt-accent)]"
                />
                <span>{copy.processExistingLabel}</span>
              </label>
            </div>
          ))}
      </div>

      {watchingDir && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="accent">
                <Radio className="mr-1 inline h-3 w-3 animate-pulse" />
                {copy.watchingBadge}
              </ToolBadge>
              <span className="font-semibold text-[var(--pt-ink)]">
                {copy.watchingStatus(
                  watchingDir.name,
                  outputSubdir,
                  watchProcessedCount,
                )}
              </span>
            </div>
            <p className="text-xs text-[var(--pt-ink-muted)]">
              {lastOutputName
                ? copy.recentOutput(lastOutputName)
                : copy.watchingIdleHint}
            </p>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          className="flex items-center gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs text-[var(--pt-ink)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {errorMessage}
        </div>
      )}
    </div>
  )
}
