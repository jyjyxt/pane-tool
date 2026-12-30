import { useNavigate } from '@tanstack/react-router'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  FileCode2,
  Layers,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Scissors,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import {
  type ChartSeriesVisibility,
  FitRouteMap,
  FitTelemetryChart,
  type RouteColorMetric,
} from '#/tools/fit/FitChartsAndMap'
import {
  GARMIN_PRODUCT_PRESETS,
  MANUFACTURER_OPTIONS,
  SPORT_OPTIONS,
  createDefaultEditConfig,
  encodeFitBinary,
  exportToCsv,
  exportToGeoJson,
  exportToGpx,
  exportToTcx,
  extractFitFilesFromInput,
  formatDuration,
  formatPaceOrSpeed,
  generateSampleFitBinary,
  parseFitBytes,
  processFitFiles,
} from '#/tools/fit/fitEngine'
import type { FitEditConfig, MultiFileMode, ParsedFitFile } from '#/tools/fit/fitTypes'
import { stageTextRelay, useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'

function downloadBlob(data: Uint8Array | string, filename: string, mime: string) {
  const blob =
    typeof data === 'string'
      ? new Blob([data], { type: mime })
      : new Blob([data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer], {
          type: mime,
        })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function baseFileName(name: string): string {
  return name.replace(/\.(fit|zip)$/i, '') || 'activity'
}

type WorkbenchTab = 'overview' | 'trim' | 'clean' | 'multi' | 'inspect'

const COPY: Record<
  LocaleId,
  {
    uploadTitle: string
    dropTitle: string
    dropSub: string
    pickBtn: string
    addFileBtn: string
    demoCleanBtn: string
    demoCorruptBtn: string
    resetBtn: string
    clearAllBtn: string
    tabOverview: string
    tabTrim: string
    tabClean: string
    tabMulti: string
    tabInspect: string
    statDistance: string
    statDuration: string
    statPaceSpeed: string
    statAscent: string
    statHr: string
    statPower: string
    statCadence: string
    statRecords: string
    diagHealthy: string
    diagNeedsRepair: string
    diagAutoFixBtn: string
    mapTitle: string
    chartTitle: string
    colorBy: string
    colorSolid: string
    colorSpeed: string
    colorHr: string
    colorPower: string
    colorAlt: string
    osmToggle: string
    noGpsLabel: string
    trimTitle: string
    trimStart: string
    trimEnd: string
    trimHint: string
    privacyTitle: string
    privacyRadius: string
    stripAllGps: string
    cleanTitle: string
    fixTimestamps: string
    fixGpsSpikes: string
    smoothElevation: string
    maxPowerCap: string
    maxHrCap: string
    powerScale: string
    metaTitle: string
    timeShiftMin: string
    sportOverride: string
    deviceOverride: string
    productOverride: string
    keepOriginal: string
    multiTitle: string
    multiHint: string
    modeSingle: string
    modeStitch: string
    modeMerge: string
    modeCompare: string
    mergeChannelsLabel: string
    mergeToleranceLabel: string
    lapsTitle: string
    messagesTitle: string
    exportTitle: string
    exportFit: string
    exportGpx: string
    exportTcx: string
    exportCsv: string
    exportGeoJson: string
    relayCsv: string
    loadedFiles: string
    editsApplied: string
  }
> = {
  en: {
    uploadTitle: 'FIT Activity File Workbench',
    dropTitle: 'Drop .FIT or Garmin .ZIP files here (supports multiple files)',
    dropSub: 'Works with Garmin, Wahoo, COROS, Suunto, Polar, Zwift & Hammerhead .FIT files.',
    pickBtn: 'Select .FIT / .ZIP',
    addFileBtn: 'Add Another .FIT',
    demoCleanBtn: 'Load Sample Ride',
    demoCorruptBtn: 'Load Corrupted Demo (Broken CRC + Spikes + Car Tail)',
    resetBtn: 'Reset Edits',
    clearAllBtn: 'Clear All',
    tabOverview: 'Map & Telemetry',
    tabTrim: 'Trim & Privacy',
    tabClean: 'Repair, Clean & Meta',
    tabMulti: 'Merge & Compare',
    tabInspect: 'Laps & Raw Inspector',
    statDistance: 'Distance',
    statDuration: 'Timer / Elapsed',
    statPaceSpeed: 'Avg Speed / Pace',
    statAscent: 'Elevation Gain',
    statHr: 'Heart Rate',
    statPower: 'Power (Avg / NP)',
    statCadence: 'Cadence',
    statRecords: 'Records',
    diagHealthy: 'File structure & FIT CRC-16 valid',
    diagNeedsRepair: 'Corruption or sensor anomalies detected — Export .FIT will rebuild a clean file',
    diagAutoFixBtn: 'Apply 1-Click Cleanup',
    mapTitle: 'GPS Route Map',
    chartTitle: 'Synchronized Telemetry Chart',
    colorBy: 'Color',
    colorSolid: 'Solid',
    colorSpeed: 'Speed',
    colorHr: 'Heart Rate',
    colorPower: 'Power',
    colorAlt: 'Elevation',
    osmToggle: 'OSM Map',
    noGpsLabel: 'No GPS coordinates in this activity (indoor workout or GPS stripped).',
    trimTitle: 'Trim Start / End (Cut Warmup or Forgotten Car Ride)',
    trimStart: 'Start Point',
    trimEnd: 'End Point',
    trimHint: 'Trimmed-out sections turn dashed gray on the map and shaded on the chart.',
    privacyTitle: 'Privacy Zone & GPS Scrubber',
    privacyRadius: 'Hide GPS within radius of Start & End (meters)',
    stripAllGps: 'Strip all GPS coordinates (keep HR, power, cadence & time)',
    cleanTitle: 'Repair & Sensor Anomaly Cleaner',
    fixTimestamps: 'Repair non-monotonic / corrupted timestamps',
    fixGpsSpikes: 'Filter GPS teleport jumps & (0,0) null-island points',
    smoothElevation: 'Smooth elevation noise (5-point moving average)',
    maxPowerCap: 'Cap Power Spikes (W, 0 = off)',
    maxHrCap: 'Cap Heart Rate Spikes (bpm, 0 = off)',
    powerScale: 'Power Scale Calibration (%)',
    metaTitle: 'Timestamp Shift, Sport & Device Identity',
    timeShiftMin: 'Shift Timestamps (minutes, e.g. +60 or -120)',
    sportOverride: 'Activity Sport Type',
    deviceOverride: 'Device Manufacturer (e.g. Garmin for Challenges)',
    productOverride: 'Garmin Product Preset (Optional)',
    keepOriginal: 'Keep Original',
    multiTitle: 'Multi-File Combine, Dual-Device Sensor Merge & Compare',
    multiHint: 'Add 2+ .FIT files to stitch split rides sequentially, fuse HR/Power from a second device, or overlay tracks.',
    modeSingle: 'Primary Only',
    modeStitch: 'Stitch Sequentially (Append)',
    modeMerge: 'Dual-Device Stream Merge',
    modeCompare: 'Overlay & Compare',
    mergeChannelsLabel: 'Channels to pull from secondary file(s)',
    mergeToleranceLabel: 'Timestamp alignment tolerance (sec)',
    lapsTitle: 'Lap Splits',
    messagesTitle: 'Raw FIT Binary Message Breakdown',
    exportTitle: 'Export Repaired / Edited Activity',
    exportFit: 'Download .FIT',
    exportGpx: 'Download .GPX',
    exportTcx: 'Download .TCX',
    exportCsv: 'Download .CSV',
    exportGeoJson: 'Download .GeoJSON',
    relayCsv: 'Open CSV in Table Editor',
    loadedFiles: 'Loaded Files',
    editsApplied: 'Active Edits',
  },
  'zh-CN': {
    uploadTitle: 'FIT 运动数据文件全能工具箱',
    dropTitle: '拖入 .FIT 或佳明导出的 .ZIP 文件（支持同时拖入多个文件）',
    dropSub: '支持 Garmin 佳明、Wahoo、COROS 高驰、Suunto 颂拓、Polar、Zwift、迈金等设备的 .FIT 文件。',
    pickBtn: '选择 .FIT / .ZIP 文件',
    addFileBtn: '追加 .FIT 文件',
    demoCleanBtn: '加载示例骑行记录',
    demoCorruptBtn: '加载故障示例（断电损坏 + 2480W毛刺 + 忘关表开车）',
    resetBtn: '重置编辑',
    clearAllBtn: '清空文件',
    tabOverview: '轨迹与曲线总览',
    tabTrim: '首尾裁剪与隐私区',
    tabClean: '修复清洗与改元信息',
    tabMulti: '多文件拼接与对比',
    tabInspect: '分段与原始报文',
    statDistance: '总距离',
    statDuration: '运动 / 总时长',
    statPaceSpeed: '均速 / 配速',
    statAscent: '累计爬升',
    statHr: '心率 (均 / 峰)',
    statPower: '功率 (均 / NP)',
    statCadence: '踏频 / 步频',
    statRecords: '采样点数',
    diagHealthy: 'FIT 文件头结构与 CRC-16 校验正常',
    diagNeedsRepair: '检测到文件损坏或传感器毛刺 — 导出 .FIT 将自动重建合规文件头与校验和',
    diagAutoFixBtn: '一键修复异常毛刺',
    mapTitle: 'GPS 轨迹地图',
    chartTitle: '多维运动指标联动曲线',
    colorBy: '着色维度',
    colorSolid: '纯色',
    colorSpeed: '速度',
    colorHr: '心率',
    colorPower: '功率',
    colorAlt: '海拔',
    osmToggle: 'OSM 街道底图',
    noGpsLabel: '当前活动无 GPS 轨迹数据（室内训练或已剥离坐标）。',
    trimTitle: '首尾裁剪（切掉热身或运动后忘关表开车片段）',
    trimStart: '起点位置',
    trimEnd: '终点位置',
    trimHint: '被裁掉的轨迹会在地图上变为灰色虚线，在曲线图上变为阴影区，所见即所得。',
    privacyTitle: '起终点隐私圈保护与 GPS 剥离',
    privacyRadius: '隐藏起点/终点附近 GPS 坐标半径（米）',
    stripAllGps: '彻底清除全部 GPS 坐标（仅保留心率、功率、踏频与时长）',
    cleanTitle: '文件修复与传感器异常毛刺清洗',
    fixTimestamps: '修复乱序或损坏的时间戳',
    fixGpsSpikes: '过滤 GPS 漂移飞点与 (0,0) 零点异常',
    smoothElevation: '海拔毛刺 5 点滑动平滑',
    maxPowerCap: '功率尖峰封顶（瓦特，0 = 关闭）',
    maxHrCap: '心率尖峰封顶（bpm，0 = 关闭）',
    powerScale: '功率校准缩放比例（%）',
    metaTitle: '时间偏移、运动类型与设备伪装',
    timeShiftMin: '整体平移时间戳（分钟，如 +60 或 -120）',
    sportOverride: '修改运动类型',
    deviceOverride: '修改设备厂商（如改成 Garmin 计入挑战/训练状态）',
    productOverride: '佳明设备型号预设（可选）',
    keepOriginal: '保持原始值',
    multiTitle: '多文件拼接、双设备数据融合与轨迹对比',
    multiHint: '导入 2 个及以上 .FIT 文件，可将中途断电拆分的记录首尾合并，或将手表心率与码表功率按时间戳融合。',
    modeSingle: '仅主文件',
    modeStitch: '首尾拼接（断点合并）',
    modeMerge: '双设备通道融合',
    modeCompare: '多轨迹叠加对比',
    mergeChannelsLabel: '从辅助文件提取并覆盖的数据通道',
    mergeToleranceLabel: '时间戳对齐容差（秒）',
    lapsTitle: '分段（Lap）统计',
    messagesTitle: '原始 FIT 二进制消息分布',
    exportTitle: '导出修复 / 编辑后的运动文件',
    exportFit: '导出 .FIT',
    exportGpx: '导出 .GPX',
    exportTcx: '导出 .TCX',
    exportCsv: '导出 .CSV (Excel)',
    exportGeoJson: '导出 .GeoJSON',
    relayCsv: '送入 CSV 表格编辑器',
    loadedFiles: '已加载文件',
    editsApplied: '已启用修改',
  },
  ja: {
    uploadTitle: 'FIT アクティビティファイル総合ツール',
    dropTitle: '.FIT または Garmin .ZIP ファイルをドロップ（複数対応）',
    dropSub: 'Garmin・Wahoo・COROS・Suunto・Polar・Zwift などの .FIT ファイルに対応しています。',
    pickBtn: '.FIT / .ZIP を選択',
    addFileBtn: '.FIT を追加',
    demoCleanBtn: 'サンプルライド読込',
    demoCorruptBtn: '破損デモ読込（CRC破損＋スパイク＋車移動）',
    resetBtn: '編集リセット',
    clearAllBtn: 'すべてクリア',
    tabOverview: '地図＆グラフ',
    tabTrim: 'トリミング＆プライバシー',
    tabClean: '修復・補正・メタ情報',
    tabMulti: '結合・比較',
    tabInspect: 'ラップ＆生データ検査',
    statDistance: '距離',
    statDuration: 'タイム / 経過',
    statPaceSpeed: '平均速度 / ペース',
    statAscent: '獲得標高',
    statHr: '心拍数',
    statPower: 'パワー (平均 / NP)',
    statCadence: 'ケイデンス',
    statRecords: '記録点数',
    diagHealthy: 'FIT構造・CRC-16チェックサム正常',
    diagNeedsRepair: '破損または異常値を検出 — .FIT 出力時に正常構造へ再構築します',
    diagAutoFixBtn: '異常スパイク一括補正',
    mapTitle: 'GPS ルートマップ',
    chartTitle: '連動テレメトリグラフ',
    colorBy: '色分け',
    colorSolid: '単色',
    colorSpeed: '速度',
    colorHr: '心拍',
    colorPower: 'パワー',
    colorAlt: '標高',
    osmToggle: 'OSM 地図',
    noGpsLabel: 'このアクティビティには GPS 座標がありません。',
    trimTitle: '開始・終了トリミング（止め忘れの車移動などをカット）',
    trimStart: '開始位置',
    trimEnd: '終了位置',
    trimHint: 'カット区間は地図上でグレー点線、グラフ上で網掛け表示されます。',
    privacyTitle: 'プライバシーゾーン＆GPS除去',
    privacyRadius: '開始・終了地点の GPS 非表示半径（メートル）',
    stripAllGps: 'すべての GPS 座標を削除（心拍・パワー・時間は保持）',
    cleanTitle: '破損修復＆センサースパイク除去',
    fixTimestamps: '不正・逆転タイムスタンプを修復',
    fixGpsSpikes: 'GPSワープ飛び・(0,0)異常点を除去',
    smoothElevation: '標高ノイズを5点移動平均で平滑化',
    maxPowerCap: 'パワー上限キャップ（W、0=無効）',
    maxHrCap: '心拍数上限キャップ（bpm、0=無効）',
    powerScale: 'パワー倍率補正（%）',
    metaTitle: '時刻シフト・スポーツ種目・デバイス変更',
    timeShiftMin: 'タイムスタンプ移動（分、例: +60 / -120）',
    sportOverride: 'スポーツ種目',
    deviceOverride: 'メーカー変更（Garmin チャレンジ対応など）',
    productOverride: 'Garmin 機種プリセット（任意）',
    keepOriginal: '元の値を維持',
    multiTitle: '複数ファイル結合・デュアルデバイス統合・比較',
    multiHint: '2つ以上の .FIT を読み込むと分割記録の結合、別デバイスの心拍/パワー統合、重ね合わせ比較が可能です。',
    modeSingle: 'メインのみ',
    modeStitch: '時系列結合（連結）',
    modeMerge: '別デバイスデータ統合',
    modeCompare: 'ルート重ね合わせ比較',
    mergeChannelsLabel: '補助ファイルから取り込む項目',
    mergeToleranceLabel: '時刻同期の許容誤差（秒）',
    lapsTitle: 'ラップ一覧',
    messagesTitle: 'FIT バイナリメッセージ内訳',
    exportTitle: '修復・編集済みファイルを出力',
    exportFit: '.FIT を保存',
    exportGpx: '.GPX を保存',
    exportTcx: '.TCX を保存',
    exportCsv: '.CSV を保存',
    exportGeoJson: '.GeoJSON を保存',
    relayCsv: 'CSV エディタで開く',
    loadedFiles: '読込済みファイル',
    editsApplied: '適用中の編集',
  },
}

export function FitFileToolkitTool() {
  const copy = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)

  const [files, setFiles] = useState<ParsedFitFile[]>([])
  const filesRef = useRef<ParsedFitFile[]>(files)
  filesRef.current = files
  const relayScope = useToolRelayScope()
  const relayEnabled = files.length === 0 && (relayScope ? relayScope.isPrimaryStage : true)
  const [editConfig, setEditConfig] = useState<FitEditConfig>(() => createDefaultEditConfig(0))
  const [powerScaleDraft, setPowerScaleDraft] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('overview')
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [colorMetric, setColorMetric] = useState<RouteColorMetric>('speed')
  const [showOsmTiles, setShowOsmTiles] = useState(false)
  const [chartVisibility, setChartVisibility] = useState<ChartSeriesVisibility>({
    altitude: true,
    heartRate: true,
    power: true,
    speed: true,
    cadence: false,
  })
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const getExpectedRecordCount = (fileList: ParsedFitFile[], mode: MultiFileMode): number => {
    if (fileList.length === 0) return 0
    if (fileList.length > 1 && mode === 'stitch') {
      return fileList.reduce((acc, f) => acc + f.records.length, 0)
    }
    return fileList[0].records.length
  }

  const loadFilesList = useCallback(async (incomingFiles: File[], append = false) => {
    setErrorMsg(null)
    try {
      const parsedBatch: ParsedFitFile[] = []
      for (const file of incomingFiles) {
        const extracted = await extractFitFilesFromInput(file)
        for (const item of extracted) {
          parsedBatch.push(parseFitBytes(item.bytes, item.name))
        }
      }
      if (parsedBatch.length === 0) return

      const next = append ? [...filesRef.current, ...parsedBatch] : parsedBatch
      filesRef.current = next
      setFiles(next)
      setEditConfig((prevCfg) => {
        const targetMode: MultiFileMode =
          next.length > 1
            ? append && prevCfg.multiMode !== 'single'
              ? prevCfg.multiMode
              : 'stitch'
            : 'single'
        const expectedLen = getExpectedRecordCount(next, targetMode)
        const base = append
          ? { ...prevCfg }
          : {
              ...createDefaultEditConfig(expectedLen),
              privacyRadiusM: prevCfg.privacyRadiusM,
              stripAllGps: prevCfg.stripAllGps,
              fixTimestamps: prevCfg.fixTimestamps,
              fixGpsSpikes: prevCfg.fixGpsSpikes,
              smoothElevation: prevCfg.smoothElevation,
            }
        base.multiMode = targetMode
        base.trimStartIdx = 0
        base.trimEndIdx = Math.max(0, expectedLen - 1)
        return base
      })
      if (!append) setPowerScaleDraft(null)
      setHoverIdx(null)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse FIT file.')
    }
  }, [])

  // Handle files dropped onto OmniDrop / card drop
  useRelayedFiles(
    relayScope?.toolId ?? 'fit-file-toolkit',
    (relayed) => {
      if (relayed.length > 0) {
        void loadFilesList(relayed, false)
      }
    },
    { disabled: !relayEnabled },
  )

  const loadDemo = (mode: 'clean' | 'corrupted') => {
    setErrorMsg(null)
    const demo = generateSampleFitBinary(mode)
    const parsed = parseFitBytes(demo.bytes, demo.fileName)
    filesRef.current = [parsed]
    setFiles([parsed])
    setEditConfig((prevCfg) => ({
      ...createDefaultEditConfig(parsed.records.length),
      privacyRadiusM: prevCfg.privacyRadiusM,
      stripAllGps: prevCfg.stripAllGps,
      fixTimestamps: prevCfg.fixTimestamps,
      fixGpsSpikes: prevCfg.fixGpsSpikes,
      smoothElevation: prevCfg.smoothElevation,
    }))
    setPowerScaleDraft(null)
    setHoverIdx(null)
    setActiveTab('overview')
  }

  const processed = useMemo(() => {
    if (files.length === 0) return null
    try {
      return processFitFiles(files, editConfig)
    } catch {
      return null
    }
  }, [files, editConfig])

  // Keep trim bounds valid when multiMode changes total preTrimRecords count
  const preTrimLen = processed?.preTrimRecords.length ?? 0
  useEffect(() => {
    if (preTrimLen === 0) return
    setEditConfig((cfg) => {
      const clampedStart = Math.max(0, Math.min(cfg.trimStartIdx, preTrimLen - 1))
      const clampedEnd = Math.max(clampedStart, Math.min(cfg.trimEndIdx, preTrimLen - 1))
      if (clampedStart !== cfg.trimStartIdx || clampedEnd !== cfg.trimEndIdx) {
        return { ...cfg, trimStartIdx: clampedStart, trimEndIdx: clampedEnd }
      }
      return cfg
    })
  }, [preTrimLen])

  const primaryFile = files[0] ?? null

  const applyOneClickCleanup = () => {
    if (!primaryFile) return
    setEditConfig((cfg) => ({
      ...cfg,
      fixTimestamps: true,
      fixGpsSpikes: true,
      maxPowerCapW: primaryFile.diagnostics.issues.some((i) => i.code === 'power-spike')
        ? 1500
        : cfg.maxPowerCapW,
      maxHrCapBpm: primaryFile.diagnostics.issues.some((i) => i.code === 'hr-spike')
        ? 210
        : cfg.maxHrCapBpm,
    }))
  }

  const handleResetEdits = () => {
    if (!primaryFile) return
    const targetMode: MultiFileMode = files.length > 1 ? editConfig.multiMode : 'single'
    const expectedLen = getExpectedRecordCount(files, targetMode)
    const next = createDefaultEditConfig(expectedLen)
    next.multiMode = targetMode
    setEditConfig(next)
    setPowerScaleDraft(null)
  }

  const handleRemoveFile = (id: string) => {
    const next = filesRef.current.filter((f) => f.id !== id)
    filesRef.current = next
    setFiles(next)
    if (next.length <= 1) {
      setEditConfig(createDefaultEditConfig(next[0]?.records.length ?? 0))
      setPowerScaleDraft(null)
    } else {
      setEditConfig((prevCfg) => {
        const expectedLen = getExpectedRecordCount(next, prevCfg.multiMode)
        return {
          ...prevCfg,
          trimStartIdx: 0,
          trimEndIdx: Math.max(0, expectedLen - 1),
        }
      })
    }
  }

  const handleExport = (format: 'fit' | 'gpx' | 'tcx' | 'csv' | 'geojson') => {
    if (!processed || !primaryFile) return
    const stem = `${baseFileName(primaryFile.fileName)}-edited`
    trackToolOutput('download')
    if (format === 'fit') {
      const bin = encodeFitBinary(processed)
      downloadBlob(bin, `${stem}.fit`, 'application/octet-stream')
    } else if (format === 'gpx') {
      downloadBlob(exportToGpx(processed, stem), `${stem}.gpx`, 'application/gpx+xml')
    } else if (format === 'tcx') {
      downloadBlob(exportToTcx(processed), `${stem}.tcx`, 'application/vnd.garmin.tcx+xml')
    } else if (format === 'csv') {
      downloadBlob(exportToCsv(processed, true), `${stem}.csv`, 'text/csv;charset=utf-8')
    } else if (format === 'geojson') {
      downloadBlob(exportToGeoJson(processed, stem), `${stem}.geojson`, 'application/geo+json')
    }
  }

  const handleRelayCsv = () => {
    if (!processed || !primaryFile) return
    stageTextRelay({
      text: exportToCsv(processed, false),
      targetToolId: 'csv-table-editor',
      fromLabel: primaryFile.fileName,
    })
    navigate({ to: '/tools/$toolId', params: { toolId: 'csv-table-editor' } })
  }

  const activeEditsCount = useMemo(() => {
    if (!processed) return 0
    let c = 0
    if (processed.stats.trimmedCount > 0) c++
    if (processed.stats.privacyMaskedPoints > 0) c++
    if (processed.stats.powerSpikesFixed > 0) c++
    if (processed.stats.hrSpikesFixed > 0) c++
    if (processed.stats.gpsSpikesFixed > 0) c++
    if (processed.stats.timestampsFixed > 0) c++
    if (processed.stats.mergedPoints > 0) c++
    if (editConfig.powerScalePct !== 100) c++
    if (editConfig.smoothElevation) c++
    if (editConfig.timeShiftSec !== 0) c++
    if (editConfig.overrideSportId !== null) c++
    if (editConfig.overrideManufacturerId !== null) c++
    if (editConfig.multiMode === 'stitch' && files.length > 1) c++
    return c
  }, [processed, editConfig, files.length])

  const hasIssues = Boolean(primaryFile && primaryFile.diagnostics.issues.length > 0)

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setIsDragging(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setIsDragging(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setIsDragging(false)
      const dropped = Array.from(e.dataTransfer.files ?? [])
      if (dropped.length > 0) void loadFilesList(dropped, files.length > 0)
    },
  }

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...rootDragProps}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".fit,.zip,application/zip,application/octet-stream"
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? [])
          if (picked.length > 0) {
            void loadFilesList(picked, files.length > 0)
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
      {isDragging && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface)]/92 backdrop-blur-[2px]"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <Activity className="h-9 w-9 text-[var(--pt-accent)]" />
            <span className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</span>
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — FIT Telemetry Landing Deck */}
      {files.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — GPS Route & Telemetry Viewfinder */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Activity className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  FIT BINARY · CRC-16
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {editConfig.privacyRadiusM > 0
                    ? `PRIVACY ${editConfig.privacyRadiusM}M`
                    : 'FULL GPS'}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#10141d] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center justify-between pt-mono text-[10px] text-white/60">
                  <span>42.1 KM · 1H 28M</span>
                  <span className="text-emerald-400">CRC OK · 248W · 162 BPM</span>
                </div>

                <svg viewBox="0 0 320 120" className="h-24 w-full" aria-hidden="true">
                  <defs>
                    <linearGradient id="fitRouteGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#f43f5e" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
                    <line x1="0" y1="30" x2="320" y2="30" />
                    <line x1="0" y1="60" x2="320" y2="60" />
                    <line x1="0" y1="90" x2="320" y2="90" />
                    <line x1="80" y1="0" x2="80" y2="120" />
                    <line x1="160" y1="0" x2="160" y2="120" />
                    <line x1="240" y1="0" x2="240" y2="120" />
                  </g>
                  <path
                    d="M0 112 L28 104 L62 96 L96 78 L134 86 L172 64 L214 72 L254 88 L292 98 L320 108 L320 120 L0 120 Z"
                    fill="rgba(56,189,248,0.12)"
                  />
                  <path
                    d="M52 72 C72 22, 136 18, 168 48 C196 74, 246 22, 268 58 C282 82, 232 98, 184 86 C138 74, 92 98, 52 72 Z"
                    fill="none"
                    stroke="url(#fitRouteGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {editConfig.privacyRadiusM > 0 && (
                    <circle
                      cx="52"
                      cy="72"
                      r={Math.min(24, 10 + editConfig.privacyRadiusM / 120)}
                      fill="rgba(244,63,94,0.18)"
                      stroke="#f43f5e"
                      strokeDasharray="3 3"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle cx="52" cy="72" r="4" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                  <circle cx="268" cy="58" r="3.5" fill="#f59e0b" />
                </svg>

                <div className="flex items-center justify-between pt-mono text-[10px] text-white/55">
                  <span>GARMIN · WAHOO · COROS · ZWIFT</span>
                  <span className="text-white/80">.FIT / .ZIP</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.dropTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {copy.pickBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Activity className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                FIT · GPX · TCX
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Privacy & Repair Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.privacyRadius}>
                <div className="grid grid-cols-5 gap-1">
                  {[0, 200, 500, 1000, 2000].map((m) => (
                    <ToolButton
                      key={m}
                      size="sm"
                      variant={editConfig.privacyRadiusM === m ? 'primary' : 'secondary'}
                      onClick={() =>
                        setEditConfig((c) => ({
                          ...c,
                          privacyRadiusM: m,
                        }))
                      }
                    >
                      {m === 0 ? 'Off' : m >= 1000 ? `${m / 1000}km` : `${m}m`}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-2.5">
                <ToolToggle
                  checked={editConfig.fixTimestamps}
                  onChange={(v) => setEditConfig((c) => ({ ...c, fixTimestamps: v }))}
                  label={copy.fixTimestamps}
                />
                <ToolToggle
                  checked={editConfig.fixGpsSpikes}
                  onChange={(v) => setEditConfig((c) => ({ ...c, fixGpsSpikes: v }))}
                  label={copy.fixGpsSpikes}
                />
                <ToolToggle
                  checked={editConfig.smoothElevation}
                  onChange={(v) => setEditConfig((c) => ({ ...c, smoothElevation: v }))}
                  label={copy.smoothElevation}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-[10px] text-[var(--pt-ink-muted)]">
                <span>REPAIR · TRIM · MERGE · SPOOF</span>
                <span>FIT / GPX / TCX / CSV</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Drop Deck */}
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
              <Activity className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.pickBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => loadDemo('clean')}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.demoCleanBtn}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              className="px-4 py-2.5 text-sm"
              onClick={() => loadDemo('corrupted')}
            >
              <Wrench className="h-4 w-4" />
              <span>{copy.demoCorruptBtn}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/8 px-3 py-2 text-xs text-[var(--pt-danger)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Compact Loaded File Bar + Full FIT Workbench */}
      {files.length > 0 && (
        <ToolPanel
          title={copy.uploadTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.addFileBtn}
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={handleResetEdits}>
                <RotateCcw className="h-3.5 w-3.5" />
                {copy.resetBtn}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  filesRef.current = []
                  setFiles([])
                  setPowerScaleDraft(null)
                  setHoverIdx(null)
                  setErrorMsg(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearAllBtn}
              </ToolButton>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            {/* Compact loaded file strip */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="pt-label">{copy.loadedFiles}:</span>
              {files.map((f, idx) => (
                <div
                  key={f.id}
                  className="inline-flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs"
                >
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {idx === 0 ? '#1 ' : `#${idx + 1} `}
                    {f.fileName}
                  </span>
                  <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    {(f.byteLength / 1024).toFixed(1)} KB · {f.records.length} pts · {f.summary.sportName}
                  </span>
                  {files.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(f.id)}
                      className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                      aria-label={`Remove ${f.fileName}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
              {activeEditsCount > 0 && (
                <ToolBadge tone="accent">
                  {copy.editsApplied}: {activeEditsCount}
                </ToolBadge>
              )}
            </div>

            {/* Health & Corruption Diagnostics Banner */}
            {primaryFile && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border px-3.5 py-2.5 text-xs ${
                  hasIssues
                    ? 'border-amber-500/40 bg-amber-500/10 text-[var(--pt-ink)]'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-[var(--pt-ink)]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {hasIssues ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {hasIssues ? copy.diagNeedsRepair : copy.diagHealthy}
                    </div>
                    {hasIssues && (
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[var(--pt-ink-muted)]">
                        {primaryFile.diagnostics.issues.map((issue, idx) => (
                          <li key={`${issue.code}-${idx}`}>{issue.detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                {hasIssues && (
                  <ToolButton size="sm" onClick={applyOneClickCleanup}>
                    <Wrench className="h-3.5 w-3.5" />
                    {copy.diagAutoFixBtn}
                  </ToolButton>
                )}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </ToolPanel>
      )}

      {/* Main Workbench when file(s) loaded */}
      {processed && primaryFile && (
        <>
          {/* KPI Summary Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            <StatTile
              label={copy.statDistance}
              value={`${(processed.summary.totalDistanceM / 1000).toFixed(2)} km`}
              sub={processed.summary.sportName}
            />
            <StatTile
              label={copy.statDuration}
              value={formatDuration(processed.summary.totalTimerSec)}
              sub={`/${formatDuration(processed.summary.totalElapsedSec)}`}
            />
            <StatTile
              label={copy.statPaceSpeed}
              value={formatPaceOrSpeed(processed.summary.avgSpeedMs, processed.summary.sportId)}
              sub={
                processed.summary.maxSpeedMs
                  ? `Max ${(processed.summary.maxSpeedMs * 3.6).toFixed(1)} km/h`
                  : undefined
              }
            />
            <StatTile
              label={copy.statAscent}
              value={processed.summary.hasAltitude ? `+${processed.summary.totalAscentM} m` : '—'}
              sub={
                processed.summary.hasAltitude ? `-${processed.summary.totalDescentM} m` : undefined
              }
            />
            <StatTile
              label={copy.statHr}
              value={processed.summary.avgHeartRate ? `${processed.summary.avgHeartRate} bpm` : '—'}
              sub={
                processed.summary.maxHeartRate ? `Max ${processed.summary.maxHeartRate}` : undefined
              }
            />
            <StatTile
              label={copy.statPower}
              value={processed.summary.avgPower ? `${processed.summary.avgPower} W` : '—'}
              sub={
                processed.summary.normalizedPower
                  ? `NP ${processed.summary.normalizedPower} W`
                  : processed.summary.maxPower
                    ? `Max ${processed.summary.maxPower} W`
                    : undefined
              }
            />
            <StatTile
              label={copy.statCadence}
              value={processed.summary.avgCadence ? `${processed.summary.avgCadence}` : '—'}
              sub={
                processed.summary.maxCadence ? `Max ${processed.summary.maxCadence}` : undefined
              }
            />
            <StatTile
              label={copy.statRecords}
              value={processed.records.length.toLocaleString()}
              sub={processed.meta.manufacturerName}
            />
          </div>

          {/* Persistent Synchronized Map & Chart Workspace */}
          <ToolPanel
            title={copy.mapTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="pt-label">{copy.colorBy}:</span>
                  <ToolSelect
                    size="sm"
                    value={colorMetric}
                    onChange={(e) => setColorMetric(e.target.value as RouteColorMetric)}
                    className="w-auto max-w-full"
                  >
                    <option value="speed">{copy.colorSpeed}</option>
                    <option value="heartRate">{copy.colorHr}</option>
                    <option value="power">{copy.colorPower}</option>
                    <option value="altitude">{copy.colorAlt}</option>
                    <option value="solid">{copy.colorSolid}</option>
                  </ToolSelect>
                </div>
                <ToolToggle
                  checked={showOsmTiles}
                  onChange={setShowOsmTiles}
                  label={copy.osmToggle}
                />
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <FitRouteMap
                  preTrimRecords={processed.preTrimRecords}
                  trimStartIdx={editConfig.trimStartIdx}
                  trimEndIdx={editConfig.trimEndIdx}
                  hoverIdx={hoverIdx}
                  onHoverIdx={setHoverIdx}
                  colorMetric={colorMetric}
                  showOsmTiles={showOsmTiles}
                  compareFiles={editConfig.multiMode === 'compare' ? files : undefined}
                  emptyLabel={copy.noGpsLabel}
                />
              </div>
              <div className="flex flex-col gap-2 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{copy.chartTitle}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['heartRate', 'HR', '#ef4444'],
                        ['power', 'PWR', '#f59e0b'],
                        ['speed', 'SPD', '#3b82f6'],
                        ['cadence', 'CAD', '#10b981'],
                        ['altitude', 'ALT', '#64748b'],
                      ] as const
                    ).map(([key, label, dotColor]) => {
                      const active = chartVisibility[key]
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setChartVisibility((v) => ({ ...v, [key]: !v[key] }))
                          }
                          className={`inline-flex cursor-pointer items-center gap-1.5 border px-2 py-0.5 pt-mono text-[11px] font-semibold transition-opacity ${
                            active
                              ? 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                              : 'border-transparent bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] opacity-55'
                          }`}
                        >
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <FitTelemetryChart
                  preTrimRecords={processed.preTrimRecords}
                  trimStartIdx={editConfig.trimStartIdx}
                  trimEndIdx={editConfig.trimEndIdx}
                  hoverIdx={hoverIdx}
                  onHoverIdx={setHoverIdx}
                  visibility={chartVisibility}
                />
              </div>
            </div>
          </ToolPanel>

          {/* Workbench Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--pt-border)] pb-2">
            {(
              [
                ['overview', copy.tabOverview, MapIcon],
                ['trim', copy.tabTrim, Scissors],
                ['clean', copy.tabClean, SlidersHorizontal],
                ['multi', copy.tabMulti, Layers],
                ['inspect', copy.tabInspect, FileCode2],
              ] as const
            ).map(([tabId, label, Icon]) => (
              <ToolButton
                key={tabId}
                variant={activeTab === tabId ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab(tabId)}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </ToolButton>
            ))}
          </div>

          {/* Tab: Quick Overview & Common Shortcuts */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ToolPanel title={copy.trimTitle}>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs">
                      <span className="pt-label">{copy.trimStart}</span>
                      <span className="pt-mono">
                        #{editConfig.trimStartIdx} (
                        {formatDuration(
                          processed.preTrimRecords[editConfig.trimStartIdx]?.elapsedSec ?? 0,
                        )}
                        )
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, processed.preTrimRecords.length - 2)}
                      value={editConfig.trimStartIdx}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        setEditConfig((c) => ({
                          ...c,
                          trimStartIdx: Math.min(v, Math.max(0, c.trimEndIdx - 1)),
                        }))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs">
                      <span className="pt-label">{copy.trimEnd}</span>
                      <span className="pt-mono">
                        #{editConfig.trimEndIdx} (
                        {formatDuration(
                          processed.preTrimRecords[editConfig.trimEndIdx]?.elapsedSec ?? 0,
                        )}
                        )
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={Math.max(1, processed.preTrimRecords.length - 1)}
                      value={editConfig.trimEndIdx}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        setEditConfig((c) => ({
                          ...c,
                          trimEndIdx: Math.max(v, Math.min(processed.preTrimRecords.length - 1, c.trimStartIdx + 1)),
                        }))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.trimHint}</p>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.privacyTitle}>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 200, 500, 1000, 2000].map((m) => (
                      <ToolButton
                        key={m}
                        size="sm"
                        variant={editConfig.privacyRadiusM === m && !editConfig.stripAllGps ? 'primary' : 'secondary'}
                        onClick={() =>
                          setEditConfig((c) => ({ ...c, privacyRadiusM: m, stripAllGps: false }))
                        }
                      >
                        <Shield className="h-3 w-3" />
                        {m === 0 ? 'OFF' : `${m}m`}
                      </ToolButton>
                    ))}
                  </div>
                  <ToolToggle
                    checked={editConfig.stripAllGps}
                    onChange={(v) => setEditConfig((c) => ({ ...c, stripAllGps: v }))}
                    label={copy.stripAllGps}
                  />
                  {processed.stats.privacyMaskedPoints > 0 && (
                    <div className="pt-mono text-xs text-emerald-600 dark:text-emerald-400">
                      Masked {processed.stats.privacyMaskedPoints} GPS points.
                    </div>
                  )}
                </div>
              </ToolPanel>
            </div>
          )}

          {/* Tab: Trim & Privacy Detailed */}
          {activeTab === 'trim' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ToolPanel title={copy.trimTitle}>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="pt-label">{copy.trimStart}</span>
                      <span className="pt-mono">
                        #{editConfig.trimStartIdx} ·{' '}
                        {formatDuration(
                          processed.preTrimRecords[editConfig.trimStartIdx]?.elapsedSec ?? 0,
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, processed.preTrimRecords.length - 2)}
                      value={editConfig.trimStartIdx}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        setEditConfig((c) => ({
                          ...c,
                          trimStartIdx: Math.min(v, Math.max(0, c.trimEndIdx - 1)),
                        }))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="pt-label">{copy.trimEnd}</span>
                      <span className="pt-mono">
                        #{editConfig.trimEndIdx} ·{' '}
                        {formatDuration(
                          processed.preTrimRecords[editConfig.trimEndIdx]?.elapsedSec ?? 0,
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={Math.max(1, processed.preTrimRecords.length - 1)}
                      value={editConfig.trimEndIdx}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        setEditConfig((c) => ({
                          ...c,
                          trimEndIdx: Math.max(v, Math.min(processed.preTrimRecords.length - 1, c.trimStartIdx + 1)),
                        }))
                      }}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setEditConfig((c) => ({
                          ...c,
                          trimStartIdx: 0,
                          trimEndIdx: Math.max(0, processed.preTrimRecords.length - 1),
                        }))
                      }
                    >
                      Reset Range
                    </ToolButton>
                    {processed.stats.trimmedCount > 0 && (
                      <ToolBadge tone="accent2">
                        Cut {processed.stats.trimmedCount} pts
                      </ToolBadge>
                    )}
                  </div>
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.trimHint}</p>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.privacyTitle}>
                <div className="flex flex-col gap-4">
                  <ToolField label={copy.privacyRadius} hint={`${editConfig.privacyRadiusM} m`}>
                    <input
                      type="range"
                      min={0}
                      max={3000}
                      step={100}
                      value={editConfig.privacyRadiusM}
                      onChange={(e) =>
                        setEditConfig((c) => ({
                          ...c,
                          privacyRadiusM: Number(e.target.value),
                          stripAllGps: false,
                        }))
                      }
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 200, 500, 1000, 2000].map((m) => (
                      <ToolButton
                        key={m}
                        size="sm"
                        variant={editConfig.privacyRadiusM === m && !editConfig.stripAllGps ? 'primary' : 'secondary'}
                        onClick={() =>
                          setEditConfig((c) => ({ ...c, privacyRadiusM: m, stripAllGps: false }))
                        }
                      >
                        {m === 0 ? 'OFF' : `${m} m`}
                      </ToolButton>
                    ))}
                  </div>
                  <ToolToggle
                    checked={editConfig.stripAllGps}
                    onChange={(v) => setEditConfig((c) => ({ ...c, stripAllGps: v }))}
                    label={copy.stripAllGps}
                  />
                </div>
              </ToolPanel>
            </div>
          )}

          {/* Tab: Repair, Clean & Metadata */}
          {activeTab === 'clean' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ToolPanel title={copy.cleanTitle}>
                <div className="flex flex-col gap-3.5">
                  <ToolToggle
                    checked={editConfig.fixTimestamps}
                    onChange={(v) => setEditConfig((c) => ({ ...c, fixTimestamps: v }))}
                    label={copy.fixTimestamps}
                  />
                  <ToolToggle
                    checked={editConfig.fixGpsSpikes}
                    onChange={(v) => setEditConfig((c) => ({ ...c, fixGpsSpikes: v }))}
                    label={copy.fixGpsSpikes}
                  />
                  <ToolToggle
                    checked={editConfig.smoothElevation}
                    onChange={(v) => setEditConfig((c) => ({ ...c, smoothElevation: v }))}
                    label={copy.smoothElevation}
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <ToolField label={copy.maxPowerCap}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={3500}
                        step={50}
                        value={editConfig.maxPowerCapW}
                        onChange={(e) =>
                          setEditConfig((c) => ({ ...c, maxPowerCapW: Math.max(0, Number(e.target.value) || 0) }))
                        }
                      />
                    </ToolField>
                    <ToolField label={copy.maxHrCap}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={250}
                        step={5}
                        value={editConfig.maxHrCapBpm}
                        onChange={(e) =>
                          setEditConfig((c) => ({ ...c, maxHrCapBpm: Math.max(0, Number(e.target.value) || 0) }))
                        }
                      />
                    </ToolField>
                    <ToolField label={copy.powerScale}>
                      <ToolInput
                        type="number"
                        min={50}
                        max={150}
                        step={1}
                        value={powerScaleDraft ?? String(editConfig.powerScalePct)}
                        onFocus={() => setPowerScaleDraft(String(editConfig.powerScalePct))}
                        onChange={(e) => {
                          const raw = e.target.value
                          setPowerScaleDraft(raw)
                          const parsed = Number(raw)
                          if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 50 && parsed <= 150) {
                            setEditConfig((c) => ({ ...c, powerScalePct: parsed }))
                          }
                        }}
                        onBlur={(e) => {
                          const trimmed = e.currentTarget.value.trim()
                          const parsed = trimmed === '' ? 100 : Number(trimmed)
                          const clamped = Number.isFinite(parsed)
                            ? Math.max(50, Math.min(150, parsed))
                            : 100
                          setEditConfig((c) => ({ ...c, powerScalePct: clamped }))
                          setPowerScaleDraft(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur()
                        }}
                      />
                    </ToolField>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {processed.stats.powerSpikesFixed > 0 && (
                      <ToolBadge tone="success">
                        Power spikes capped: {processed.stats.powerSpikesFixed}
                      </ToolBadge>
                    )}
                    {processed.stats.hrSpikesFixed > 0 && (
                      <ToolBadge tone="success">
                        HR spikes capped: {processed.stats.hrSpikesFixed}
                      </ToolBadge>
                    )}
                    {processed.stats.gpsSpikesFixed > 0 && (
                      <ToolBadge tone="success">
                        GPS jumps removed: {processed.stats.gpsSpikesFixed}
                      </ToolBadge>
                    )}
                    {processed.stats.timestampsFixed > 0 && (
                      <ToolBadge tone="success">
                        Timestamps fixed: {processed.stats.timestampsFixed}
                      </ToolBadge>
                    )}
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.metaTitle}>
                <div className="flex flex-col gap-3.5">
                  <ToolField
                    label={copy.timeShiftMin}
                    hint={new Date(processed.summary.startTimeMs).toLocaleString()}
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                      <ToolInput
                        type="number"
                        step={15}
                        value={Math.round(editConfig.timeShiftSec / 60)}
                        onChange={(e) =>
                          setEditConfig((c) => ({
                            ...c,
                            timeShiftSec: (Number(e.target.value) || 0) * 60,
                          }))
                        }
                        className="w-full"
                      />
                    </div>
                  </ToolField>

                  <ToolField label={copy.sportOverride}>
                    <ToolSelect
                      value={editConfig.overrideSportId ?? ''}
                      onChange={(e) =>
                        setEditConfig((c) => ({
                          ...c,
                          overrideSportId: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                    >
                      <option value="">
                        {copy.keepOriginal} ({primaryFile.summary.sportName})
                      </option>
                      {SPORT_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.deviceOverride}>
                    <ToolSelect
                      value={editConfig.overrideManufacturerId ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value)
                        const mfg = MANUFACTURER_OPTIONS.find((m) => m.id === val)
                        setEditConfig((c) => ({
                          ...c,
                          overrideManufacturerId: val,
                          overrideProductId: mfg ? mfg.defaultProduct : null,
                        }))
                      }}
                    >
                      <option value="">
                        {copy.keepOriginal} ({primaryFile.meta.manufacturerName})
                      </option>
                      {MANUFACTURER_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  {(editConfig.overrideManufacturerId === 1 ||
                    (editConfig.overrideManufacturerId === null &&
                      primaryFile.meta.manufacturerId === 1)) && (
                    <ToolField label={copy.productOverride}>
                      <ToolSelect
                        value={editConfig.overrideProductId ?? ''}
                        onChange={(e) =>
                          setEditConfig((c) => ({
                            ...c,
                            overrideProductId:
                              e.target.value === '' ? null : Number(e.target.value),
                          }))
                        }
                      >
                        <option value="">
                          {copy.keepOriginal} (#{primaryFile.meta.productId})
                        </option>
                        {GARMIN_PRODUCT_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </ToolSelect>
                    </ToolField>
                  )}
                </div>
              </ToolPanel>
            </div>
          )}

          {/* Tab: Multi-File Merge & Compare */}
          {activeTab === 'multi' && (
            <ToolPanel
              title={copy.multiTitle}
              actions={
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {copy.addFileBtn}
                </ToolButton>
              }
            >
              <div className="flex flex-col gap-4">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.multiHint}</p>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['single', copy.modeSingle],
                      ['stitch', copy.modeStitch],
                      ['merge-streams', copy.modeMerge],
                      ['compare', copy.modeCompare],
                    ] as ReadonlyArray<[MultiFileMode, string]>
                  ).map(([m, label]) => (
                    <ToolButton
                      key={m}
                      size="sm"
                      variant={editConfig.multiMode === m ? 'primary' : 'secondary'}
                      disabled={m !== 'single' && files.length < 2}
                      onClick={() => {
                        const expectedLen = getExpectedRecordCount(files, m)
                        setEditConfig((c) => ({
                          ...c,
                          multiMode: m,
                          trimStartIdx: 0,
                          trimEndIdx: Math.max(0, expectedLen - 1),
                        }))
                      }}
                    >
                      {label}
                    </ToolButton>
                  ))}
                </div>

                {editConfig.multiMode === 'merge-streams' && files.length > 1 && (
                  <div className="flex flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
                    <div className="pt-label">{copy.mergeChannelsLabel}</div>
                    <div className="flex flex-wrap gap-4">
                      {(
                        [
                          ['heartRate', 'Heart Rate'],
                          ['power', 'Power'],
                          ['cadence', 'Cadence'],
                          ['altitude', 'Elevation'],
                          ['gps', 'GPS Track'],
                          ['temperature', 'Temperature'],
                        ] as const
                      ).map(([ch, label]) => (
                        <ToolToggle
                          key={ch}
                          checked={editConfig.mergeChannels[ch]}
                          onChange={(v) =>
                            setEditConfig((c) => ({
                              ...c,
                              mergeChannels: { ...c.mergeChannels, [ch]: v },
                            }))
                          }
                          label={label}
                        />
                      ))}
                    </div>
                    <ToolField label={copy.mergeToleranceLabel} className="max-w-xs">
                      <ToolInput
                        type="number"
                        min={1}
                        max={30}
                        value={editConfig.mergeToleranceSec}
                        onChange={(e) =>
                          setEditConfig((c) => ({
                            ...c,
                            mergeToleranceSec: Math.max(1, Number(e.target.value) || 3),
                          }))
                        }
                      />
                    </ToolField>
                    <div className="pt-mono text-xs text-emerald-600 dark:text-emerald-400">
                      Aligned & merged {processed.stats.mergedPoints} data points from secondary file(s).
                    </div>
                  </div>
                )}

                {files.length > 1 && (
                  <div className="overflow-x-auto border border-[var(--pt-border)]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[11px] uppercase">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">File</th>
                          <th className="px-3 py-2">Device</th>
                          <th className="px-3 py-2">Distance</th>
                          <th className="px-3 py-2">Duration</th>
                          <th className="px-3 py-2">Avg HR</th>
                          <th className="px-3 py-2">Avg Power</th>
                          <th className="px-3 py-2">Ascent</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pt-border)] pt-mono">
                        {files.map((f, i) => (
                          <tr key={f.id}>
                            <td className="px-3 py-2 font-bold">#{i + 1}</td>
                            <td className="px-3 py-2">{f.fileName}</td>
                            <td className="px-3 py-2">{f.meta.manufacturerName}</td>
                            <td className="px-3 py-2">
                              {(f.summary.totalDistanceM / 1000).toFixed(2)} km
                            </td>
                            <td className="px-3 py-2">
                              {formatDuration(f.summary.totalTimerSec)}
                            </td>
                            <td className="px-3 py-2">
                              {f.summary.avgHeartRate ? `${f.summary.avgHeartRate} bpm` : '—'}
                            </td>
                            <td className="px-3 py-2">
                              {f.summary.avgPower ? `${f.summary.avgPower} W` : '—'}
                            </td>
                            <td className="px-3 py-2">+{f.summary.totalAscentM} m</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </ToolPanel>
          )}

          {/* Tab: Laps & Raw Binary Inspector */}
          {activeTab === 'inspect' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <ToolPanel title={copy.lapsTitle} className="lg:col-span-7">
                <div className="overflow-x-auto border border-[var(--pt-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[11px] uppercase">
                      <tr>
                        <th className="px-2.5 py-2">Lap</th>
                        <th className="px-2.5 py-2">Dist</th>
                        <th className="px-2.5 py-2">Time</th>
                        <th className="px-2.5 py-2">Pace/Spd</th>
                        <th className="px-2.5 py-2">Avg HR</th>
                        <th className="px-2.5 py-2">Avg PWR</th>
                        <th className="px-2.5 py-2">Ascent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pt-border)] pt-mono">
                      {processed.laps.map((l) => (
                        <tr key={l.index}>
                          <td className="px-2.5 py-1.5 font-semibold">#{l.index}</td>
                          <td className="px-2.5 py-1.5">{(l.distanceM / 1000).toFixed(2)} km</td>
                          <td className="px-2.5 py-1.5">{formatDuration(l.timerSec)}</td>
                          <td className="px-2.5 py-1.5">
                            {formatPaceOrSpeed(l.avgSpeedMs, processed.summary.sportId)}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {l.avgHeartRate ? `${l.avgHeartRate}` : '—'}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {l.avgPower ? `${l.avgPower} W` : '—'}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {l.totalAscentM !== undefined ? `+${l.totalAscentM}m` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.messagesTitle} className="lg:col-span-5">
                <div className="mb-3 flex flex-wrap gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                  <span>FIT v{primaryFile.meta.protocolVersion}</span>
                  <span>·</span>
                  <span>Profile {primaryFile.meta.profileVersion}</span>
                  <span>·</span>
                  <span>Header {primaryFile.diagnostics.headerSize}B</span>
                  <span>·</span>
                  <span>
                    CRC: {primaryFile.diagnostics.fileCrcValid ? 'OK' : 'INVALID'}
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto border border-[var(--pt-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[11px] uppercase">
                      <tr>
                        <th className="px-2.5 py-1.5">Global #</th>
                        <th className="px-2.5 py-1.5">Message</th>
                        <th className="px-2.5 py-1.5 text-right">Count</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pt-border)] pt-mono">
                      {primaryFile.diagnostics.messageStats.map((m) => (
                        <tr key={m.globalMesgNum}>
                          <td className="px-2.5 py-1.5 text-[var(--pt-ink-muted)]">
                            {m.globalMesgNum}
                          </td>
                          <td className="px-2.5 py-1.5 font-semibold">{m.name}</td>
                          <td className="px-2.5 py-1.5 text-right">{m.count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ToolPanel>
            </div>
          )}

          {/* Export Action Bar */}
          <ToolPanel title={copy.exportTitle}>
            <div className="flex flex-wrap items-center gap-2.5">
              <ToolButton onClick={() => handleExport('fit')}>
                <Download className="h-3.5 w-3.5" />
                {copy.exportFit}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => handleExport('gpx')}>
                <Download className="h-3.5 w-3.5" />
                {copy.exportGpx}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => handleExport('tcx')}>
                <Download className="h-3.5 w-3.5" />
                {copy.exportTcx}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => handleExport('csv')}>
                <Download className="h-3.5 w-3.5" />
                {copy.exportCsv}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => handleExport('geojson')}>
                <Download className="h-3.5 w-3.5" />
                {copy.exportGeoJson}
              </ToolButton>
              <ToolButton variant="ghost" onClick={handleRelayCsv}>
                <span>{copy.relayCsv}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
