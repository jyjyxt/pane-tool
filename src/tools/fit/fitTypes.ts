export interface FitRecordPoint {
  /** Unix timestamp in milliseconds */
  timestampMs: number
  /** Elapsed seconds from activity start */
  elapsedSec: number
  /** Latitude in decimal degrees */
  lat?: number
  /** Longitude in decimal degrees */
  lon?: number
  /** Elevation / altitude in meters */
  altitude?: number
  /** Heart rate in bpm */
  heartRate?: number
  /** Cadence in rpm (cycling) or spm (running) */
  cadence?: number
  /** Power in watts */
  power?: number
  /** Speed in m/s */
  speed?: number
  /** Cumulative distance in meters */
  distance?: number
  /** Ambient temperature in Celsius */
  temperature?: number
}

export interface FitLapSummary {
  index: number
  startTimeMs: number
  endTimeMs: number
  elapsedSec: number
  timerSec: number
  distanceM: number
  avgSpeedMs?: number
  maxSpeedMs?: number
  avgHeartRate?: number
  maxHeartRate?: number
  avgCadence?: number
  maxCadence?: number
  avgPower?: number
  maxPower?: number
  totalAscentM?: number
  totalDescentM?: number
  calories?: number
}

export interface FitSessionSummary {
  sportId: number
  sportName: string
  subSportId: number
  startTimeMs: number
  endTimeMs: number
  totalElapsedSec: number
  totalTimerSec: number
  totalDistanceM: number
  totalAscentM: number
  totalDescentM: number
  avgSpeedMs?: number
  maxSpeedMs?: number
  avgHeartRate?: number
  maxHeartRate?: number
  avgCadence?: number
  maxCadence?: number
  avgPower?: number
  maxPower?: number
  normalizedPower?: number
  totalCalories?: number
  minAltitudeM?: number
  maxAltitudeM?: number
  avgTemperatureC?: number
  hasGps: boolean
  hasHeartRate: boolean
  hasPower: boolean
  hasCadence: boolean
  hasAltitude: boolean
  hasTemperature: boolean
}

export interface FitFileMeta {
  manufacturerId: number
  manufacturerName: string
  productId: number
  serialNumber?: number
  timeCreatedMs?: number
  fileType: number
  protocolVersion: string
  profileVersion: string
}

export type FitIssueSeverity = 'error' | 'warning' | 'info'

export interface FitDiagnosticIssue {
  code:
    | 'bad-header-crc'
    | 'bad-file-crc'
    | 'truncated-stream'
    | 'missing-summary'
    | 'timestamp-anomaly'
    | 'gps-spike'
    | 'power-spike'
    | 'hr-spike'
    | 'no-records'
  severity: FitIssueSeverity
  count: number
  detail: string
}

export interface FitMessageStat {
  globalMesgNum: number
  name: string
  count: number
}

export interface FitDiagnostics {
  headerSize: number
  declaredDataSize: number
  actualBytes: number
  headerCrcValid: boolean
  fileCrcValid: boolean
  salvagedFromCorruption: boolean
  totalMessages: number
  recordCount: number
  lapCount: number
  sessionCount: number
  messageStats: FitMessageStat[]
  issues: FitDiagnosticIssue[]
}

export interface ParsedFitFile {
  id: string
  fileName: string
  byteLength: number
  meta: FitFileMeta
  records: FitRecordPoint[]
  laps: FitLapSummary[]
  summary: FitSessionSummary
  diagnostics: FitDiagnostics
}

export type MultiFileMode = 'single' | 'stitch' | 'merge-streams' | 'compare'

export interface FitEditConfig {
  /** Index range [trimStartIdx, trimEndIdx] inclusive on combined records */
  trimStartIdx: number
  trimEndIdx: number
  /** Privacy zone: remove GPS points within N meters from start & end (0 = off) */
  privacyRadiusM: number
  /** Strip all GPS coordinates completely */
  stripAllGps: boolean
  /** Cap or remove power spikes above this wattage (0 = off) */
  maxPowerCapW: number
  /** Cap or remove HR spikes above this bpm (0 = off) */
  maxHrCapBpm: number
  /** Scale power values by percentage (100 = unchanged) */
  powerScalePct: number
  /** Filter impossible GPS teleport jumps (> maxSpeedKmh or near 0,0) */
  fixGpsSpikes: boolean
  /** Fix non-monotonic / invalid timestamps */
  fixTimestamps: boolean
  /** Apply 5-point moving average smoothing on elevation */
  smoothElevation: boolean
  /** Time shift in seconds (positive = later, negative = earlier) */
  timeShiftSec: number
  /** Override sport ID (null = keep original) */
  overrideSportId: number | null
  /** Override manufacturer ID (null = keep original) */
  overrideManufacturerId: number | null
  /** Override product ID (null = keep original) */
  overrideProductId: number | null
  /** Multi-file processing mode */
  multiMode: MultiFileMode
  /** Channels to borrow from secondary file(s) in merge-streams mode */
  mergeChannels: {
    heartRate: boolean
    power: boolean
    cadence: boolean
    altitude: boolean
    gps: boolean
    temperature: boolean
  }
  /** Max timestamp tolerance in seconds when aligning secondary streams */
  mergeToleranceSec: number
}

export interface ProcessedFitResult {
  /** Base combined records before trim (so UI can visualize trimmed-out segments on map/chart) */
  preTrimRecords: FitRecordPoint[]
  /** Final edited records ready for export */
  records: FitRecordPoint[]
  /** Final recalculated laps */
  laps: FitLapSummary[]
  /** Final recalculated session summary */
  summary: FitSessionSummary
  /** Final metadata */
  meta: FitFileMeta
  /** Counters of edits applied */
  stats: {
    trimmedCount: number
    privacyMaskedPoints: number
    powerSpikesFixed: number
    hrSpikesFixed: number
    gpsSpikesFixed: number
    timestampsFixed: number
    mergedPoints: number
  }
}
