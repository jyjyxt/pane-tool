import {
  Circle,
  Download,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolToggle,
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
  eyebrow: string
  title: string
  controlsTitle: string
  controlsEyebrow: string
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
  durationStat: string
  formatStat: string
  audioStat: string
  clipsStat: string
  audioBoth: string
  audioSys: string
  audioMic: string
  audioNone: string
  previewTitle: string
  previewEmpty: string
  previewTip: string
  clipsTitle: string
  clipsEyebrow: string
  clipsEmpty: string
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
    eyebrow: 'LOCAL SCREEN CAPTURE',
    title: 'Browser Screen & Tab Recorder',
    controlsEyebrow: 'CAPTURE OPTIONS',
    controlsTitle: 'Source & Recording Settings',
    startRecording: 'Start Recording',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop & Save',
    systemAudio: 'Capture tab / system audio',
    micAudio: 'Mix microphone voiceover',
    fpsLabel: 'Frame Rate',
    bitrateLabel: 'Video Bitrate',
    formatLabel: 'Container / Codec',
    autoFormat: 'Auto (best supported)',
    countdownLabel: 'Start Delay',
    countdownNone: 'Immediate',
    countdown3s: '3s countdown',
    statusIdle: 'Ready',
    statusRecording: 'Recording',
    statusPaused: 'Paused',
    statusCountdown: 'Starting in',
    durationStat: 'Elapsed',
    formatStat: 'Active Codec',
    audioStat: 'Audio Mix',
    clipsStat: 'Saved Clips',
    audioBoth: 'System + Mic',
    audioSys: 'System Only',
    audioMic: 'Mic Only',
    audioNone: 'Muted',
    previewTitle: 'Live Capture Monitor',
    previewEmpty: 'Click "Start Recording" and pick a screen, window, or browser tab to capture.',
    previewTip: 'Everything records locally in browser memory — zero uploads, zero watermarks.',
    clipsEyebrow: 'LOCAL RECORDINGS',
    clipsTitle: 'Captured Clips',
    clipsEmpty: 'No clips recorded yet. Stop a recording to preview and download it here.',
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
    eyebrow: '本地屏幕录制',
    title: '浏览器本地录屏工具',
    controlsEyebrow: '录制参数',
    controlsTitle: '画面与音频配置',
    startRecording: '开始录屏',
    pause: '暂停',
    resume: '继续录制',
    stop: '停止并保存',
    systemAudio: '录制标签页 / 系统声音',
    micAudio: '混入麦克风解说',
    fpsLabel: '帧率 (FPS)',
    bitrateLabel: '视频码率',
    formatLabel: '封装与编码',
    autoFormat: '自动选择最佳支持格式',
    countdownLabel: '开录倒计时',
    countdownNone: '立即开始',
    countdown3s: '3 秒倒计时',
    statusIdle: '就绪',
    statusRecording: '录制中',
    statusPaused: '已暂停',
    statusCountdown: '即将开始',
    durationStat: '录制时长',
    formatStat: '当前编码',
    audioStat: '音频轨道',
    clipsStat: '已录片段',
    audioBoth: '系统音 + 麦克风',
    audioSys: '仅系统/标签音',
    audioMic: '仅麦克风',
    audioNone: '无声',
    previewTitle: '实时录制监视器',
    previewEmpty: '点击「开始录屏」，在弹窗中选择要录制的整个屏幕、应用窗口或浏览器标签页。',
    previewTip: '全程纯浏览器内存录制，无水印、不限时长、零文件上传。',
    clipsEyebrow: '本地录制列表',
    clipsTitle: '已保存的录屏片段',
    clipsEmpty: '尚未生成录屏文件。结束录制后，片段会立即出现在此处供回放与下载。',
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
    eyebrow: 'ローカル画面録画',
    title: 'ブラウザ画面・タブ録画ツール',
    controlsEyebrow: '録画設定',
    controlsTitle: '映像・音声オプション',
    startRecording: '録画を開始',
    pause: '一時停止',
    resume: '再開',
    stop: '停止して保存',
    systemAudio: 'タブ / システム音声を録音',
    micAudio: 'マイク音声をミックス',
    fpsLabel: 'フレームレート',
    bitrateLabel: '映像ビットレート',
    formatLabel: '形式 / コーデック',
    autoFormat: '自動（最適な形式）',
    countdownLabel: '開始ディレイ',
    countdownNone: 'すぐ開始',
    countdown3s: '3秒カウントダウン',
    statusIdle: '待機中',
    statusRecording: '録画中',
    statusPaused: '一時停止',
    statusCountdown: '開始まで',
    durationStat: '録画時間',
    formatStat: '使用コーデック',
    audioStat: '音声構成',
    clipsStat: '保存済み',
    audioBoth: 'システム + マイク',
    audioSys: 'システムのみ',
    audioMic: 'マイクのみ',
    audioNone: '音声なし',
    previewTitle: 'ライブプレビュー',
    previewEmpty: '「録画を開始」を押し、画面・ウィンドウ・ブラウザタブを選択してください。',
    previewTip: 'すべてブラウザ内のメモリでローカル処理されます。アップロードや透かしは一切ありません。',
    clipsEyebrow: '録画リスト',
    clipsTitle: '保存されたクリップ',
    clipsEmpty: 'まだ録画がありません。停止するとここにプレビューとダウンロードが表示されます。',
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

  return (
    <div className="space-y-4">
      {!isSupported && (
        <ToolPanel title={copy.unsupportedTitle}>
          <p className="text-sm text-[var(--pt-ink-muted)]">{copy.unsupportedBody}</p>
        </ToolPanel>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={copy.durationStat}
          value={countdown > 0 ? `${countdown}s` : formatDuration(elapsedMs)}
          sub={
            countdown > 0
              ? `${copy.statusCountdown} ${countdown}s`
              : recState === 'recording'
                ? copy.statusRecording
                : recState === 'paused'
                  ? copy.statusPaused
                  : copy.statusIdle
          }
        />
        <StatTile label={copy.audioStat} value={audioSummary} />
        <StatTile
          label={copy.formatStat}
          value={
            activeMime !== '—'
              ? activeMime.split(';')[0]
              : (resolvedCandidate?.label.split(' ')[0] ?? 'WebM')
          }
          sub={activeMime !== '—' ? activeMime : resolvedCandidate?.mimeType}
        />
        <StatTile label={copy.clipsStat} value={clips.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.controlsEyebrow}
          title={copy.controlsTitle}
          className="lg:col-span-5"
          actions={
            recState === 'recording' ? (
              <ToolBadge tone="danger">
                <Circle className="h-2.5 w-2.5 fill-current animate-pulse" />
                {copy.statusRecording}
              </ToolBadge>
            ) : recState === 'paused' ? (
              <ToolBadge tone="accent2">{copy.statusPaused}</ToolBadge>
            ) : (
              <ToolBadge tone="neutral">{copy.statusIdle}</ToolBadge>
            )
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {recState === 'idle' ? (
                <ToolButton
                  variant="primary"
                  onClick={startCapture}
                  disabled={!isSupported || isBusy}
                >
                  <Circle className="h-3.5 w-3.5 fill-current" />
                  <span>{countdown > 0 ? `${copy.statusCountdown} ${countdown}s` : copy.startRecording}</span>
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

            <div className="space-y-2.5 border-t border-[var(--pt-border)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <ToolToggle
                  checked={captureSystemAudio}
                  onChange={(v) => !isBusy && setCaptureSystemAudio(v)}
                  label={copy.systemAudio}
                />
                {captureSystemAudio ? (
                  <Volume2 className="h-4 w-4 text-[var(--pt-accent)]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <ToolToggle
                  checked={captureMicAudio}
                  onChange={(v) => !isBusy && setCaptureMicAudio(v)}
                  label={copy.micAudio}
                />
                {captureMicAudio ? (
                  <Mic className="h-4 w-4 text-[var(--pt-accent)]" />
                ) : (
                  <MicOff className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.fpsLabel}>
                <ToolSelect
                  value={fps}
                  disabled={isBusy}
                  onChange={(e) => setFps(Number(e.target.value))}
                >
                  {FPS_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v} FPS
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.bitrateLabel}>
                <ToolSelect
                  value={bitrate}
                  disabled={isBusy}
                  onChange={(e) => setBitrate(Number(e.target.value))}
                >
                  {BITRATE_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.formatLabel}>
                <ToolSelect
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

              <ToolField label={copy.countdownLabel}>
                <ToolSelect
                  value={delaySeconds}
                  disabled={isBusy}
                  onChange={(e) => setDelaySeconds(Number(e.target.value))}
                >
                  <option value={0}>{copy.countdownNone}</option>
                  <option value={3}>{copy.countdown3s}</option>
                </ToolSelect>
              </ToolField>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.eyebrow}
          title={copy.previewTitle}
          className="lg:col-span-7"
        >
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90">
            <video
              ref={liveVideoRef}
              muted
              playsInline
              className={`h-full w-full object-contain ${recState === 'idle' ? 'hidden' : 'block'}`}
            />
            {recState === 'idle' && (
              <div className="flex max-w-md flex-col items-center gap-2 px-6 text-center text-white/80">
                <Monitor className="h-9 w-9 opacity-60" />
                <p className="text-xs leading-relaxed">{copy.previewEmpty}</p>
                <p className="text-xs text-white/55">{copy.previewTip}</p>
              </div>
            )}
            {countdown > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                <span className="pt-display text-6xl font-bold text-white">{countdown}</span>
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={copy.clipsEyebrow}
        title={copy.clipsTitle}
        actions={
          clips.length > 0 ? (
            <ToolButton variant="ghost" size="sm" onClick={handleClearClips}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{copy.clearAll}</span>
            </ToolButton>
          ) : undefined
        }
      >
        {clips.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">{copy.clipsEmpty}</p>
        ) : (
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
        )}
      </ToolPanel>
    </div>
  )
}
