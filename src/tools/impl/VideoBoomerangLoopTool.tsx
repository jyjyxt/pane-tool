import {
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
import {
  buildOutputFilename,
  downloadBlob,
  ensureEven,
  formatBytes,
  formatTimestamp,
  seekVideoElement,
} from '#/tools/video/videoUtils'

type LoopMode = 'boomerang' | 'reverse' | 'pingpong' | 'crossfade'
type SpeedCurve = 'linear' | 'ease' | 'fast' | 'slow'
type FramePhase = 'forward' | 'reverse' | 'crossfade'
type ExportKind = 'gif' | 'webm' | 'strip'

interface VideoSource {
  kind: 'file' | 'demo'
  name: string
  size: number
  width: number
  height: number
  duration: number
  url?: string
}

interface BaseFrame {
  canvas: HTMLCanvasElement
  imageData: ImageData
  sourceTimeSec: number
}

interface SequencedFrame {
  canvas: HTMLCanvasElement
  imageData: ImageData
  phase: FramePhase
  delayMs: number
  sourceTimeSec: number
}

interface LoopBuffer {
  frames: SequencedFrame[]
  width: number
  height: number
  totalDurationSec: number
  baseFrameCount: number
  signature: string
}

interface ExportResult {
  kind: ExportKind
  blob: Blob
  url: string
  filename: string
  width: number
  height: number
  frameCount: number
  durationSec?: number
}

interface BoomerangCopy {
  sourceEyebrow: string
  sourceTitle: string
  dropTitle: string
  chooseVideoBtn: string
  loadDemoBtn: string
  replaceVideoBtn: string
  clearSourceBtn: string
  demoSourceName: string
  demoTag: string
  localFileTag: string
  controlsEyebrow: string
  controlsTitle: string
  buildLoopBtn: string
  rebuildLoopBtn: string
  buildingLabel: string
  cancelBtn: string
  outOfSyncBadge: string
  syncedBadge: string
  trimSectionLabel: string
  startTimeLabel: string
  endTimeLabel: string
  segmentDurationLabel: string
  estimatedFramesBadge: (n: number) => string
  exportSummary: (colors: number, doubleCycle: boolean) => string
  maxWindowHint: string
  loopModeLabel: string
  modeBoomerang: string
  modeBoomerangDesc: string
  modeReverse: string
  modeReverseDesc: string
  modePingpong: string
  modePingpongDesc: string
  modeCrossfade: string
  modeCrossfadeDesc: string
  pauseFramesLabel: (n: number) => string
  crossfadeFramesLabel: (n: number) => string
  speedCurveLabel: string
  speedLinear: string
  speedEase: string
  speedFast: string
  speedSlow: string
  maxSideLabel: string
  sizeOriginal: string
  fpsLabel: string
  gifColorsLabel: string
  previewEyebrow: string
  previewTitle: string
  emptyPreviewHint: string
  playBtn: string
  pauseBtn: string
  prevFrameTitle: string
  nextFrameTitle: string
  frameCounterLabel: string
  loopDurationLabel: string
  resolutionLabel: string
  baseFramesLabel: string
  phaseForward: string
  phaseReverse: string
  phaseCrossfade: string
  exportEyebrow: string
  exportTitle: string
  exportGifBtn: string
  exportWebmBtn: string
  exportStripBtn: string
  webmDoubleCycleLabel: string
  exportingGif: string
  exportingWebm: string
  exportingStrip: string
  outputEyebrow: string
  outputTitle: string
  downloadBtn: string
  clearOutputBtn: string
  statFormat: string
  statSize: string
  statFrames: string
  statResolution: string
  formatGif: string
  formatWebm: string
  formatStrip: string
  errUnsupportedVideo: string
  errDecodeVideo: string
  errCanvasUnavailable: string
  errNoMediaRecorder: string
  errExtractionFailed: string
  errExportFailed: string
  stripHeaderTitle: string
}

const MAX_SEGMENT_SEC = 10
const MIN_SEGMENT_SEC = 0.2
const DEMO_DURATION_SEC = 3.0
const DEMO_WIDTH = 640
const DEMO_HEIGHT = 360
const MAX_SIDE_OPTIONS = [360, 480, 720, 0] as const
const MAX_ORIGINAL_SIDE = 1080
const FPS_OPTIONS = [10, 12, 15, 20, 24] as const
const COLOR_OPTIONS = [64, 128, 256] as const

const COPY: Record<LocaleId, BoomerangCopy> = {
  en: {
    sourceEyebrow: 'Input Source',
    sourceTitle: 'Load Video or Kinetic Demo',
    dropTitle: 'Drop a video here (MP4 / WebM / MOV)',
    chooseVideoBtn: 'Choose Video File',
    loadDemoBtn: 'Load Demo Animation',
    replaceVideoBtn: 'Replace Video',
    clearSourceBtn: 'Clear',
    demoSourceName: 'kinetic-demo-3s.canvas',
    demoTag: 'Procedural 3s Demo',
    localFileTag: 'Local Video',
    controlsEyebrow: 'Loop Studio',
    controlsTitle: 'Trim, Loop Mode & Timing',
    buildLoopBtn: 'Build Loop',
    rebuildLoopBtn: 'Rebuild Loop',
    buildingLabel: 'Extracting frames...',
    cancelBtn: 'Cancel',
    outOfSyncBadge: 'Settings changed — rebuild to apply',
    syncedBadge: 'Preview up to date',
    trimSectionLabel: 'Trim Segment (max 10s)',
    startTimeLabel: 'Start (s)',
    endTimeLabel: 'End (s)',
    segmentDurationLabel: 'Segment',
    estimatedFramesBadge: (n) => `Est. Output: ${n} frames`,
    exportSummary: (colors, doubleCycle) =>
      `GIF ${colors} colors · WebM ${doubleCycle ? '2×' : '1×'} · PNG ≤12 frames`,
    maxWindowHint: 'Clamped to 10.0s max',
    loopModeLabel: 'Loop Architecture',
    modeBoomerang: 'Boomerang',
    modeBoomerangDesc: 'Forward → Reverse with turnaround hold',
    modeReverse: 'Reverse',
    modeReverseDesc: 'Full backward playback from end to start',
    modePingpong: 'Ping-Pong ×2',
    modePingpongDesc: 'Double Forward → Reverse bounce cycle',
    modeCrossfade: 'Crossfade Loop',
    modeCrossfadeDesc: 'Alpha-blend tail over head to erase seam',
    pauseFramesLabel: (n) => `Turnaround Pause: ${n} frame${n === 1 ? '' : 's'}`,
    crossfadeFramesLabel: (n) => `Crossfade Blend: ${n} frames`,
    speedCurveLabel: 'Speed Curve',
    speedLinear: 'Linear (1.0×)',
    speedEase: 'Ease-In-Out (Turnaround Slowdown)',
    speedFast: 'Fast (1.5×)',
    speedSlow: 'Slow (0.65×)',
    maxSideLabel: 'Max Side',
    sizeOriginal: 'Original',
    fpsLabel: 'Frame Rate',
    gifColorsLabel: 'GIF Palette',
    previewEyebrow: 'Live Player',
    previewTitle: 'Interactive Loop Preview',
    emptyPreviewHint: 'Load a video or click "Load Demo Animation" to build and preview your loop.',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    prevFrameTitle: 'Previous frame',
    nextFrameTitle: 'Next frame',
    frameCounterLabel: 'Frame',
    loopDurationLabel: 'Loop Duration',
    resolutionLabel: 'Resolution',
    baseFramesLabel: 'Source Frames',
    phaseForward: 'FWD ▶',
    phaseReverse: '◀ REV',
    phaseCrossfade: 'XFADE ✦',
    exportEyebrow: 'Export',
    exportTitle: 'Export Loop Assets',
    exportGifBtn: 'Export Animated GIF',
    exportWebmBtn: 'Export WebM Video',
    exportStripBtn: 'Export Contact Strip PNG',
    webmDoubleCycleLabel: 'Record 2 loop cycles for WebM',
    exportingGif: 'Encoding quantized GIF...',
    exportingWebm: 'Recording WebM stream...',
    exportingStrip: 'Rendering contact strip PNG...',
    outputEyebrow: 'Export Ready',
    outputTitle: 'Generated Output',
    downloadBtn: 'Download File',
    clearOutputBtn: 'Dismiss',
    statFormat: 'Format',
    statSize: 'File Size',
    statFrames: 'Frames',
    statResolution: 'Dimensions',
    formatGif: 'Animated GIF',
    formatWebm: 'WebM Video',
    formatStrip: 'Contact Strip PNG',
    errUnsupportedVideo: 'Please choose a valid video file (MP4, WebM, MOV).',
    errDecodeVideo: 'Could not decode video metadata in this browser. Try MP4 (H.264) or WebM.',
    errCanvasUnavailable: 'Canvas 2D context is unavailable in this browser.',
    errNoMediaRecorder: 'MediaRecorder or canvas.captureStream is not supported in this browser.',
    errExtractionFailed: 'Frame extraction failed or was interrupted.',
    errExportFailed: 'Export failed. Please try again with a smaller width or FPS.',
    stripHeaderTitle: 'LOOP CONTACT STRIP',
  },
  'zh-CN': {
    sourceEyebrow: '视频源',
    sourceTitle: '载入视频或内置动态演示',
    dropTitle: '拖拽视频到此处（MP4 / WebM / MOV）',
    chooseVideoBtn: '选择视频文件',
    loadDemoBtn: '载入 3 秒演示动画',
    replaceVideoBtn: '更换视频',
    clearSourceBtn: '清空',
    demoSourceName: 'kinetic-demo-3s.canvas',
    demoTag: '3 秒程序化演示',
    localFileTag: '本地视频',
    controlsEyebrow: '循环工坊',
    controlsTitle: '裁剪区间、循环模式与节奏曲线',
    buildLoopBtn: '生成循环',
    rebuildLoopBtn: '重新生成循环',
    buildingLabel: '正在提取视频帧...',
    cancelBtn: '取消',
    outOfSyncBadge: '参数已修改，点击重新生成以生效',
    syncedBadge: '预览已同步',
    trimSectionLabel: '裁剪片段（单次最长 10 秒）',
    startTimeLabel: '起始时间 (秒)',
    endTimeLabel: '结束时间 (秒)',
    segmentDurationLabel: '片段时长',
    estimatedFramesBadge: (n) => `预计输出：${n} 帧`,
    exportSummary: (colors, doubleCycle) =>
      `GIF ${colors} 色 · WebM ${doubleCycle ? '2 周期' : '1 周期'} · PNG ≤12 帧`,
    maxWindowHint: '自动限制在 10.0 秒内',
    loopModeLabel: '循环模式',
    modeBoomerang: '回旋 Boomerang',
    modeBoomerangDesc: '正放 → 倒放，可加转折停顿帧',
    modeReverse: '全片倒放',
    modeReverseDesc: '从终点到起点完整倒序播放',
    modePingpong: '乒乓往返 ×2',
    modePingpongDesc: '连续两次正放 → 倒放双倍往返',
    modeCrossfade: '无缝淡入循环',
    modeCrossfadeDesc: '尾部与开头透明叠加，消除衔接跳变',
    pauseFramesLabel: (n) => `转折停顿帧：${n} 帧`,
    crossfadeFramesLabel: (n) => `首尾淡入混合：${n} 帧`,
    speedCurveLabel: '速度曲线',
    speedLinear: '匀速 (1.0×)',
    speedEase: '缓入缓出（转折减速）',
    speedFast: '加速 (1.5×)',
    speedSlow: '慢放 (0.65×)',
    maxSideLabel: '最大边长',
    sizeOriginal: '原尺寸',
    fpsLabel: '采样帧率',
    gifColorsLabel: 'GIF 调色板',
    previewEyebrow: '实时播放器',
    previewTitle: '交互式循环预览',
    emptyPreviewHint: '请导入本地视频，或点击「载入 3 秒演示动画」立即体验各类循环与导出。',
    playBtn: '播放',
    pauseBtn: '暂停',
    prevFrameTitle: '上一帧',
    nextFrameTitle: '下一帧',
    frameCounterLabel: '当前帧',
    loopDurationLabel: '循环时长',
    resolutionLabel: '输出分辨率',
    baseFramesLabel: '采样基帧',
    phaseForward: 'FWD ▶',
    phaseReverse: '◀ REV',
    phaseCrossfade: 'XFADE ✦',
    exportEyebrow: '导出',
    exportTitle: '导出循环成品',
    exportGifBtn: '导出 GIF 动图',
    exportWebmBtn: '导出 WebM 视频',
    exportStripBtn: '导出关键帧拼条 PNG',
    webmDoubleCycleLabel: 'WebM 录制 2 个完整循环周期',
    exportingGif: '正在量化编码 GIF...',
    exportingWebm: '正在录制 WebM 视频流...',
    exportingStrip: '正在渲染关键帧拼条 PNG...',
    outputEyebrow: '导出完成',
    outputTitle: '生成结果预览',
    downloadBtn: '下载文件',
    clearOutputBtn: '关闭',
    statFormat: '格式',
    statSize: '文件体积',
    statFrames: '总帧数',
    statResolution: '尺寸',
    formatGif: 'GIF 动图',
    formatWebm: 'WebM 视频',
    formatStrip: '关键帧拼条 PNG',
    errUnsupportedVideo: '请选择有效的视频文件（MP4 / WebM / MOV）。',
    errDecodeVideo: '当前浏览器无法解析该视频元数据，建议尝试 H.264 MP4 或 WebM。',
    errCanvasUnavailable: '当前浏览器不支持 Canvas 2D 渲染上下文。',
    errNoMediaRecorder: '当前浏览器不支持 MediaRecorder 或 canvas.captureStream 录制。',
    errExtractionFailed: '帧提取失败或已中止。',
    errExportFailed: '导出失败，请尝试适当降低输出宽度或帧率后重试。',
    stripHeaderTitle: 'LOOP CONTACT STRIP',
  },
  ja: {
    sourceEyebrow: '入力ソース',
    sourceTitle: '動画の読み込み・デモアニメ起動',
    dropTitle: '動画をドロップ（MP4 / WebM / MOV）',
    chooseVideoBtn: '動画を選択',
    loadDemoBtn: 'デモアニメを読み込む',
    replaceVideoBtn: '動画を変更',
    clearSourceBtn: 'クリア',
    demoSourceName: 'kinetic-demo-3s.canvas',
    demoTag: '3秒プロシージャルデモ',
    localFileTag: 'ローカル動画',
    controlsEyebrow: 'ループ設定',
    controlsTitle: 'トリミング・ループモード・速度カーブ',
    buildLoopBtn: 'ループを生成',
    rebuildLoopBtn: 'ループを再生成',
    buildingLabel: 'フレームを抽出中...',
    cancelBtn: '中止',
    outOfSyncBadge: '設定が変更されました — 再生成で反映',
    syncedBadge: 'プレビュー同期済み',
    trimSectionLabel: '切り出し区間（最大10秒）',
    startTimeLabel: '開始 (秒)',
    endTimeLabel: '終了 (秒)',
    segmentDurationLabel: '区間長',
    estimatedFramesBadge: (n) => `予想出力: ${n} フレーム`,
    exportSummary: (colors, doubleCycle) =>
      `GIF ${colors}色 · WebM ${doubleCycle ? '2周期' : '1周期'} · PNG 最大12フレーム`,
    maxWindowHint: '最大 10.0 秒に自動制限',
    loopModeLabel: 'ループモード',
    modeBoomerang: 'ブーメラン',
    modeBoomerangDesc: '正再生 → 逆再生（折り返し停止対応）',
    modeReverse: '逆再生',
    modeReverseDesc: '末尾から先頭まで完全逆再生',
    modePingpong: 'ピンポン ×2',
    modePingpongDesc: '正再生 → 逆再生を2往復サイクル',
    modeCrossfade: 'クロスフェード',
    modeCrossfadeDesc: '末尾と先頭を線形ブレンドし繋ぎ目を解消',
    pauseFramesLabel: (n) => `折り返し停止: ${n} フレーム`,
    crossfadeFramesLabel: (n) => `クロスフェード幅: ${n} フレーム`,
    speedCurveLabel: '速度カーブ',
    speedLinear: 'リニア (1.0×)',
    speedEase: 'イーズインアウト（折り返し減速）',
    speedFast: '高速 (1.5×)',
    speedSlow: 'スロー (0.65×)',
    maxSideLabel: '最大辺',
    sizeOriginal: 'オリジナル',
    fpsLabel: 'フレームレート',
    gifColorsLabel: 'GIF パレット',
    previewEyebrow: 'ライブプレイヤー',
    previewTitle: 'インタラクティブループ再生',
    emptyPreviewHint: '動画を読み込むか「デモアニメを読み込む」を押すとループを生成・再生できます。',
    playBtn: '再生',
    pauseBtn: '一時停止',
    prevFrameTitle: '前のフレーム',
    nextFrameTitle: '次のフレーム',
    frameCounterLabel: 'フレーム',
    loopDurationLabel: 'ループ時間',
    resolutionLabel: '解像度',
    baseFramesLabel: '抽出元フレーム',
    phaseForward: 'FWD ▶',
    phaseReverse: '◀ REV',
    phaseCrossfade: 'XFADE ✦',
    exportEyebrow: '書き出し',
    exportTitle: 'ループを書き出し',
    exportGifBtn: 'GIF アニメを書き出し',
    exportWebmBtn: 'WebM 動画を書き出し',
    exportStripBtn: 'コンタクトストリップ PNG',
    webmDoubleCycleLabel: 'WebM を 2 ループ周期で録画',
    exportingGif: 'GIF を量子化エンコード中...',
    exportingWebm: 'WebM ストリームを録画中...',
    exportingStrip: 'コンタクトストリップ PNG を描画中...',
    outputEyebrow: '書き出し完了',
    outputTitle: '出力プレビュー',
    downloadBtn: 'ダウンロード',
    clearOutputBtn: '閉じる',
    statFormat: '形式',
    statSize: 'ファイルサイズ',
    statFrames: 'フレーム数',
    statResolution: '解像度',
    formatGif: 'アニメーション GIF',
    formatWebm: 'WebM 動画',
    formatStrip: 'コンタクトストリップ PNG',
    errUnsupportedVideo: '有効な動画ファイル（MP4 / WebM / MOV）を選択してください。',
    errDecodeVideo: 'このブラウザでは動画メタデータを読み込めませんでした。MP4 (H.264) または WebM をお試しください。',
    errCanvasUnavailable: 'このブラウザでは Canvas 2D が利用できません。',
    errNoMediaRecorder: 'このブラウザでは MediaRecorder または canvas.captureStream に対応していません。',
    errExtractionFailed: 'フレーム抽出に失敗または中止されました。',
    errExportFailed: '書き出しに失敗しました。幅や FPS を下げて再度お試しください。',
    stripHeaderTitle: 'LOOP CONTACT STRIP',
  },
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0)
  })
}

function waitMs(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Draws a crisp 3-second procedural geometric kinetic animation frame onto a 2D canvas.
 * High-contrast directional motion makes Boomerang, Reverse, Ping-Pong, and Crossfade
 * immediately obvious without uploading any file.
 */
function drawDemoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  totalSec: number,
): void {
  const u = clamp(timeSec / Math.max(0.001, totalSec), 0, 1)
  const scale = width / 640

  // Studio midnight-to-terracotta diagonal backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, '#132238')
  bg.addColorStop(0.58, '#1f3a56')
  bg.addColorStop(1, '#9c3b27')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Moving architectural grid lines
  ctx.strokeStyle = 'rgba(244, 236, 220, 0.10)'
  ctx.lineWidth = Math.max(1, scale)
  const step = 36 * scale
  const drift = (u * step * 2) % step
  for (let x = -step + drift; x < width + step; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }

  // Sweeping concentric kinetic compass rings
  const ringCx = width * 0.5
  const ringCy = height * 0.5
  const baseR = Math.min(width, height) * 0.31

  ctx.save()
  ctx.translate(ringCx, ringCy)

  ctx.strokeStyle = 'rgba(244, 236, 220, 0.22)'
  ctx.lineWidth = 2 * scale
  ctx.beginPath()
  ctx.arc(0, 0, baseR, 0, Math.PI * 2)
  ctx.stroke()

  // Rotating split arc
  const arcAngle = -Math.PI * 0.8 + u * Math.PI * 1.6
  ctx.strokeStyle = '#f2c14e'
  ctx.lineWidth = 5 * scale
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 0, baseR + 12 * scale, arcAngle, arcAngle + Math.PI * 0.55)
  ctx.stroke()

  // Counter-rotating polygon diamond
  ctx.save()
  ctx.rotate(-u * Math.PI * 1.25)
  const polyR = baseR * 0.52
  ctx.strokeStyle = 'rgba(244, 236, 220, 0.72)'
  ctx.lineWidth = 2.2 * scale
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const px = Math.cos(a) * polyR
    const py = Math.sin(a) * polyR
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
  ctx.restore()

  // Dotted motion trail + directional sweeping kinetic orb (left -> right)
  const orbPosAt = (p: number) => {
    const x = width * (0.14 + 0.72 * p)
    const y = height * 0.5 - Math.sin(p * Math.PI) * height * 0.24
    return { x, y }
  }

  for (let k = 8; k >= 1; k--) {
    const trailU = clamp(u - k * 0.032, 0, 1)
    if (u - k * 0.032 < 0) continue
    const pt = orbPosAt(trailU)
    ctx.fillStyle = `rgba(244, 236, 220, ${(0.38 * (1 - k / 9)).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, (16 - k * 1.3) * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  const orb = orbPosAt(u)
  ctx.fillStyle = '#f5efe2'
  ctx.beginPath()
  ctx.arc(orb.x, orb.y, 24 * scale, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#c84b31'
  ctx.lineWidth = 4 * scale
  ctx.beginPath()
  ctx.arc(orb.x, orb.y, (14 + Math.sin(u * Math.PI * 4) * 3) * scale, 0, Math.PI * 2)
  ctx.stroke()

  // Stepped equalizer kinetic bars along the bottom-right
  const barCount = 5
  const barW = 10 * scale
  const barGap = 7 * scale
  const barsRight = width - 28 * scale
  const barsBottom = height - 48 * scale
  for (let b = 0; b < barCount; b++) {
    const phase = u * Math.PI * 2 + b * 0.65
    const barH = (16 + ((Math.sin(phase) + 1) * 0.5) * 44) * scale
    const bx = barsRight - (barCount - b) * (barW + barGap)
    ctx.fillStyle = b % 2 === 0 ? '#f2c14e' : 'rgba(245, 239, 226, 0.75)'
    ctx.fillRect(bx, barsBottom - barH, barW, barH)
  }

  // Crisp studio registration corners
  const pad = 16 * scale
  const corner = 16 * scale
  ctx.strokeStyle = 'rgba(245, 239, 226, 0.45)'
  ctx.lineWidth = 2 * scale
  ctx.beginPath()
  // Top-left
  ctx.moveTo(pad, pad + corner)
  ctx.lineTo(pad, pad)
  ctx.lineTo(pad + corner, pad)
  // Top-right
  ctx.moveTo(width - pad - corner, pad)
  ctx.lineTo(width - pad, pad)
  ctx.lineTo(width - pad, pad + corner)
  // Bottom-left
  ctx.moveTo(pad, height - pad - corner)
  ctx.lineTo(pad, height - pad)
  ctx.lineTo(pad + corner, height - pad)
  // Bottom-right
  ctx.moveTo(width - pad - corner, height - pad)
  ctx.lineTo(width - pad, height - pad)
  ctx.lineTo(width - pad, height - pad - corner)
  ctx.stroke()

  // Top-left header & bottom-left timecode
  ctx.fillStyle = '#f5efe2'
  ctx.font = `700 ${Math.max(10, Math.round(16 * scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.fillText('PANETOOL // KINETIC LOOP DEMO', 28 * scale, 40 * scale)

  ctx.fillStyle = 'rgba(245, 239, 226, 0.85)'
  ctx.font = `600 ${Math.max(9, Math.round(12 * scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.fillText(
    `TC ${formatTimestamp(timeSec)} / ${formatTimestamp(totalSec)}`,
    28 * scale,
    height - 34 * scale,
  )

  // Bottom directional sweep gauge
  const barX = 28 * scale
  const barY = height - 22 * scale
  const barTotalW = width - 56 * scale
  ctx.fillStyle = 'rgba(245, 239, 226, 0.22)'
  ctx.fillRect(barX, barY, barTotalW, Math.max(2, 4 * scale))
  ctx.fillStyle = '#e05a3f'
  ctx.fillRect(barX, barY, barTotalW * u, Math.max(2, 4 * scale))
}

function estimateOutputFrameCount(
  startSec: number,
  endSec: number,
  fps: number,
  loopMode: LoopMode,
  pauseFrames: number,
  crossfadeFrames: number,
): { baseCount: number; outputCount: number } {
  const seg = Math.max(MIN_SEGMENT_SEC, endSec - startSec)
  const baseCount = Math.max(2, Math.min(240, Math.round(seg * fps) + 1))

  if (loopMode === 'reverse') {
    return { baseCount, outputCount: baseCount }
  }
  if (loopMode === 'boomerang') {
    const revCount = baseCount > 2 ? baseCount - 2 : 1
    return { baseCount, outputCount: baseCount + pauseFrames + revCount }
  }
  if (loopMode === 'pingpong') {
    const revCount = baseCount > 2 ? baseCount - 2 : 1
    return { baseCount, outputCount: (baseCount + pauseFrames + revCount) * 2 }
  }
  const blendK = baseCount >= 4 ? Math.min(crossfadeFrames, Math.floor((baseCount - 1) / 2)) : 0
  return { baseCount, outputCount: Math.max(2, baseCount - blendK) }
}

function blendBaseFrames(
  tail: BaseFrame,
  head: BaseFrame,
  alpha: number,
  width: number,
  height: number,
): BaseFrame {
  const outCanvas = document.createElement('canvas')
  outCanvas.width = width
  outCanvas.height = height
  const ctx = outCanvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  const outData = ctx.createImageData(width, height)
  const dst = outData.data
  const aData = tail.imageData.data
  const bData = head.imageData.data
  const inv = 1 - alpha

  for (let i = 0; i < dst.length; i += 4) {
    dst[i] = Math.round(aData[i] * inv + bData[i] * alpha)
    dst[i + 1] = Math.round(aData[i + 1] * inv + bData[i + 1] * alpha)
    dst[i + 2] = Math.round(aData[i + 2] * inv + bData[i + 2] * alpha)
    dst[i + 3] = 255
  }

  ctx.putImageData(outData, 0, 0)
  return {
    canvas: outCanvas,
    imageData: outData,
    sourceTimeSec: head.sourceTimeSec,
  }
}

function buildLoopSequence(
  baseFrames: BaseFrame[],
  options: {
    width: number
    height: number
    fps: number
    loopMode: LoopMode
    pauseFrames: number
    crossfadeFrames: number
    speedCurve: SpeedCurve
  },
): SequencedFrame[] {
  const { width, height, fps, loopMode, pauseFrames, crossfadeFrames, speedCurve } = options
  const n = baseFrames.length
  if (n === 0) return []

  interface RawEntry {
    frame: BaseFrame
    phase: FramePhase
    legPos: number // 0..1 within current directional sweep for Ease-In-Out
  }

  const raw: RawEntry[] = []

  const pushBoomerangCycle = () => {
    for (let i = 0; i < n; i++) {
      raw.push({
        frame: baseFrames[i],
        phase: 'forward',
        legPos: n > 1 ? i / (n - 1) : 0.5,
      })
    }
    for (let p = 0; p < pauseFrames; p++) {
      raw.push({
        frame: baseFrames[n - 1],
        phase: 'forward',
        legPos: 1,
      })
    }
    if (n > 2) {
      const revLen = n - 2
      for (let i = n - 2; i >= 1; i--) {
        const stepIdx = n - 2 - i
        raw.push({
          frame: baseFrames[i],
          phase: 'reverse',
          legPos: revLen > 1 ? stepIdx / (revLen - 1) : 0.5,
        })
      }
    } else if (n === 2) {
      raw.push({
        frame: baseFrames[0],
        phase: 'reverse',
        legPos: 0.5,
      })
    }
  }

  if (loopMode === 'reverse') {
    for (let i = n - 1; i >= 0; i--) {
      const idx = n - 1 - i
      raw.push({
        frame: baseFrames[i],
        phase: 'reverse',
        legPos: n > 1 ? idx / (n - 1) : 0.5,
      })
    }
  } else if (loopMode === 'boomerang') {
    pushBoomerangCycle()
  } else if (loopMode === 'pingpong') {
    pushBoomerangCycle()
    pushBoomerangCycle()
  } else {
    // Seamless Crossfade Loop
    const blendK = n >= 4 ? Math.min(crossfadeFrames, Math.floor((n - 1) / 2)) : 0
    const outLen = Math.max(1, n - blendK)
    for (let i = 0; i < blendK; i++) {
      const alpha = (i + 1) / (blendK + 1)
      const tail = baseFrames[n - blendK + i]
      const head = baseFrames[i]
      const blended = blendBaseFrames(tail, head, alpha, width, height)
      raw.push({
        frame: blended,
        phase: 'crossfade',
        legPos: outLen > 1 ? i / (outLen - 1) : 0.5,
      })
    }
    for (let i = blendK; i < n - blendK; i++) {
      raw.push({
        frame: baseFrames[i],
        phase: 'forward',
        legPos: outLen > 1 ? i / (outLen - 1) : 0.5,
      })
    }
  }

  const baseDelayMs = 1000 / Math.max(1, fps)

  return raw.map((entry) => {
    let delayMs = baseDelayMs
    if (speedCurve === 'fast') {
      delayMs = baseDelayMs / 1.5
    } else if (speedCurve === 'slow') {
      delayMs = baseDelayMs / 0.65
    } else if (speedCurve === 'ease') {
      // Smooth turnaround slowdown: slower near leg boundaries (0 and 1), brisker in the middle (0.5)
      const cosVal = Math.cos(entry.legPos * Math.PI)
      const multiplier = 0.55 + 1.15 * cosVal * cosVal
      delayMs = baseDelayMs * multiplier
    }

    return {
      canvas: entry.frame.canvas,
      imageData: entry.frame.imageData,
      phase: entry.phase,
      delayMs: clamp(Math.round(delayMs), 20, 420),
      sourceTimeSec: entry.frame.sourceTimeSec,
    }
  })
}

function readVideoMetadata(file: File): Promise<VideoSource> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    let settled = false
    const cleanupVideo = () => {
      window.clearTimeout(timer)
      video.onloadedmetadata = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
    }

    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      cleanupVideo()
      URL.revokeObjectURL(url)
      reject(new Error('timeout'))
    }, 6000)

    video.onloadedmetadata = () => {
      if (settled) return
      settled = true
      const width = video.videoWidth || 0
      const height = video.videoHeight || 0
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
      cleanupVideo()
      if (width <= 0 || height <= 0 || duration <= 0) {
        URL.revokeObjectURL(url)
        reject(new Error('invalid'))
        return
      }
      resolve({
        kind: 'file',
        name: file.name,
        size: file.size,
        width,
        height,
        duration,
        url,
      })
    }

    video.onerror = () => {
      if (settled) return
      settled = true
      cleanupVideo()
      URL.revokeObjectURL(url)
      reject(new Error('error'))
    }

    video.src = url
  })
}

function waitVideoLoadedData(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    if (video.readyState >= 2) {
      resolve()
      return
    }
    const onReady = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Video decode failed'))
    }
    const timer = window.setTimeout(() => {
      cleanup()
      resolve()
    }, 6000)
    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('canplay', onReady)
      video.removeEventListener('error', onError)
    }
    video.addEventListener('loadeddata', onReady, { once: true })
    video.addEventListener('canplay', onReady, { once: true })
    video.addEventListener('error', onError, { once: true })
  })
}

export function VideoBoomerangLoopTool() {
  const copy = useLocalizedCopy(COPY)

  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const sourceUrlRef = useRef<string | null>(null)
  const exportUrlRef = useRef<string | null>(null)
  const extractAbortRef = useRef<AbortController | null>(null)
  const exportAbortRef = useRef<AbortController | null>(null)

  const [source, setSource] = useState<VideoSource | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Trim & loop parameters
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [loopMode, setLoopMode] = useState<LoopMode>('boomerang')
  const [pauseFrames, setPauseFrames] = useState(2)
  const [crossfadeFrames, setCrossfadeFrames] = useState(10)
  const [speedCurve, setSpeedCurve] = useState<SpeedCurve>('ease')
  const [maxSide, setMaxSide] = useState<number>(720)
  const [fps, setFps] = useState<number>(15)
  const [gifColors, setGifColors] = useState<number>(128)
  const [webmDoubleCycle, setWebmDoubleCycle] = useState(true)

  // Extraction state
  const [extracting, setExtracting] = useState(false)
  const [extractProgress, setExtractProgress] = useState(0)
  const [loopBuffer, setLoopBuffer] = useState<LoopBuffer | null>(null)

  // Interactive player state
  const [isPlaying, setIsPlaying] = useState(true)
  const [currentFrameIdx, setCurrentFrameIdx] = useState(0)

  // Export state
  const [exportingKind, setExportingKind] = useState<ExportKind | null>(null)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportResult, setExportResult] = useState<ExportResult | null>(null)

  const revokeSourceUrl = useCallback(() => {
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current)
      sourceUrlRef.current = null
    }
  }, [])

  const revokeExportUrl = useCallback(() => {
    if (exportUrlRef.current) {
      URL.revokeObjectURL(exportUrlRef.current)
      exportUrlRef.current = null
    }
  }, [])

  // Cleanup all object URLs and abort controllers on unmount
  useEffect(() => {
    return () => {
      extractAbortRef.current?.abort()
      exportAbortRef.current?.abort()
      revokeSourceUrl()
      revokeExportUrl()
    }
  }, [revokeExportUrl, revokeSourceUrl])

  const currentSignature = useMemo(() => {
    if (!source) return ''
    return [
      source.kind,
      source.name,
      source.size,
      startSec.toFixed(2),
      endSec.toFixed(2),
      loopMode,
      pauseFrames,
      crossfadeFrames,
      speedCurve,
      maxSide,
      fps,
    ].join('|')
  }, [
    source,
    startSec,
    endSec,
    loopMode,
    pauseFrames,
    crossfadeFrames,
    speedCurve,
    maxSide,
    fps,
  ])

  const isBufferOutOfSync = Boolean(
    source && loopBuffer && loopBuffer.signature !== currentSignature,
  )

  const estimatedCounts = useMemo(
    () =>
      estimateOutputFrameCount(
        startSec,
        endSec,
        fps,
        loopMode,
        pauseFrames,
        crossfadeFrames,
      ),
    [startSec, endSec, fps, loopMode, pauseFrames, crossfadeFrames],
  )

  // Core extraction & loop buffer builder
  const runExtraction = useCallback(
    async (
      targetSource: VideoSource,
      params: {
        start: number
        end: number
        mode: LoopMode
        pause: number
        xfade: number
        curve: SpeedCurve
        maxSide: number
        targetFps: number
      },
    ) => {
      extractAbortRef.current?.abort()
      const controller = new AbortController()
      extractAbortRef.current = controller
      const { signal } = controller

      setErrorMsg(null)
      setExtracting(true)
      setExtractProgress(2)

      const srcW = Math.max(64, targetSource.width)
      const srcH = Math.max(64, targetSource.height)
      const longest = Math.max(srcW, srcH)
      const limit = params.maxSide > 0 ? params.maxSide : MAX_ORIGINAL_SIDE
      const scale = Math.min(1, limit / longest)
      const targetWidth = ensureEven(Math.round(srcW * scale), 64)
      const targetHeight = ensureEven(Math.round(srcH * scale), 64)

      const segDuration = Math.max(MIN_SEGMENT_SEC, params.end - params.start)
      const baseCount = Math.max(
        2,
        Math.min(240, Math.round(segDuration * params.targetFps) + 1),
      )

      const baseFrames: BaseFrame[] = []
      let tempVideo: HTMLVideoElement | null = null

      try {
        if (targetSource.kind === 'file') {
          if (!targetSource.url) {
            throw new Error(copy.errDecodeVideo)
          }
          tempVideo = document.createElement('video')
          tempVideo.src = targetSource.url
          tempVideo.muted = true
          tempVideo.playsInline = true
          tempVideo.preload = 'auto'
          tempVideo.load()
          await waitVideoLoadedData(tempVideo)

          for (let i = 0; i < baseCount; i++) {
            if (signal.aborted) return
            const t =
              params.start +
              (i / Math.max(1, baseCount - 1)) * (params.end - params.start)
            await seekVideoElement(tempVideo, t)
            if (signal.aborted) return

            const frameCanvas = document.createElement('canvas')
            frameCanvas.width = targetWidth
            frameCanvas.height = targetHeight
            const fctx = frameCanvas.getContext('2d', { willReadFrequently: true })
            if (!fctx) throw new Error(copy.errCanvasUnavailable)
            fctx.drawImage(tempVideo, 0, 0, targetWidth, targetHeight)
            const imageData = fctx.getImageData(0, 0, targetWidth, targetHeight)
            baseFrames.push({
              canvas: frameCanvas,
              imageData,
              sourceTimeSec: t,
            })

            setExtractProgress(Math.round(((i + 1) / baseCount) * 88))
            if (i % 4 === 3) await yieldFrame()
          }
        } else {
          // Procedural 3-second kinetic demo
          for (let i = 0; i < baseCount; i++) {
            if (signal.aborted) return
            const t =
              params.start +
              (i / Math.max(1, baseCount - 1)) * (params.end - params.start)
            const frameCanvas = document.createElement('canvas')
            frameCanvas.width = targetWidth
            frameCanvas.height = targetHeight
            const fctx = frameCanvas.getContext('2d', { willReadFrequently: true })
            if (!fctx) throw new Error(copy.errCanvasUnavailable)
            drawDemoFrame(fctx, targetWidth, targetHeight, t, targetSource.duration)
            const imageData = fctx.getImageData(0, 0, targetWidth, targetHeight)
            baseFrames.push({
              canvas: frameCanvas,
              imageData,
              sourceTimeSec: t,
            })

            setExtractProgress(Math.round(((i + 1) / baseCount) * 88))
            if (i % 6 === 5) await yieldFrame()
          }
        }

        if (signal.aborted) return
        setExtractProgress(94)
        await yieldFrame()

        const sequenced = buildLoopSequence(baseFrames, {
          width: targetWidth,
          height: targetHeight,
          fps: params.targetFps,
          loopMode: params.mode,
          pauseFrames: params.pause,
          crossfadeFrames: params.xfade,
          speedCurve: params.curve,
        })

        if (signal.aborted) return

        const totalDurationSec =
          sequenced.reduce((acc, item) => acc + item.delayMs, 0) / 1000
        const sig = [
          targetSource.kind,
          targetSource.name,
          targetSource.size,
          params.start.toFixed(2),
          params.end.toFixed(2),
          params.mode,
          params.pause,
          params.xfade,
          params.curve,
          params.maxSide,
          params.targetFps,
        ].join('|')

        setLoopBuffer({
          frames: sequenced,
          width: targetWidth,
          height: targetHeight,
          totalDurationSec,
          baseFrameCount: baseFrames.length,
          signature: sig,
        })
        setCurrentFrameIdx(0)
        setIsPlaying(true)
        setExtractProgress(100)
      } catch (err) {
        if (signal.aborted) return
        setErrorMsg(err instanceof Error && err.message ? err.message : copy.errExtractionFailed)
      } finally {
        if (tempVideo) {
          tempVideo.removeAttribute('src')
          tempVideo.load()
        }
        if (extractAbortRef.current === controller) {
          extractAbortRef.current = null
          setExtracting(false)
        }
      }
    },
    [copy.errCanvasUnavailable, copy.errDecodeVideo, copy.errExtractionFailed],
  )

  const handleLoadFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)) {
        setErrorMsg(copy.errUnsupportedVideo)
        return
      }
      setErrorMsg(null)
      extractAbortRef.current?.abort()
      exportAbortRef.current?.abort()
      revokeExportUrl()
      setExportResult(null)

      try {
        const meta = await readVideoMetadata(file)
        revokeSourceUrl()
        sourceUrlRef.current = meta.url ?? null

        const initialStart = 0
        const initialEnd = Number(Math.min(meta.duration, Math.min(4, MAX_SEGMENT_SEC)).toFixed(2))
        const safeEnd = Math.max(
          Math.min(meta.duration, MIN_SEGMENT_SEC),
          initialEnd,
        )

        setSource(meta)
        setStartSec(initialStart)
        setEndSec(safeEnd)
        setLoopBuffer(null)

        void runExtraction(meta, {
          start: initialStart,
          end: safeEnd,
          mode: loopMode,
          pause: pauseFrames,
          xfade: crossfadeFrames,
          curve: speedCurve,
          maxSide,
          targetFps: fps,
        })
      } catch {
        setErrorMsg(copy.errDecodeVideo)
      }
    },
    [
      copy.errDecodeVideo,
      copy.errUnsupportedVideo,
      crossfadeFrames,
      fps,
      loopMode,
      maxSide,
      pauseFrames,
      revokeExportUrl,
      revokeSourceUrl,
      runExtraction,
      speedCurve,
    ],
  )

  const handleLoadDemo = useCallback(() => {
    setErrorMsg(null)
    extractAbortRef.current?.abort()
    exportAbortRef.current?.abort()
    revokeSourceUrl()
    revokeExportUrl()
    setExportResult(null)

    const demoSource: VideoSource = {
      kind: 'demo',
      name: copy.demoSourceName,
      size: 0,
      width: DEMO_WIDTH,
      height: DEMO_HEIGHT,
      duration: DEMO_DURATION_SEC,
    }
    setSource(demoSource)
    setStartSec(0)
    setEndSec(DEMO_DURATION_SEC)
    setLoopBuffer(null)

    void runExtraction(demoSource, {
      start: 0,
      end: DEMO_DURATION_SEC,
      mode: loopMode,
      pause: pauseFrames,
      xfade: crossfadeFrames,
      curve: speedCurve,
      maxSide,
      targetFps: fps,
    })
  }, [
    copy.demoSourceName,
    crossfadeFrames,
    fps,
    loopMode,
    maxSide,
    pauseFrames,
    revokeExportUrl,
    revokeSourceUrl,
    runExtraction,
    speedCurve,
  ])

  const handleClearSource = useCallback(() => {
    extractAbortRef.current?.abort()
    exportAbortRef.current?.abort()
    revokeSourceUrl()
    revokeExportUrl()
    setSource(null)
    setLoopBuffer(null)
    setExportResult(null)
    setErrorMsg(null)
    setExtracting(false)
    setExportingKind(null)
    setCurrentFrameIdx(0)
  }, [revokeExportUrl, revokeSourceUrl])

  const stage = useVideoStageInput({
    onFile: handleLoadFile,
    hasVideo: Boolean(source),
  })

  // Trim start/end clamping (max 10s segment)
  const updateStartSec = (nextRaw: number) => {
    if (!source) return
    const dur = source.duration
    const minSpan = Math.min(MIN_SEGMENT_SEC, dur)
    const nextStart = clamp(Number(nextRaw.toFixed(2)), 0, Math.max(0, dur - minSpan))
    let nextEnd = endSec
    if (nextEnd - nextStart < minSpan) {
      nextEnd = Math.min(dur, nextStart + minSpan)
    }
    if (nextEnd - nextStart > MAX_SEGMENT_SEC) {
      nextEnd = Math.min(dur, nextStart + MAX_SEGMENT_SEC)
    }
    setStartSec(Number(nextStart.toFixed(2)))
    setEndSec(Number(nextEnd.toFixed(2)))
  }

  const updateEndSec = (nextRaw: number) => {
    if (!source) return
    const dur = source.duration
    const minSpan = Math.min(MIN_SEGMENT_SEC, dur)
    const nextEnd = clamp(Number(nextRaw.toFixed(2)), minSpan, dur)
    let nextStart = startSec
    if (nextEnd - nextStart < minSpan) {
      nextStart = Math.max(0, nextEnd - minSpan)
    }
    if (nextEnd - nextStart > MAX_SEGMENT_SEC) {
      nextStart = Math.max(0, nextEnd - MAX_SEGMENT_SEC)
    }
    setStartSec(Number(nextStart.toFixed(2)))
    setEndSec(Number(nextEnd.toFixed(2)))
  }

  const handleBuildClick = () => {
    if (!source) return
    void runExtraction(source, {
      start: startSec,
      end: endSec,
      mode: loopMode,
      pause: pauseFrames,
      xfade: crossfadeFrames,
      curve: speedCurve,
      maxSide,
      targetFps: fps,
    })
  }

  // Paint the current frame onto the interactive preview canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !loopBuffer || loopBuffer.frames.length === 0) return
    const safeIdx = clamp(currentFrameIdx, 0, loopBuffer.frames.length - 1)
    const frame = loopBuffer.frames[safeIdx]
    if (canvas.width !== loopBuffer.width || canvas.height !== loopBuffer.height) {
      canvas.width = loopBuffer.width
      canvas.height = loopBuffer.height
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(frame.canvas, 0, 0)
  }, [loopBuffer, currentFrameIdx])

  // Real-time variable-delay playback loop via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying || !loopBuffer || loopBuffer.frames.length <= 1) return

    let rafId = 0
    let lastTs = 0
    let elapsedMs = 0
    let idx = clamp(currentFrameIdx, 0, loopBuffer.frames.length - 1)

    const tick = (ts: number) => {
      if (lastTs === 0) {
        lastTs = ts
      }
      const dt = Math.min(120, ts - lastTs)
      lastTs = ts
      elapsedMs += dt

      const currentDelay = loopBuffer.frames[idx]?.delayMs ?? 66
      if (elapsedMs >= currentDelay) {
        elapsedMs -= currentDelay
        idx = (idx + 1) % loopBuffer.frames.length
        setCurrentFrameIdx(idx)
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, loopBuffer])

  const stepFrame = (delta: number) => {
    if (!loopBuffer || loopBuffer.frames.length === 0) return
    setIsPlaying(false)
    setCurrentFrameIdx((prev) => {
      const len = loopBuffer.frames.length
      return (prev + delta + len) % len
    })
  }

  const commitExportResult = useCallback(
    (result: Omit<ExportResult, 'url'>) => {
      revokeExportUrl()
      const url = URL.createObjectURL(result.blob)
      exportUrlRef.current = url
      setExportResult({ ...result, url })
    },
    [revokeExportUrl],
  )

  // Export 1: Animated GIF using gifenc
  const handleExportGif = async () => {
    if (!loopBuffer || !source || loopBuffer.frames.length === 0) return
    exportAbortRef.current?.abort()
    const controller = new AbortController()
    exportAbortRef.current = controller
    const { signal } = controller

    setErrorMsg(null)
    setExportingKind('gif')
    setExportProgress(2)

    try {
      const gifencMod = await import('gifenc')
      const gifenc =
        (gifencMod as unknown as { default?: typeof gifencMod }).default ?? gifencMod
      const { GIFEncoder, applyPalette, quantize } = gifenc
      const gif = GIFEncoder()

      const frames = loopBuffer.frames
      for (let i = 0; i < frames.length; i++) {
        if (signal.aborted) return
        const frame = frames[i]
        const palette = quantize(frame.imageData.data, gifColors)
        const indexed = applyPalette(frame.imageData.data, palette)
        gif.writeFrame(indexed, loopBuffer.width, loopBuffer.height, {
          palette,
          delay: Math.max(20, Math.round(frame.delayMs)),
          repeat: 0,
        })
        setExportProgress(Math.round(((i + 1) / frames.length) * 95))
        if (i % 4 === 3) await yieldFrame()
      }

      if (signal.aborted) return
      gif.finish()
      const bytes = gif.bytes()
      const copyBytes = new Uint8Array(bytes.byteLength)
      copyBytes.set(bytes)
      const blob = new Blob([copyBytes.buffer], { type: 'image/gif' })

      commitExportResult({
        kind: 'gif',
        blob,
        filename: buildOutputFilename(source.name, `-${loopMode}`, 'gif'),
        width: loopBuffer.width,
        height: loopBuffer.height,
        frameCount: frames.length,
        durationSec: loopBuffer.totalDurationSec,
      })
      setExportProgress(100)
    } catch (err) {
      if (signal.aborted) return
      setErrorMsg(err instanceof Error && err.message ? err.message : copy.errExportFailed)
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null
        setExportingKind(null)
      }
    }
  }

  // Export 2: WebM Video via canvas.captureStream(fps) + MediaRecorder
  const handleExportWebm = async () => {
    if (!loopBuffer || !source || loopBuffer.frames.length === 0) return
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg(copy.errNoMediaRecorder)
      return
    }

    exportAbortRef.current?.abort()
    const controller = new AbortController()
    exportAbortRef.current = controller
    const { signal } = controller

    setErrorMsg(null)
    setExportingKind('webm')
    setExportProgress(2)

    const recCanvas = document.createElement('canvas')
    recCanvas.width = loopBuffer.width
    recCanvas.height = loopBuffer.height
    const recCtx = recCanvas.getContext('2d')

    if (!recCtx || typeof recCanvas.captureStream !== 'function') {
      setExportingKind(null)
      setErrorMsg(copy.errNoMediaRecorder)
      return
    }

    const stream = recCanvas.captureStream(fps)
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm'

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 4_000_000,
      })
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data)
      }

      const stopped = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }))
        recorder.onerror = () => reject(new Error(copy.errExportFailed))
      })

      const cycles = webmDoubleCycle ? 2 : 1
      const totalSteps = loopBuffer.frames.length * cycles

      // Paint first frame before starting recorder so frame 0 is crisp
      recCtx.drawImage(loopBuffer.frames[0].canvas, 0, 0)
      recorder.start()

      let step = 0
      for (let c = 0; c < cycles; c++) {
        for (let i = 0; i < loopBuffer.frames.length; i++) {
          if (signal.aborted) {
            if (recorder.state !== 'inactive') recorder.stop()
            return
          }
          const frame = loopBuffer.frames[i]
          recCtx.clearRect(0, 0, recCanvas.width, recCanvas.height)
          recCtx.drawImage(frame.canvas, 0, 0)
          step++
          setExportProgress(Math.min(96, Math.round((step / totalSteps) * 96)))
          await waitMs(frame.delayMs, signal)
        }
      }

      if (recorder.state !== 'inactive') {
        recorder.stop()
      }
      const blob = await stopped
      if (signal.aborted) return

      commitExportResult({
        kind: 'webm',
        blob,
        filename: buildOutputFilename(source.name, `-${loopMode}`, 'webm'),
        width: loopBuffer.width,
        height: loopBuffer.height,
        frameCount: totalSteps,
        durationSec: loopBuffer.totalDurationSec * cycles,
      })
      setExportProgress(100)
    } catch (err) {
      if (signal.aborted) return
      setErrorMsg(err instanceof Error && err.message ? err.message : copy.errExportFailed)
    } finally {
      for (const track of stream.getTracks()) {
        track.stop()
      }
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null
        setExportingKind(null)
      }
    }
  }

  // Export 3: Contact Strip PNG (up to 12 horizontally tiled keyframes)
  const handleExportContactStrip = async () => {
    if (!loopBuffer || !source || loopBuffer.frames.length === 0) return

    setErrorMsg(null)
    setExportingKind('strip')
    setExportProgress(25)

    try {
      const frames = loopBuffer.frames
      const maxTiles = Math.min(12, frames.length)
      const sampledIndices: number[] = []
      if (maxTiles === 1) {
        sampledIndices.push(0)
      } else {
        for (let i = 0; i < maxTiles; i++) {
          const idx = Math.round((i / (maxTiles - 1)) * (frames.length - 1))
          sampledIndices.push(idx)
        }
      }

      const tileWidth = clamp(Math.round(loopBuffer.width * 0.45), 140, 220)
      const tileHeight = Math.max(
        60,
        Math.round(tileWidth * (loopBuffer.height / Math.max(1, loopBuffer.width))),
      )
      const pad = 12
      const headerHeight = 52
      const stripWidth = pad + maxTiles * (tileWidth + pad)
      const stripHeight = headerHeight + pad + tileHeight + pad

      const stripCanvas = document.createElement('canvas')
      stripCanvas.width = stripWidth
      stripCanvas.height = stripHeight
      const ctx = stripCanvas.getContext('2d')
      if (!ctx) throw new Error(copy.errCanvasUnavailable)

      // Dark studio film-strip background
      ctx.fillStyle = '#14171c'
      ctx.fillRect(0, 0, stripWidth, stripHeight)

      // Header bar
      ctx.fillStyle = '#f4ecdc'
      ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillText(
        `${copy.stripHeaderTitle} · ${loopMode.toUpperCase()}`,
        pad,
        24,
      )
      ctx.fillStyle = '#a4abb6'
      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillText(
        `${source.name}  ·  ${loopBuffer.width}×${loopBuffer.height}  ·  ${frames.length} frames (${loopBuffer.totalDurationSec.toFixed(2)}s)  ·  ${maxTiles} keyframes`,
        pad,
        42,
      )

      setExportProgress(60)
      await yieldFrame()

      for (let i = 0; i < sampledIndices.length; i++) {
        const fIdx = sampledIndices[i]
        const frame = frames[fIdx]
        const x = pad + i * (tileWidth + pad)
        const y = headerHeight + pad

        ctx.drawImage(frame.canvas, x, y, tileWidth, tileHeight)
        ctx.strokeStyle = 'rgba(244, 236, 220, 0.2)'
        ctx.lineWidth = 1
        ctx.strokeRect(x + 0.5, y + 0.5, tileWidth - 1, tileHeight - 1)

        // Top-left frame index badge
        const idxLabel = `#${String(fIdx + 1).padStart(2, '0')}`
        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
        const idxW = ctx.measureText(idxLabel).width + 10
        ctx.fillStyle = 'rgba(15, 19, 26, 0.82)'
        ctx.fillRect(x + 5, y + 5, idxW, 17)
        ctx.fillStyle = '#f4ecdc'
        ctx.fillText(idxLabel, x + 10, y + 17)

        // Bottom-right phase tag
        const phaseTag =
          frame.phase === 'forward'
            ? 'FWD'
            : frame.phase === 'reverse'
              ? 'REV'
              : 'XFADE'
        const phaseColor =
          frame.phase === 'forward'
            ? '#d4603e'
            : frame.phase === 'reverse'
              ? '#3f76a8'
              : '#2f8a5c'
        const tagW = ctx.measureText(phaseTag).width + 10
        ctx.fillStyle = phaseColor
        ctx.fillRect(x + tileWidth - tagW - 5, y + tileHeight - 22, tagW, 17)
        ctx.fillStyle = '#f8f5ee'
        ctx.fillText(phaseTag, x + tileWidth - tagW, y + tileHeight - 10)
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        stripCanvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else reject(new Error(copy.errExportFailed))
          },
          'image/png',
        )
      })

      commitExportResult({
        kind: 'strip',
        blob,
        filename: buildOutputFilename(source.name, `-${loopMode}-strip`, 'png'),
        width: stripWidth,
        height: stripHeight,
        frameCount: maxTiles,
      })
      setExportProgress(100)
    } catch (err) {
      setErrorMsg(err instanceof Error && err.message ? err.message : copy.errExportFailed)
    } finally {
      setExportingKind(null)
    }
  }

  const activeFrame =
    loopBuffer && loopBuffer.frames.length > 0
      ? loopBuffer.frames[clamp(currentFrameIdx, 0, loopBuffer.frames.length - 1)]
      : null

  const activePhaseBadge = useMemo(() => {
    if (!activeFrame) return null
    if (activeFrame.phase === 'forward') {
      return { label: copy.phaseForward, tone: 'accent' as const }
    }
    if (activeFrame.phase === 'reverse') {
      return { label: copy.phaseReverse, tone: 'accent2' as const }
    }
    return { label: copy.phaseCrossfade, tone: 'success' as const }
  }, [activeFrame, copy.phaseCrossfade, copy.phaseForward, copy.phaseReverse])

  const loopModes: Array<{ id: LoopMode; label: string; desc: string }> = [
    { id: 'boomerang', label: copy.modeBoomerang, desc: copy.modeBoomerangDesc },
    { id: 'reverse', label: copy.modeReverse, desc: copy.modeReverseDesc },
    { id: 'pingpong', label: copy.modePingpong, desc: copy.modePingpongDesc },
    { id: 'crossfade', label: copy.modeCrossfade, desc: copy.modeCrossfadeDesc },
  ]

  const busy = extracting || exportingKind !== null
  const activeModeMeta = loopModes.find((m) => m.id === loopMode) ?? loopModes[0]
  const displayError = errorMsg ?? stage.fileError

  return (
    <div className="relative flex flex-1 flex-col gap-5" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="video/*"
        onChange={stage.onInputChange}
        className="hidden"
      />

      {/* Full-Stage Drag Overlay */}
      {stage.draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/92 backdrop-blur-[2px]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <Repeat className="h-9 w-9 text-[var(--pt-accent)]" />
            <span className="text-sm font-bold text-[var(--pt-ink)]">
              {stage.stageCopy.dropOverlay}
            </span>
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Boomerang & Loop Landing Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Loop Preview Deck */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Film className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.sourceEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {maxSide > 0 ? `≤${maxSide}px` : copy.sizeOriginal} · {fps} FPS
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col items-center justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span>{activeModeMeta.label}</span>
                  <span>GIF · WEBM · STRIP</span>
                </div>

                <div className="flex flex-col items-center gap-1.5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[var(--pt-accent)]">
                    <Repeat className="h-5 w-5" />
                  </div>
                  <span className="pt-mono text-xs font-bold text-white">
                    {activeModeMeta.desc}
                  </span>
                  <span className="pt-mono text-[0.75rem] text-white/60">
                    {stage.stageCopy.dropHint}
                  </span>
                </div>

                {/* Phase track preview */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      'h-full bg-[var(--pt-accent)] transition-all',
                      loopMode === 'reverse' ? 'w-0' : loopMode === 'crossfade' ? 'w-3/4' : 'w-1/2',
                    )}
                  />
                  <div
                    className={cn(
                      'h-full transition-all',
                      loopMode === 'crossfade'
                        ? 'w-1/4 bg-[var(--pt-success)]'
                        : 'flex-1 bg-[var(--pt-accent-2)]',
                    )}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>MP4 · WEBM · MOV</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {copy.chooseVideoBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Repeat className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {loopMode}
              </span>
            </div>

            {/* RIGHT CARD — Pre-load Loop Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.loopModeLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  {loopModes.map((mode) => (
                    <ToolButton
                      key={mode.id}
                      size="sm"
                      variant={loopMode === mode.id ? 'primary' : 'secondary'}
                      onClick={() => setLoopMode(mode.id)}
                    >
                      {mode.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.maxSideLabel}>
                <div className="grid grid-cols-4 gap-1">
                  {MAX_SIDE_OPTIONS.map((size) => (
                    <ToolButton
                      key={size}
                      size="sm"
                      variant={maxSide === size ? 'primary' : 'secondary'}
                      onClick={() => setMaxSide(size)}
                    >
                      {size > 0 ? `${size}px` : copy.sizeOriginal}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.fpsLabel}>
                <div className="flex flex-wrap gap-1">
                  {FPS_OPTIONS.map((rate) => (
                    <ToolButton
                      key={rate}
                      size="sm"
                      variant={fps === rate ? 'primary' : 'secondary'}
                      onClick={() => setFps(rate)}
                    >
                      {rate} FPS
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Drop Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Repeat className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
            </button>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
              disabled={busy}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.chooseVideoBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={handleLoadDemo}
              disabled={busy}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemoBtn}</span>
            </ToolButton>
          </div>

          {displayError && (
            <div
              role="alert"
              className="flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span>{displayError}</span>
              {errorMsg && (
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="cursor-pointer p-0.5 hover:opacity-75"
                  aria-label={copy.clearOutputBtn}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Compact Source Bar + Studio */}
      {source && (
        <ToolPanel
          eyebrow={copy.sourceEyebrow}
          title={copy.sourceTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={stage.openFilePicker}
                disabled={busy}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.replaceVideoBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleLoadDemo}
                disabled={busy}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadDemoBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleClearSource}
                disabled={busy}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearSourceBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 px-3.5 py-2.5"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]">
                {source.kind === 'demo' ? (
                  <Sparkles className="h-4 w-4" />
                ) : (
                  <Video className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {source.name}
                  </span>
                  <ToolBadge tone={source.kind === 'demo' ? 'accent2' : 'neutral'}>
                    {source.kind === 'demo' ? copy.demoTag : copy.localFileTag}
                  </ToolBadge>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-3 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <span>
                    {source.width} × {source.height}
                  </span>
                  <span>{source.duration.toFixed(2)} s</span>
                  {source.size > 0 && <span>{formatBytes(source.size)}</span>}
                </div>
              </div>
            </div>

            {loopBuffer && (
              <ToolBadge tone={isBufferOutOfSync ? 'accent' : 'success'}>
                {isBufferOutOfSync ? copy.outOfSyncBadge : copy.syncedBadge}
              </ToolBadge>
            )}
          </div>

          {displayError && (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span>{displayError}</span>
              {errorMsg && (
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="cursor-pointer p-0.5 hover:opacity-75"
                  aria-label={copy.clearOutputBtn}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </ToolPanel>
      )}

      {/* Section 2: Studio Controls + Interactive Live Preview */}
      {source && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Trim, Loop Architecture & Timing */}
          <ToolPanel
            className="lg:col-span-5"
            eyebrow={copy.controlsEyebrow}
            title={copy.controlsTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleBuildClick}
                disabled={busy}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', extracting && 'animate-spin')} />
                <span>{loopBuffer ? copy.rebuildLoopBtn : copy.buildLoopBtn}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              {/* Trim Range Controls */}
              <div
                className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{copy.trimSectionLabel}</span>
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.maxWindowHint}
                  </span>
                </div>

                {/* Visual timeline track */}
                <div className="relative h-2.5 w-full overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                  <div
                    className="absolute inset-y-0 bg-[var(--pt-accent)]"
                    style={{
                      left: `${(startSec / Math.max(0.01, source.duration)) * 100}%`,
                      width: `${Math.max(
                        2,
                        ((endSec - startSec) / Math.max(0.01, source.duration)) * 100,
                      )}%`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.startTimeLabel}>
                    <div className="space-y-1.5">
                      <ToolInput
                        type="number"
                        min={0}
                        max={Number(
                          Math.max(0, source.duration - MIN_SEGMENT_SEC).toFixed(2),
                        )}
                        step={0.1}
                        value={startSec}
                        onChange={(e) => updateStartSec(Number(e.target.value) || 0)}
                        disabled={busy}
                        className="w-full pt-mono text-xs"
                      />
                      <input
                        type="range"
                        min={0}
                        max={source.duration}
                        step={0.05}
                        value={startSec}
                        onChange={(e) => updateStartSec(Number(e.target.value))}
                        disabled={busy}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </div>
                  </ToolField>

                  <ToolField label={copy.endTimeLabel}>
                    <div className="space-y-1.5">
                      <ToolInput
                        type="number"
                        min={MIN_SEGMENT_SEC}
                        max={Number(source.duration.toFixed(2))}
                        step={0.1}
                        value={endSec}
                        onChange={(e) => updateEndSec(Number(e.target.value) || MIN_SEGMENT_SEC)}
                        disabled={busy}
                        className="w-full pt-mono text-xs"
                      />
                      <input
                        type="range"
                        min={0}
                        max={source.duration}
                        step={0.05}
                        value={endSec}
                        onChange={(e) => updateEndSec(Number(e.target.value))}
                        disabled={busy}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </div>
                  </ToolField>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <ToolBadge tone="neutral">
                    {copy.segmentDurationLabel}: {(endSec - startSec).toFixed(2)}s
                  </ToolBadge>
                  <ToolBadge tone="accent2">
                    {copy.estimatedFramesBadge(estimatedCounts.outputCount)}
                  </ToolBadge>
                </div>
              </div>

              {/* Loop Mode Selector (4 Modes) */}
              <ToolField label={copy.loopModeLabel}>
                <div className="grid grid-cols-2 gap-2">
                  {loopModes.map((mode) => {
                    const active = loopMode === mode.id
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setLoopMode(mode.id)}
                        className={cn(
                          'flex cursor-pointer flex-col items-start gap-0.5 border p-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/12 text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 text-[var(--pt-ink)] hover:border-[var(--pt-accent)]/60',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="text-xs font-bold">{mode.label}</span>
                          {active && (
                            <Repeat className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                          )}
                        </div>
                        <span className="text-xs leading-snug text-[var(--pt-ink-muted)]">
                          {mode.desc}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              {/* Mode-specific fine tuning */}
              {(loopMode === 'boomerang' || loopMode === 'pingpong') && (
                <ToolField label={copy.pauseFramesLabel(pauseFrames)}>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={pauseFrames}
                    onChange={(e) => setPauseFrames(Number(e.target.value))}
                    disabled={busy}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {loopMode === 'crossfade' && (
                <ToolField label={copy.crossfadeFramesLabel(crossfadeFrames)}>
                  <input
                    type="range"
                    min={4}
                    max={20}
                    step={1}
                    value={crossfadeFrames}
                    onChange={(e) => setCrossfadeFrames(Number(e.target.value))}
                    disabled={busy}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {/* Speed Curve */}
              <ToolField label={copy.speedCurveLabel}>
                <ToolSelect
                  value={speedCurve}
                  onChange={(e) => setSpeedCurve(e.target.value as SpeedCurve)}
                  disabled={busy}
                >
                  <option value="linear">{copy.speedLinear}</option>
                  <option value="ease">{copy.speedEase}</option>
                  <option value="fast">{copy.speedFast}</option>
                  <option value="slow">{copy.speedSlow}</option>
                </ToolSelect>
              </ToolField>

              {/* Output Width, FPS, GIF Palette */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <ToolField label={copy.maxSideLabel}>
                  <ToolSelect
                    value={String(maxSide)}
                    onChange={(e) => setMaxSide(Number(e.target.value))}
                    disabled={busy}
                  >
                    {MAX_SIDE_OPTIONS.map((size) => (
                      <option key={size} value={String(size)}>
                        {size > 0
                          ? `≤ ${size} px`
                          : `${copy.sizeOriginal} (≤${MAX_ORIGINAL_SIDE}px)`}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.fpsLabel}>
                  <ToolSelect
                    value={String(fps)}
                    onChange={(e) => setFps(Number(e.target.value))}
                    disabled={busy}
                  >
                    {FPS_OPTIONS.map((rate) => (
                      <option key={rate} value={String(rate)}>
                        {rate} FPS
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.gifColorsLabel}>
                  <ToolSelect
                    value={String(gifColors)}
                    onChange={(e) => setGifColors(Number(e.target.value))}
                    disabled={busy}
                  >
                    {COLOR_OPTIONS.map((c) => (
                      <option key={c} value={String(c)}>
                        {c}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
              </div>

              {/* Extraction Progress Bar */}
              {extracting && (
                <div
                  className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--pt-ink)]">
                      {copy.buildingLabel}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="pt-mono font-bold text-[var(--pt-accent)]">
                        {extractProgress}%
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => extractAbortRef.current?.abort()}
                      >
                        {copy.cancelBtn}
                      </ToolButton>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden bg-[var(--pt-surface)]">
                    <div
                      className="h-full bg-[var(--pt-accent)] transition-[width] duration-150"
                      style={{ width: `${extractProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Right Column: Live Interactive Preview Player & Exports */}
          <div className="space-y-5 lg:col-span-7">
            <ToolPanel
              eyebrow={copy.previewEyebrow}
              title={copy.previewTitle}
              actions={
                loopBuffer ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activePhaseBadge && (
                      <ToolBadge tone={activePhaseBadge.tone}>
                        {activePhaseBadge.label}
                      </ToolBadge>
                    )}
                    <ToolBadge tone="neutral">
                      {loopBuffer.width} × {loopBuffer.height}
                    </ToolBadge>
                  </div>
                ) : undefined
              }
            >
              {loopBuffer && loopBuffer.frames.length > 0 ? (
                <div className="space-y-4">
                  {/* Canvas Viewport */}
                  <div
                    className="relative flex min-h-[220px] items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#0f131a] p-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <canvas
                      ref={previewCanvasRef}
                      className="max-h-[360px] max-w-full object-contain"
                    />
                  </div>

                  {/* Phase-colored Visual Timeline Bar + Scrubber */}
                  <div className="space-y-2">
                    <div className="relative flex h-2.5 w-full overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                      {loopBuffer.frames.map((frame, i) => {
                        const phaseBg =
                          frame.phase === 'forward'
                            ? 'bg-[var(--pt-accent)]'
                            : frame.phase === 'reverse'
                              ? 'bg-[var(--pt-accent-2)]'
                              : 'bg-[var(--pt-success)]'
                        return (
                          <div
                            key={i}
                            className={cn(
                              'h-full flex-1 transition-opacity',
                              phaseBg,
                              i === currentFrameIdx ? 'opacity-100' : 'opacity-40',
                            )}
                          />
                        )
                      })}
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-ink)]"
                        style={{
                          left: `${
                            loopBuffer.frames.length > 1
                              ? (currentFrameIdx / (loopBuffer.frames.length - 1)) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, loopBuffer.frames.length - 1)}
                      step={1}
                      value={clamp(currentFrameIdx, 0, loopBuffer.frames.length - 1)}
                      onChange={(e) => {
                        setIsPlaying(false)
                        setCurrentFrameIdx(Number(e.target.value))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>

                  {/* Playback Transport Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => setIsPlaying((p) => !p)}
                      >
                        {isPlaying ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => stepFrame(-1)}
                        title={copy.prevFrameTitle}
                        aria-label={copy.prevFrameTitle}
                      >
                        <SkipBack className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => stepFrame(1)}
                        title={copy.nextFrameTitle}
                        aria-label={copy.nextFrameTitle}
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>
                        {String(currentFrameIdx + 1).padStart(3, '0')} /{' '}
                        {String(loopBuffer.frames.length).padStart(3, '0')}
                      </span>
                      {activeFrame && (
                        <span>· {activeFrame.delayMs} ms/f</span>
                      )}
                    </div>
                  </div>

                  {/* Live Telemetry Stat Tiles */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <StatTile
                      label={copy.frameCounterLabel}
                      value={`${currentFrameIdx + 1}/${loopBuffer.frames.length}`}
                    />
                    <StatTile
                      label={copy.loopDurationLabel}
                      value={`${loopBuffer.totalDurationSec.toFixed(2)}s`}
                    />
                    <StatTile
                      label={copy.resolutionLabel}
                      value={`${loopBuffer.width}×${loopBuffer.height}`}
                    />
                    <StatTile
                      label={copy.baseFramesLabel}
                      value={loopBuffer.baseFrameCount}
                    />
                  </div>
                </div>
              ) : (
                <div
                  className="flex min-h-[240px] flex-col items-center justify-center gap-3 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-6 text-center"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Repeat className="h-7 w-7 text-[var(--pt-ink-muted)]" />
                  <p className="max-w-sm text-xs text-[var(--pt-ink-muted)]">
                    {extracting ? copy.buildingLabel : copy.emptyPreviewHint}
                  </p>
                </div>
              )}
            </ToolPanel>

            {/* Section 3: 3 Local Export Options */}
            <ToolPanel eyebrow={copy.exportEyebrow} title={copy.exportTitle}>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <ToolButton
                    variant="primary"
                    onClick={() => void handleExportGif()}
                    disabled={!loopBuffer || busy}
                    className="w-full"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{copy.exportGifBtn}</span>
                  </ToolButton>

                  <ToolButton
                    variant="secondary"
                    onClick={() => void handleExportWebm()}
                    disabled={!loopBuffer || busy}
                    className="w-full"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>{copy.exportWebmBtn}</span>
                  </ToolButton>

                  <ToolButton
                    variant="secondary"
                    onClick={() => void handleExportContactStrip()}
                    disabled={!loopBuffer || busy}
                    className="w-full"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{copy.exportStripBtn}</span>
                  </ToolButton>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <ToolToggle
                    checked={webmDoubleCycle}
                    onChange={setWebmDoubleCycle}
                    label={copy.webmDoubleCycleLabel}
                  />
                  {loopBuffer && (
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {copy.exportSummary(gifColors, webmDoubleCycle)}
                    </span>
                  )}
                </div>

                {exportingKind && (
                  <div
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--pt-ink)]">
                        {exportingKind === 'gif'
                          ? copy.exportingGif
                          : exportingKind === 'webm'
                            ? copy.exportingWebm
                            : copy.exportingStrip}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="pt-mono font-bold text-[var(--pt-accent)]">
                          {exportProgress}%
                        </span>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => exportAbortRef.current?.abort()}
                        >
                          {copy.cancelBtn}
                        </ToolButton>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden bg-[var(--pt-surface)]">
                      <div
                        className="h-full bg-[var(--pt-accent-2)] transition-[width] duration-150"
                        style={{ width: `${exportProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </ToolPanel>
          </div>
        </div>
      )}

      {/* Section 4: Export Output Card */}
      {exportResult && (
        <ToolPanel
          eyebrow={copy.outputEyebrow}
          title={copy.outputTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => downloadBlob(exportResult.blob, exportResult.filename)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  revokeExportUrl()
                  setExportResult(null)
                }}
              >
                <X className="h-3.5 w-3.5" />
                <span>{copy.clearOutputBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <StatTile
                label={copy.statFormat}
                value={
                  exportResult.kind === 'gif'
                    ? copy.formatGif
                    : exportResult.kind === 'webm'
                      ? copy.formatWebm
                      : copy.formatStrip
                }
              />
              <StatTile
                label={copy.statSize}
                value={formatBytes(exportResult.blob.size)}
              />
              <StatTile
                label={copy.statFrames}
                value={exportResult.frameCount}
                sub={
                  exportResult.durationSec !== undefined
                    ? `${exportResult.durationSec.toFixed(2)} s`
                    : undefined
                }
              />
              <StatTile
                label={copy.statResolution}
                value={`${exportResult.width}×${exportResult.height}`}
              />
            </div>

            <div
              className="flex items-center justify-center overflow-x-auto border border-[var(--pt-border)] bg-[#0f131a] p-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {exportResult.kind === 'webm' ? (
                <video
                  src={exportResult.url}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="max-h-[340px] max-w-full"
                />
              ) : exportResult.kind === 'strip' ? (
                <img
                  src={exportResult.url}
                  alt={exportResult.filename}
                  className="max-h-[260px] w-auto max-w-none"
                />
              ) : (
                <img
                  src={exportResult.url}
                  alt={exportResult.filename}
                  className="max-h-[340px] max-w-full object-contain"
                />
              )}
            </div>

            <div className="flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{exportResult.filename}</span>
            </div>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
