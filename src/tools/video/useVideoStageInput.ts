import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import { createSampleVideoFile } from './videoUtils'
import type { ChangeEvent, DragEvent } from 'react'

const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts|mts|m2ts)$/i

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name)
}

interface VideoStageInputCopy {
  uploadVideo: string
  loadSample: string
  generating: string
  dropOverlay: string
  dropHint: string
  invalidFile: string
}

const VIDEO_STAGE_COPY: Record<LocaleId, VideoStageInputCopy> = {
  en: {
    uploadVideo: 'Upload Video',
    loadSample: 'Load Sample',
    generating: 'Generating…',
    dropOverlay: 'Drop video to load',
    dropHint: 'Drop a video file or click to browse',
    invalidFile: 'Please select a video file (MP4, WebM, MOV, MKV, AVI…).',
  },
  'zh-CN': {
    uploadVideo: '上传视频',
    loadSample: '加载示例',
    generating: '正在生成…',
    dropOverlay: '松开即可载入视频',
    dropHint: '拖入视频文件，或点击选择',
    invalidFile: '请选择视频文件（支持 MP4、WebM、MOV、MKV、AVI 等）。',
  },
  ja: {
    uploadVideo: '動画をアップロード',
    loadSample: 'サンプル読込',
    generating: '生成中…',
    dropOverlay: 'ドロップして動画を読み込み',
    dropHint: '動画をドロップまたはクリックして選択',
    invalidFile: '動画ファイル（MP4 / WebM / MOV / MKV など）を選択してください。',
  },
}

export function useVideoStageInput({
  onFile,
  hasVideo,
}: {
  onFile: (file: File) => void | Promise<void>
  hasVideo: boolean
}) {
  const stageCopy = useLocalizedCopy(VIDEO_STAGE_COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)
  const onFileRef = useRef(onFile)
  onFileRef.current = onFile

  const relayScope = useToolRelayScope()
  const relayEnabled = !hasVideo && (relayScope ? relayScope.isPrimaryStage : true)

  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const acceptFiles = useCallback(
    (raw: readonly File[]) => {
      const match = raw.find(isVideoFile)
      if (!match) {
        setFileError(stageCopy.invalidFile)
        return
      }
      setFileError(null)
      void onFileRef.current(match)
    },
    [stageCopy.invalidFile],
  )

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const match = files.find(isVideoFile)
      if (match) {
        setFileError(null)
        void onFileRef.current(match)
      }
    },
    { disabled: !relayEnabled },
  )

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const loadSample = useCallback(async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setFileError(null)
    try {
      const sample = await createSampleVideoFile()
      if (!mountedRef.current) return
      await onFileRef.current(sample)
    } catch (err) {
      if (mountedRef.current) {
        setFileError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
  }, [loadingSample])

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setDraggingFile(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDraggingFile(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setDraggingFile(false)
      if (e.dataTransfer.files.length > 0) {
        acceptFiles(Array.from(e.dataTransfer.files))
      }
    },
  }

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      acceptFiles(Array.from(e.target.files))
    }
    e.target.value = ''
  }

  return {
    stageCopy,
    fileInputRef,
    draggingFile,
    loadingSample,
    fileError,
    openFilePicker,
    loadSample,
    rootDragProps,
    onInputChange,
  }
}
