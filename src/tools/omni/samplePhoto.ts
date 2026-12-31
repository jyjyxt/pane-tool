export const SAMPLE_PHOTO_FILENAME = 'panetool-sample-photo.webp'

const SAMPLE_PHOTO_URL = '/demo/tools/upscaler-kingfisher.webp'

let cachedSampleFile: File | null = null
let inflightSamplePromise: Promise<File> | null = null

async function loadRealSamplePhoto(): Promise<File | null> {
  if (typeof fetch !== 'function') return null
  try {
    const res = await fetch(SAMPLE_PHOTO_URL)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.size) return null
    return new File([blob], SAMPLE_PHOTO_FILENAME, {
      type: blob.type || 'image/webp',
      lastModified: Date.now(),
    })
  } catch {
    return null
  }
}

/**
 * Loads a real bundled editorial photograph as a `File` so users can immediately
 * test Omni Desk's local image routing (compress, AI cutout, convert, resize,
 * EXIF strip, batch processor, AirPane) in one click.
 * Falls back to the shared procedural generator only if the static asset is unreachable offline.
 */
export async function createSamplePhotoFile(): Promise<File> {
  if (cachedSampleFile) return cachedSampleFile

  if (!inflightSamplePromise) {
    inflightSamplePromise = (async () => {
      const realPhoto = await loadRealSamplePhoto()
      if (realPhoto) {
        cachedSampleFile = realPhoto
        return realPhoto
      }
      const { createSampleImageFile } = await import('#/tools/image/imageUtils')
      const fallback = await createSampleImageFile('scene')
      return new File([fallback], SAMPLE_PHOTO_FILENAME, {
        type: fallback.type || 'image/png',
        lastModified: Date.now(),
      })
    })().finally(() => {
      inflightSamplePromise = null
    })
  }

  return inflightSamplePromise
}
