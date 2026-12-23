import {
  Camera,
  Download,
  FlipHorizontal2,
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Video,
  VideoOff,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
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

type ResolutionId = '720p' | '1080p' | '480p' | 'square'

const RESOLUTIONS: Record<ResolutionId, { label: string; width: number; height: number }> = {
  '1080p': { label: '1080p Full HD (1920×1080)', width: 1920, height: 1080 },
  '720p': { label: '720p HD (1280×720)', width: 1280, height: 720 },
  '480p': { label: '480p SD (854×480)', width: 854, height: 480 },
  square: { label: '1:1 Square (720×720)', width: 720, height: 720 },
}

interface RecordedClip {
  id: string
  url: string
  mimeType: string
  sizeBytes: number
  durationSec: number
  createdAt: string
}

interface CapturedPhoto {
  id: string
  url: string
  width: number
  height: number
  createdAt: string
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'video/webm'
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ]
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return ''
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const COPY: Record<
  LocaleId,
  {
    stageTitle: string
    controlsTitle: string
    clipsTitle: string
    photosTitle: string
    startCamera: string
    stopCamera: string
    startRecord: string
    pauseRecord: string
    resumeRecord: string
    stopRecord: string
    takePhoto: string
    resolution: string
    cameraDevice: string
    micDevice: string
    countdown: string
    countdownOff: string
    includeAudio: string
    mirrorPreview: string
    defaultDevice: string
    cameraOffHint: string
    statusIdle: string
    statusReady: string
    statusCountdown: string
    statusRecording: string
    statusPaused: string
    micLevel: string
    actualRes: string
    elapsed: string
    downloadVideo: string
    downloadPhoto: string
    noClips: string
    noPhotos: string
    permissionError: string
    unsupportedError: string
  }
> = {
  en: {
    stageTitle: 'Local Webcam Stage',
    controlsTitle: 'Camera & Recording Settings',
    clipsTitle: 'Recorded Video Clips',
    photosTitle: 'Captured Snapshots',
    startCamera: 'Enable Camera',
    stopCamera: 'Stop Camera',
    startRecord: 'Start Recording',
    pauseRecord: 'Pause',
    resumeRecord: 'Resume',
    stopRecord: 'Stop & Save',
    takePhoto: 'Take Photo',
    resolution: 'Target Resolution',
    cameraDevice: 'Camera Device',
    micDevice: 'Microphone Device',
    countdown: 'Start Countdown',
    countdownOff: 'None (0s)',
    includeAudio: 'Record Microphone Audio',
    mirrorPreview: 'Mirror Horizontally (Selfie)',
    defaultDevice: 'Default Device',
    cameraOffHint: 'Click "Enable Camera" to preview your webcam locally. Nothing is ever uploaded.',
    statusIdle: 'Camera Off',
    statusReady: 'Ready',
    statusCountdown: 'Starting…',
    statusRecording: 'Recording',
    statusPaused: 'Paused',
    micLevel: 'Mic Input',
    actualRes: 'Stream Resolution',
    elapsed: 'Elapsed',
    downloadVideo: 'Download',
    downloadPhoto: 'Save PNG',
    noClips: 'Recorded video clips will appear here for instant playback and download.',
    noPhotos: 'Snapshots taken from the camera will appear here.',
    permissionError: 'Unable to access camera or microphone. Please check browser permissions and device availability.',
    unsupportedError: 'This browser does not support getUserMedia / MediaRecorder APIs.',
  },
  'zh-CN': {
    stageTitle: '本地摄像头预览与录制舞台',
    controlsTitle: '摄像头与录制参数',
    clipsTitle: '已录制视频片段',
    photosTitle: '拍照快照',
    startCamera: '开启摄像头',
    stopCamera: '关闭摄像头',
    startRecord: '开始录像',
    pauseRecord: '暂停',
    resumeRecord: '继续',
    stopRecord: '停止保存',
    takePhoto: '立即拍照',
    resolution: '目标分辨率',
    cameraDevice: '摄像头设备',
    micDevice: '麦克风设备',
    countdown: '开录倒计时',
    countdownOff: '无倒计时 (0秒)',
    includeAudio: '同时录制麦克风声音',
    mirrorPreview: '水平镜像翻转（自拍模式）',
    defaultDevice: '系统默认设备',
    cameraOffHint: '点击「开启摄像头」即可在浏览器纯本地预览、拍照或录像，视频数据绝不上传服务器。',
    statusIdle: '未开启',
    statusReady: '就绪',
    statusCountdown: '倒计时…',
    statusRecording: '录制中',
    statusPaused: '已暂停',
    micLevel: '麦克风音量',
    actualRes: '当前画面分辨率',
    elapsed: '录制时长',
    downloadVideo: '下载视频',
    downloadPhoto: '保存 PNG',
    noClips: '停止录制后的视频片段将显示在这里，可即时回放与下载。',
    noPhotos: '拍摄的照片快照将显示在这里，支持一键保存为高清 PNG。',
    permissionError: '无法打开摄像头或麦克风，请检查浏览器权限设置以及设备连接状态。',
    unsupportedError: '当前浏览器不支持摄像头媒体录制 API（需在 HTTPS 或 localhost 下访问）。',
  },
  ja: {
    stageTitle: 'ローカル Webカメラ録画ステージ',
    controlsTitle: 'カメラ＆録画設定',
    clipsTitle: '録画済みクリップ',
    photosTitle: '撮影したスナップショット',
    startCamera: 'カメラを起動',
    stopCamera: 'カメラを停止',
    startRecord: '録画開始',
    pauseRecord: '一時停止',
    resumeRecord: '再開',
    stopRecord: '停止＆保存',
    takePhoto: '写真を撮る',
    resolution: '目標解像度',
    cameraDevice: 'カメラデバイス',
    micDevice: 'マイクデバイス',
    countdown: '開始カウントダウン',
    countdownOff: 'なし (0秒)',
    includeAudio: 'マイク音声を録音',
    mirrorPreview: '左右ミラー反転（自撮り）',
    defaultDevice: '既定のデバイス',
    cameraOffHint: '「カメラを起動」を押すとローカルでプレビュー・撮影・録画できます。外部送信はありません。',
    statusIdle: 'オフ',
    statusReady: '待機中',
    statusCountdown: 'カウントダウン…',
    statusRecording: '録画中',
    statusPaused: '一時停止',
    micLevel: 'マイク入力',
    actualRes: '取得解像度',
    elapsed: '録画時間',
    downloadVideo: 'ダウンロード',
    downloadPhoto: 'PNG 保存',
    noClips: '録画を停止するとここにクリップが追加され、再生・保存できます。',
    noPhotos: '撮影した写真スナップショットがここに表示されます。',
    permissionError: 'カメラまたはマイクにアクセスできません。ブラウザの権限設定を確認してください。',
    unsupportedError: 'このブラウザは getUserMedia / MediaRecorder API に対応していません。',
  },
}

export function WebcamRecorderTool() {
  const copy = useLocalizedCopy(COPY)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const countdownTimerRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const elapsedRef = useRef<number>(0)

  const [cameraActive, setCameraActive] = useState(false)
  const [recordState, setRecordState] = useState<'idle' | 'countdown' | 'recording' | 'paused'>('idle')
  const [countdownLeft, setCountdownLeft] = useState(0)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [actualRes, setActualRes] = useState('—')
  const [micLevel, setMicLevel] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')

  const [resolution, setResolution] = useState<ResolutionId>('720p')
  const [countdownSec, setCountdownSec] = useState<0 | 3 | 5>(3)
  const [includeAudio, setIncludeAudio] = useState(true)
  const [mirror, setMirror] = useState(true)

  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedVideoId, setSelectedVideoId] = useState('')
  const [selectedAudioId, setSelectedAudioId] = useState('')

  const [clips, setClips] = useState<RecordedClip[]>([])
  const [photos, setPhotos] = useState<CapturedPhoto[]>([])
  const clipsRef = useRef<RecordedClip[]>([])
  const isMountedRef = useRef(true)

  useEffect(() => {
    clipsRef.current = clips
  }, [clips])

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setMicLevel(0)
  }, [])

  const stopCamera = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop()
      } catch {
        // ignore
      }
    }
    recorderRef.current = null
    stopAudioMeter()
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setRecordState('idle')
    setCountdownLeft(0)
    setActualRes('—')
  }, [stopAudioMeter])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      stopCamera()
      for (const clip of clipsRef.current) {
        URL.revokeObjectURL(clip.url)
      }
    }
  }, [stopCamera])

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter()
      if (stream.getAudioTracks().length === 0) return
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ctx = new AudioCtx()
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {})
        }
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        audioCtxRef.current = ctx
        const data = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteTimeDomainData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / data.length)
          setMicLevel(Math.min(100, Math.round(rms * 280)))
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        // Ignore meter setup error
      }
    },
    [stopAudioMeter],
  )

  const enableCamera = useCallback(
    async (
      resId = resolution,
      withAudio = includeAudio,
      vidId = selectedVideoId,
      audId = selectedAudioId,
    ) => {
      setErrorMsg('')
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg(copy.unsupportedError)
        return
      }
      stopCamera()
      try {
        const res = RESOLUTIONS[resId]
        const constraints: MediaStreamConstraints = {
          video: {
            width: { ideal: res.width },
            height: { ideal: res.height },
            ...(vidId ? { deviceId: { exact: vidId } } : { facingMode: 'user' }),
          },
          audio: withAudio
            ? audId
              ? { deviceId: { exact: audId } }
              : true
            : false,
        }
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        const vTrack = stream.getVideoTracks()[0]
        const settings = vTrack?.getSettings()
        if (settings?.width && settings?.height) {
          setActualRes(`${settings.width}×${settings.height}`)
        }
        setCameraActive(true)
        if (withAudio) startAudioMeter(stream)

        const devices = await navigator.mediaDevices.enumerateDevices()
        setVideoDevices(devices.filter((d) => d.kind === 'videoinput'))
        setAudioDevices(devices.filter((d) => d.kind === 'audioinput'))
      } catch {
        setErrorMsg(copy.permissionError)
      }
    },
    [
      resolution,
      includeAudio,
      selectedVideoId,
      selectedAudioId,
      copy.unsupportedError,
      copy.permissionError,
      stopCamera,
      startAudioMeter,
    ],
  )

  const beginMediaRecorder = useCallback(() => {
    const stream = streamRef.current
    if (!stream || !stream.active || typeof MediaRecorder === 'undefined') {
      setCountdownLeft(0)
      setRecordState('idle')
      setErrorMsg(copy.unsupportedError)
      return
    }
    const mimeType = pickSupportedMimeType()
    chunksRef.current = []
    elapsedRef.current = 0
    setElapsedSec(0)

    let recorder: MediaRecorder
    try {
      if (mimeType) {
        try {
          recorder = new MediaRecorder(stream, { mimeType })
        } catch {
          recorder = new MediaRecorder(stream)
        }
      } else {
        recorder = new MediaRecorder(stream)
      }
    } catch {
      recorderRef.current = null
      setCountdownLeft(0)
      setRecordState('idle')
      setErrorMsg(copy.unsupportedError)
      return
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data)
      }
    }

    recorder.onerror = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      recorderRef.current = null
      if (!isMountedRef.current) return
      setCountdownLeft(0)
      setRecordState('idle')
      setErrorMsg(copy.unsupportedError)
    }

    recorder.onstop = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      recorderRef.current = null
      if (!isMountedRef.current) {
        chunksRef.current = []
        return
      }
      const finalMime = recorder.mimeType || mimeType || 'video/webm'
      const blob = new Blob(chunksRef.current, { type: finalMime })
      chunksRef.current = []
      if (blob.size > 0) {
        const url = URL.createObjectURL(blob)
        setClips((prev) => [
          {
            id: `${Date.now()}`,
            url,
            mimeType: finalMime,
            sizeBytes: blob.size,
            durationSec: elapsedRef.current,
            createdAt: new Date().toLocaleTimeString(),
          },
          ...prev,
        ])
      }
      setRecordState('idle')
    }

    recorderRef.current = recorder
    try {
      recorder.start(500)
    } catch {
      recorderRef.current = null
      setCountdownLeft(0)
      setRecordState('idle')
      setErrorMsg(copy.unsupportedError)
      return
    }
    setRecordState('recording')

    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1
      setElapsedSec(elapsedRef.current)
    }, 1000)
  }, [copy.unsupportedError])

  const handleStartRecord = () => {
    if (!cameraActive || recordState !== 'idle') return
    if (countdownSec === 0) {
      beginMediaRecorder()
      return
    }
    setRecordState('countdown')
    setCountdownLeft(countdownSec)
    let remaining = countdownSec
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current)
          countdownTimerRef.current = null
        }
        setCountdownLeft(0)
        beginMediaRecorder()
      } else {
        setCountdownLeft(remaining)
      }
    }, 1000)
  }

  const handlePauseResume = () => {
    const rec = recorderRef.current
    if (!rec) return
    if (rec.state === 'recording') {
      rec.pause()
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setRecordState('paused')
    } else if (rec.state === 'paused') {
      rec.resume()
      setRecordState('recording')
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1
        setElapsedSec(elapsedRef.current)
      }, 1000)
    }
  }

  const handleStopRecord = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    if (recordState === 'countdown') {
      setCountdownLeft(0)
      setRecordState('idle')
      return
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop()
      } catch {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current)
          timerRef.current = null
        }
        recorderRef.current = null
        setRecordState('idle')
      }
    } else {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setCountdownLeft(0)
      setRecordState('idle')
    }
  }

  const handleTakePhoto = () => {
    const video = videoRef.current
    if (!video || !cameraActive || video.videoWidth === 0) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (mirror) {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const url = canvas.toDataURL('image/png')
    setPhotos((prev) => [
      {
        id: `${Date.now()}`,
        url,
        width: canvas.width,
        height: canvas.height,
        createdAt: new Date().toLocaleTimeString(),
      },
      ...prev,
    ])
  }

  const isRecordingBusy = recordState !== 'idle'

  const statusBadge =
    recordState === 'recording'
      ? { tone: 'danger' as const, label: copy.statusRecording }
      : recordState === 'paused'
        ? { tone: 'accent2' as const, label: copy.statusPaused }
        : recordState === 'countdown'
          ? { tone: 'accent' as const, label: copy.statusCountdown }
          : cameraActive
            ? { tone: 'success' as const, label: copy.statusReady }
            : { tone: 'neutral' as const, label: copy.statusIdle }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatTile label={copy.actualRes} value={actualRes} />
        <StatTile label={copy.elapsed} value={formatDuration(elapsedSec)} />
        <StatTile label={copy.micLevel} value={cameraActive && includeAudio ? `${micLevel}%` : '—'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.stageTitle}
          className="lg:col-span-8"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone={statusBadge.tone}>{statusBadge.label}</ToolBadge>
              {cameraActive ? (
                <ToolButton variant="secondary" size="sm" onClick={stopCamera}>
                  <VideoOff className="h-3.5 w-3.5" />
                  <span>{copy.stopCamera}</span>
                </ToolButton>
              ) : (
                <ToolButton variant="primary" size="sm" onClick={() => void enableCamera()}>
                  <Video className="h-3.5 w-3.5" />
                  <span>{copy.startCamera}</span>
                </ToolButton>
              )}
            </div>
          }
        >
          {errorMsg && (
            <div className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}

          <div className="relative aspect-video w-full overflow-hidden border border-[var(--pt-border)] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-contain"
              style={{ transform: mirror ? 'scaleX(-1)' : undefined }}
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
                <Video className="h-10 w-10 opacity-60" />
                <p className="max-w-md text-xs leading-relaxed">{copy.cameraOffHint}</p>
                <ToolButton variant="primary" onClick={() => void enableCamera()}>
                  <Video className="h-4 w-4" />
                  <span>{copy.startCamera}</span>
                </ToolButton>
              </div>
            )}
            {recordState === 'countdown' && countdownLeft > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                <span className="pt-mono text-7xl font-black text-white">{countdownLeft}</span>
              </div>
            )}
            {recordState === 'recording' && (
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600 px-2.5 py-1 pt-mono text-xs font-bold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                <span>{`REC ${formatDuration(elapsedSec)}`}</span>
              </div>
            )}
          </div>

          {/* Audio level meter bar */}
          {cameraActive && includeAudio && (
            <div className="mt-2.5 flex items-center gap-2">
              <Mic className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
              <div className="h-2 flex-1 overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                <div
                  className="h-full bg-[var(--pt-accent)] transition-all duration-75"
                  style={{ width: `${micLevel}%` }}
                />
              </div>
            </div>
          )}

          {/* Action bar */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {recordState === 'idle' ? (
              <ToolButton
                variant="primary"
                disabled={!cameraActive}
                onClick={handleStartRecord}
              >
                <Video className="h-3.5 w-3.5" />
                <span>{copy.startRecord}</span>
              </ToolButton>
            ) : (
              <>
                {recordState !== 'countdown' && (
                  <ToolButton variant="secondary" onClick={handlePauseResume}>
                    {recordState === 'paused' ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>{copy.resumeRecord}</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>{copy.pauseRecord}</span>
                      </>
                    )}
                  </ToolButton>
                )}
                <ToolButton variant="primary" onClick={handleStopRecord}>
                  <Square className="h-3.5 w-3.5" />
                  <span>{copy.stopRecord}</span>
                </ToolButton>
              </>
            )}

            <ToolButton variant="secondary" disabled={!cameraActive} onClick={handleTakePhoto}>
              <Camera className="h-3.5 w-3.5" />
              <span>{copy.takePhoto}</span>
            </ToolButton>

            <ToolButton variant="ghost" onClick={() => setMirror((m) => !m)}>
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              <span>{mirror ? 'Mirror: ON' : 'Mirror: OFF'}</span>
            </ToolButton>
          </div>
        </ToolPanel>

        <ToolPanel title={copy.controlsTitle} className="lg:col-span-4">
          <div className="space-y-3.5">
            <ToolField label={copy.resolution}>
              <ToolSelect
                value={resolution}
                disabled={isRecordingBusy}
                onChange={(e) => {
                  if (isRecordingBusy) return
                  const next = e.target.value as ResolutionId
                  setResolution(next)
                  if (cameraActive) void enableCamera(next, includeAudio, selectedVideoId, selectedAudioId)
                }}
              >
                {(Object.entries(RESOLUTIONS) as Array<[ResolutionId, { label: string }]>).map(
                  ([id, meta]) => (
                    <option key={id} value={id}>
                      {meta.label}
                    </option>
                  ),
                )}
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.countdown}>
              <ToolSelect
                value={String(countdownSec)}
                disabled={isRecordingBusy}
                onChange={(e) => {
                  if (isRecordingBusy) return
                  setCountdownSec(Number(e.target.value) as 0 | 3 | 5)
                }}
              >
                <option value="0">{copy.countdownOff}</option>
                <option value="3">3s</option>
                <option value="5">5s</option>
              </ToolSelect>
            </ToolField>

            {videoDevices.length > 0 && (
              <ToolField label={copy.cameraDevice}>
                <ToolSelect
                  value={selectedVideoId}
                  disabled={isRecordingBusy}
                  onChange={(e) => {
                    if (isRecordingBusy) return
                    const next = e.target.value
                    setSelectedVideoId(next)
                    if (cameraActive) void enableCamera(resolution, includeAudio, next, selectedAudioId)
                  }}
                >
                  <option value="">{copy.defaultDevice}</option>
                  {videoDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            )}

            {audioDevices.length > 0 && includeAudio && (
              <ToolField label={copy.micDevice}>
                <ToolSelect
                  value={selectedAudioId}
                  disabled={isRecordingBusy}
                  onChange={(e) => {
                    if (isRecordingBusy) return
                    const next = e.target.value
                    setSelectedAudioId(next)
                    if (cameraActive) void enableCamera(resolution, includeAudio, selectedVideoId, next)
                  }}
                >
                  <option value="">{copy.defaultDevice}</option>
                  {audioDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Microphone ${idx + 1}`}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            )}

            <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
              <div
                className={isRecordingBusy ? 'pointer-events-none opacity-50' : undefined}
                aria-disabled={isRecordingBusy}
              >
                <ToolToggle
                  checked={includeAudio}
                  onChange={(checked) => {
                    if (isRecordingBusy) return
                    setIncludeAudio(checked)
                    if (cameraActive) {
                      void enableCamera(resolution, checked, selectedVideoId, selectedAudioId)
                    }
                  }}
                  label={copy.includeAudio}
                />
              </div>
              <ToolToggle
                checked={mirror}
                onChange={setMirror}
                label={copy.mirrorPreview}
              />
            </div>
          </div>
        </ToolPanel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel title={`${copy.clipsTitle} (${clips.length})`}>
          {clips.length === 0 ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noClips}</p>
          ) : (
            <div className="space-y-3">
              {clips.map((clip, idx) => {
                const ext = clip.mimeType.includes('mp4') ? 'mp4' : 'webm'
                return (
                  <div
                    key={clip.id}
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  >
                    <video
                      src={clip.url}
                      controls
                      className="max-h-56 w-full border border-[var(--pt-border)] bg-black"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="pt-mono text-[var(--pt-ink-muted)]">
                        {`#${clips.length - idx} · ${formatDuration(clip.durationSec)} · ${formatBytes(clip.sizeBytes)} · ${clip.createdAt}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={clip.url}
                          download={`webcam-${clip.id}.${ext}`}
                          className="pt-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{`${copy.downloadVideo} (.${ext})`}</span>
                        </a>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            URL.revokeObjectURL(clip.url)
                            setClips((prev) => prev.filter((c) => c.id !== clip.id))
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </ToolPanel>

        <ToolPanel title={`${copy.photosTitle} (${photos.length})`}>
          {photos.length === 0 ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noPhotos}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
                >
                  <img
                    src={photo.url}
                    alt="Webcam snapshot"
                    className="aspect-video w-full border border-[var(--pt-border)] object-cover"
                  />
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="pt-mono text-[var(--pt-ink-muted)]">
                      {`${photo.width}×${photo.height}`}
                    </span>
                    <div className="flex items-center gap-1">
                      <a
                        href={photo.url}
                        download={`snapshot-${photo.id}.png`}
                        className="pt-btn-secondary inline-flex items-center gap-1 px-2 py-1 text-xs"
                      >
                        <Download className="h-3 w-3" />
                        <span>{copy.downloadPhoto}</span>
                      </a>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                        className="!px-1.5"
                      >
                        <Trash2 className="h-3 w-3" />
                      </ToolButton>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
