import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileImage,
  FileVideo,
  Fingerprint,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  buildCleanFileName,
  generateSampleAiFootprintFile,
  inspectFootprints,
  scrubImageFootprints,
} from '#/tools/image/aiFootprintUtils'
import type {
  CleanStrategy,
  FootprintCategory,
  FootprintReport,
  FootprintSeverity,
  ScrubResult,
} from '#/tools/image/aiFootprintUtils'
import { downloadBlob, formatBytes } from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import { stripVideoMetadataWithFfmpeg } from '#/tools/video/ffmpegDriver'

interface QueueItem {
  id: string
  file: File
  previewUrl: string | null
  report: FootprintReport
  scrubbed: ScrubResult | null
  status: 'idle' | 'cleaning' | 'done' | 'error'
  progressDetail?: string
  error?: string
}

type ReportTab = 'findings' | 'structure' | 'verify' | 'json'
type FindingFilter = 'all' | 'ai' | 'privacy'

interface ToolCopy {
  dropTitle: string
  dropSubtitle: string
  dropButton: string
  loadSample: string
  addMore: string
  clearAll: string
  batchLabel: (count: number) => string
  statusLabel: string
  statusClean: string
  statusVerified: string
  statusAiFound: string
  statusPrivacyFound: string
  findingsLabel: string
  findingsSub: (c2pa: number, ai: number, gps: number) => string
  metadataSizeLabel: string
  metadataSavedSub: (saved: string) => string
  metadataFoundSub: string
  strategyLabel: string
  strategies: Record<CleanStrategy, string>
  controlsEyebrow: string
  controlsTitle: string
  preserveIccLabel: string
  sanitizeFilenameLabel: string
  cleanCurrent: string
  cleanAll: string
  cleaningLabel: string
  downloadClean: string
  downloadAllZip: string
  detectedSourcesHeading: string
  boundaryTitle: string
  boundaryText: string
  tabs: Record<ReportTab, string>
  filters: Record<FindingFilter, string>
  categoryLabels: Record<FootprintCategory, string>
  severityLabels: Record<FootprintSeverity, string>
  noFindings: string
  noFilteredFindings: string
  blockWillStrip: string
  blockWillKeep: string
  blockColorKeep: string
  blockColorStrip: string
  verifyPrompt: string
  verifyBefore: string
  verifyAfter: string
  verifyOriginalSize: string
  verifyCleanedSize: string
  verifyBytesRemoved: string
  verifyRemainingCount: string
  verifySuccessBanner: string
  verifyFilenameNote: string
  gpsExposed: string
  downloadJson: string
  videoRemuxHint: string
  previewUnavailable: string
}

const COPY: Record<LocaleId, ToolCopy> = {
  en: {
    dropTitle: 'Drop images or videos to scan & erase AI footprints, C2PA & EXIF',
    dropSubtitle:
      'Supports JPEG, PNG, WebP, HEIC, AVIF & MP4/MOV/M4V',
    dropButton: 'Choose Files',
    loadSample: 'Load Sample AI File',
    addMore: 'Add Files',
    clearAll: 'Clear Queue',
    batchLabel: (n) => `Files in Queue (${n})`,
    statusLabel: 'Footprint Risk',
    statusClean: 'No Metadata Found',
    statusVerified: 'Verified Clean',
    statusAiFound: 'AI / C2PA Detected',
    statusPrivacyFound: 'Privacy Metadata',
    findingsLabel: 'Detected Markers',
    findingsSub: (c2pa, ai, gps) => `${c2pa} C2PA · ${ai} AI · ${gps} GPS`,
    metadataSizeLabel: 'Metadata Overhead',
    metadataSavedSub: (saved) => `Removed ${saved} after clean`,
    metadataFoundSub: 'Strippable header / container data',
    strategyLabel: 'Clean Engine',
    strategies: {
      'lossless-jpeg': 'Lossless JPEG Strip',
      'lossless-png': 'Lossless PNG Strip',
      'lossless-webp': 'Lossless WebP RIFF',
      'ffmpeg-remux': 'FFmpeg Lossless Copy',
      'heic-convert': 'HEIC → Clean JPEG',
      'canvas-reencode': 'Clean PNG Re-encode',
    },
    controlsEyebrow: 'Lossless Scrub',
    controlsTitle: 'AI Footprint & Metadata Eraser',
    preserveIccLabel: 'Keep ICC color profile (prevents Display P3 color shift)',
    sanitizeFilenameLabel: 'Randomize output filename (hides ChatGPT / ComfyUI naming)',
    cleanCurrent: 'Erase Footprints',
    cleanAll: 'Erase All Files',
    cleaningLabel: 'Cleaning…',
    downloadClean: 'Download Clean File',
    downloadAllZip: 'Download All (.zip)',
    detectedSourcesHeading: 'Detected AI & Provenance Signatures',
    boundaryTitle: 'Scope Note',
    boundaryText:
      'Removes 100% of container/header metadata (C2PA / Content Credentials, IPTC trainedAlgorithmicMedia, XMP, SD/ComfyUI prompts, EXIF, GPS, QuickTime tags) without re-encoding image or video pixels. Imperceptible pixel-domain watermarks (such as Google SynthID) cannot be removed by metadata stripping.',
    tabs: {
      findings: 'Footprints Report',
      structure: 'Binary Structure',
      verify: 'Before / After Verify',
      json: 'Audit JSON',
    },
    filters: {
      all: 'All',
      ai: 'AI & C2PA',
      privacy: 'GPS & EXIF',
    },
    categoryLabels: {
      c2pa: 'C2PA Credentials',
      'ai-tag': 'AI Source Tag',
      'ai-prompt': 'AI Prompt / Params',
      gps: 'GPS Location',
      device: 'Device / EXIF',
      software: 'Software / Author',
      'xmp-iptc': 'XMP / IPTC',
      comment: 'Comment / Text',
      container: 'Container Box',
    },
    severityLabels: {
      high: 'High',
      medium: 'Medium',
      low: 'Low',
    },
    noFindings: 'No AI tags, C2PA manifests, EXIF, or GPS metadata were detected in this file.',
    noFilteredFindings: 'No findings match the selected filter.',
    blockWillStrip: 'Strip',
    blockWillKeep: 'Keep',
    blockColorKeep: 'Color (Keep)',
    blockColorStrip: 'Color (Strip)',
    verifyPrompt: 'Click "Erase Footprints" to strip metadata and automatically re-scan the cleaned file.',
    verifyBefore: 'Original File',
    verifyAfter: 'Cleaned File (Re-scanned)',
    verifyOriginalSize: 'Original Size',
    verifyCleanedSize: 'Cleaned Size',
    verifyBytesRemoved: 'Metadata Removed',
    verifyRemainingCount: 'Remaining Binary Markers',
    verifySuccessBanner: 'Verified Clean — 0 binary AI/C2PA/EXIF/GPS markers remain in the cleaned file.',
    verifyFilenameNote: 'Binary headers are 100% clean. Enable "Randomize output filename" to also remove AI hints from the filename.',
    gpsExposed: 'GPS Exposed',
    downloadJson: 'Download JSON',
    videoRemuxHint: 'Video cleaning uses FFmpeg.wasm (-map_metadata -1 -c copy) for lossless zero-reencode stream copy.',
    previewUnavailable: 'Preview unavailable in browser for this format (binary scan & clean still work)',
  },
  'zh-CN': {
    dropTitle: '拖放图片或视频，扫描并一键清除 AI 足迹、C2PA 与 EXIF',
    dropSubtitle:
      '支持 JPEG / PNG / WebP / HEIC / AVIF 与 MP4 / MOV / M4V',
    dropButton: '选择文件',
    loadSample: '加载 AI 测试样本',
    addMore: '继续添加',
    clearAll: '清空队列',
    batchLabel: (n) => `文件队列 (${n})`,
    statusLabel: '足迹风险评估',
    statusClean: '未检测到元数据',
    statusVerified: '已验证纯净',
    statusAiFound: '发现 AI / C2PA 标记',
    statusPrivacyFound: '发现隐私元数据',
    findingsLabel: '检测到的标记项',
    findingsSub: (c2pa, ai, gps) => `${c2pa} C2PA · ${ai} AI · ${gps} GPS`,
    metadataSizeLabel: '元数据体积',
    metadataSavedSub: (saved) => `清理后已移除 ${saved}`,
    metadataFoundSub: '可剥离的文件头 / 容器数据',
    strategyLabel: '清理引擎',
    strategies: {
      'lossless-jpeg': 'JPEG 无损段剥离',
      'lossless-png': 'PNG 无损块剥离',
      'lossless-webp': 'WebP RIFF 无损重组',
      'ffmpeg-remux': 'FFmpeg 无损流拷贝',
      'heic-convert': 'HEIC → 纯净 JPEG',
      'canvas-reencode': '纯净 PNG 重编码',
    },
    controlsEyebrow: '无损擦除',
    controlsTitle: 'AI 足迹与元数据深度清除',
    preserveIccLabel: '保留 ICC 色彩配置（避免 Display P3 / 广色域偏色）',
    sanitizeFilenameLabel: '随机化输出文件名（抹去 ChatGPT / ComfyUI 命名线索）',
    cleanCurrent: '一键清除足迹',
    cleanAll: '批量清除全部',
    cleaningLabel: '清理中…',
    downloadClean: '下载纯净文件',
    downloadAllZip: '打包下载全部 (.zip)',
    detectedSourcesHeading: '识别到的 AI 来源与溯源标记',
    boundaryTitle: '能力边界说明',
    boundaryText:
      '本工具可在不重压像素的前提下，彻底清除文件头与封装容器内的全部元数据（C2PA 内容凭证、IPTC trainedAlgorithmicMedia、XMP、SD/ComfyUI 提示词、EXIF、GPS 与 QuickTime 标签）。但写入像素频域的隐形水印（如 Google SynthID）无法仅通过清除元数据去除。',
    tabs: {
      findings: '足迹体检报告',
      structure: '二进制结构图',
      verify: '清理前后验证',
      json: '审计 JSON',
    },
    filters: {
      all: '全部',
      ai: 'AI 与 C2PA',
      privacy: 'GPS 与 EXIF',
    },
    categoryLabels: {
      c2pa: 'C2PA 内容凭证',
      'ai-tag': 'AI 来源标签',
      'ai-prompt': 'AI 提示词 / 参数',
      gps: 'GPS 定位',
      device: '设备 / EXIF',
      software: '软件 / 作者',
      'xmp-iptc': 'XMP / IPTC',
      comment: '注释 / 文本块',
      container: '容器数据盒',
    },
    severityLabels: {
      high: '高风险',
      medium: '中风险',
      low: '低风险',
    },
    noFindings: '未在此文件中检测到 AI 标签、C2PA 凭证、EXIF 或 GPS 元数据。',
    noFilteredFindings: '当前筛选条件下无匹配项。',
    blockWillStrip: '将清除',
    blockWillKeep: '保留',
    blockColorKeep: '色彩(保留)',
    blockColorStrip: '色彩(清除)',
    verifyPrompt: '点击「一键清除足迹」后，工具会自动重新扫描产物并展示清理前后的验证对比。',
    verifyBefore: '原始文件',
    verifyAfter: '纯净产物（自动复检）',
    verifyOriginalSize: '原始体积',
    verifyCleanedSize: '清理后体积',
    verifyBytesRemoved: '已移除元数据',
    verifyRemainingCount: '残留二进制标记',
    verifySuccessBanner: '复检通过 —— 产物文件头内残留 0 项 AI / C2PA / EXIF / GPS 标记。',
    verifyFilenameNote: '文件二进制数据已 100% 干净。如需一并抹去文件名中的 AI 线索，请开启「随机化输出文件名」。',
    gpsExposed: '含 GPS 定位',
    downloadJson: '下载 JSON',
    videoRemuxHint: '视频清理基于 FFmpeg.wasm（-map_metadata -1 -c copy），无损拷贝音视频流不重编码。',
    previewUnavailable: '当前浏览器暂不支持直接预览此格式（不影响二进制扫描与无损清理）',
  },
  ja: {
    dropTitle: '画像や動画をドロップして AI 痕跡・C2PA・EXIF を検査＆完全削除',
    dropSubtitle:
      'JPEG / PNG / WebP / HEIC / AVIF・MP4 / MOV / M4V 対応',
    dropButton: 'ファイルを選択',
    loadSample: 'AI サンプルを読み込む',
    addMore: 'ファイル追加',
    clearAll: 'キューを空にする',
    batchLabel: (n) => `処理キュー (${n})`,
    statusLabel: '痕跡リスク',
    statusClean: 'メタデータなし',
    statusVerified: 'クリーン検証済み',
    statusAiFound: 'AI / C2PA を検出',
    statusPrivacyFound: 'プライバシー情報あり',
    findingsLabel: '検出マーカー数',
    findingsSub: (c2pa, ai, gps) => `C2PA ${c2pa} · AI ${ai} · GPS ${gps}`,
    metadataSizeLabel: 'メタデータ容量',
    metadataSavedSub: (saved) => `削除済み: ${saved}`,
    metadataFoundSub: '除去可能なヘッダー・コンテナ領域',
    strategyLabel: '削除エンジン',
    strategies: {
      'lossless-jpeg': 'JPEG 無劣化セグメント除去',
      'lossless-png': 'PNG 無劣化チャンク除去',
      'lossless-webp': 'WebP RIFF 無劣化再構成',
      'ffmpeg-remux': 'FFmpeg 無劣化ストリームコピー',
      'heic-convert': 'HEIC → クリーン JPEG',
      'canvas-reencode': 'クリーン PNG 再エンコード',
    },
    controlsEyebrow: '無劣化スクラブ',
    controlsTitle: 'AI 痕跡・メタデータ一括消去',
    preserveIccLabel: 'ICC カラープロファイルを保持（Display P3 等の色ズレ防止）',
    sanitizeFilenameLabel: '出力ファイル名をランダム化（ChatGPT / ComfyUI 等の名称を除去）',
    cleanCurrent: '痕跡を消去',
    cleanAll: 'すべて一括消去',
    cleaningLabel: '処理中…',
    downloadClean: 'クリーン版を保存',
    downloadAllZip: 'すべて ZIP で保存',
    detectedSourcesHeading: '検出された AI・来歴シグネチャ',
    boundaryTitle: '対象範囲の注記',
    boundaryText:
      '画質を再圧縮することなく、ヘッダーやコンテナ内のメタデータ（C2PA / Content Credentials、IPTC trainedAlgorithmicMedia、XMP、SD/ComfyUI プロンプト、EXIF、GPS、QuickTime タグ）を完全除去します。画素に埋め込まれた不可視透かし（Google SynthID 等）はメタデータ削除では除去できません。',
    tabs: {
      findings: '検出レポート',
      structure: 'バイナリ構造',
      verify: '前後検証',
      json: '監査 JSON',
    },
    filters: {
      all: 'すべて',
      ai: 'AI / C2PA',
      privacy: 'GPS / EXIF',
    },
    categoryLabels: {
      c2pa: 'C2PA 来歴証明',
      'ai-tag': 'AI 生成タグ',
      'ai-prompt': 'AI プロンプト',
      gps: 'GPS 位置情報',
      device: '機器 / EXIF',
      software: 'ソフト / 作者',
      'xmp-iptc': 'XMP / IPTC',
      comment: 'コメント',
      container: 'コンテナ Box',
    },
    severityLabels: {
      high: '高',
      medium: '中',
      low: '低',
    },
    noFindings: 'このファイルからは AI タグ・C2PA・EXIF・GPS メタデータは検出されませんでした。',
    noFilteredFindings: '選択したフィルターに一致する項目はありません。',
    blockWillStrip: '削除',
    blockWillKeep: '保持',
    blockColorKeep: '色空間(保持)',
    blockColorStrip: '色空間(削除)',
    verifyPrompt: '「痕跡を消去」を実行すると、出力ファイルを自動再スキャンして前後比較を表示します。',
    verifyBefore: '元ファイル',
    verifyAfter: 'クリーン出力（自動再スキャン）',
    verifyOriginalSize: '元のサイズ',
    verifyCleanedSize: '処理後サイズ',
    verifyBytesRemoved: '削減メタデータ',
    verifyRemainingCount: '残存バイナリマーカー',
    verifySuccessBanner: '再スキャン合格 — 出力ファイルのバイナリ領域に残存マーカーは 0 件です。',
    verifyFilenameNote: 'バイナリ領域は 100% クリーンです。ファイル名由来の痕跡も消す場合はランダム化を有効にしてください。',
    gpsExposed: 'GPS 露出',
    downloadJson: 'JSON を保存',
    videoRemuxHint: '動画は FFmpeg.wasm（-map_metadata -1 -c copy）で再エンコードなしに無劣化削除します。',
    previewUnavailable: 'この形式はブラウザ直接プレビュー非対応です（解析と無劣化削除は利用可能）',
  },
}

const ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,video/mp4,video/quicktime,video/x-m4v,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif,.mp4,.mov,.m4v'

export function AiFootprintRemoverTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragDepthRef = useRef(0)
  const [preserveIcc, setPreserveIcc] = useState(true)
  const [sanitizeFilename, setSanitizeFilename] = useState(false)
  const [activeTab, setActiveTab] = useState<ReportTab>('findings')
  const [filter, setFilter] = useState<FindingFilter>('all')
  const [busyBatch, setBusyBatch] = useState(false)
  const [zipBusy, setZipBusy] = useState(false)

  const relayScope = useToolRelayScope()
  const relayTargetId = relayScope ? relayScope.toolId : 'ai-footprint-remover'
  const relayEnabled = queue.length === 0 && (relayScope ? relayScope.isPrimaryStage : true)

  const queueRef = useRef<QueueItem[]>([])
  queueRef.current = queue

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [])

  const activeItem = useMemo(
    () => queue.find((q) => q.id === activeId) ?? queue[0] ?? null,
    [queue, activeId],
  )

  const addFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    const nextItems: QueueItem[] = []
    for (const file of files) {
      const report = await inspectFootprints(file)
      const canPreview =
        report.format === 'JPEG' ||
        report.format === 'PNG' ||
        report.format === 'WebP' ||
        report.format === 'AVIF' ||
        report.mediaKind === 'video'
      const previewUrl = canPreview ? URL.createObjectURL(file) : null
      nextItems.push({
        id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        report,
        scrubbed: null,
        status: 'idle',
      })
    }
    setQueue((prev) => [...prev, ...nextItems])
    setActiveId((prev) => prev ?? nextItems[0]?.id ?? null)
    setActiveTab('findings')
  }, [])

  const handleLoadSample = useCallback(async () => {
    const sampleFile = await generateSampleAiFootprintFile()
    await addFiles([sampleFile])
  }, [addFiles])

  useRelayedFiles(
    relayTargetId,
    (files) => {
      if (files.length > 0) void addFiles(files)
    },
    { disabled: !relayEnabled },
  )

  const removeItem = useCallback((id: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id)
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
      const rest = prev.filter((q) => q.id !== id)
      setActiveId((cur) => (cur === id ? (rest[0]?.id ?? null) : cur))
      return rest
    })
  }, [])

  const clearQueue = useCallback(() => {
    setQueue((prev) => {
      for (const q of prev) {
        if (q.previewUrl) URL.revokeObjectURL(q.previewUrl)
      }
      return []
    })
    setActiveId(null)
  }, [])

  const scrubOne = useCallback(
    async (item: QueueItem): Promise<ScrubResult | null> => {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'cleaning', error: undefined, progressDetail: undefined }
            : q,
        ),
      )

      try {
        let result: ScrubResult
        if (item.report.mediaKind === 'video') {
          const out = await stripVideoMetadataWithFfmpeg(item.file, {
            onProgress: (ev) => {
              setQueue((prev) =>
                prev.map((q) =>
                  q.id === item.id ? { ...q, progressDetail: ev.detail } : q,
                ),
              )
            },
          })
          const cleanName = buildCleanFileName(item.file.name, out.ext, sanitizeFilename)
          const cleanFile = new File([out.blob], cleanName, { type: out.mimeType })
          const verifiedReport = await inspectFootprints(cleanFile)
          result = {
            blob: out.blob,
            fileName: cleanName,
            mimeType: out.mimeType,
            strategy: 'ffmpeg-remux',
            originalBytes: item.file.size,
            cleanedBytes: out.blob.size,
            savedBytes: Math.max(0, item.file.size - out.blob.size),
            verifiedReport,
          }
        } else {
          result = await scrubImageFootprints(item.file, item.report, {
            preserveIcc,
            sanitizeFilename,
          })
        }

        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'done', scrubbed: result, progressDetail: undefined }
              : q,
          ),
        )
        return result
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'error', error: message, progressDetail: undefined }
              : q,
          ),
        )
        return null
      }
    },
    [preserveIcc, sanitizeFilename],
  )

  const handleCleanCurrent = useCallback(async () => {
    if (!activeItem) return
    const res = await scrubOne(activeItem)
    if (res) setActiveTab('verify')
  }, [activeItem, scrubOne])

  const handleCleanAll = useCallback(async () => {
    if (queue.length === 0) return
    setBusyBatch(true)
    try {
      for (const item of queue) {
        await scrubOne(item)
      }
      setActiveTab('verify')
    } finally {
      setBusyBatch(false)
    }
  }, [queue, scrubOne])

  const cleanedItems = useMemo(() => queue.filter((q) => q.scrubbed !== null), [queue])

  const handleDownloadAllZip = useCallback(async () => {
    if (cleanedItems.length === 0) return
    setZipBusy(true)
    try {
      const usedNames = new Set<string>()
      const entries = cleanedItems.map((item) => {
        const scrubbed = item.scrubbed!
        let name = scrubbed.fileName
        let idx = 2
        while (usedNames.has(name)) {
          name = scrubbed.fileName.replace(/(\.[^/.]+)$/, `-${idx}$1`)
          idx++
        }
        usedNames.add(name)
        return { name, blob: scrubbed.blob }
      })
      const zipBlob = await createStoreZip(entries)
      downloadBlob(zipBlob, `panetool-clean-media-${entries.length}.zip`)
    } finally {
      setZipBusy(false)
    }
  }, [cleanedItems])

  const filteredFindings = useMemo(() => {
    if (!activeItem) return []
    const all = activeItem.report.findings
    if (filter === 'ai') {
      return all.filter(
        (f) => f.category === 'c2pa' || f.category === 'ai-tag' || f.category === 'ai-prompt',
      )
    }
    if (filter === 'privacy') {
      return all.filter(
        (f) => f.category === 'gps' || f.category === 'device' || f.category === 'software' || f.category === 'xmp-iptc',
      )
    }
    return all
  }, [activeItem, filter])

  const auditJson = useMemo(() => {
    if (!activeItem) return ''
    return JSON.stringify(
      {
        original: activeItem.report,
        cleaned: activeItem.scrubbed
          ? {
              fileName: activeItem.scrubbed.fileName,
              strategy: activeItem.scrubbed.strategy,
              originalBytes: activeItem.scrubbed.originalBytes,
              cleanedBytes: activeItem.scrubbed.cleanedBytes,
              savedBytes: activeItem.scrubbed.savedBytes,
              remainingFindings: activeItem.scrubbed.verifiedReport.findings.length,
              verifiedReport: activeItem.scrubbed.verifiedReport,
            }
          : null,
      },
      null,
      2,
    )
  }, [activeItem])

  const counts = useMemo(() => {
    if (!activeItem) return { c2pa: 0, ai: 0, gps: 0 }
    const f = activeItem.report.findings
    return {
      c2pa: f.filter((x) => x.category === 'c2pa').length,
      ai: f.filter((x) => x.category === 'ai-tag' || x.category === 'ai-prompt').length,
      gps: f.filter((x) => x.category === 'gps').length,
    }
  }, [activeItem])

  const verifiedBinaryRemaining = useMemo(() => {
    if (!activeItem?.scrubbed) return 0
    return activeItem.scrubbed.verifiedReport.findings.filter((f) => f.location !== 'Filename')
      .length
  }, [activeItem])

  const handleDrop = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dragDepthRef.current = 0
    setDragging(false)
    const dropped = Array.from(e.dataTransfer.files)
    if (dropped.length > 0) void addFiles(dropped)
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="media"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDragging(false)
      }}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length > 0) void addFiles(files)
          e.target.value = ''
        }}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Fingerprint className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — Binary AI Footprint & Metadata Scrub Deck
         ═══════════════════════════════════════════════════════════════ */}
      {queue.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Binary Header & Container Scrub Diagram */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Fingerprint className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  BINARY METADATA SCANNER
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  LOSSLESS
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="space-y-1.5">
                  {[
                    { name: 'APP11 · C2PA / JUMBF', tag: copy.blockWillStrip, strip: true },
                    { name: 'tEXt / XMP · AI Prompt', tag: copy.blockWillStrip, strip: true },
                    { name: 'APP1 · EXIF & GPS', tag: copy.blockWillStrip, strip: true },
                    {
                      name: 'APP2 · ICC Color Profile',
                      tag: preserveIcc ? copy.blockColorKeep : copy.blockColorStrip,
                      strip: !preserveIcc,
                    },
                    { name: 'SOS / mdat · Media Stream', tag: copy.blockWillKeep, strip: false },
                  ].map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 pt-mono text-[0.75rem]"
                    >
                      <span
                        className={
                          row.strip
                            ? 'text-[var(--pt-ink-muted)] line-through'
                            : 'font-semibold text-[var(--pt-ink)]'
                        }
                      >
                        {row.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[0.75rem] font-bold uppercase ${
                          row.strip
                            ? 'bg-[var(--pt-danger)]/15 text-[var(--pt-danger)]'
                            : 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                        }`}
                      >
                        {row.tag}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  <span>
                    {sanitizeFilename ? 'img-8f3a9c.png' : 'ChatGPT-Image-clean.png'}
                  </span>
                  <span className="font-semibold text-[var(--pt-accent)]">
                    {copy.dropButton} →
                  </span>
                </div>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                0-REENCODE
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Scrub Policy Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.controlsTitle}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['JPEG', 'PNG', 'WebP', 'HEIC', 'AVIF', 'MP4', 'MOV'].map((tag) => (
                      <ToolBadge key={tag} tone="neutral">
                        {tag}
                      </ToolBadge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolToggle
                    checked={preserveIcc}
                    onChange={setPreserveIcc}
                    label={copy.preserveIccLabel}
                  />
                  <ToolToggle
                    checked={sanitizeFilename}
                    onChange={setSanitizeFilename}
                    label={copy.sanitizeFilenameLabel}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>C2PA · XMP · EXIF · GPS</span>
                <span>AUTO VERIFY</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Card */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Fingerprint className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSubtitle}</p>
            </button>

            <div className="flex flex-col gap-2">
              <ToolToggle
                checked={preserveIcc}
                onChange={setPreserveIcc}
                label={copy.preserveIccLabel}
              />
              <ToolToggle
                checked={sanitizeFilename}
                onChange={setSanitizeFilename}
                label={copy.sanitizeFilenameLabel}
              />
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.dropButton}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => void handleLoadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadSample}</span>
            </ToolButton>
          </div>
        </div>
      ) : (
        <>
          {/* Batch Queue Bar */}
          <ToolPanel
            eyebrow={copy.batchLabel(queue.length)}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.addMore}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => void handleLoadSample()}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadSample}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={clearQueue}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearAll}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="flex flex-wrap gap-2">
              {queue.map((item) => {
                const isSelected = item.id === activeItem?.id
                const isVerified =
                  item.scrubbed !== null &&
                  item.scrubbed.verifiedReport.findings.filter((f) => f.location !== 'Filename')
                    .length === 0
                return (
                  <div
                    key={item.id}
                    onClick={() => setActiveId(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setActiveId(item.id)
                      }
                    }}
                    className={`flex max-w-full cursor-pointer items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors ${
                      isSelected
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    {item.report.mediaKind === 'video' ? (
                      <FileVideo className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <FileImage className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="max-w-[170px] truncate font-medium">{item.file.name}</span>
                    <ToolBadge
                      tone={
                        item.status === 'cleaning'
                          ? 'accent2'
                          : isVerified
                            ? 'success'
                            : item.report.aiDetected || item.report.gpsDetected
                              ? 'danger'
                              : item.report.findings.length > 0
                                ? 'accent'
                                : 'success'
                      }
                    >
                      {item.status === 'cleaning'
                        ? '…'
                        : isVerified
                          ? '0'
                          : `${item.report.findings.length}`}
                    </ToolBadge>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeItem(item.id)
                      }}
                      className="ml-0.5 opacity-60 hover:opacity-100"
                      aria-label={`Remove ${item.file.name}`}
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
          </ToolPanel>

          {activeItem && (
            <>
              {/* KPI Stat Row */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label={copy.statusLabel}
                  value={
                    activeItem.scrubbed && verifiedBinaryRemaining === 0
                      ? copy.statusVerified
                      : activeItem.report.aiDetected
                        ? copy.statusAiFound
                        : activeItem.report.findings.length > 0
                          ? copy.statusPrivacyFound
                          : copy.statusClean
                  }
                  sub={`${activeItem.report.format} · ${formatBytes(activeItem.report.fileSize)}`}
                />
                <StatTile
                  label={copy.findingsLabel}
                  value={activeItem.report.findings.length}
                  sub={copy.findingsSub(counts.c2pa, counts.ai, counts.gps)}
                />
                <StatTile
                  label={copy.metadataSizeLabel}
                  value={formatBytes(activeItem.report.metadataBytes)}
                  sub={
                    activeItem.scrubbed
                      ? copy.metadataSavedSub(formatBytes(activeItem.scrubbed.savedBytes))
                      : copy.metadataFoundSub
                  }
                />
                <StatTile
                  label={copy.strategyLabel}
                  value={copy.strategies[activeItem.report.cleanStrategy]}
                  sub={
                    activeItem.report.hasIccProfile
                      ? preserveIcc
                        ? 'ICC Profile: Keep'
                        : 'ICC Profile: Strip'
                      : 'No ICC Profile'
                  }
                />
              </div>

              {/* Action & Preview Panel */}
              <ToolPanel
                eyebrow={copy.controlsEyebrow}
                title={copy.controlsTitle}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {activeItem.report.gpsDetected && (
                      <ToolBadge tone="danger">
                        <MapPin className="h-3 w-3" />
                        <span>{copy.gpsExposed}</span>
                      </ToolBadge>
                    )}
                    {activeItem.scrubbed && verifiedBinaryRemaining === 0 && (
                      <ToolBadge tone="success">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{copy.statusVerified}</span>
                      </ToolBadge>
                    )}
                  </div>
                }
              >
                <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                  {/* Media Preview */}
                  <div className="flex flex-col items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
                    {activeItem.previewUrl ? (
                      activeItem.report.mediaKind === 'video' ? (
                        <video
                          src={activeItem.previewUrl}
                          controls
                          muted
                          playsInline
                          className="max-h-44 w-full object-contain"
                        />
                      ) : (
                        <img
                          src={activeItem.previewUrl}
                          alt={activeItem.file.name}
                          className="max-h-44 w-full object-contain"
                        />
                      )
                    ) : (
                      <div className="flex flex-col items-center gap-2 p-4 text-center text-xs text-[var(--pt-ink-muted)]">
                        <FileImage className="h-7 w-7 opacity-60" />
                        <span>{copy.previewUnavailable}</span>
                      </div>
                    )}
                  </div>

                  {/* Controls & Detected AI Sources */}
                  <div className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      {activeItem.report.detectedSources.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="pt-label">{copy.detectedSourcesHeading}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeItem.report.detectedSources.map((src) => (
                              <ToolBadge key={src} tone="danger">
                                <AlertTriangle className="h-3 w-3" />
                                <span>{src}</span>
                              </ToolBadge>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col gap-2.5 pt-1">
                        <ToolToggle
                          checked={preserveIcc}
                          onChange={setPreserveIcc}
                          label={copy.preserveIccLabel}
                        />
                        <ToolToggle
                          checked={sanitizeFilename}
                          onChange={setSanitizeFilename}
                          label={copy.sanitizeFilenameLabel}
                        />
                      </div>

                      {activeItem.report.mediaKind === 'video' && (
                        <p className="text-xs text-[var(--pt-ink-muted)]">
                          {copy.videoRemuxHint}
                        </p>
                      )}

                      {activeItem.progressDetail && (
                        <div className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pt-accent)]" />
                          <span>{activeItem.progressDetail}</span>
                        </div>
                      )}

                      {activeItem.error && (
                        <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                          {activeItem.error}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ToolButton
                        variant="primary"
                        disabled={activeItem.status === 'cleaning' || busyBatch}
                        onClick={() => void handleCleanCurrent()}
                      >
                        {activeItem.status === 'cleaning' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {activeItem.status === 'cleaning'
                            ? copy.cleaningLabel
                            : copy.cleanCurrent}
                        </span>
                      </ToolButton>

                      {queue.length > 1 && (
                        <ToolButton
                          variant="secondary"
                          disabled={busyBatch}
                          onClick={() => void handleCleanAll()}
                        >
                          {busyBatch ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          <span>{copy.cleanAll}</span>
                        </ToolButton>
                      )}

                      {activeItem.scrubbed && (
                        <ToolButton
                          variant="secondary"
                          onClick={() =>
                            downloadBlob(activeItem.scrubbed!.blob, activeItem.scrubbed!.fileName)
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadClean}</span>
                        </ToolButton>
                      )}

                      {cleanedItems.length > 1 && (
                        <ToolButton
                          variant="ghost"
                          disabled={zipBusy}
                          onClick={() => void handleDownloadAllZip()}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>{copy.downloadAllZip}</span>
                        </ToolButton>
                      )}
                    </div>
                  </div>
                </div>
              </ToolPanel>

              {/* Inspection Tabs Panel */}
              <ToolPanel
                actions={
                  <div className="flex flex-wrap gap-1.5">
                    {(['findings', 'structure', 'verify', 'json'] as ReportTab[]).map((tab) => (
                      <ToolButton
                        key={tab}
                        size="sm"
                        variant={activeTab === tab ? 'primary' : 'ghost'}
                        onClick={() => setActiveTab(tab)}
                      >
                        {copy.tabs[tab]}
                      </ToolButton>
                    ))}
                  </div>
                }
                title={copy.tabs[activeTab]}
              >
                {activeTab === 'findings' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['all', 'ai', 'privacy'] as FindingFilter[]).map((f) => (
                        <ToolButton
                          key={f}
                          size="sm"
                          variant={filter === f ? 'secondary' : 'ghost'}
                          onClick={() => setFilter(f)}
                        >
                          {copy.filters[f]}
                        </ToolButton>
                      ))}
                    </div>

                    {activeItem.report.findings.length === 0 ? (
                      <div className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-xs text-[var(--pt-ink-muted)]">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                        <span>{copy.noFindings}</span>
                      </div>
                    ) : filteredFindings.length === 0 ? (
                      <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-xs text-[var(--pt-ink-muted)]">
                        {copy.noFilteredFindings}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredFindings.map((finding) => (
                          <div
                            key={finding.id}
                            className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <ToolBadge
                                  tone={
                                    finding.severity === 'high'
                                      ? 'danger'
                                      : finding.severity === 'medium'
                                        ? 'accent'
                                        : 'neutral'
                                  }
                                >
                                  {copy.severityLabels[finding.severity]}
                                </ToolBadge>
                                <ToolBadge tone="accent2">
                                  {copy.categoryLabels[finding.category]}
                                </ToolBadge>
                                <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                                  {finding.key}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                                  {finding.location}
                                </span>
                                <CopyButton value={finding.value} size="sm" />
                              </div>
                            </div>
                            <div className="pt-mono mt-2 break-all whitespace-pre-wrap text-xs leading-relaxed text-[var(--pt-ink)]">
                              {finding.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'structure' && (
                  <div className="space-y-2">
                    {activeItem.report.blocks.map((block, idx) => {
                      const isColor = block.classification === 'color'
                      const willStripActual = isColor ? !preserveIcc : block.willStrip
                      return (
                        <div
                          key={`${block.name}_${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                              {block.name}
                            </span>
                            {block.note && (
                              <span className="text-[var(--pt-ink-muted)]">{block.note}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                              {formatBytes(block.bytes)}
                            </span>
                            <ToolBadge
                              tone={
                                block.classification === 'c2pa' || block.classification === 'ai'
                                  ? 'danger'
                                  : isColor
                                    ? preserveIcc
                                      ? 'accent2'
                                      : 'accent'
                                    : willStripActual
                                      ? 'accent'
                                      : 'success'
                              }
                            >
                              {isColor
                                ? preserveIcc
                                  ? copy.blockColorKeep
                                  : copy.blockColorStrip
                                : willStripActual
                                  ? copy.blockWillStrip
                                  : copy.blockWillKeep}
                            </ToolBadge>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {activeTab === 'verify' && (
                  <div className="space-y-4">
                    {!activeItem.scrubbed ? (
                      <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-xs text-[var(--pt-ink-muted)]">
                        {copy.verifyPrompt}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start gap-2.5 border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] p-3.5 text-xs text-[var(--pt-ink)]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                          <div className="space-y-1">
                            <div className="font-semibold">
                              {verifiedBinaryRemaining === 0
                                ? copy.verifySuccessBanner
                                : `${verifiedBinaryRemaining} markers remaining`}
                            </div>
                            {verifiedBinaryRemaining === 0 &&
                              activeItem.scrubbed.verifiedReport.findings.length > 0 && (
                                <div className="text-[var(--pt-ink-muted)]">
                                  {copy.verifyFilenameNote}
                                </div>
                              )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          <StatTile
                            label={copy.verifyOriginalSize}
                            value={formatBytes(activeItem.scrubbed.originalBytes)}
                          />
                          <StatTile
                            label={copy.verifyCleanedSize}
                            value={formatBytes(activeItem.scrubbed.cleanedBytes)}
                          />
                          <StatTile
                            label={copy.verifyBytesRemoved}
                            value={formatBytes(activeItem.scrubbed.savedBytes)}
                          />
                          <StatTile
                            label={copy.verifyRemainingCount}
                            value={verifiedBinaryRemaining}
                          />
                        </div>

                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                            <div className="pt-label mb-1.5">{copy.verifyBefore}</div>
                            <div className="pt-mono text-xs text-[var(--pt-ink)]">
                              {activeItem.file.name}
                            </div>
                            <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                              {activeItem.report.findings.length} markers ·{' '}
                              {formatBytes(activeItem.report.metadataBytes)} metadata
                            </div>
                          </div>
                          <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                            <div className="pt-label mb-1.5">{copy.verifyAfter}</div>
                            <div className="pt-mono text-xs text-[var(--pt-ink)]">
                              {activeItem.scrubbed.fileName}
                            </div>
                            <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                              {verifiedBinaryRemaining} binary markers ·{' '}
                              {formatBytes(activeItem.scrubbed.verifiedReport.metadataBytes)}{' '}
                              metadata
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {activeTab === 'json' && (
                  <div className="space-y-2.5">
                    <div className="flex justify-end">
                      <ToolButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          downloadBlob(
                            new Blob([auditJson], { type: 'application/json' }),
                            `${activeItem.file.name}-footprint-audit.json`,
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadJson}</span>
                      </ToolButton>
                    </div>
                    <CodeOutput value={auditJson} className="max-h-96 overflow-auto" />
                  </div>
                )}
              </ToolPanel>
            </>
          )}
        </>
      )}

      {/* Honest Scope & Privacy Notice */}
      <div className="flex items-start gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
        <div>
          <span className="font-semibold text-[var(--pt-ink)]">{copy.boundaryTitle}: </span>
          {copy.boundaryText}
        </div>
      </div>
    </div>
  )
}
