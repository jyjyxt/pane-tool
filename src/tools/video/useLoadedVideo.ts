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
  const loadIdRef = useRef(0)
  const mountedRef = useRef(true)

  const handleFile = useCallback(async (file: File) => {
    const myId = ++loadIdRef.current
    setLoading(true)
    try {
      const next = await loadVideoFromFile(file)
      if (loadIdRef.current !== myId || !mountedRef.current) {
        revokeLoadedVideo(next)
        return
      }
      revokeLoadedVideo(currentRef.current)
      currentRef.current = next
      setVideo(next)
      onLoadedRef.current?.(next)
    } finally {
      if (loadIdRef.current === myId && mountedRef.current) {
        setLoading(false)
      }
    }
  }, [])

  const clear = useCallback(() => {
    loadIdRef.current += 1
    setLoading(false)
    revokeLoadedVideo(currentRef.current)
    currentRef.current = null
    setVideo(null)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      loadIdRef.current += 1
      revokeLoadedVideo(currentRef.current)
      currentRef.current = null
    }
  }, [])

  return { video, loading, handleFile, clear }
}
