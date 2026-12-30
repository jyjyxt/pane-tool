import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import type { ChangeEvent, DragEvent } from 'react'

const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm|aiff?|caf|wma|mp4|mov)$/i

function isAudioLikeFile(file: File): boolean {
  return (
    file.type.startsWith('audio/') ||
    file.type.startsWith('video/') ||
    AUDIO_EXT_RE.test(file.name)
  )
}

interface AudioStageInputCopy {
  uploadAudio: string
  dropOverlay: string
  dropHint: string
  invalidFile: string
}

const AUDIO_STAGE_COPY: Record<LocaleId, AudioStageInputCopy> = {
  en: {
    uploadAudio: 'Upload Audio',
    dropOverlay: 'Drop audio file to load',
    dropHint: 'Drop an audio file (MP3, WAV, M4A, OGG, FLAC…) or click to browse',
    invalidFile: 'Please select an audio file (MP3, WAV, M4A, OGG, FLAC, WebM…).',
  },
  'zh-CN': {
    uploadAudio: '上传音频',
    dropOverlay: '松开即可载入音频',
    dropHint: '拖入音频文件（MP3、WAV、M4A、OGG、FLAC 等），或点击选择',
    invalidFile: '请选择音频文件（支持 MP3、WAV、M4A、OGG、FLAC 等）。',
  },
  ja: {
    uploadAudio: '音声をアップロード',
    dropOverlay: 'ドロップして音声を読み込み',
    dropHint: '音声ファイル（MP3 / WAV / M4A / OGG / FLAC など）をドロップまたは選択',
    invalidFile: '音声ファイル（MP3 / WAV / M4A / OGG / FLAC など）を選択してください。',
  },
}

export function useAudioStageInput({
  onFiles,
  hasAudio,
  multiple = false,
}: {
  onFiles: (files: File[]) => void | Promise<void>
  hasAudio: boolean
  multiple?: boolean
}) {
  const stageCopy = useLocalizedCopy(AUDIO_STAGE_COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const onFilesRef = useRef(onFiles)
  onFilesRef.current = onFiles

  const relayScope = useToolRelayScope()
  const relayEnabled = !hasAudio && (relayScope ? relayScope.isPrimaryStage : true)

  const [draggingFile, setDraggingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const acceptFiles = useCallback(
    (raw: readonly File[]) => {
      const matched = raw.filter(isAudioLikeFile)
      if (matched.length === 0) {
        setFileError(stageCopy.invalidFile)
        return
      }
      setFileError(null)
      void onFilesRef.current(multiple ? matched : [matched[0]])
    },
    [multiple, stageCopy.invalidFile],
  )

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const matched = files.filter(isAudioLikeFile)
      if (matched.length > 0) {
        setFileError(null)
        void onFilesRef.current(multiple ? matched : [matched[0]])
      }
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (hasAudio) setFileError(null)
  }, [hasAudio])

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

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
    fileError,
    openFilePicker,
    rootDragProps,
    onInputChange,
  }
}
