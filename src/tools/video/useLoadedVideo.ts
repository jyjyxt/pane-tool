import { useCallback, useEffect, useRef, useState } from 'react'
import type { LoadedVideo } from './types'
import { loadVideoFromFile, revokeLoadedVideo } from './videoUtils'

/**
 * Manages loading a user-selected File into a LoadedVideo descriptor,
 * automatically revoking previous ObjectURLs on replacement or unmount.
 */
export function useLoadedVideo(onLoaded?: (video: LoadedVideo) => void) {
  const [video, setVideo] = useState<LoadedVideo | null>(null)
  const [loading, setLoading] = useState(false)
  const currentRef = useRef<LoadedVideo | null>(null)
  const onLoadedRef = useRef(onLoaded)
  onLoadedRef.current = onLoaded

  const handleFile = useCallback(async (file: File) => {
    setLoading(true)
    try {
      const next = await loadVideoFromFile(file)
      revokeLoadedVideo(currentRef.current)
      currentRef.current = next
      setVideo(next)
      onLoadedRef.current?.(next)
    } finally {
      setLoading(false)
    }
  }, [])

  const clear = useCallback(() => {
    revokeLoadedVideo(currentRef.current)
    currentRef.current = null
    setVideo(null)
  }, [])

  useEffect(() => {
    return () => {
      revokeLoadedVideo(currentRef.current)
    }
  }, [])

  return { video, loading, handleFile, clear }
}
