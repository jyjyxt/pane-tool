import type {
  FitDiagnosticIssue,
  FitDiagnostics,
  FitEditConfig,
  FitFileMeta,
  FitLapSummary,
  FitMessageStat,
  FitRecordPoint,
  FitSessionSummary,
  ParsedFitFile,
  ProcessedFitResult,
} from './fitTypes'

export const FIT_EPOCH_SEC = 631065600 // 1989-12-31T00:00:00Z
export const FIT_EPOCH_MS = FIT_EPOCH_SEC * 1000
const SEMICIRCLE_TO_DEG = 180 / 2147483648
const DEG_TO_SEMICIRCLE = 2147483648 / 180

const CRC_TABLE = new Uint16Array([
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401,
  0xa001, 0x6c00, 0x7800, 0xb400, 0x5000, 0x9c01, 0x8801, 0x4400,
])

export function computeFitCrc(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0
  for (let i = start; i < end; i++) {
    const b = bytes[i]
    let tmp = CRC_TABLE[crc & 0x0f]
    crc = (crc >> 4) & 0x0fff
    crc = crc ^ tmp ^ CRC_TABLE[b & 0x0f]
    tmp = CRC_TABLE[crc & 0x0f]
    crc = (crc >> 4) & 0x0fff
    crc = crc ^ tmp ^ CRC_TABLE[(b >> 4) & 0x0f]
  }
  return crc & 0xffff
}

export const SPORT_OPTIONS: ReadonlyArray<{ id: number; name: string }> = [
  { id: 0, name: 'Generic' },
  { id: 1, name: 'Running' },
  { id: 2, name: 'Cycling' },
  { id: 4, name: 'Fitness Equipment' },
  { id: 5, name: 'Swimming' },
  { id: 10, name: 'Training' },
  { id: 11, name: 'Walking' },
  { id: 12, name: 'Cross Country Skiing' },
  { id: 13, name: 'Alpine Skiing' },
  { id: 15, name: 'Rowing' },
  { id: 16, name: 'Mountaineering' },
  { id: 17, name: 'Hiking' },
  { id: 18, name: 'Multisport' },
  { id: 21, name: 'E-Biking' },
  { id: 37, name: 'Stand Up Paddleboarding' },
  { id: 41, name: 'Kayaking' },
]

export const MANUFACTURER_OPTIONS: ReadonlyArray<{
  id: number
  name: string
  defaultProduct: number
}> = [
  { id: 1, name: 'Garmin', defaultProduct: 3843 }, // Edge 1040 / Forerunner
  { id: 32, name: 'Wahoo Fitness', defaultProduct: 31 },
  { id: 294, name: 'COROS', defaultProduct: 100 },
  { id: 23, name: 'Suunto', defaultProduct: 1 },
  { id: 76, name: 'Polar', defaultProduct: 1 },
  { id: 260, name: 'Zwift', defaultProduct: 0 },
  { id: 289, name: 'Hammerhead', defaultProduct: 1 },
  { id: 267, name: 'Bryton', defaultProduct: 1 },
  { id: 301, name: 'iGPSPORT', defaultProduct: 1 },
  { id: 312, name: 'Magene', defaultProduct: 1 },
  { id: 89, name: 'Tacx', defaultProduct: 1 },
  { id: 255, name: 'Development', defaultProduct: 1 },
]

export const GARMIN_PRODUCT_PRESETS: ReadonlyArray<{ id: number; label: string }> = [
  { id: 3843, label: 'Garmin Edge 1040 (3843)' },
  { id: 4061, label: 'Garmin Edge 540 (4061)' },
  { id: 4257, label: 'Garmin Forerunner 965 (4257)' },
  { id: 4258, label: 'Garmin Forerunner 265 (4258)' },
  { id: 3906, label: 'Garmin Fenix 7 (3906)' },
  { id: 4532, label: 'Garmin Fenix 8 (4532)' },
]

const GLOBAL_MESG_NAMES: Record<number, string> = {
  0: 'file_id',
  1: 'capabilities',
  2: 'device_settings',
  3: 'user_profile',
  4: 'hrm_profile',
  5: 'sdm_profile',
  6: 'bike_profile',
  7: 'zones_target',
  8: 'hr_zone',
  9: 'power_zone',
  10: 'met_zone',
  12: 'sport',
  18: 'session',
  19: 'lap',
  20: 'record',
  21: 'event',
  23: 'device_info',
  26: 'workout',
  27: 'workout_step',
  34: 'activity',
  49: 'file_creator',
  72: 'training_file',
  78: 'hrv',
  101: 'length',
  103: 'monitoring_info',
  104: 'battery_status',
  140: 'unknown_140',
  141: 'gps_metadata',
  206: 'field_description',
  207: 'developer_data_id',
  216: 'time_in_zone',
}

export function getSportName(id: number): string {
  return SPORT_OPTIONS.find((s) => s.id === id)?.name ?? `Sport #${id}`
}

export function getManufacturerName(id: number): string {
  return MANUFACTURER_OPTIONS.find((m) => m.id === id)?.name ?? `Manufacturer #${id}`
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000
  const toRad = Math.PI / 180
  const dLat = (lat2 - lat1) * toRad
  const dLon = (lon2 - lon1) * toRad
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Minimal browser-native ZIP extractor for Garmin Connect / Strava `.zip` archives.
 * Supports STORED (method 0) and DEFLATE (method 8 via native DecompressionStream).
 */
export async function extractFitFilesFromInput(
  file: File,
): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)

  // Check ZIP signature PK\x03\x04
  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04

  if (!isZip) {
    return [{ name: file.name, bytes }]
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const extracted: Array<{ name: string; bytes: Uint8Array }> = []

  // Locate End of Central Directory (EOCD) signature PK\x05\x06 from the end
  let eocdOffset = -1
  const minSearch = Math.max(0, bytes.length - 65558)
  for (let i = bytes.length - 22; i >= minSearch; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i
      break
    }
  }

  if (eocdOffset !== -1) {
    const cdCount = view.getUint16(eocdOffset + 10, true)
    let cdPos = view.getUint32(eocdOffset + 16, true)
    const decoder = new TextDecoder('utf-8')

    for (let i = 0; i < cdCount && cdPos + 46 <= bytes.length; i++) {
      if (view.getUint32(cdPos, true) !== 0x02014b50) break
      const method = view.getUint16(cdPos + 10, true)
      const compSize = view.getUint32(cdPos + 20, true)
      const nameLen = view.getUint16(cdPos + 28, true)
      const extraLen = view.getUint16(cdPos + 30, true)
      const commentLen = view.getUint16(cdPos + 32, true)
      const localOffset = view.getUint32(cdPos + 42, true)
      const name = decoder.decode(bytes.subarray(cdPos + 46, cdPos + 46 + nameLen))
      cdPos += 46 + nameLen + extraLen + commentLen

      if (name.endsWith('/') || !name.toLowerCase().endsWith('.fit')) continue
      if (localOffset + 30 > bytes.length) continue
      if (view.getUint32(localOffset, true) !== 0x04034b50) continue

      const localNameLen = view.getUint16(localOffset + 26, true)
      const localExtraLen = view.getUint16(localOffset + 28, true)
      const dataStart = localOffset + 30 + localNameLen + localExtraLen
      const compData = bytes.subarray(dataStart, dataStart + compSize)

      if (method === 0) {
        extracted.push({ name: name.split('/').pop() || name, bytes: new Uint8Array(compData) })
      } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
        try {
          const ds = new DecompressionStream('deflate-raw')
          const writer = ds.writable.getWriter()
          const writePromise = writer.write(compData).then(() => writer.close())
          const outBuf = await new Response(ds.readable).arrayBuffer()
          await writePromise
          extracted.push({
            name: name.split('/').pop() || name,
            bytes: new Uint8Array(outBuf),
          })
        } catch {
          // ignore unreadable entry
        }
      }
    }
  }

  if (extracted.length === 0) {
    throw new Error('No .FIT files found inside the ZIP archive.')
  }
  return extracted
}

interface FieldDef {
  num: number
  size: number
  baseType: number
}

interface MesgDef {
  arch: number // 0 = little-endian, 1 = big-endian
  globalMesgNum: number
  fields: FieldDef[]
  devBytesTotal: number
  totalDataBytes: number
}

function readFieldValue(
  view: DataView,
  offset: number,
  size: number,
  baseType: number,
  littleEndian: boolean,
): number | string | null {
  const typeNum = baseType & 0x1f
  try {
    switch (typeNum) {
      case 0: // enum
      case 2: // uint8
      case 13: {
        // byte
        if (size < 1) return null
        const v = view.getUint8(offset)
        return v === 0xff ? null : v
      }
      case 1: {
        // sint8
        if (size < 1) return null
        const v = view.getInt8(offset)
        return v === 0x7f ? null : v
      }
      case 10: {
        // uint8z
        if (size < 1) return null
        const v = view.getUint8(offset)
        return v === 0x00 ? null : v
      }
      case 3: {
        // sint16
        if (size < 2) return null
        const v = view.getInt16(offset, littleEndian)
        return v === 0x7fff ? null : v
      }
      case 4: {
        // uint16
        if (size < 2) return null
        const v = view.getUint16(offset, littleEndian)
        return v === 0xffff ? null : v
      }
      case 11: {
        // uint16z
        if (size < 2) return null
        const v = view.getUint16(offset, littleEndian)
        return v === 0x0000 ? null : v
      }
      case 5: {
        // sint32
        if (size < 4) return null
        const v = view.getInt32(offset, littleEndian)
        return v === 0x7fffffff ? null : v
      }
      case 6: {
        // uint32
        if (size < 4) return null
        const v = view.getUint32(offset, littleEndian)
        return v === 0xffffffff ? null : v
      }
      case 12: {
        // uint32z
        if (size < 4) return null
        const v = view.getUint32(offset, littleEndian)
        return v === 0x00000000 ? null : v
      }
      case 8: {
        // float32
        if (size < 4) return null
        const raw = view.getUint32(offset, littleEndian)
        if (raw === 0xffffffff) return null
        const v = view.getFloat32(offset, littleEndian)
        return Number.isFinite(v) ? v : null
      }
      case 9: {
        // float64
        if (size < 8) return null
        const v = view.getFloat64(offset, littleEndian)
        return Number.isFinite(v) ? v : null
      }
      case 7: {
        // null-terminated UTF-8 string
        const slice = new Uint8Array(view.buffer, view.byteOffset + offset, size)
        let end = slice.indexOf(0)
        if (end === -1) end = size
        if (end === 0) return null
        return new TextDecoder('utf-8').decode(slice.subarray(0, end))
      }
      default:
        return null
    }
  } catch {
    return null
  }
}

export function computeSummaryFromRecords(
  records: FitRecordPoint[],
  sportId: number,
  subSportId = 0,
  existingCalories?: number,
): FitSessionSummary {
  if (records.length === 0) {
    return {
      sportId,
      sportName: getSportName(sportId),
      subSportId,
      startTimeMs: Date.now(),
      endTimeMs: Date.now(),
      totalElapsedSec: 0,
      totalTimerSec: 0,
      totalDistanceM: 0,
      totalAscentM: 0,
      totalDescentM: 0,
      hasGps: false,
      hasHeartRate: false,
      hasPower: false,
      hasCadence: false,
      hasAltitude: false,
      hasTemperature: false,
    }
  }

  const startTimeMs = records[0].timestampMs
  const endTimeMs = records[records.length - 1].timestampMs
  const totalElapsedSec = Math.max(0, (endTimeMs - startTimeMs) / 1000)

  let timerSec = 0
  let totalAscentM = 0
  let totalDescentM = 0
  let prevAlt: number | undefined
  let minAlt = Infinity
  let maxAlt = -Infinity

  let hrSum = 0
  let hrCount = 0
  let maxHr = 0

  let pwrSum = 0
  let pwrCount = 0
  let maxPwr = 0

  let cadSum = 0
  let cadCount = 0
  let maxCad = 0

  let spdSum = 0
  let spdCount = 0
  let maxSpd = 0

  let tempSum = 0
  let tempCount = 0

  let gpsCount = 0
  let haversineDist = 0
  let lastGps: { lat: number; lon: number } | null = null

  // For Normalized Power (30s rolling window)
  const powerSamples: number[] = []

  for (let i = 0; i < records.length; i++) {
    const r = records[i]
    if (i > 0) {
      const dt = (r.timestampMs - records[i - 1].timestampMs) / 1000
      if (dt > 0 && dt <= 30) {
        timerSec += dt
      } else if (dt > 30) {
        // Count gap as pause rather than active timer
      }
    }

    if (r.lat !== undefined && r.lon !== undefined) {
      gpsCount++
      if (lastGps) {
        haversineDist += haversineMeters(lastGps.lat, lastGps.lon, r.lat, r.lon)
      }
      lastGps = { lat: r.lat, lon: r.lon }
    }

    if (r.altitude !== undefined) {
      if (r.altitude < minAlt) minAlt = r.altitude
      if (r.altitude > maxAlt) maxAlt = r.altitude
      if (prevAlt !== undefined) {
        const diff = r.altitude - prevAlt
        if (Math.abs(diff) >= 0.35) {
          if (diff > 0) totalAscentM += diff
          else totalDescentM += -diff
          prevAlt = r.altitude
        }
      } else {
        prevAlt = r.altitude
      }
    }

    if (r.heartRate !== undefined && r.heartRate > 0) {
      hrSum += r.heartRate
      hrCount++
      if (r.heartRate > maxHr) maxHr = r.heartRate
    }

    if (r.power !== undefined) {
      pwrSum += r.power
      pwrCount++
      if (r.power > maxPwr) maxPwr = r.power
      powerSamples.push(r.power)
    }

    if (r.cadence !== undefined && r.cadence > 0) {
      cadSum += r.cadence
      cadCount++
      if (r.cadence > maxCad) maxCad = r.cadence
    }

    if (r.speed !== undefined && r.speed >= 0) {
      spdSum += r.speed
      spdCount++
      if (r.speed > maxSpd) maxSpd = r.speed
    }

    if (r.temperature !== undefined) {
      tempSum += r.temperature
      tempCount++
    }
  }

  const firstDist = records.find((r) => r.distance !== undefined)?.distance
  let lastDist: number | undefined
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].distance !== undefined) {
      lastDist = records[i].distance
      break
    }
  }

  const totalDistanceM =
    lastDist !== undefined && firstDist !== undefined && lastDist >= firstDist
      ? Math.max(0, lastDist - firstDist)
      : haversineDist

  const effectiveTimerSec = timerSec > 0 ? timerSec : totalElapsedSec
  const avgSpeedMs =
    effectiveTimerSec > 0 && totalDistanceM > 0
      ? totalDistanceM / effectiveTimerSec
      : spdCount > 0
        ? spdSum / spdCount
        : undefined

  // Normalized Power (30-sample rolling average -> 4th power mean -> 4th root)
  let normalizedPower: number | undefined
  if (powerSamples.length >= 30) {
    let rollingSum = 0
    let pow4Sum = 0
    let pow4Count = 0
    for (let i = 0; i < powerSamples.length; i++) {
      rollingSum += powerSamples[i]
      if (i >= 30) rollingSum -= powerSamples[i - 30]
      if (i >= 29) {
        const avg30 = rollingSum / 30
        pow4Sum += avg30 ** 4
        pow4Count++
      }
    }
    if (pow4Count > 0) {
      normalizedPower = Math.round(Math.pow(pow4Sum / pow4Count, 0.25))
    }
  }

  // Estimate calories if missing and we have power or distance
  let totalCalories = existingCalories
  if (totalCalories === undefined) {
    if (pwrCount > 0 && effectiveTimerSec > 0) {
      // ~1 kJ mechanical work ≈ 1 kcal metabolic (24% efficiency)
      totalCalories = Math.round(((pwrSum / pwrCount) * effectiveTimerSec) / 1000)
    } else if (totalDistanceM > 0) {
      totalCalories = Math.round((totalDistanceM / 1000) * (sportId === 1 ? 62 : 28))
    }
  }

  return {
    sportId,
    sportName: getSportName(sportId),
    subSportId,
    startTimeMs,
    endTimeMs,
    totalElapsedSec,
    totalTimerSec: effectiveTimerSec,
    totalDistanceM,
    totalAscentM: Math.round(totalAscentM),
    totalDescentM: Math.round(totalDescentM),
    avgSpeedMs,
    maxSpeedMs: maxSpd > 0 ? maxSpd : avgSpeedMs,
    avgHeartRate: hrCount > 0 ? Math.round(hrSum / hrCount) : undefined,
    maxHeartRate: maxHr > 0 ? maxHr : undefined,
    avgCadence: cadCount > 0 ? Math.round(cadSum / cadCount) : undefined,
    maxCadence: maxCad > 0 ? maxCad : undefined,
    avgPower: pwrCount > 0 ? Math.round(pwrSum / pwrCount) : undefined,
    maxPower: maxPwr > 0 ? maxPwr : undefined,
    normalizedPower,
    totalCalories,
    minAltitudeM: Number.isFinite(minAlt) ? Math.round(minAlt * 10) / 10 : undefined,
    maxAltitudeM: Number.isFinite(maxAlt) ? Math.round(maxAlt * 10) / 10 : undefined,
    avgTemperatureC: tempCount > 0 ? Math.round((tempSum / tempCount) * 10) / 10 : undefined,
    hasGps: gpsCount > 0,
    hasHeartRate: hrCount > 0,
    hasPower: pwrCount > 0,
    hasCadence: cadCount > 0,
    hasAltitude: Number.isFinite(minAlt),
    hasTemperature: tempCount > 0,
  }
}

/**
 * Resilient FIT binary decoder.
 * Parses standard FIT 1.0 & 2.0 files (including developer data fields and compressed timestamps),
 * and salvages valid records from truncated or CRC-corrupted files with full diagnostics.
 */
export function parseFitBytes(
  bytes: Uint8Array,
  fileName: string,
  id?: string,
): ParsedFitFile {
  if (bytes.length < 12) {
    throw new Error('File is too small to be a valid FIT file (< 12 bytes).')
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const headerSize = view.getUint8(0)
  if (headerSize < 12 || headerSize > bytes.length) {
    throw new Error(`Invalid FIT header size (${headerSize}).`)
  }

  const magic = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
  if (magic !== '.FIT') {
    throw new Error(`Not a FIT file (expected ".FIT" signature, got "${magic}").`)
  }

  const protocolRaw = view.getUint8(1)
  const protocolVersion = `${protocolRaw >> 4}.${protocolRaw & 0x0f}`
  const profileRaw = view.getUint16(2, true)
  const profileVersion = `${Math.floor(profileRaw / 100)}.${String(profileRaw % 100).padStart(2, '0')}`
  const declaredDataSize = view.getUint32(4, true)

  const issues: FitDiagnosticIssue[] = []
  let headerCrcValid = true
  if (headerSize >= 14) {
    const storedHeaderCrc = view.getUint16(12, true)
    if (storedHeaderCrc !== 0) {
      const calcHeaderCrc = computeFitCrc(bytes, 0, 12)
      if (calcHeaderCrc !== storedHeaderCrc) {
        headerCrcValid = false
        issues.push({
          code: 'bad-header-crc',
          severity: 'warning',
          count: 1,
          detail: `Header CRC mismatch (stored 0x${storedHeaderCrc.toString(16)}, expected 0x${calcHeaderCrc.toString(16)}).`,
        })
      }
    }
  }

  let salvagedFromCorruption = false
  const expectedTotalWithCrc = headerSize + declaredDataSize + 2
  let dataEnd = headerSize + declaredDataSize
  let fileCrcValid = false

  if (declaredDataSize === 0 || dataEnd > bytes.length) {
    salvagedFromCorruption = true
    dataEnd = bytes.length
    issues.push({
      code: 'truncated-stream',
      severity: 'error',
      count: 1,
      detail: `Declared payload (${declaredDataSize} B) exceeds file length (${bytes.length - headerSize} B). Salvaging readable records.`,
    })
  } else if (expectedTotalWithCrc <= bytes.length) {
    const storedFileCrc = view.getUint16(dataEnd, true)
    const calcFileCrc = computeFitCrc(bytes, 0, dataEnd)
    const calcDataOnlyCrc = computeFitCrc(bytes, headerSize, dataEnd)
    fileCrcValid = storedFileCrc === calcFileCrc || storedFileCrc === calcDataOnlyCrc
    if (!fileCrcValid) {
      salvagedFromCorruption = true
      issues.push({
        code: 'bad-file-crc',
        severity: 'error',
        count: 1,
        detail: `File CRC-16 mismatch (stored 0x${storedFileCrc.toString(16)}, calculated 0x${calcFileCrc.toString(16)}). Re-exporting will repair CRC.`,
      })
    }
  } else {
    salvagedFromCorruption = true
    issues.push({
      code: 'bad-file-crc',
      severity: 'error',
      count: 1,
      detail: 'Missing trailing 2-byte FIT CRC-16 checksum.',
    })
  }

  const localDefs = new Map<number, MesgDef>()
  const mesgCounts = new Map<number, number>()
  const records: FitRecordPoint[] = []
  const laps: FitLapSummary[] = []

  let sessionCount = 0
  let totalMessages = 0
  let lastTimestampSec = 0

  let meta: FitFileMeta = {
    manufacturerId: 1,
    manufacturerName: 'Garmin',
    productId: 0,
    fileType: 4, // activity
    protocolVersion,
    profileVersion,
  }

  let detectedSportId = 0
  let detectedSubSportId = 0
  let sessionCalories: number | undefined

  let pos = headerSize
  let streamTruncatedMidMsg = false

  while (pos < dataEnd) {
    const recordHeader = bytes[pos++]
    const isCompressedTs = (recordHeader & 0x80) !== 0

    if (!isCompressedTs && (recordHeader & 0x40) !== 0) {
      // Definition message
      const localNum = recordHeader & 0x0f
      const hasDevData = (recordHeader & 0x20) !== 0
      if (pos + 5 > dataEnd) {
        streamTruncatedMidMsg = true
        break
      }
      pos++ // reserved byte
      const arch = bytes[pos++] // 0 = LE, 1 = BE
      const littleEndian = arch === 0
      const globalMesgNum = view.getUint16(pos, littleEndian)
      pos += 2
      const numFields = bytes[pos++]
      if (pos + numFields * 3 > dataEnd) {
        streamTruncatedMidMsg = true
        break
      }

      const fields: FieldDef[] = []
      let totalDataBytes = 0
      for (let i = 0; i < numFields; i++) {
        const fNum = bytes[pos++]
        const fSize = bytes[pos++]
        const fType = bytes[pos++]
        fields.push({ num: fNum, size: fSize, baseType: fType })
        totalDataBytes += fSize
      }

      let devBytesTotal = 0
      if (hasDevData) {
        if (pos + 1 > dataEnd) {
          streamTruncatedMidMsg = true
          break
        }
        const numDevFields = bytes[pos++]
        if (pos + numDevFields * 3 > dataEnd) {
          streamTruncatedMidMsg = true
          break
        }
        for (let i = 0; i < numDevFields; i++) {
          pos++ // dev field num
          const dSize = bytes[pos++]
          pos++ // dev data index
          devBytesTotal += dSize
        }
        totalDataBytes += devBytesTotal
      }

      localDefs.set(localNum, {
        arch,
        globalMesgNum,
        fields,
        devBytesTotal,
        totalDataBytes,
      })
      continue
    }

    // Data message (normal or compressed timestamp)
    let localNum: number
    let compressedTsSec: number | null = null
    if (isCompressedTs) {
      localNum = (recordHeader >> 5) & 0x03
      const offset5 = recordHeader & 0x1f
      if (offset5 >= (lastTimestampSec & 0x1f)) {
        compressedTsSec = (lastTimestampSec & 0xffffffe0) + offset5
      } else {
        compressedTsSec = (lastTimestampSec & 0xffffffe0) + 0x20 + offset5
      }
      lastTimestampSec = compressedTsSec
    } else {
      localNum = recordHeader & 0x0f
    }

    const def = localDefs.get(localNum)
    if (!def) {
      streamTruncatedMidMsg = true
      break
    }
    if (pos + def.totalDataBytes > dataEnd) {
      streamTruncatedMidMsg = true
      break
    }

    totalMessages++
    mesgCounts.set(def.globalMesgNum, (mesgCounts.get(def.globalMesgNum) ?? 0) + 1)

    const littleEndian = def.arch === 0
    const msgStart = pos

    if (def.globalMesgNum === 0) {
      // file_id
      let fPos = msgStart
      for (const f of def.fields) {
        const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
        if (typeof val === 'number') {
          if (f.num === 0) meta.fileType = val
          else if (f.num === 1) {
            meta.manufacturerId = val
            meta.manufacturerName = getManufacturerName(val)
          } else if (f.num === 2) meta.productId = val
          else if (f.num === 3) meta.serialNumber = val
          else if (f.num === 4) meta.timeCreatedMs = (val + FIT_EPOCH_SEC) * 1000
        }
        fPos += f.size
      }
    } else if (def.globalMesgNum === 20) {
      // record
      let fPos = msgStart
      let tsSec = compressedTsSec ?? lastTimestampSec
      let lat: number | undefined
      let lon: number | undefined
      let altLegacy: number | undefined
      let altEnh: number | undefined
      let hr: number | undefined
      let cad: number | undefined
      let dist: number | undefined
      let spdLegacy: number | undefined
      let spdEnh: number | undefined
      let pwr: number | undefined
      let temp: number | undefined

      for (const f of def.fields) {
        const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
        if (typeof val === 'number') {
          switch (f.num) {
            case 253:
              tsSec = val
              lastTimestampSec = val
              break
            case 0:
              lat = val * SEMICIRCLE_TO_DEG
              break
            case 1:
              lon = val * SEMICIRCLE_TO_DEG
              break
            case 2:
              altLegacy = val / 5 - 500
              break
            case 78:
              altEnh = val / 5 - 500
              break
            case 3:
              hr = val
              break
            case 4:
              cad = val
              break
            case 5:
              dist = val / 100
              break
            case 6:
              spdLegacy = val / 1000
              break
            case 73:
              spdEnh = val / 1000
              break
            case 7:
              pwr = val
              break
            case 13:
              temp = val
              break
          }
        }
        fPos += f.size
      }

      const timestampMs = (tsSec + FIT_EPOCH_SEC) * 1000
      const altitude = altEnh !== undefined ? altEnh : altLegacy
      const speed = spdEnh !== undefined ? spdEnh : spdLegacy

      // Validate lat/lon bounds
      const validLatLon =
        lat !== undefined &&
        lon !== undefined &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180

      records.push({
        timestampMs,
        elapsedSec: 0,
        ...(validLatLon ? { lat, lon } : {}),
        ...(altitude !== undefined ? { altitude } : {}),
        ...(hr !== undefined ? { heartRate: hr } : {}),
        ...(cad !== undefined ? { cadence: cad } : {}),
        ...(pwr !== undefined ? { power: pwr } : {}),
        ...(speed !== undefined ? { speed } : {}),
        ...(dist !== undefined ? { distance: dist } : {}),
        ...(temp !== undefined ? { temperature: temp } : {}),
      })
    } else if (def.globalMesgNum === 19) {
      // lap
      let fPos = msgStart
      let tsSec = lastTimestampSec
      let startSec = lastTimestampSec
      let elapsedSec = 0
      let timerSec = 0
      let distanceM = 0
      let avgSpeed: number | undefined
      let maxSpeed: number | undefined
      let avgHr: number | undefined
      let maxHr: number | undefined
      let avgCad: number | undefined
      let maxCad: number | undefined
      let avgPwr: number | undefined
      let maxPwr: number | undefined
      let ascent: number | undefined
      let descent: number | undefined
      let calories: number | undefined

      for (const f of def.fields) {
        const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
        if (typeof val === 'number') {
          switch (f.num) {
            case 253:
              tsSec = val
              lastTimestampSec = val
              break
            case 2:
              startSec = val
              break
            case 7:
              elapsedSec = val / 1000
              break
            case 8:
              timerSec = val / 1000
              break
            case 9:
              distanceM = val / 100
              break
            case 11:
              calories = val
              break
            case 13:
              if (avgSpeed === undefined) avgSpeed = val / 1000
              break
            case 110:
              avgSpeed = val / 1000
              break
            case 14:
              if (maxSpeed === undefined) maxSpeed = val / 1000
              break
            case 111:
              maxSpeed = val / 1000
              break
            case 15:
              avgHr = val
              break
            case 16:
              maxHr = val
              break
            case 17:
              avgCad = val
              break
            case 18:
              maxCad = val
              break
            case 19:
              avgPwr = val
              break
            case 20:
              maxPwr = val
              break
            case 21:
              ascent = val
              break
            case 22:
              descent = val
              break
          }
        }
        fPos += f.size
      }

      laps.push({
        index: laps.length + 1,
        startTimeMs: (startSec + FIT_EPOCH_SEC) * 1000,
        endTimeMs: (tsSec + FIT_EPOCH_SEC) * 1000,
        elapsedSec,
        timerSec: timerSec || elapsedSec,
        distanceM,
        avgSpeedMs: avgSpeed,
        maxSpeedMs: maxSpeed,
        avgHeartRate: avgHr,
        maxHeartRate: maxHr,
        avgCadence: avgCad,
        maxCadence: maxCad,
        avgPower: avgPwr,
        maxPower: maxPwr,
        totalAscentM: ascent,
        totalDescentM: descent,
        calories,
      })
    } else if (def.globalMesgNum === 18) {
      // session
      sessionCount++
      let fPos = msgStart
      for (const f of def.fields) {
        const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
        if (typeof val === 'number') {
          if (f.num === 253) lastTimestampSec = val
          else if (f.num === 5) detectedSportId = val
          else if (f.num === 6) detectedSubSportId = val
          else if (f.num === 11) sessionCalories = val
        }
        fPos += f.size
      }
    } else if (def.globalMesgNum === 12) {
      // sport message fallback
      let fPos = msgStart
      for (const f of def.fields) {
        const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
        if (typeof val === 'number') {
          if (f.num === 0 && detectedSportId === 0) detectedSportId = val
          else if (f.num === 1 && detectedSubSportId === 0) detectedSubSportId = val
        }
        fPos += f.size
      }
    } else {
      // Scan timestamp field 253 to keep compressed timestamps synced
      let fPos = msgStart
      for (const f of def.fields) {
        if (f.num === 253) {
          const val = readFieldValue(view, fPos, f.size, f.baseType, littleEndian)
          if (typeof val === 'number') lastTimestampSec = val
        }
        fPos += f.size
      }
    }

    pos += def.totalDataBytes
  }

  if (streamTruncatedMidMsg) {
    salvagedFromCorruption = true
    if (!issues.some((i) => i.code === 'truncated-stream')) {
      issues.push({
        code: 'truncated-stream',
        severity: 'error',
        count: 1,
        detail: `Stream ended unexpectedly at byte ${pos}/${dataEnd}. Salvaged ${records.length} telemetry records.`,
      })
    }
  }

  if (records.length === 0) {
    issues.push({
      code: 'no-records',
      severity: 'error',
      count: 1,
      detail: 'No telemetry record messages (mesg #20) found in this FIT file.',
    })
  } else {
    const firstTs = records[0].timestampMs
    for (const r of records) {
      r.elapsedSec = Math.max(0, (r.timestampMs - firstTs) / 1000)
    }
  }

  if (records.length > 0 && sessionCount === 0) {
    issues.push({
      code: 'missing-summary',
      severity: 'warning',
      count: 1,
      detail: 'Missing session summary message (common after mid-ride crashes). Re-exporting rebuilds valid lap/session/activity headers.',
    })
  }

  // Diagnostic anomaly scans
  let tsAnomalies = 0
  let gpsSpikes = 0
  let powerSpikes = 0
  let hrSpikes = 0
  const minValidMs = Date.UTC(2000, 0, 1)
  const maxValidMs = Date.now() + 365 * 86400 * 1000
  let prevGpsRec: FitRecordPoint | null = null

  for (let i = 0; i < records.length; i++) {
    const r = records[i]
    if (
      r.timestampMs < minValidMs ||
      r.timestampMs > maxValidMs ||
      (i > 0 && r.timestampMs < records[i - 1].timestampMs)
    ) {
      tsAnomalies++
    }
    if (r.power !== undefined && r.power > 2000) powerSpikes++
    if (r.heartRate !== undefined && r.heartRate > 230) hrSpikes++
    if (r.lat !== undefined && r.lon !== undefined) {
      if (Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001) {
        gpsSpikes++
      } else if (prevGpsRec && prevGpsRec.lat !== undefined && prevGpsRec.lon !== undefined) {
        const dt = Math.max(1, (r.timestampMs - prevGpsRec.timestampMs) / 1000)
        const d = haversineMeters(prevGpsRec.lat, prevGpsRec.lon, r.lat, r.lon)
        if (d / dt > 45 && d > 120) {
          // > 162 km/h sudden jump
          gpsSpikes++
        }
      }
      prevGpsRec = r
    }
  }

  if (tsAnomalies > 0) {
    issues.push({
      code: 'timestamp-anomaly',
      severity: 'warning',
      count: tsAnomalies,
      detail: `Detected ${tsAnomalies} out-of-order or implausible timestamp(s).`,
    })
  }
  if (gpsSpikes > 0) {
    issues.push({
      code: 'gps-spike',
      severity: 'warning',
      count: gpsSpikes,
      detail: `Detected ${gpsSpikes} GPS jump / null-island outlier point(s).`,
    })
  }
  if (powerSpikes > 0) {
    issues.push({
      code: 'power-spike',
      severity: 'warning',
      count: powerSpikes,
      detail: `Detected ${powerSpikes} extreme power spike(s) above 2000 W.`,
    })
  }
  if (hrSpikes > 0) {
    issues.push({
      code: 'hr-spike',
      severity: 'warning',
      count: hrSpikes,
      detail: `Detected ${hrSpikes} extreme heart-rate reading(s) above 230 bpm.`,
    })
  }

  const summary = computeSummaryFromRecords(
    records,
    detectedSportId,
    detectedSubSportId,
    sessionCalories,
  )

  const messageStats: FitMessageStat[] = Array.from(mesgCounts.entries())
    .map(([globalMesgNum, count]) => ({
      globalMesgNum,
      name: GLOBAL_MESG_NAMES[globalMesgNum] ?? `mesg_${globalMesgNum}`,
      count,
    }))
    .sort((a, b) => b.count - a.count)

  const diagnostics: FitDiagnostics = {
    headerSize,
    declaredDataSize,
    actualBytes: bytes.length,
    headerCrcValid,
    fileCrcValid,
    salvagedFromCorruption,
    totalMessages,
    recordCount: records.length,
    lapCount: laps.length,
    sessionCount,
    messageStats,
    issues,
  }

  return {
    id: id ?? `${fileName}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fileName,
    byteLength: bytes.length,
    meta,
    records,
    laps,
    summary,
    diagnostics,
  }
}

export function createDefaultEditConfig(recordCount: number): FitEditConfig {
  return {
    trimStartIdx: 0,
    trimEndIdx: Math.max(0, recordCount - 1),
    privacyRadiusM: 0,
    stripAllGps: false,
    maxPowerCapW: 0,
    maxHrCapBpm: 0,
    powerScalePct: 100,
    fixGpsSpikes: false,
    fixTimestamps: false,
    smoothElevation: false,
    timeShiftSec: 0,
    overrideSportId: null,
    overrideManufacturerId: null,
    overrideProductId: null,
    multiMode: 'single',
    mergeChannels: {
      heartRate: true,
      power: true,
      cadence: true,
      altitude: false,
      gps: false,
      temperature: false,
    },
    mergeToleranceSec: 3,
  }
}

function findNearestRecord(
  sortedRecords: FitRecordPoint[],
  targetMs: number,
  toleranceMs: number,
): FitRecordPoint | null {
  if (sortedRecords.length === 0) return null
  let lo = 0
  let hi = sortedRecords.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sortedRecords[mid].timestampMs < targetMs) lo = mid + 1
    else hi = mid
  }
  let best = sortedRecords[lo]
  let bestDiff = Math.abs(best.timestampMs - targetMs)
  if (lo > 0) {
    const prev = sortedRecords[lo - 1]
    const prevDiff = Math.abs(prev.timestampMs - targetMs)
    if (prevDiff < bestDiff) {
      best = prev
      bestDiff = prevDiff
    }
  }
  return bestDiff <= toleranceMs ? best : null
}

/**
 * Non-destructive editing & multi-file pipeline.
 * Takes loaded FIT files + edit config and produces clean pre-trim & post-trim records,
 * recalculated laps, summary, and edit telemetry stats.
 */
export function processFitFiles(
  files: ParsedFitFile[],
  config: FitEditConfig,
): ProcessedFitResult {
  const primary = files[0]
  if (!primary) {
    throw new Error('No FIT file loaded.')
  }

  let mergedPoints = 0
  let working: FitRecordPoint[] = primary.records.map((r) => ({ ...r }))

  // Step 1: Multi-file combination
  if (files.length > 1 && config.multiMode === 'stitch') {
    const ordered = [...files].sort(
      (a, b) => (a.records[0]?.timestampMs ?? 0) - (b.records[0]?.timestampMs ?? 0),
    )
    working = []
    let cumulativeDistOffset = 0
    for (const f of ordered) {
      const firstDist = f.records.find((r) => r.distance !== undefined)?.distance ?? 0
      let maxSegDist = 0
      for (const r of f.records) {
        const relDist = r.distance !== undefined ? Math.max(0, r.distance - firstDist) : undefined
        if (relDist !== undefined && relDist > maxSegDist) maxSegDist = relDist
        working.push({
          ...r,
          distance: relDist !== undefined ? cumulativeDistOffset + relDist : undefined,
        })
      }
      cumulativeDistOffset += maxSegDist || f.summary.totalDistanceM
    }
  } else if (files.length > 1 && config.multiMode === 'merge-streams') {
    const toleranceMs = Math.max(1, config.mergeToleranceSec) * 1000
    const secondaryFiles = files.slice(1)
    for (const sec of secondaryFiles) {
      const sortedSec = [...sec.records].sort((a, b) => a.timestampMs - b.timestampMs)
      for (const rec of working) {
        const match = findNearestRecord(sortedSec, rec.timestampMs, toleranceMs)
        if (!match) continue
        let changed = false
        if (config.mergeChannels.heartRate && match.heartRate !== undefined) {
          rec.heartRate = match.heartRate
          changed = true
        }
        if (config.mergeChannels.power && match.power !== undefined) {
          rec.power = match.power
          changed = true
        }
        if (config.mergeChannels.cadence && match.cadence !== undefined) {
          rec.cadence = match.cadence
          changed = true
        }
        if (config.mergeChannels.altitude && match.altitude !== undefined) {
          rec.altitude = match.altitude
          changed = true
        }
        if (
          config.mergeChannels.gps &&
          match.lat !== undefined &&
          match.lon !== undefined
        ) {
          rec.lat = match.lat
          rec.lon = match.lon
          changed = true
        }
        if (config.mergeChannels.temperature && match.temperature !== undefined) {
          rec.temperature = match.temperature
          changed = true
        }
        if (changed) mergedPoints++
      }
    }
  }

  // Step 2: Repair timestamps if enabled
  let timestampsFixed = 0
  if (config.fixTimestamps && working.length > 0) {
    const minValidMs = Date.UTC(2000, 0, 1)
    const maxValidMs = Date.now() + 365 * 86400 * 1000
    // Find first plausible timestamp as anchor
    let anchorIdx = working.findIndex(
      (r) => r.timestampMs >= minValidMs && r.timestampMs <= maxValidMs,
    )
    if (anchorIdx === -1) {
      const fallbackStart = Date.now() - working.length * 1000
      for (let i = 0; i < working.length; i++) {
        working[i].timestampMs = fallbackStart + i * 1000
        timestampsFixed++
      }
    } else {
      for (let i = anchorIdx - 1; i >= 0; i--) {
        working[i].timestampMs = working[i + 1].timestampMs - 1000
        timestampsFixed++
      }
      for (let i = anchorIdx + 1; i < working.length; i++) {
        const prev = working[i - 1].timestampMs
        const cur = working[i].timestampMs
        if (cur < prev || cur < minValidMs || cur > maxValidMs || cur - prev > 12 * 3600 * 1000) {
          working[i].timestampMs = prev + 1000
          timestampsFixed++
        }
      }
    }
  }

  // Step 3: Time shift
  if (config.timeShiftSec !== 0) {
    const deltaMs = config.timeShiftSec * 1000
    for (const r of working) {
      r.timestampMs += deltaMs
    }
  }

  // Step 4: Clean spikes & scale power
  let powerSpikesFixed = 0
  let hrSpikesFixed = 0
  let gpsSpikesFixed = 0
  let lastValidGps: { lat: number; lon: number; ts: number } | null = null
  const safePowerScalePct = Math.max(
    50,
    Math.min(150, Number.isFinite(config.powerScalePct) ? config.powerScalePct : 100),
  )

  for (const r of working) {
    if (r.power !== undefined) {
      if (config.maxPowerCapW > 0 && r.power > config.maxPowerCapW) {
        r.power = config.maxPowerCapW
        powerSpikesFixed++
      }
      if (safePowerScalePct !== 100) {
        r.power = Math.max(0, Math.round((r.power * safePowerScalePct) / 100))
      }
    }

    if (r.heartRate !== undefined && config.maxHrCapBpm > 0 && r.heartRate > config.maxHrCapBpm) {
      r.heartRate = config.maxHrCapBpm
      hrSpikesFixed++
    }

    if (config.fixGpsSpikes && r.lat !== undefined && r.lon !== undefined) {
      const isNullIsland = Math.abs(r.lat) < 0.001 && Math.abs(r.lon) < 0.001
      let isTeleport = false
      if (!isNullIsland && lastValidGps) {
        const dt = Math.max(1, (r.timestampMs - lastValidGps.ts) / 1000)
        const d = haversineMeters(lastValidGps.lat, lastValidGps.lon, r.lat, r.lon)
        if (d / dt > 45 && d > 120) isTeleport = true
      }
      if (isNullIsland || isTeleport) {
        delete r.lat
        delete r.lon
        gpsSpikesFixed++
      } else {
        lastValidGps = { lat: r.lat, lon: r.lon, ts: r.timestampMs }
      }
    }
  }

  // Optional 5-point moving average on elevation
  if (config.smoothElevation && working.length >= 5) {
    const rawAlts = working.map((r) => r.altitude)
    for (let i = 0; i < working.length; i++) {
      if (rawAlts[i] === undefined) continue
      let sum = 0
      let cnt = 0
      for (let k = Math.max(0, i - 2); k <= Math.min(working.length - 1, i + 2); k++) {
        const a = rawAlts[k]
        if (a !== undefined) {
          sum += a
          cnt++
        }
      }
      if (cnt > 0) working[i].altitude = Math.round((sum / cnt) * 10) / 10
    }
  }

  // Recompute elapsedSec on pre-trim working set
  if (working.length > 0) {
    const start0 = working[0].timestampMs
    for (const r of working) {
      r.elapsedSec = Math.max(0, (r.timestampMs - start0) / 1000)
    }
  }

  const preTrimRecords = working.map((r) => ({ ...r }))

  // Step 5: Trim start / end range
  const safeStart = Math.max(0, Math.min(config.trimStartIdx, Math.max(0, working.length - 1)))
  const safeEnd = Math.max(safeStart, Math.min(config.trimEndIdx, Math.max(0, working.length - 1)))
  const trimmed = working.length > 0 ? working.slice(safeStart, safeEnd + 1).map((r) => ({ ...r })) : []
  const trimmedCount = Math.max(0, working.length - trimmed.length)

  // Step 6: Privacy zone or strip all GPS
  let privacyMaskedPoints = 0
  if (config.stripAllGps) {
    for (const r of trimmed) {
      if (r.lat !== undefined || r.lon !== undefined) {
        delete r.lat
        delete r.lon
        privacyMaskedPoints++
      }
    }
  } else if (config.privacyRadiusM > 0 && trimmed.length > 2) {
    const firstGps = trimmed.find((r) => r.lat !== undefined && r.lon !== undefined)
    let lastGps: FitRecordPoint | undefined
    for (let i = trimmed.length - 1; i >= 0; i--) {
      if (trimmed[i].lat !== undefined && trimmed[i].lon !== undefined) {
        lastGps = trimmed[i]
        break
      }
    }
    if (
      firstGps &&
      lastGps &&
      firstGps.lat !== undefined &&
      firstGps.lon !== undefined &&
      lastGps.lat !== undefined &&
      lastGps.lon !== undefined
    ) {
      const startLat = firstGps.lat
      const startLon = firstGps.lon
      const endLat = lastGps.lat
      const endLon = lastGps.lon
      for (const r of trimmed) {
        if (r.lat === undefined || r.lon === undefined) continue
        const dStart = haversineMeters(startLat, startLon, r.lat, r.lon)
        const dEnd = haversineMeters(endLat, endLon, r.lat, r.lon)
        if (dStart < config.privacyRadiusM || dEnd < config.privacyRadiusM) {
          delete r.lat
          delete r.lon
          privacyMaskedPoints++
        }
      }
    }
  }

  // Re-zero distance and elapsedSec on trimmed records
  if (trimmed.length > 0) {
    const startTs = trimmed[0].timestampMs
    const startDist = trimmed.find((r) => r.distance !== undefined)?.distance
    const hasGps = trimmed.some((r) => r.lat !== undefined && r.lon !== undefined)
    const useHaversine =
      hasGps && ((config.fixGpsSpikes && gpsSpikesFixed > 0) || startDist === undefined)
    let runningHaversine = 0
    let prevGps: { lat: number; lon: number } | null = null
    for (const r of trimmed) {
      r.elapsedSec = Math.max(0, (r.timestampMs - startTs) / 1000)
      if (useHaversine) {
        if (r.lat !== undefined && r.lon !== undefined) {
          if (prevGps) {
            runningHaversine += haversineMeters(prevGps.lat, prevGps.lon, r.lat, r.lon)
          }
          prevGps = { lat: r.lat, lon: r.lon }
        }
        r.distance = runningHaversine
      } else if (startDist !== undefined && r.distance !== undefined) {
        r.distance = Math.max(0, r.distance - startDist)
      }
    }
  }

  const finalSportId = config.overrideSportId ?? primary.summary.sportId
  const finalManufacturerId = config.overrideManufacturerId ?? primary.meta.manufacturerId
  const finalProductId = config.overrideProductId ?? primary.meta.productId

  const meta: FitFileMeta = {
    ...primary.meta,
    manufacturerId: finalManufacturerId,
    manufacturerName: getManufacturerName(finalManufacturerId),
    productId: finalProductId,
    timeCreatedMs: trimmed[0]?.timestampMs ?? primary.meta.timeCreatedMs,
  }

  const summary = computeSummaryFromRecords(trimmed, finalSportId, primary.summary.subSportId)

  // Rebuild laps cleanly (preserve original lap boundaries that overlap the kept range, or build 1 clean lap)
  const rebuiltLaps: FitLapSummary[] = []
  if (trimmed.length > 0) {
    const keptStart = trimmed[0].timestampMs
    const keptEnd = trimmed[trimmed.length - 1].timestampMs
    const shiftMs = config.timeShiftSec * 1000

    const overlapping =
      config.multiMode === 'stitch'
        ? []
        : primary.laps.filter((l) => l.endTimeMs + shiftMs > keptStart && l.startTimeMs + shiftMs < keptEnd)

    if (overlapping.length > 1) {
      for (const orig of overlapping) {
        const sMs = Math.max(keptStart, orig.startTimeMs + shiftMs)
        const eMs = Math.min(keptEnd, orig.endTimeMs + shiftMs)
        const lapRecs = trimmed.filter((r) => r.timestampMs >= sMs && r.timestampMs <= eMs)
        if (lapRecs.length === 0) continue
        const lapSum = computeSummaryFromRecords(lapRecs, finalSportId)
        rebuiltLaps.push({
          index: rebuiltLaps.length + 1,
          startTimeMs: lapSum.startTimeMs,
          endTimeMs: lapSum.endTimeMs,
          elapsedSec: lapSum.totalElapsedSec,
          timerSec: lapSum.totalTimerSec,
          distanceM: lapSum.totalDistanceM,
          avgSpeedMs: lapSum.avgSpeedMs,
          maxSpeedMs: lapSum.maxSpeedMs,
          avgHeartRate: lapSum.avgHeartRate,
          maxHeartRate: lapSum.maxHeartRate,
          avgCadence: lapSum.avgCadence,
          maxCadence: lapSum.maxCadence,
          avgPower: lapSum.avgPower,
          maxPower: lapSum.maxPower,
          totalAscentM: lapSum.totalAscentM,
          totalDescentM: lapSum.totalDescentM,
          calories: lapSum.totalCalories,
        })
      }
    }

    if (rebuiltLaps.length === 0) {
      rebuiltLaps.push({
        index: 1,
        startTimeMs: summary.startTimeMs,
        endTimeMs: summary.endTimeMs,
        elapsedSec: summary.totalElapsedSec,
        timerSec: summary.totalTimerSec,
        distanceM: summary.totalDistanceM,
        avgSpeedMs: summary.avgSpeedMs,
        maxSpeedMs: summary.maxSpeedMs,
        avgHeartRate: summary.avgHeartRate,
        maxHeartRate: summary.maxHeartRate,
        avgCadence: summary.avgCadence,
        maxCadence: summary.maxCadence,
        avgPower: summary.avgPower,
        maxPower: summary.maxPower,
        totalAscentM: summary.totalAscentM,
        totalDescentM: summary.totalDescentM,
        calories: summary.totalCalories,
      })
    }
  }

  return {
    preTrimRecords,
    records: trimmed,
    laps: rebuiltLaps,
    summary,
    meta,
    stats: {
      trimmedCount,
      privacyMaskedPoints,
      powerSpikesFixed,
      hrSpikesFixed,
      gpsSpikesFixed,
      timestampsFixed,
      mergedPoints,
    },
  }
}

// ============================================================================
// Spec-Compliant FIT Binary Encoder (Protocol 2.0, 14-byte header + CRC-16)
// ============================================================================

class ByteWriter {
  private buf: Uint8Array
  private view: DataView
  private offset = 0

  constructor(initialCapacity = 65536) {
    this.buf = new Uint8Array(initialCapacity)
    this.view = new DataView(this.buf.buffer)
  }

  private ensure(extra: number) {
    if (this.offset + extra <= this.buf.length) return
    let nextCap = this.buf.length * 2
    while (nextCap < this.offset + extra) nextCap *= 2
    const next = new Uint8Array(nextCap)
    next.set(this.buf.subarray(0, this.offset))
    this.buf = next
    this.view = new DataView(this.buf.buffer)
  }

  u8(v: number) {
    this.ensure(1)
    this.view.setUint8(this.offset, v & 0xff)
    this.offset += 1
  }

  i8(v: number) {
    this.ensure(1)
    this.view.setInt8(this.offset, v)
    this.offset += 1
  }

  u16(v: number) {
    this.ensure(2)
    this.view.setUint16(this.offset, v & 0xffff, true)
    this.offset += 2
  }

  u32(v: number) {
    this.ensure(4)
    this.view.setUint32(this.offset, v >>> 0, true)
    this.offset += 4
  }

  i32(v: number) {
    this.ensure(4)
    this.view.setInt32(this.offset, v | 0, true)
    this.offset += 4
  }

  writeDef(localNum: number, globalNum: number, fields: ReadonlyArray<[number, number, number]>) {
    this.u8(0x40 | (localNum & 0x0f))
    this.u8(0x00) // reserved
    this.u8(0x00) // little endian
    this.u16(globalNum)
    this.u8(fields.length)
    for (const [fNum, fSize, fType] of fields) {
      this.u8(fNum)
      this.u8(fSize)
      this.u8(fType)
    }
  }

  toUint8Array(): Uint8Array {
    return this.buf.slice(0, this.offset)
  }
}

function toFitTimestamp(ms: number): number {
  const sec = Math.round(ms / 1000) - FIT_EPOCH_SEC
  return Math.max(0, sec) >>> 0
}

function encodeAltitudeRaw(altM: number | undefined): number {
  if (altM === undefined || !Number.isFinite(altM)) return 0xffffffff
  const raw = Math.round((altM + 500) * 5)
  return raw >= 0 ? raw >>> 0 : 0
}

function encodeSpeedRaw(speedMs: number | undefined): number {
  if (speedMs === undefined || !Number.isFinite(speedMs) || speedMs < 0) return 0xffffffff
  return Math.round(speedMs * 1000) >>> 0
}

function encodeDistanceRaw(distM: number | undefined): number {
  if (distM === undefined || !Number.isFinite(distM) || distM < 0) return 0xffffffff
  return Math.round(distM * 100) >>> 0
}

export function encodeFitBinary(processed: ProcessedFitResult): Uint8Array {
  const { records, laps, summary, meta } = processed
  const w = new ByteWriter(Math.max(4096, records.length * 48 + 1024))

  const startTs = toFitTimestamp(summary.startTimeMs)
  const endTs = toFitTimestamp(summary.endTimeMs)

  // Local 0: file_id (mesg 0)
  w.writeDef(0, 0, [
    [0, 1, 0x00], // type (enum: 4 = activity)
    [1, 2, 0x84], // manufacturer (uint16)
    [2, 2, 0x84], // product (uint16)
    [3, 4, 0x8c], // serial_number (uint32z)
    [4, 4, 0x86], // time_created (uint32)
  ])
  w.u8(0x00)
  w.u8(4)
  w.u16(meta.manufacturerId)
  w.u16(meta.productId)
  w.u32(meta.serialNumber ?? 123456789)
  w.u32(startTs)

  // Local 1: event (mesg 21) — timer start
  w.writeDef(1, 21, [
    [253, 4, 0x86], // timestamp
    [0, 1, 0x00], // event (0 = timer)
    [1, 1, 0x00], // event_type (0 = start, 4 = stop_all)
    [4, 1, 0x02], // event_group
  ])
  w.u8(0x01)
  w.u32(startTs)
  w.u8(0)
  w.u8(0)
  w.u8(0)

  // Local 2: record (mesg 20)
  w.writeDef(2, 20, [
    [253, 4, 0x86], // timestamp
    [0, 4, 0x85], // position_lat (sint32)
    [1, 4, 0x85], // position_long (sint32)
    [78, 4, 0x86], // enhanced_altitude (uint32)
    [5, 4, 0x86], // distance (uint32)
    [73, 4, 0x86], // enhanced_speed (uint32)
    [3, 1, 0x02], // heart_rate (uint8)
    [4, 1, 0x02], // cadence (uint8)
    [7, 2, 0x84], // power (uint16)
    [13, 1, 0x01], // temperature (sint8)
  ])

  for (const r of records) {
    w.u8(0x02)
    w.u32(toFitTimestamp(r.timestampMs))
    w.i32(r.lat !== undefined ? Math.round(r.lat * DEG_TO_SEMICIRCLE) : 0x7fffffff)
    w.i32(r.lon !== undefined ? Math.round(r.lon * DEG_TO_SEMICIRCLE) : 0x7fffffff)
    w.u32(encodeAltitudeRaw(r.altitude))
    w.u32(encodeDistanceRaw(r.distance))
    w.u32(encodeSpeedRaw(r.speed))
    w.u8(r.heartRate !== undefined ? Math.max(0, Math.min(254, Math.round(r.heartRate))) : 0xff)
    w.u8(r.cadence !== undefined ? Math.max(0, Math.min(254, Math.round(r.cadence))) : 0xff)
    w.u16(r.power !== undefined ? Math.max(0, Math.min(65534, Math.round(r.power))) : 0xffff)
    w.i8(r.temperature !== undefined ? Math.max(-128, Math.min(126, Math.round(r.temperature))) : 0x7f)
  }

  // Event: timer stop_all
  w.u8(0x01)
  w.u32(endTs)
  w.u8(0)
  w.u8(4)
  w.u8(0)

  // Local 3: lap (mesg 19)
  w.writeDef(3, 19, [
    [253, 4, 0x86], // timestamp
    [254, 2, 0x84], // message_index
    [0, 1, 0x00], // event (9 = lap)
    [1, 1, 0x00], // event_type (1 = stop)
    [2, 4, 0x86], // start_time
    [7, 4, 0x86], // total_elapsed_time (scale 1000)
    [8, 4, 0x86], // total_timer_time (scale 1000)
    [9, 4, 0x86], // total_distance (scale 100)
    [11, 2, 0x84], // total_calories
    [110, 4, 0x86], // enhanced_avg_speed
    [111, 4, 0x86], // enhanced_max_speed
    [15, 1, 0x02], // avg_heart_rate
    [16, 1, 0x02], // max_heart_rate
    [17, 1, 0x02], // avg_cadence
    [18, 1, 0x02], // max_cadence
    [19, 2, 0x84], // avg_power
    [20, 2, 0x84], // max_power
    [21, 2, 0x84], // total_ascent
    [22, 2, 0x84], // total_descent
    [25, 1, 0x00], // sport
  ])

  for (let i = 0; i < laps.length; i++) {
    const l = laps[i]
    w.u8(0x03)
    w.u32(toFitTimestamp(l.endTimeMs))
    w.u16(i)
    w.u8(9)
    w.u8(1)
    w.u32(toFitTimestamp(l.startTimeMs))
    w.u32(Math.round(l.elapsedSec * 1000))
    w.u32(Math.round(l.timerSec * 1000))
    w.u32(Math.round(l.distanceM * 100))
    w.u16(l.calories !== undefined ? Math.min(65534, Math.round(l.calories)) : 0xffff)
    w.u32(encodeSpeedRaw(l.avgSpeedMs))
    w.u32(encodeSpeedRaw(l.maxSpeedMs))
    w.u8(l.avgHeartRate !== undefined ? Math.min(254, Math.round(l.avgHeartRate)) : 0xff)
    w.u8(l.maxHeartRate !== undefined ? Math.min(254, Math.round(l.maxHeartRate)) : 0xff)
    w.u8(l.avgCadence !== undefined ? Math.min(254, Math.round(l.avgCadence)) : 0xff)
    w.u8(l.maxCadence !== undefined ? Math.min(254, Math.round(l.maxCadence)) : 0xff)
    w.u16(l.avgPower !== undefined ? Math.min(65534, Math.round(l.avgPower)) : 0xffff)
    w.u16(l.maxPower !== undefined ? Math.min(65534, Math.round(l.maxPower)) : 0xffff)
    w.u16(l.totalAscentM !== undefined ? Math.min(65534, Math.round(l.totalAscentM)) : 0xffff)
    w.u16(l.totalDescentM !== undefined ? Math.min(65534, Math.round(l.totalDescentM)) : 0xffff)
    w.u8(summary.sportId)
  }

  // Local 4: session (mesg 18)
  const firstGps = records.find((r) => r.lat !== undefined && r.lon !== undefined)
  w.writeDef(4, 18, [
    [253, 4, 0x86], // timestamp
    [254, 2, 0x84], // message_index
    [0, 1, 0x00], // event (8 = session)
    [1, 1, 0x00], // event_type (1 = stop)
    [2, 4, 0x86], // start_time
    [3, 4, 0x85], // start_position_lat
    [4, 4, 0x85], // start_position_long
    [5, 1, 0x00], // sport
    [6, 1, 0x00], // sub_sport
    [7, 4, 0x86], // total_elapsed_time
    [8, 4, 0x86], // total_timer_time
    [9, 4, 0x86], // total_distance
    [11, 2, 0x84], // total_calories
    [124, 4, 0x86], // enhanced_avg_speed
    [125, 4, 0x86], // enhanced_max_speed
    [16, 1, 0x02], // avg_heart_rate
    [17, 1, 0x02], // max_heart_rate
    [18, 1, 0x02], // avg_cadence
    [19, 1, 0x02], // max_cadence
    [20, 2, 0x84], // avg_power
    [21, 2, 0x84], // max_power
    [22, 2, 0x84], // total_ascent
    [23, 2, 0x84], // total_descent
    [25, 2, 0x84], // first_lap_index
    [26, 2, 0x84], // num_laps
  ])
  w.u8(0x04)
  w.u32(endTs)
  w.u16(0)
  w.u8(8)
  w.u8(1)
  w.u32(startTs)
  w.i32(firstGps?.lat !== undefined ? Math.round(firstGps.lat * DEG_TO_SEMICIRCLE) : 0x7fffffff)
  w.i32(firstGps?.lon !== undefined ? Math.round(firstGps.lon * DEG_TO_SEMICIRCLE) : 0x7fffffff)
  w.u8(summary.sportId)
  w.u8(summary.subSportId)
  w.u32(Math.round(summary.totalElapsedSec * 1000))
  w.u32(Math.round(summary.totalTimerSec * 1000))
  w.u32(Math.round(summary.totalDistanceM * 100))
  w.u16(summary.totalCalories !== undefined ? Math.min(65534, Math.round(summary.totalCalories)) : 0xffff)
  w.u32(encodeSpeedRaw(summary.avgSpeedMs))
  w.u32(encodeSpeedRaw(summary.maxSpeedMs))
  w.u8(summary.avgHeartRate !== undefined ? Math.min(254, Math.round(summary.avgHeartRate)) : 0xff)
  w.u8(summary.maxHeartRate !== undefined ? Math.min(254, Math.round(summary.maxHeartRate)) : 0xff)
  w.u8(summary.avgCadence !== undefined ? Math.min(254, Math.round(summary.avgCadence)) : 0xff)
  w.u8(summary.maxCadence !== undefined ? Math.min(254, Math.round(summary.maxCadence)) : 0xff)
  w.u16(summary.avgPower !== undefined ? Math.min(65534, Math.round(summary.avgPower)) : 0xffff)
  w.u16(summary.maxPower !== undefined ? Math.min(65534, Math.round(summary.maxPower)) : 0xffff)
  w.u16(Math.min(65534, Math.round(summary.totalAscentM)))
  w.u16(Math.min(65534, Math.round(summary.totalDescentM)))
  w.u16(0)
  w.u16(laps.length)

  // Local 5: activity (mesg 34)
  w.writeDef(5, 34, [
    [253, 4, 0x86], // timestamp
    [0, 4, 0x86], // total_timer_time
    [1, 2, 0x84], // num_sessions
    [2, 1, 0x00], // type (0 = manual)
    [3, 1, 0x00], // event (26 = activity)
    [4, 1, 0x00], // event_type (1 = stop)
  ])
  w.u8(0x05)
  w.u32(endTs)
  w.u32(Math.round(summary.totalTimerSec * 1000))
  w.u16(1)
  w.u8(0)
  w.u8(26)
  w.u8(1)

  const payload = w.toUint8Array()
  const headerSize = 14
  const totalBytes = new Uint8Array(headerSize + payload.length + 2)
  const hv = new DataView(totalBytes.buffer)

  totalBytes[0] = headerSize
  totalBytes[1] = 0x20 // Protocol 2.0
  hv.setUint16(2, 2195, true) // Profile 21.95
  hv.setUint32(4, payload.length, true)
  totalBytes[8] = 0x2e // '.'
  totalBytes[9] = 0x46 // 'F'
  totalBytes[10] = 0x49 // 'I'
  totalBytes[11] = 0x54 // 'T'
  const headerCrc = computeFitCrc(totalBytes, 0, 12)
  hv.setUint16(12, headerCrc, true)

  totalBytes.set(payload, headerSize)
  const fileCrc = computeFitCrc(totalBytes, 0, headerSize + payload.length)
  hv.setUint16(headerSize + payload.length, fileCrc, true)

  return totalBytes
}

// ============================================================================
// Multi-Format Exporters (GPX, TCX, CSV, GeoJSON)
// ============================================================================

function xmlEsc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function exportToGpx(processed: ProcessedFitResult, activityName = 'FIT Activity'): string {
  const { records, summary } = processed
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="PaneTool FIT Toolkit" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">',
    '  <metadata>',
    `    <name>${xmlEsc(activityName)}</name>`,
    `    <time>${new Date(summary.startTimeMs).toISOString()}</time>`,
    '  </metadata>',
    '  <trk>',
    `    <name>${xmlEsc(activityName)}</name>`,
    `    <type>${xmlEsc(summary.sportName.toLowerCase())}</type>`,
    '    <trkseg>',
  ]

  for (const r of records) {
    if (r.lat === undefined || r.lon === undefined) continue
    lines.push(`      <trkpt lat="${r.lat.toFixed(7)}" lon="${r.lon.toFixed(7)}">`)
    if (r.altitude !== undefined) lines.push(`        <ele>${r.altitude.toFixed(1)}</ele>`)
    lines.push(`        <time>${new Date(r.timestampMs).toISOString()}</time>`)
    if (
      r.heartRate !== undefined ||
      r.cadence !== undefined ||
      r.temperature !== undefined ||
      r.power !== undefined
    ) {
      lines.push('        <extensions>')
      if (r.power !== undefined) lines.push(`          <power>${Math.round(r.power)}</power>`)
      if (r.heartRate !== undefined || r.cadence !== undefined || r.temperature !== undefined) {
        lines.push('          <gpxtpx:TrackPointExtension>')
        if (r.temperature !== undefined) {
          lines.push(`            <gpxtpx:atemp>${r.temperature}</gpxtpx:atemp>`)
        }
        if (r.heartRate !== undefined) {
          lines.push(`            <gpxtpx:hr>${Math.round(r.heartRate)}</gpxtpx:hr>`)
        }
        if (r.cadence !== undefined) {
          lines.push(`            <gpxtpx:cad>${Math.round(r.cadence)}</gpxtpx:cad>`)
        }
        lines.push('          </gpxtpx:TrackPointExtension>')
      }
      lines.push('        </extensions>')
    }
    lines.push('      </trkpt>')
  }

  lines.push('    </trkseg>', '  </trk>', '</gpx>')
  return lines.join('\n')
}

export function exportToTcx(processed: ProcessedFitResult): string {
  const { records, summary } = processed
  const tcxSport =
    summary.sportId === 1 ? 'Running' : summary.sportId === 2 || summary.sportId === 21 ? 'Biking' : 'Other'
  const startIso = new Date(summary.startTimeMs).toISOString()

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2">',
    '  <Activities>',
    `    <Activity Sport="${tcxSport}">`,
    `      <Id>${startIso}</Id>`,
    `      <Lap StartTime="${startIso}">`,
    `        <TotalTimeSeconds>${summary.totalTimerSec.toFixed(1)}</TotalTimeSeconds>`,
    `        <DistanceMeters>${summary.totalDistanceM.toFixed(1)}</DistanceMeters>`,
    `        <Calories>${summary.totalCalories ?? 0}</Calories>`,
    '        <Intensity>Active</Intensity>',
    '        <TriggerMethod>Manual</TriggerMethod>',
    '        <Track>',
  ]

  for (const r of records) {
    lines.push('          <Trackpoint>')
    lines.push(`            <Time>${new Date(r.timestampMs).toISOString()}</Time>`)
    if (r.lat !== undefined && r.lon !== undefined) {
      lines.push('            <Position>')
      lines.push(`              <LatitudeDegrees>${r.lat.toFixed(7)}</LatitudeDegrees>`)
      lines.push(`              <LongitudeDegrees>${r.lon.toFixed(7)}</LongitudeDegrees>`)
      lines.push('            </Position>')
    }
    if (r.altitude !== undefined) {
      lines.push(`            <AltitudeMeters>${r.altitude.toFixed(1)}</AltitudeMeters>`)
    }
    if (r.distance !== undefined) {
      lines.push(`            <DistanceMeters>${r.distance.toFixed(2)}</DistanceMeters>`)
    }
    if (r.heartRate !== undefined) {
      lines.push(`            <HeartRateBpm><Value>${Math.round(r.heartRate)}</Value></HeartRateBpm>`)
    }
    if (r.cadence !== undefined) {
      lines.push(`            <Cadence>${Math.round(r.cadence)}</Cadence>`)
    }
    if (r.power !== undefined || r.speed !== undefined) {
      lines.push('            <Extensions><ns3:TPX>')
      if (r.speed !== undefined) lines.push(`              <ns3:Speed>${r.speed.toFixed(3)}</ns3:Speed>`)
      if (r.power !== undefined) lines.push(`              <ns3:Watts>${Math.round(r.power)}</ns3:Watts>`)
      lines.push('            </ns3:TPX></Extensions>')
    }
    lines.push('          </Trackpoint>')
  }

  lines.push('        </Track>', '      </Lap>', '    </Activity>', '  </Activities>', '</TrainingCenterDatabase>')
  return lines.join('\n')
}

export function exportToCsv(processed: ProcessedFitResult, withBom = true): string {
  const header = [
    'timestamp_iso',
    'elapsed_sec',
    'latitude',
    'longitude',
    'altitude_m',
    'distance_m',
    'speed_kmh',
    'heart_rate_bpm',
    'cadence_rpm',
    'power_w',
    'temperature_c',
  ]
  const rows = [header.join(',')]
  for (const r of processed.records) {
    rows.push(
      [
        new Date(r.timestampMs).toISOString(),
        r.elapsedSec.toFixed(1),
        r.lat !== undefined ? r.lat.toFixed(7) : '',
        r.lon !== undefined ? r.lon.toFixed(7) : '',
        r.altitude !== undefined ? r.altitude.toFixed(1) : '',
        r.distance !== undefined ? r.distance.toFixed(2) : '',
        r.speed !== undefined ? (r.speed * 3.6).toFixed(2) : '',
        r.heartRate !== undefined ? Math.round(r.heartRate) : '',
        r.cadence !== undefined ? Math.round(r.cadence) : '',
        r.power !== undefined ? Math.round(r.power) : '',
        r.temperature !== undefined ? r.temperature : '',
      ].join(','),
    )
  }
  return (withBom ? '\uFEFF' : '') + rows.join('\n')
}

export function exportToGeoJson(processed: ProcessedFitResult, activityName = 'FIT Activity'): string {
  const coords: number[][] = []
  for (const r of processed.records) {
    if (r.lat !== undefined && r.lon !== undefined) {
      coords.push(
        r.altitude !== undefined
          ? [Number(r.lon.toFixed(6)), Number(r.lat.toFixed(6)), Number(r.altitude.toFixed(1))]
          : [Number(r.lon.toFixed(6)), Number(r.lat.toFixed(6))],
      )
    }
  }
  const fc = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          name: activityName,
          sport: processed.summary.sportName,
          startTime: new Date(processed.summary.startTimeMs).toISOString(),
          distanceMeters: Math.round(processed.summary.totalDistanceM),
          elapsedSeconds: Math.round(processed.summary.totalElapsedSec),
          ascentMeters: processed.summary.totalAscentM,
          avgHeartRate: processed.summary.avgHeartRate ?? null,
          avgPower: processed.summary.avgPower ?? null,
        },
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      },
    ],
  }
  return JSON.stringify(fc, null, 2)
}

// ============================================================================
// Built-in Realistic Sample FIT Binary Generators (Clean + Corrupted Demos)
// ============================================================================

export function generateSampleFitBinary(mode: 'clean' | 'corrupted' = 'clean'): {
  fileName: string
  bytes: Uint8Array
} {
  const startMs = Date.UTC(2026, 4, 10, 7, 15, 0)
  const totalPoints = mode === 'corrupted' ? 420 : 360 // 6-7 min high-res sampled ride (5s step => ~30-35 min ride)
  const stepSec = 5
  const centerLat = 37.8078 // Golden Gate / Marin Headlands scenic loop
  const centerLon = -122.475
  const records: FitRecordPoint[] = []

  let cumDist = 0
  let prevLat = centerLat
  let prevLon = centerLon

  for (let i = 0; i < totalPoints; i++) {
    const t = i / 360
    const isCarTail = mode === 'corrupted' && i >= 360

    let lat: number
    let lon: number
    let alt: number
    let hr: number
    let pwr: number
    let cad: number
    let speed: number

    if (!isCarTail) {
      const angle = t * Math.PI * 2
      lat = centerLat + Math.sin(angle) * 0.022 + Math.sin(angle * 3) * 0.004
      lon = centerLon + (Math.cos(angle) - 1) * 0.032 + Math.cos(angle * 2) * 0.005
      alt = 24 + Math.max(0, Math.sin(t * Math.PI) * 185) + Math.sin(t * Math.PI * 7) * 14
      const climbing = Math.cos(t * Math.PI) > 0
      speed = climbing ? 6.4 + Math.sin(i * 0.17) * 1.1 : 10.8 + Math.sin(i * 0.13) * 1.6
      pwr = Math.round((climbing ? 255 : 195) + Math.sin(i * 0.25) * 42 + (i % 40 < 10 ? 55 : 0))
      hr = Math.round(132 + Math.sin(t * Math.PI) * 34 + Math.sin(i * 0.11) * 6)
      cad = Math.round((climbing ? 82 : 91) + Math.sin(i * 0.2) * 5)
    } else {
      // Forgotten watch during car drive home!
      const driveStep = i - 360
      lat = centerLat - driveStep * 0.00075
      lon = centerLon + driveStep * 0.0005
      alt = 24 - driveStep * 0.12
      speed = 21.5 + Math.sin(driveStep * 0.3) * 2.5 // ~77 km/h driving
      pwr = 0
      hr = Math.round(92 - driveStep * 0.25)
      cad = 0
    }

    if (i > 0) {
      cumDist += haversineMeters(prevLat, prevLon, lat, lon)
    }
    prevLat = lat
    prevLon = lon

    // Inject classic real-world anomalies in corrupted mode
    if (mode === 'corrupted') {
      if (i === 145 || i === 146) pwr = 2480 // Power meter spike!
      if (i === 210) hr = 244 // Optical HR spike!
      if (i === 95) {
        // GPS teleport jump
        lat = 0
        lon = 0
      }
    }

    records.push({
      timestampMs: startMs + i * stepSec * 1000,
      elapsedSec: i * stepSec,
      lat,
      lon,
      altitude: Math.round(alt * 10) / 10,
      distance: Math.round(cumDist * 100) / 100,
      speed: Math.round(speed * 1000) / 1000,
      heartRate: hr,
      cadence: cad,
      power: pwr,
      temperature: 17,
    })
  }

  const summary = computeSummaryFromRecords(records, 2, 0) // Cycling
  const halfIdx = Math.floor(records.length / 2)
  const lap1 = computeSummaryFromRecords(records.slice(0, halfIdx), 2, 0)
  const lap2 = computeSummaryFromRecords(records.slice(halfIdx), 2, 0)

  const laps: FitLapSummary[] = [
    {
      index: 1,
      startTimeMs: lap1.startTimeMs,
      endTimeMs: lap1.endTimeMs,
      elapsedSec: lap1.totalElapsedSec,
      timerSec: lap1.totalTimerSec,
      distanceM: lap1.totalDistanceM,
      avgSpeedMs: lap1.avgSpeedMs,
      maxSpeedMs: lap1.maxSpeedMs,
      avgHeartRate: lap1.avgHeartRate,
      maxHeartRate: lap1.maxHeartRate,
      avgCadence: lap1.avgCadence,
      maxCadence: lap1.maxCadence,
      avgPower: lap1.avgPower,
      maxPower: lap1.maxPower,
      totalAscentM: lap1.totalAscentM,
      totalDescentM: lap1.totalDescentM,
      calories: lap1.totalCalories,
    },
    {
      index: 2,
      startTimeMs: lap2.startTimeMs,
      endTimeMs: lap2.endTimeMs,
      elapsedSec: lap2.totalElapsedSec,
      timerSec: lap2.totalTimerSec,
      distanceM: lap2.totalDistanceM,
      avgSpeedMs: lap2.avgSpeedMs,
      maxSpeedMs: lap2.maxSpeedMs,
      avgHeartRate: lap2.avgHeartRate,
      maxHeartRate: lap2.maxHeartRate,
      avgCadence: lap2.avgCadence,
      maxCadence: lap2.maxCadence,
      avgPower: lap2.avgPower,
      maxPower: lap2.maxPower,
      totalAscentM: lap2.totalAscentM,
      totalDescentM: lap2.totalDescentM,
      calories: lap2.totalCalories,
    },
  ]

  const binary = encodeFitBinary({
    preTrimRecords: records,
    records,
    laps,
    summary,
    meta: {
      manufacturerId: 1,
      manufacturerName: 'Garmin',
      productId: 3843,
      serialNumber: 3419876543,
      timeCreatedMs: startMs,
      fileType: 4,
      protocolVersion: '2.0',
      profileVersion: '21.95',
    },
    stats: {
      trimmedCount: 0,
      privacyMaskedPoints: 0,
      powerSpikesFixed: 0,
      hrSpikesFixed: 0,
      gpsSpikesFixed: 0,
      timestampsFixed: 0,
      mergedPoints: 0,
    },
  })

  if (mode === 'corrupted') {
    // Simulate dead battery truncation (chop off session/activity & CRC at the end)
    const truncated = binary.slice(0, binary.length - 175)
    return {
      fileName: 'corrupted-ride-car-tail-demo.fit',
      bytes: truncated,
    }
  }

  return {
    fileName: 'marin-headlands-ride-demo.fit',
    bytes: binary,
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }
  return `${m}:${String(sec).padStart(2, '0')}`
}

export function formatPaceOrSpeed(speedMs: number | undefined, sportId: number): string {
  if (!speedMs || !Number.isFinite(speedMs) || speedMs <= 0.05) return '—'
  if (sportId === 1 || sportId === 11 || sportId === 17) {
    // Running / walking / hiking -> min/km
    const totalSec = Math.round(1000 / speedMs)
    const min = Math.floor(totalSec / 60)
    const sec = totalSec % 60
    return `${min}:${String(sec).padStart(2, '0')} /km`
  }
  return `${(speedMs * 3.6).toFixed(1)} km/h`
}
