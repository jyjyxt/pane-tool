import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import { resolveCurrentRelayTargetId } from './imageRelay'
import { createSampleImageFile } from './imageUtils'
import type { ChangeEvent, DragEvent } from 'react'

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name)
}

interface StageInputCopy {
  uploadImage: string
  loadSample: string
  generating: string
  dropOverlay: string
  dropOrPasteHint: string
}

const STAGE_INPUT_COPY: Record<LocaleId, StageInputCopy> = {
  en: {
    uploadImage: 'Upload Image',
    loadSample: 'Load Sample',
    generating: 'Generating…',
    dropOverlay: 'Drop image to load',
    dropOrPasteHint: 'Drop, click, or paste (⌘V / Ctrl+V)',
  },
  'zh-CN': {
    uploadImage: '上传图片',
    loadSample: '加载示例',
    generating: '生成中…',
    dropOverlay: '松开即可载入图片',
    dropOrPasteHint: '拖放、点击选择或直接粘贴 (⌘V / Ctrl+V)',
  },
  ja: {
    uploadImage: '画像をアップロード',
    loadSample: 'サンプル読込',
    generating: '生成中…',
    dropOverlay: 'ドロップして画像を読み込み',
    dropOrPasteHint: 'ドロップ・クリック・貼り付け (⌘V / Ctrl+V)',
  },
}

/**
 * Shared input plumbing for centered dual-state image landing stages:
 * full-stage drag-and-drop, file input, clipboard paste, sample generator,
 * and Omni File Relay consumption when no image is loaded yet.
 */
export function useImageStageInput({
  onFiles,
  hasImage,
  sampleVariant = 'scene',
  sampleUrl,
  enablePasteWhenLoaded = false,
}: {
  onFiles: (files: File[]) => void | Promise<void>
  hasImage: boolean
  sampleVariant?: 'scene' | 'emblem'
  sampleUrl?: string
  enablePasteWhenLoaded?: boolean
}) {
  const stageCopy = useLocalizedCopy(STAGE_INPUT_COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)
  const onFilesRef = useRef(onFiles)
  onFilesRef.current = onFiles

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = !hasImage && (relayScope ? relayScope.isPrimaryStage : true)

  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const acceptFiles = useCallback(
    (raw: readonly File[]) => {
      const match = raw.find(isImageFile)
      if (!match) return
      clearRecentFileRelayMeta(relayTargetId)
      void onFilesRef.current([match])
    },
    [relayTargetId],
  )

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const match = files.find(isImageFile)
      if (match) void onFilesRef.current([match])
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (hasImage && !enablePasteWhenLoaded) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            acceptFiles([file])
            return
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [hasImage, enablePasteWhenLoaded, acceptFiles])

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const loadSample = useCallback(async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      clearRecentFileRelayMeta(relayTargetId)
      const sample = await createSampleImageFile(sampleVariant, sampleUrl)
      if (!mountedRef.current) return
      await onFilesRef.current([sample])
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
  }, [loadingSample, relayTargetId, sampleUrl, sampleVariant])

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
    openFilePicker,
    loadSample,
    rootDragProps,
    onInputChange,
  }
}
