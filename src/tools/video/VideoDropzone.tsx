import { Film, Sparkles, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import type { LoadedVideo } from './types'
import { createSampleVideoFile, formatBytes, formatDuration } from './videoUtils'

const VIDEO_DROPZONE_COPY: Record<
  LocaleId,
  {
    defaultTitle: string
    defaultSubtitle: string
    chooseVideo: string
    replace: string
    clear: string
    generating: string
    loadSample: string
    compatNotice: string
    invalidFileError: string
  }
> = {
  en: {
    defaultTitle: 'Drop a video file here or click to browse',
    defaultSubtitle:
      'MP4, WebM, MOV, MKV, AVI, FLV — 100% local in your browser (zero uploads)',
    chooseVideo: 'Choose Video',
    replace: 'Replace',
    clear: 'Clear',
    generating: 'Synthesizing…',
    loadSample: 'Load Sample Video',
    compatNotice: 'Non-native container — FFmpeg compat engine ready',
    invalidFileError:
      'Unsupported file type. Please drop a video file (MP4, WebM, MOV, MKV, AVI, FLV).',
  },
  'zh-CN': {
    defaultTitle: '将视频文件拖放到此处，或点击选择',
    defaultSubtitle:
      '支持 MP4、WebM、MOV、MKV、AVI、FLV —— 100% 在浏览器本地处理，零上传',
    chooseVideo: '选择视频',
    replace: '更换视频',
    clear: '清空',
    generating: '生成示例中…',
    loadSample: '加载示例视频',
    compatNotice: '非原生容器 —— 将自动使用 FFmpeg 兼容引擎',
    invalidFileError:
      '不支持的文件类型，请拖入或选择视频文件（MP4、WebM、MOV、MKV、AVI、FLV）。',
  },
  ja: {
    defaultTitle: '動画ファイルをここにドロップ、またはクリックして選択',
    defaultSubtitle:
      'MP4・WebM・MOV・MKV・AVI・FLV 対応 — 100% ブラウザ内ローカル処理（アップロード不要）',
    chooseVideo: '動画を選択',
    replace: '差し替え',
    clear: 'クリア',
    generating: 'サンプル生成中…',
    loadSample: 'サンプル動画を読み込む',
    compatNotice: '非ネイティブ形式 — FFmpeg 互換エンジンで処理可能',
    invalidFileError:
      '非対応のファイル形式です。動画ファイル（MP4・WebM・MOV・MKV・AVI・FLV）を選択してください。',
  },
}

const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts|mts|m2ts)$/i

export function VideoDropzone({
  onFile,
  accept = 'video/*,.mkv,.mov,.avi,.flv,.webm,.mp4',
  title,
  subtitle,
  compact = false,
  currentVideo,
  onClear,
}: {
  onFile: (file: File) => void
  accept?: string
  title?: string
  subtitle?: string
  compact?: boolean
  currentVideo?: LoadedVideo | null
  onClear?: () => void
}) {
  const copy = useLocalizedCopy(VIDEO_DROPZONE_COPY)
  const resolvedTitle = title ?? copy.defaultTitle
  const resolvedSubtitle = subtitle ?? copy.defaultSubtitle
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const onFileRef = useRef(onFile)
  onFileRef.current = onFile

  const relayScope = useToolRelayScope()
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const match = files.find(
        (f) => f.type.startsWith('video/') || VIDEO_EXT_RE.test(f.name),
      )
      if (match) {
        setErrorMessage(null)
        onFileRef.current(match)
      }
    },
    { disabled: !relayEnabled },
  )

  const handleFileList = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const match = Array.from(list).find(
      (f) => f.type.startsWith('video/') || VIDEO_EXT_RE.test(f.name),
    )
    if (match) {
      setErrorMessage(null)
      onFile(match)
    } else {
      setErrorMessage(copy.invalidFileError)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    handleFileList(e.dataTransfer.files)
  }

  const handleLoadSample = async () => {
    setLoadingSample(true)
    setErrorMessage(null)
    try {
      const sample = await createSampleVideoFile()
      onFile(sample)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingSample(false)
    }
  }

  if (compact && currentVideo) {
    return (
      <div
        data-pt-dropzone="video"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'space-y-2 border px-3.5 py-2.5 transition-colors',
          dragging
            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
            : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]',
        )}
        style={{ borderRadius: 'var(--pt-radius-input)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="pt-icon-box flex h-10 w-10 shrink-0 items-center justify-center">
              <Film className="h-5 w-5 text-[var(--pt-accent)]" />
            </div>
            <div className="min-w-0">
              <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                {currentVideo.name}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                {currentVideo.width > 0 && (
                  <span>
                    {currentVideo.width} × {currentVideo.height}
                  </span>
                )}
                {currentVideo.duration > 0 && (
                  <span>· {formatDuration(currentVideo.duration)}</span>
                )}
                <span>· {formatBytes(currentVideo.size)}</span>
                {!currentVideo.browserPlayable && (
                  <span className="text-[var(--pt-warning)]">· {copy.compatNotice}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.replace}</span>
            </ToolButton>
            {onClear && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setErrorMessage(null)
                  onClear()
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            )}
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="pt-mono text-xs text-[var(--pt-danger)]">
            {errorMessage}
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            handleFileList(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
    )
  }

  return (
    <div
      data-pt-dropzone="video"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center justify-center gap-3 border-2 border-dashed px-6 py-10 text-center transition-colors',
        dragging
          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
          : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-accent)]',
      )}
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="pt-icon-box flex h-12 w-12 items-center justify-center">
        <Film className="h-6 w-6 text-[var(--pt-accent)]" />
      </div>
      <div className="space-y-1">
        <div className="pt-display text-base font-bold text-[var(--pt-ink)]">
          {resolvedTitle}
        </div>
        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
          {resolvedSubtitle}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
        <ToolButton
          variant="primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{copy.chooseVideo}</span>
        </ToolButton>

        <ToolButton
          variant="secondary"
          size="sm"
          onClick={handleLoadSample}
          disabled={loadingSample}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{loadingSample ? copy.generating : copy.loadSample}</span>
        </ToolButton>
      </div>

      {errorMessage && (
        <div role="alert" className="pt-mono text-xs text-[var(--pt-danger)]">
          {errorMessage}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
