import {
  Circle,
  Download,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type RecordingState = 'idle' | 'recording' | 'paused'

interface RecordedClip {
  id: string
  url: string
  blob: Blob
  name: string
  mimeType: string
  size: number
  durationMs: number
  createdAt: string
}

interface MimeCandidate {
  id: string
  label: string
  mimeType: string
  ext: string
}

const MIME_CANDIDATES: MimeCandidate[] = [
  { id: 'webm-vp9', label: 'WebM (VP9 + Opus)', mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { id: 'webm-vp8', label: 'WebM (VP8 + Opus)', mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { id: 'mp4-avc', label: 'MP4 (H.264 + AAC)', mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
  { id: 'webm-default', label: 'WebM (Default)', mimeType: 'video/webm', ext: 'webm' },
  { id: 'mp4-default', label: 'MP4 (Default)', mimeType: 'video/mp4', ext: 'mp4' },
]

const FPS_OPTIONS = [15, 24, 30, 60] as const
const BITRATE_OPTIONS = [
  { value: 2_500_000, label: '2.5 Mbps (Light)' },
  { value: 5_000_000, label: '5 Mbps (Balanced)' },
  { value: 8_000_000, label: '8 Mbps (Crisp)' },
  { value: 14_000_000, label: '14 Mbps (High)' },
] as const

interface Copy {
  settingsBtn: string
  startRecording: string
  pause: string
  resume: string
  stop: string
  systemAudio: string
  micAudio: string
  fpsLabel: string
  bitrateLabel: string
  formatLabel: string
  autoFormat: string
  countdownLabel: string
  countdownNone: string
  countdown3s: string
  statusIdle: string
  statusRecording: string
  statusPaused: string
  statusCountdown: string
  audioBoth: string
  audioSys: string
  audioMic: string
  audioNone: string
  previewEmpty: string
  clipsTitle: string
  clipsEyebrow: string
  download: string
  remove: string
  clearAll: string
  unsupportedTitle: string
  unsupportedBody: string
  errCancelled: string
  errGeneric: string
  micFallbackNotice: string
  audioMixFallbackNotice: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    settingsBtn: 'Settings',
    startRecording: 'Start Recording',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop & Save',
    systemAudio: 'System Audio',
    micAudio: 'Microphone',
    fpsLabel: 'Frame Rate',
    bitrateLabel: 'Video Bitrate',
    formatLabel: 'Container / Codec',
    autoFormat: 'Auto (best supported)',
    countdownLabel: 'Start Delay',
    countdownNone: 'Immediate',
    countdown3s: '3s',
    statusIdle: 'Ready',
    statusRecording: 'Recording',
    statusPaused: 'Paused',
    statusCountdown: 'Starting in',
    audioBoth: 'System + Mic',
    audioSys: 'System Only',
    audioMic: 'Mic Only',
    audioNone: 'Muted',
    previewEmpty: 'Click "Start Recording" and pick a screen, window, or browser tab to capture.',
    clipsEyebrow: 'RECORDINGS',
    clipsTitle: 'Captured Clips',
    download: 'Download',
    remove: 'Delete',
    clearAll: 'Clear All',
    unsupportedTitle: 'Screen Recording Not Supported Here',
    unsupportedBody:
      'Your browser or context does not expose getDisplayMedia / MediaRecorder. Please open PaneTool in a desktop Chromium, Firefox, or Safari browser over HTTPS or localhost.',
    errCancelled: 'Screen selection was cancelled or permission was denied.',
    errGeneric: 'Could not start recording. Check browser screen/microphone permissions and try again.',
    micFallbackNotice: 'Microphone permission was declined — continuing with screen capture only.',
    audioMixFallbackNotice: 'Web Audio mixer could not start — continuing with system audio only.',
  },
  'zh-CN': {
    settingsBtn: '参数',
    startRecording: '开始录屏',
    pause: '暂停',
    resume: '继续录制',
    stop: '停止并保存',
    systemAudio: '系统/标签音',
    micAudio: '麦克风解说',
    fpsLabel: '帧率 (FPS)',
    bitrateLabel: '视频码率',
    formatLabel: '封装与编码',
    autoFormat: '自动选择最佳支持格式',
    countdownLabel: '开录倒计时',
    countdownNone: '立即开始',
    countdown3s: '3 秒',
    statusIdle: '就绪',
    statusRecording: '录制中',
    statusPaused: '已暂停',
    statusCountdown: '即将开始',
    audioBoth: '系统音 + 麦克风',
    audioSys: '仅系统/标签音',
    audioMic: '仅麦克风',
    audioNone: '无声',
    previewEmpty: '点击「开始录屏」，选择要录制的整个屏幕、应用窗口或浏览器标签页。',
    clipsEyebrow: '录制列表',
    clipsTitle: '已保存的录屏片段',
    download: '下载视频',
    remove: '删除',
    clearAll: '清空全部',
    unsupportedTitle: '当前环境不支持浏览器录屏',
    unsupportedBody:
      '当前浏览器或页面环境未提供 getDisplayMedia / MediaRecorder 接口。请在桌面端 Chrome、Edge、Firefox 或 Safari 的 HTTPS / localhost 页面中使用。',
    errCancelled: '已取消选择录制画面，或屏幕录制权限被拒绝。',
    errGeneric: '无法启动录制，请检查浏览器录屏或麦克风权限后重试。',
    micFallbackNotice: '麦克风权限未授权，已自动回退为仅录制屏幕画面。',
    audioMixFallbackNotice: '浏览器混音引擎未能启动，已自动回退为仅录制系统/标签页声音。',
  },
  ja: {
    settingsBtn: '設定',
    startRecording: '録画を開始',
    pause: '一時停止',
    resume: '再開',
    stop: '停止して保存',
    systemAudio: 'システム音声',
    micAudio: 'マイク音声',
    fpsLabel: 'フレームレート',
    bitrateLabel: '映像ビットレート',
    formatLabel: '形式 / コーデック',
    autoFormat: '自動（最適な形式）',
    countdownLabel: '開始ディレイ',
    countdownNone: 'すぐ開始',
    countdown3s: '3秒',
    statusIdle: '待機中',
    statusRecording: '録画中',
    statusPaused: '一時停止',
    statusCountdown: '開始まで',
    audioBoth: 'システム + マイク',
    audioSys: 'システムのみ',
    audioMic: 'マイクのみ',
    audioNone: '音声なし',
    previewEmpty: '「録画を開始」を押し、画面・ウィンドウ・ブラウザタブを選択してください。',
    clipsEyebrow: '録画リスト',
    clipsTitle: '保存されたクリップ',
    download: 'ダウンロード',
    remove: '削除',
    clearAll: 'すべて削除',
    unsupportedTitle: 'この環境では画面録画に対応していません',
    unsupportedBody:
      'getDisplayMedia / MediaRecorder API が利用できません。HTTPS または localhost 上のデスクトップ版 Chrome / Edge / Firefox / Safari でお試しください。',
    errCancelled: '画面の選択がキャンセルされたか、権限が拒否されました。',
    errGeneric: '録画を開始できませんでした。ブラウザの画面収録・マイク権限をご確認ください。',
    micFallbackNotice: 'マイク権限が拒否されたため、画面キャプチャのみで続行しました。',
    audioMixFallbackNotice: 'Web Audio ミキサーを起動できなかったため、システム音声のみで続行しました。',
  },
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function makeFilename(ext: string): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `panetool-screen-${stamp}.${ext}`
}

export function ScreenRecorderTool() {
  const copy = useLocalizedCopy(COPY)

  const [isSupported, setIsSupported] = useState(true)
  const [supportedFormats, setSupportedFormats] = useState<MimeCandidate[]>([])
  const [selectedFormat, setSelectedFormat] = useState<string>('auto')
  const [captureSystemAudio, setCaptureSystemAudio] = useState(true)
  const [captureMicAudio, setCaptureMicAudio] = useState(false)
  const [fps, setFps] = useState<number>(30)
  const [bitrate, setBitrate] = useState<number>(5_000_000)
  const [delaySeconds, setDelaySeconds] = useState<number>(0)

  const [recState, setRecState] = useState<RecordingState>('idle')
  const [isStarting, setIsStarting] = useState(false)
  const [countdown, setCountdown] = useState<number>(0)
  const [elapsedMs, setElapsedMs] = useState<number>(0)
  const [activeMime, setActiveMime] = useState<string>('—')
  const [errorMsg, setErrorMsg] = useState<string>('')
  const [noticeMsg, setNoticeMsg] = useState<string>('')
  const [clips, setClips] = useState<RecordedClip[]>([])

  const liveVideoRef = useRef<HTMLVideoElement | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const displayStreamRef = useRef<MediaStream | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const startedAtRef = useRef<number>(0)
  const accumulatedMsRef = useRef<number>(0)
  const timerRef = useRef<number | null>(null)
  const clipsRef = useRef<RecordedClip[]>([])
  const isStartingRef = useRef(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    clipsRef.current = clips
  }, [clips])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const ok =
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices &&
      typeof navigator.mediaDevices.getDisplayMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    setIsSupported(ok)
    if (ok) {
      const avail = MIME_CANDIDATES.filter((c) => {
        try {
          return MediaRecorder.isTypeSupported(c.mimeType)
        } catch {
          return false
        }
      })
      setSupportedFormats(avail)
    }
  }, [])

  const stopTracks = () => {
    displayStreamRef.current?.getTracks().forEach((t) => t.stop())
    displayStreamRef.current = null
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    micStreamRef.current = null
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop()
        } catch {
          // ignore
        }
      }
      stopTracks()
      for (const clip of clipsRef.current) {
        URL.revokeObjectURL(clip.url)
      }
    }
  }, [])

  const resolvedCandidate = useMemo(() => {
    if (selectedFormat === 'auto') {
      return supportedFormats[0] ?? null
    }
    return supportedFormats.find((f) => f.id === selectedFormat) ?? supportedFormats[0] ?? null
  }, [selectedFormat, supportedFormats])

  const audioSummary = useMemo(() => {
    if (captureSystemAudio && captureMicAudio) return copy.audioBoth
    if (captureSystemAudio) return copy.audioSys
    if (captureMicAudio) return copy.audioMic
    return copy.audioNone
  }, [captureSystemAudio, captureMicAudio, copy])

  const startCapture = async () => {
    if (!isSupported || recState !== 'idle' || countdown > 0 || isStartingRef.current) return
    isStartingRef.current = true
    setIsStarting(true)
    setErrorMsg('')
    setNoticeMsg('')

    // Create and resume AudioContext synchronously inside the click handler while
    // transient user activation is active, so mixing system + mic audio works in Safari/Chrome.
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (captureSystemAudio && captureMicAudio && AudioCtx) {
      try {
        const preCtx = new AudioCtx()
        audioCtxRef.current = preCtx
        if (preCtx.state === 'suspended') {
          void preCtx.resume().catch(() => {})
        }
      } catch {
        // Fallback handled when assembling audio tracks
      }
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: fps, max: fps },
        },
        audio: captureSystemAudio,
      })
      if (!isMountedRef.current) {
        displayStream.getTracks().forEach((t) => t.stop())
        stopTracks()
        return
      }
      displayStreamRef.current = displayStream

      let micStream: MediaStream | null = null
      if (captureMicAudio) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          })
          if (!isMountedRef.current) {
            micStream.getTracks().forEach((t) => t.stop())
            stopTracks()
            return
          }
          micStreamRef.current = micStream
        } catch {
          if (!isMountedRef.current) {
            stopTracks()
            return
          }
          setNoticeMsg(copy.micFallbackNotice)
        }
      }

      // Optional countdown after screen permission is granted
      if (delaySeconds > 0) {
        for (let i = delaySeconds; i > 0; i--) {
          if (!isMountedRef.current) {
            stopTracks()
            return
          }
          setCountdown(i)
          await new Promise((resolve) => window.setTimeout(resolve, 1000))
          if (!isMountedRef.current) {
            stopTracks()
            return
          }
          if (!displayStream.active) {
            setCountdown(0)
            stopTracks()
            return
          }
        }
        setCountdown(0)
      }

      if (!displayStream.active) {
        stopTracks()
        return
      }

      // Build final MediaStream, mixing system + mic audio via Web Audio API when both exist
      const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()]
      const sysAudioTracks = displayStream.getAudioTracks()
      const micAudioTracks = micStream?.getAudioTracks() ?? []

      if (sysAudioTracks.length > 0 && micAudioTracks.length > 0) {
        let mixedOk = false
        try {
          const ctx = audioCtxRef.current ?? (AudioCtx ? new AudioCtx() : null)
          if (ctx) {
            audioCtxRef.current = ctx
            if (ctx.state === 'suspended') {
              await Promise.race([
                ctx.resume(),
                new Promise<void>((resolve) => window.setTimeout(resolve, 500)),
              ])
            }
            if (!isMountedRef.current) {
              stopTracks()
              return
            }
            if (ctx.state === 'running') {
              const destination = ctx.createMediaStreamDestination()
              const sysSource = ctx.createMediaStreamSource(new MediaStream(sysAudioTracks))
              const micSource = ctx.createMediaStreamSource(new MediaStream(micAudioTracks))
              sysSource.connect(destination)
              micSource.connect(destination)
              tracks.push(...destination.stream.getAudioTracks())
              mixedOk = true
            }
          }
        } catch {
          // Fall through to fallback below
        }
        if (!mixedOk) {
          if (audioCtxRef.current) {
            void audioCtxRef.current.close().catch(() => {})
            audioCtxRef.current = null
          }
          tracks.push(...sysAudioTracks)
          setNoticeMsg(copy.audioMixFallbackNotice)
        }
      } else {
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {})
          audioCtxRef.current = null
        }
        if (sysAudioTracks.length > 0) {
          tracks.push(...sysAudioTracks)
        } else if (micAudioTracks.length > 0) {
          tracks.push(...micAudioTracks)
        }
      }

      if (!isMountedRef.current || !displayStream.active) {
        stopTracks()
        return
      }

      const combinedStream = new MediaStream(tracks)
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = displayStream
        void liveVideoRef.current.play().catch(() => {})
      }

      const options: MediaRecorderOptions = { videoBitsPerSecond: bitrate }
      if (resolvedCandidate) {
        options.mimeType = resolvedCandidate.mimeType
      }
      const recorder = new MediaRecorder(combinedStream, options)
      recorderRef.current = recorder
      chunksRef.current = []

      const mimeUsed = recorder.mimeType || resolvedCandidate?.mimeType || 'video/webm'
      const extUsed = mimeUsed.includes('mp4') ? 'mp4' : 'webm'
      setActiveMime(mimeUsed)

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data)
        }
      }

      recorder.onstop = () => {
        const totalMs =
          accumulatedMsRef.current +
          (startedAtRef.current > 0 ? Date.now() - startedAtRef.current : 0)
        const blob = new Blob(chunksRef.current, { type: mimeUsed })
        chunksRef.current = []
        stopTracks()
        recorderRef.current = null
        startedAtRef.current = 0
        accumulatedMsRef.current = 0
        if (!isMountedRef.current) return
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob)
          const clip: RecordedClip = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            url,
            blob,
            name: makeFilename(extUsed),
            mimeType: mimeUsed,
            size: blob.size,
            durationMs: totalMs,
            createdAt: new Date().toLocaleTimeString(),
          }
          setClips((prev) => [clip, ...prev])
        }
        setElapsedMs(0)
        setRecState('idle')
      }

      // Stop gracefully if user clicks browser's native "Stop sharing" button
      const videoTrack = displayStream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop()
          }
        })
      }

      accumulatedMsRef.current = 0
      startedAtRef.current = Date.now()
      setElapsedMs(0)
      recorder.start(1000)
      setRecState('recording')

      timerRef.current = window.setInterval(() => {
        if (startedAtRef.current > 0) {
          setElapsedMs(accumulatedMsRef.current + (Date.now() - startedAtRef.current))
        }
      }, 250)
    } catch (err) {
      stopTracks()
      if (isMountedRef.current) {
        setCountdown(0)
        setRecState('idle')
        const domErr = err as DOMException | undefined
        if (domErr?.name === 'NotAllowedError' || domErr?.name === 'AbortError') {
          setErrorMsg(copy.errCancelled)
        } else {
          setErrorMsg(copy.errGeneric)
        }
      }
    } finally {
      isStartingRef.current = false
      if (isMountedRef.current) {
        setIsStarting(false)
      }
    }
  }

  const handlePauseResume = () => {
    const rec = recorderRef.current
    if (!rec) return
    if (rec.state === 'recording') {
      rec.pause()
      accumulatedMsRef.current += Date.now() - startedAtRef.current
      startedAtRef.current = 0
      setElapsedMs(accumulatedMsRef.current)
      setRecState('paused')
    } else if (rec.state === 'paused') {
      rec.resume()
      startedAtRef.current = Date.now()
      setRecState('recording')
    }
  }

  const handleStop = () => {
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    }
  }

  const handleDownloadClip = (clip: RecordedClip) => {
    const a = document.createElement('a')
    a.href = clip.url
    a.download = clip.name
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const handleRemoveClip = (id: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((c) => c.id !== id)
    })
  }

  const handleClearClips = () => {
    for (const clip of clips) {
      URL.revokeObjectURL(clip.url)
    }
    setClips([])
  }

  const isBusy = recState !== 'idle' || countdown > 0 || isStarting
  const [settingsOpen, setSettingsOpen] = useState(false)
  const codecSummary =
    activeMime !== '—'
      ? activeMime.split(';')[0]
      : (resolvedCandidate?.label.split(' ')[0] ?? 'WebM')

  return (
    <div className="flex flex-1 flex-col gap-4">
      {!isSupported && (
        <ToolPanel title={copy.unsupportedTitle}>
          <p className="text-sm text-[var(--pt-ink-muted)]">{copy.unsupportedBody}</p>
        </ToolPanel>
      )}

      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {recState === 'recording' ? (
              <ToolBadge tone="danger">
                <Circle className="h-2.5 w-2.5 animate-pulse fill-current" />
                {copy.statusRecording}
              </ToolBadge>
            ) : recState === 'paused' ? (
              <ToolBadge tone="accent2">{copy.statusPaused}</ToolBadge>
            ) : countdown > 0 ? (
              <ToolBadge tone="accent">
                {copy.statusCountdown} {countdown}s
              </ToolBadge>
            ) : (
              <ToolBadge tone="neutral">{copy.statusIdle}</ToolBadge>
            )}

            <span className="pt-mono text-sm font-bold text-[var(--pt-ink)] tabular-nums">
              {formatDuration(elapsedMs)}
            </span>

            <span className="hidden pt-mono text-xs text-[var(--pt-ink-muted)] sm:inline">
              · {fps} FPS · {(bitrate / 1_000_000).toFixed(1).replace(/\.0$/, '')} Mbps · {codecSummary} · {audioSummary}
            </span>
          </div>

          <ToolButton
            variant={settingsOpen ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{copy.settingsBtn}</span>
          </ToolButton>
        </div>

        {/* Collapsible Settings Tray */}
        {settingsOpen && (
          <div className="mt-3 grid gap-3 border-b border-[var(--pt-border-subtle)] pb-4 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={copy.fpsLabel}>
              <div className="grid grid-cols-4 gap-1">
                {FPS_OPTIONS.map((v) => (
                  <ToolButton
                    key={v}
                    size="sm"
                    disabled={isBusy}
                    variant={fps === v ? 'primary' : 'secondary'}
                    onClick={() => setFps(v)}
                  >
                    {v}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={copy.bitrateLabel}>
              <div className="grid grid-cols-2 gap-1">
                {BITRATE_OPTIONS.map((b) => (
                  <ToolButton
                    key={b.value}
                    size="sm"
                    disabled={isBusy}
                    variant={bitrate === b.value ? 'primary' : 'secondary'}
                    onClick={() => setBitrate(b.value)}
                  >
                    {(b.value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={copy.countdownLabel}>
              <div className="grid grid-cols-2 gap-1">
                <ToolButton
                  size="sm"
                  disabled={isBusy}
                  variant={delaySeconds === 0 ? 'primary' : 'secondary'}
                  onClick={() => setDelaySeconds(0)}
                >
                  {copy.countdownNone}
                </ToolButton>
                <ToolButton
                  size="sm"
                  disabled={isBusy}
                  variant={delaySeconds === 3 ? 'primary' : 'secondary'}
                  onClick={() => setDelaySeconds(3)}
                >
                  {copy.countdown3s}
                </ToolButton>
              </div>
            </ToolField>

            <ToolField label={copy.formatLabel}>
              <ToolSelect
                size="sm"
                value={selectedFormat}
                disabled={isBusy}
                onChange={(e) => setSelectedFormat(e.target.value)}
              >
                <option value="auto">{copy.autoFormat}</option>
                {supportedFormats.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {fmt.label}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          </div>
        )}

        {/* Centered 16:9 Live Capture Monitor */}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 pt-4 lg:my-auto">
          <div
            className="relative flex aspect-video w-full max-w-[min(860px,calc((100svh-22rem)*1.777))] items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#0f131a]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <video
              ref={liveVideoRef}
              muted
              playsInline
              className={cn(
                'h-full w-full object-contain',
                recState === 'idle' ? 'hidden' : 'block',
              )}
            />
            {recState === 'idle' && (
              <div className="flex max-w-md flex-col items-center gap-3 px-6 text-center text-white/80">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[var(--pt-accent)]">
                  <Monitor className="h-6 w-6" />
                </div>
                <p className="text-xs leading-relaxed text-white/70">{copy.previewEmpty}</p>
              </div>
            )}
            {recState === 'recording' && (
              <div className="absolute top-3 left-3 flex items-center gap-2 rounded bg-red-600 px-2.5 py-1 pt-mono text-xs font-bold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                <span>REC {formatDuration(elapsedMs)}</span>
              </div>
            )}
            {countdown > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                <span className="pt-display text-7xl font-black text-white">{countdown}</span>
              </div>
            )}
          </div>

          {/* Primary Transport & Audio Switch Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {recState === 'idle' ? (
              <ToolButton
                variant="primary"
                className="px-5 py-2.5 text-sm font-bold"
                onClick={startCapture}
                disabled={!isSupported || isBusy}
              >
                <Circle className="h-3.5 w-3.5 fill-current" />
                <span>
                  {countdown > 0
                    ? `${copy.statusCountdown} ${countdown}s`
                    : copy.startRecording}
                </span>
              </ToolButton>
            ) : (
              <>
                <ToolButton variant="secondary" onClick={handlePauseResume}>
                  {recState === 'recording' ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>{copy.pause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>{copy.resume}</span>
                    </>
                  )}
                </ToolButton>
                <ToolButton variant="primary" onClick={handleStop}>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{copy.stop}</span>
                </ToolButton>
              </>
            )}

            <ToolButton
              size="sm"
              disabled={isBusy}
              variant={captureSystemAudio ? 'secondary' : 'ghost'}
              onClick={() => setCaptureSystemAudio((v) => !v)}
            >
              {captureSystemAudio ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{copy.systemAudio}</span>
            </ToolButton>

            <ToolButton
              size="sm"
              disabled={isBusy}
              variant={captureMicAudio ? 'secondary' : 'ghost'}
              onClick={() => setCaptureMicAudio((v) => !v)}
            >
              {captureMicAudio ? (
                <Mic className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              ) : (
                <MicOff className="h-3.5 w-3.5" />
              )}
              <span>{copy.micAudio}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
          {noticeMsg && (
            <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-muted)]">
              {noticeMsg}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Captured Clips Gallery (only shown once clips exist) */}
      {clips.length > 0 && (
        <ToolPanel
          eyebrow={copy.clipsEyebrow}
          title={`${copy.clipsTitle} (${clips.length})`}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={handleClearClips}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearAll}</span>
            </ToolButton>
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            {clips.map((clip) => (
              <div
                key={clip.id}
                className="flex flex-col gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
              >
                <video
                  src={clip.url}
                  controls
                  playsInline
                  className="aspect-video w-full border border-[var(--pt-border)] bg-black object-contain"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="pt-mono truncate text-xs font-semibold text-[var(--pt-ink)]">
                      {clip.name}
                    </div>
                    <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {formatDuration(clip.durationMs)} · {formatBytes(clip.size)} · {clip.createdAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => handleDownloadClip(clip)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.download}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveClip(clip.id)}
                      aria-label={copy.remove}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
