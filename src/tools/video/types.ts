export type VideoEngineMode = 'auto' | 'webcodecs' | 'ffmpeg'
export type ResolvedVideoEngine = 'webcodecs' | 'ffmpeg' | 'native'

export type VideoContainerFormat = 'mp4' | 'webm' | 'mov' | 'mkv'
export type AudioOutputFormat = 'wav' | 'mp3' | 'm4a' | 'ogg'
export type VideoQualityPreset = 'very-low' | 'low' | 'medium' | 'high' | 'very-high'
export type VideoRotation = 0 | 90 | 180 | 270
export type FrameImageFormat = 'image/png' | 'image/jpeg' | 'image/webp'

export interface LoadedVideo {
  file: File
  name: string
  size: number
  type: string
  url: string
  width: number
  height: number
  duration: number
  /** Whether the browser <video> element can natively decode & preview this file. */
  browserPlayable: boolean
}

export interface VideoCropRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Unified declarative specification shared by both the WebCodecs (`mediabunny`)
 * driver and the lazy-loaded FFmpeg.wasm fallback driver.
 */
export interface VideoJobSpec {
  /** Target video container format (ignored when `audioOnly` is true). */
  format?: VideoContainerFormat
  /** When true, strip video and extract only audio in `audioFormat`. */
  audioOnly?: boolean
  /** Target audio format when `audioOnly` is true. */
  audioFormat?: AudioOutputFormat
  /** Qualitative quality preset mapped consistently across engines. */
  quality?: VideoQualityPreset
  /** Optional explicit video bitrate in bits per second (overrides `quality` for video). */
  videoBitrate?: number
  /** Optional explicit audio bitrate in bits per second (e.g. 128_000, 192_000). */
  audioBitrate?: number
  /** Optional target video frame rate (Hz). */
  frameRate?: number
  /** Optional trim start/end in seconds. */
  trim?: {
    start?: number
    end?: number
  }
  /** Optional crop region in source pixels (applied after rotation & flip). */
  crop?: VideoCropRect
  /** Optional output width in pixels. */
  width?: number
  /** Optional output height in pixels. */
  height?: number
  /** Aspect-ratio fitting behavior when both width and height are provided. */
  fit?: 'contain' | 'cover' | 'fill'
  /** Clockwise rotation in degrees. */
  rotate?: VideoRotation
  /** Horizontal mirror flip. */
  flipH?: boolean
  /** Vertical mirror flip. */
  flipV?: boolean
  /** Playback speed multiplier (e.g. 0.5, 1, 2). Values != 1 route to FFmpeg for synced audio. */
  speed?: number
  /** Strip audio track completely. */
  mute?: boolean
  /** Prefer fast lossless stream copy when compatible (e.g. trimming or container remux). */
  fastCopy?: boolean
  /** Force re-encoding even if source packets could be copied directly. */
  forceTranscode?: boolean
  /** Suggested base suffix for output filename (e.g. '-compressed', '-trimmed'). */
  filenameSuffix?: string
}

export interface VideoProgressEvent {
  /** Normalized progress in [0, 1]. */
  progress: number
  /** Current stage of execution. */
  stage: 'preparing' | 'loading-ffmpeg' | 'processing' | 'finalizing'
  /** Active engine running this job. */
  engine: ResolvedVideoEngine
  /** Optional human-readable detail (e.g. frame counter or fallback notice). */
  detail?: string
}

export interface VideoJobResult {
  blob: Blob
  url: string
  filename: string
  mimeType: string
  size: number
  engine: ResolvedVideoEngine
  elapsedMs: number
  fallbackReason?: string
}

export interface VideoTrackProbe {
  id: number
  codec: string | null
  codecDetail: string | null
  width: number
  height: number
  codedWidth: number
  codedHeight: number
  rotation: number
  fps: number | null
  isConstantFps: boolean | null
  bitrate: number | null
  hdr: boolean
  colorSpace: string | null
  canDecode: boolean
}

export interface AudioTrackProbe {
  id: number
  codec: string | null
  codecDetail: string | null
  channels: number
  sampleRate: number
  bitrate: number | null
  language: string | null
  canDecode: boolean
}

export interface VideoProbeInfo {
  container: string
  mimeType: string
  duration: number
  size: number
  overallBitrate: number | null
  videoTracks: VideoTrackProbe[]
  audioTracks: AudioTrackProbe[]
  tags: Record<string, string>
  probedBy: ResolvedVideoEngine
}

export interface ExtractedFrame {
  index: number
  timestamp: number
  width: number
  height: number
  blob: Blob
  url: string
  filename: string
}

export const VIDEO_FORMAT_META: Record<
  VideoContainerFormat,
  { label: string; ext: string; mime: string }
> = {
  mp4: { label: 'MP4 (H.264 / AAC)', ext: 'mp4', mime: 'video/mp4' },
  webm: { label: 'WebM (VP9 / Opus)', ext: 'webm', mime: 'video/webm' },
  mov: { label: 'MOV (QuickTime)', ext: 'mov', mime: 'video/quicktime' },
  mkv: { label: 'MKV (Matroska)', ext: 'mkv', mime: 'video/x-matroska' },
}

export const AUDIO_FORMAT_META: Record<
  AudioOutputFormat,
  { label: string; ext: string; mime: string }
> = {
  wav: { label: 'WAV (Lossless PCM)', ext: 'wav', mime: 'audio/wav' },
  mp3: { label: 'MP3 (Universal)', ext: 'mp3', mime: 'audio/mpeg' },
  m4a: { label: 'M4A (AAC)', ext: 'm4a', mime: 'audio/mp4' },
  ogg: { label: 'OGG (Opus)', ext: 'ogg', mime: 'audio/ogg' },
}

export const FRAME_FORMAT_META: Record<
  FrameImageFormat,
  { label: string; ext: string }
> = {
  'image/png': { label: 'PNG', ext: 'png' },
  'image/jpeg': { label: 'JPEG', ext: 'jpg' },
  'image/webp': { label: 'WebP', ext: 'webp' },
}
