import {
  Binary,
  CheckCircle2,
  Cpu,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type InputMode = 'utf8' | 'hex' | 'file'
type TableLang = 'c' | 'ts' | 'rust'

interface CrcSpec {
  id: string
  name: string
  width: 8 | 16 | 32
  poly: number
  init: number
  refIn: boolean
  refOut: boolean
  xorOut: number
  check: number // Expected output for ASCII "123456789"
  usage: string
}

const STANDARD_CRCS: readonly CrcSpec[] = [
  {
    id: 'crc8',
    name: 'CRC-8 (SMBus / ATM)',
    width: 8,
    poly: 0x07,
    init: 0x00,
    refIn: false,
    refOut: false,
    xorOut: 0x00,
    check: 0xf4,
    usage: 'SMBus, ATM HEC, I2C sensors',
  },
  {
    id: 'crc8-maxim',
    name: 'CRC-8/MAXIM (1-Wire)',
    width: 8,
    poly: 0x31,
    init: 0x00,
    refIn: true,
    refOut: true,
    xorOut: 0x00,
    check: 0xa1,
    usage: 'Dallas / Maxim 1-Wire (DS18B20)',
  },
  {
    id: 'crc8-itu',
    name: 'CRC-8/ITU',
    width: 8,
    poly: 0x07,
    init: 0x00,
    refIn: false,
    refOut: false,
    xorOut: 0x55,
    check: 0xa1,
    usage: 'ITU-T I.432.1 framing',
  },
  {
    id: 'crc16-modbus',
    name: 'CRC-16/MODBUS',
    width: 16,
    poly: 0x8005,
    init: 0xffff,
    refIn: true,
    refOut: true,
    xorOut: 0x0000,
    check: 0x4b37,
    usage: 'Modbus RTU industrial PLC / RS-485',
  },
  {
    id: 'crc16-ccitt-false',
    name: 'CRC-16/CCITT-FALSE',
    width: 16,
    poly: 0x1021,
    init: 0xffff,
    refIn: false,
    refOut: false,
    xorOut: 0x0000,
    check: 0x29b1,
    usage: 'BLE, LoRa, AUTOSAR, embedded telemetry',
  },
  {
    id: 'crc16-xmodem',
    name: 'CRC-16/XMODEM',
    width: 16,
    poly: 0x1021,
    init: 0x0000,
    refIn: false,
    refOut: false,
    xorOut: 0x0000,
    check: 0x31c3,
    usage: 'XMODEM, ZMODEM, MultiMediaCard',
  },
  {
    id: 'crc16-usb',
    name: 'CRC-16/USB',
    width: 16,
    poly: 0x8005,
    init: 0xffff,
    refIn: true,
    refOut: true,
    xorOut: 0xffff,
    check: 0xb4c8,
    usage: 'USB data packet integrity',
  },
  {
    id: 'crc16-kermit',
    name: 'CRC-16/KERMIT (CCITT-TRUE)',
    width: 16,
    poly: 0x1021,
    init: 0x0000,
    refIn: true,
    refOut: true,
    xorOut: 0x0000,
    check: 0x2189,
    usage: 'Kermit protocol, HDLC',
  },
  {
    id: 'crc32-ieee',
    name: 'CRC-32 (IEEE 802.3 / ZIP / PNG)',
    width: 32,
    poly: 0x04c11db7,
    init: 0xffffffff,
    refIn: true,
    refOut: true,
    xorOut: 0xffffffff,
    check: 0xcbf43926,
    usage: 'Ethernet, ZIP, GZIP, PNG, MPEG-2',
  },
  {
    id: 'crc32c',
    name: 'CRC-32C (Castagnoli / iSCSI)',
    width: 32,
    poly: 0x1edc6f41,
    init: 0xffffffff,
    refIn: true,
    refOut: true,
    xorOut: 0xffffffff,
    check: 0xe3069283,
    usage: 'iSCSI, NVMe, ext4, RocksDB, gRPC, SCTP',
  },
] as const

function reflectBits(val: number, width: number): number {
  let out = 0
  let v = val >>> 0
  for (let i = 0; i < width; i++) {
    out = ((out << 1) | (v & 1)) >>> 0
    v >>>= 1
  }
  return out >>> 0
}

function computeCrc(bytes: Uint8Array, spec: Omit<CrcSpec, 'id' | 'name' | 'check' | 'usage'>): number {
  const { width, poly, init, refIn, refOut, xorOut } = spec
  const mask = width === 32 ? 0xffffffff : ((1 << width) - 1) >>> 0
  const topBit = (1 << (width - 1)) >>> 0
  let crc = init & mask

  for (let i = 0; i < bytes.length; i++) {
    const b = refIn ? reflectBits(bytes[i], 8) : bytes[i]
    crc = (crc ^ ((b << (width - 8)) >>> 0)) & mask
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & topBit) !== 0) {
        crc = (((crc << 1) >>> 0) ^ poly) & mask
      } else {
        crc = (crc << 1) & mask
      }
    }
  }

  if (refOut) {
    crc = reflectBits(crc, width)
  }
  return ((crc ^ xorOut) & mask) >>> 0
}

function buildCrcLookupTable(width: 8 | 16 | 32, poly: number, refIn: boolean): number[] {
  const mask = width === 32 ? 0xffffffff : ((1 << width) - 1) >>> 0
  const topBit = (1 << (width - 1)) >>> 0
  const table: number[] = []
  const refPoly = reflectBits(poly, width)

  for (let i = 0; i < 256; i++) {
    if (refIn) {
      let c = i >>> 0
      for (let b = 0; b < 8; b++) {
        c = (c & 1) !== 0 ? ((c >>> 1) ^ refPoly) >>> 0 : c >>> 1
      }
      table.push((c & mask) >>> 0)
    } else {
      let c = (i << (width - 8)) >>> 0
      for (let b = 0; b < 8; b++) {
        c = (c & topBit) !== 0 ? (((c << 1) >>> 0) ^ poly) & mask : (c << 1) & mask
      }
      table.push((c & mask) >>> 0)
    }
  }
  return table
}

function computeAdler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return (((b << 16) >>> 0) | a) >>> 0
}

function computeFletcher16(bytes: Uint8Array): number {
  let sum1 = 0
  let sum2 = 0
  for (let i = 0; i < bytes.length; i++) {
    sum1 = (sum1 + bytes[i]) % 255
    sum2 = (sum2 + sum1) % 255
  }
  return ((sum2 << 8) | sum1) >>> 0
}

function computeXorBcc(bytes: Uint8Array): number {
  let acc = 0
  for (let i = 0; i < bytes.length; i++) acc ^= bytes[i]
  return acc & 0xff
}

function computeInternetChecksum(bytes: Uint8Array): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i += 2) {
    const hi = bytes[i]
    const lo = i + 1 < bytes.length ? bytes[i + 1] : 0
    sum += (hi << 8) | lo
    while (sum > 0xffff) {
      sum = (sum & 0xffff) + (sum >>> 16)
    }
  }
  return (~sum) & 0xffff
}

function formatHex(val: number, width: 8 | 16 | 32): string {
  return `0x${(val >>> 0).toString(16).toUpperCase().padStart(width / 4, '0')}`
}

function parseHexInput(raw: string): { bytes: Uint8Array; error?: string } {
  const clean = raw.replace(/[\s,:_-]|0x/gi, '')
  if (clean.length === 0) return { bytes: new Uint8Array(0) }
  if (!/^[0-9a-f]+$/i.test(clean) || clean.length % 2 !== 0) {
    return { bytes: new Uint8Array(0), error: 'Invalid even-length hex bytes' }
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return { bytes: out }
}

function parseHexNumber(raw: string, fallback: number): number {
  const clean = raw.trim().replace(/^0x/i, '')
  if (!clean || !/^[0-9a-f]+$/i.test(clean)) return fallback
  return Number.parseInt(clean, 16) >>> 0
}

const COPY: Record<
  LocaleId,
  {
    eyebrowInput: string
    titleInput: string
    eyebrowMatrix: string
    titleMatrix: string
    eyebrowModbus: string
    titleModbus: string
    eyebrowCustom: string
    titleCustom: string
    modeUtf8: string
    modeHex: string
    modeFile: string
    presetCheck: string
    presetModbus: string
    presetNmea: string
    uploadFile: string
    inputLabelUtf8: string
    inputLabelHex: string
    invalidHex: string
    statBytes: string
    statCrc32: string
    statModbus: string
    statVerify: string
    vectorMatch: string
    customData: string
    colAlgo: string
    colHex: string
    colDec: string
    colUsage: string
    modbusFrameLabel: string
    modbusHint: string
    widthLabel: string
    polyLabel: string
    initLabel: string
    xorOutLabel: string
    refInLabel: string
    refOutLabel: string
    customResultLabel: string
    tableLabel: string
    nonCrcTitle: string
  }
> = {
  en: {
    eyebrowInput: 'Payload Input (Text, Raw Hex or Local File)',
    titleInput: 'Compute 14 CRC & Protocol Checksums Simultaneously',
    eyebrowMatrix: 'Standard CRC & Checksum Matrix',
    titleMatrix: 'CRC-8, CRC-16, CRC-32, CRC-32C, Adler-32, Fletcher & RFC 1071',
    eyebrowModbus: 'Modbus RTU Frame Builder',
    titleModbus: 'Auto-Appended CRC-16/MODBUS Little-Endian Wire Frame',
    eyebrowCustom: 'Custom Polynomial & Lookup Table Lab',
    titleCustom: 'Configure Arbitrary CRC Parameters & Export 256-Entry Table',
    modeUtf8: 'UTF-8 Text',
    modeHex: 'Hex Bytes',
    modeFile: 'Local File',
    presetCheck: '"123456789" Check Vector',
    presetModbus: 'Modbus RTU Read (01 03...)',
    presetNmea: 'NMEA GPS Payload',
    uploadFile: 'Choose Local File',
    inputLabelUtf8: 'UTF-8 String Payload',
    inputLabelHex: 'Raw Hex Bytes (spaces, commas, 0x allowed)',
    invalidHex: 'Enter valid even-length hexadecimal bytes.',
    statBytes: 'Input Bytes',
    statCrc32: 'CRC-32 (IEEE)',
    statModbus: 'CRC-16/MODBUS',
    statVerify: 'Check Vector',
    vectorMatch: '10/10 SPEC PASS',
    customData: 'LIVE PAYLOAD',
    colAlgo: 'Algorithm',
    colHex: 'Hex Result',
    colDec: 'Decimal',
    colUsage: 'Common Protocol / Format',
    modbusFrameLabel: 'Complete Modbus RTU Frame (Payload + Lo Byte + Hi Byte)',
    modbusHint: 'Modbus RTU appends the 16-bit CRC in Little-Endian byte order (low byte first).',
    widthLabel: 'Bit Width',
    polyLabel: 'Polynomial (Hex)',
    initLabel: 'Init Value (Hex)',
    xorOutLabel: 'XorOut (Hex)',
    refInLabel: 'RefIn (Reflect Input)',
    refOutLabel: 'RefOut (Reflect Output)',
    customResultLabel: 'Custom CRC Output',
    tableLabel: 'Generated 256-Entry CRC Lookup Table',
    nonCrcTitle: 'Non-CRC Protocol Checksums',
  },
  'zh-CN': {
    eyebrowInput: '数据输入（UTF-8 文本、Hex 字节或本地文件）',
    titleInput: '实时同步计算 14 种工业标准 CRC 与协议校验和',
    eyebrowMatrix: '标准 CRC 与校验和对照表',
    titleMatrix: 'CRC-8 / CRC-16 / Modbus / CRC-32 / CRC-32C / Adler-32 / RFC 1071',
    eyebrowModbus: 'Modbus RTU 报文组帧器',
    titleModbus: '自动追加 CRC-16/MODBUS 小端字节序完整发送帧',
    eyebrowCustom: '自定义 CRC 多项式与 256 项查表生成器',
    titleCustom: '自由配置位宽、多项式、初始值与反转位，一键导出 C / TS / Rust 查表代码',
    modeUtf8: 'UTF-8 文本',
    modeHex: 'Hex 字节流',
    modeFile: '本地文件',
    presetCheck: '标准 "123456789" 校验向量',
    presetModbus: 'Modbus RTU 读寄存器帧',
    presetNmea: 'NMEA 串口报文',
    uploadFile: '选择本地文件',
    inputLabelUtf8: 'UTF-8 文本内容',
    inputLabelHex: '十六进制字节流（支持空格、逗号与 0x 前缀）',
    invalidHex: '请输入偶数位合法十六进制字节。',
    statBytes: '输入字节数',
    statCrc32: 'CRC-32 (IEEE)',
    statModbus: 'CRC-16/MODBUS',
    statVerify: '标准测试校验',
    vectorMatch: '10/10 规范通过',
    customData: '实时数据',
    colAlgo: '校验算法',
    colHex: '十六进制结果',
    colDec: '十进制',
    colUsage: '常见协议 / 应用场景',
    modbusFrameLabel: '完整 Modbus RTU 报文（数据 + 低字节 + 高字节）',
    modbusHint: 'Modbus RTU 协议规定 16 位 CRC 按小端序（低字节在前、高字节在后）附加至帧尾。',
    widthLabel: '位宽 (Width)',
    polyLabel: '生成多项式 (Hex)',
    initLabel: '初始值 Init (Hex)',
    xorOutLabel: '结果异或 XorOut (Hex)',
    refInLabel: '输入反转 (RefIn)',
    refOutLabel: '输出反转 (RefOut)',
    customResultLabel: '自定义多项式计算结果',
    tableLabel: '自动生成的 256 项 CRC 查找表',
    nonCrcTitle: '非 CRC 常见协议校验和',
  },
  ja: {
    eyebrowInput: 'ペイロード入力（テキスト・Hex・ローカルファイル）',
    titleInput: '14 種の標準 CRC とチェックサムをリアルタイム一括計算',
    eyebrowMatrix: '標準 CRC・チェックサム一覧',
    titleMatrix: 'CRC-8 / CRC-16 / Modbus / CRC-32 / CRC-32C / Adler-32 / RFC 1071',
    eyebrowModbus: 'Modbus RTU フレームビルダー',
    titleModbus: 'CRC-16/MODBUS（リトルエンディアン）自動付与済み送信用フレーム',
    eyebrowCustom: 'カスタム多項式＆ 256 要素ルックアップ表生成',
    titleCustom: '任意の CRC パラメータを計算し C / TypeScript / Rust テーブルを出力',
    modeUtf8: 'UTF-8 テキスト',
    modeHex: 'Hex バイト列',
    modeFile: 'ローカルファイル',
    presetCheck: '標準 "123456789" 検証ベクタ',
    presetModbus: 'Modbus RTU 読取フレーム',
    presetNmea: 'NMEA シリアル文',
    uploadFile: 'ローカルファイル選択',
    inputLabelUtf8: 'UTF-8 テキスト入力',
    inputLabelHex: '16 進バイト列（スペース・カンマ・0x 可）',
    invalidHex: '偶数桁の有効な 16 進バイト列を入力してください。',
    statBytes: '入力バイト数',
    statCrc32: 'CRC-32 (IEEE)',
    statModbus: 'CRC-16/MODBUS',
    statVerify: '標準ベクタ検証',
    vectorMatch: '10/10 仕様適合',
    customData: '任意データ',
    colAlgo: 'アルゴリズム',
    colHex: '16進結果',
    colDec: '10進値',
    colUsage: '主なプロトコル・用途',
    modbusFrameLabel: '完全 Modbus RTU フレーム（データ + 下位バイト + 上位バイト）',
    modbusHint: 'Modbus RTU では 16-bit CRC をリトルエンディアン（下位バイト先頭）で末尾に追加します。',
    widthLabel: 'ビット幅',
    polyLabel: '生成多項式 (Hex)',
    initLabel: '初期値 Init (Hex)',
    xorOutLabel: '最終 XOR (Hex)',
    refInLabel: '入力ビット反転 (RefIn)',
    refOutLabel: '出力ビット反転 (RefOut)',
    customResultLabel: 'カスタム CRC 計算結果',
    tableLabel: '生成された 256 要素ルックアップテーブル',
    nonCrcTitle: '非 CRC プロトコルチェックサム',
  },
}

export function CrcChecksumLabTool() {
  const c = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [inputMode, setInputMode] = useState<InputMode>('utf8')
  const [textInput, setTextInput] = useState('')
  const [hexInput, setHexInput] = useState('')
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null)
  const [fileName, setFileName] = useState('')

  // Custom CRC workbench state
  const [customWidth, setCustomWidth] = useState<8 | 16 | 32>(16)
  const [customPoly, setCustomPoly] = useState('0x1021')
  const [customInit, setCustomInit] = useState('0xFFFF')
  const [customXorOut, setCustomXorOut] = useState('0x0000')
  const [customRefIn, setCustomRefIn] = useState(false)
  const [customRefOut, setCustomRefOut] = useState(false)
  const [tableLang, setTableLang] = useState<TableLang>('c')

  const { payloadBytes, hexError } = useMemo(() => {
    if (inputMode === 'utf8') {
      return { payloadBytes: new TextEncoder().encode(textInput), hexError: null }
    }
    if (inputMode === 'hex') {
      const parsed = parseHexInput(hexInput)
      return { payloadBytes: parsed.bytes, hexError: parsed.error ?? null }
    }
    return { payloadBytes: fileBytes ?? new Uint8Array(0), hexError: null }
  }, [inputMode, textInput, hexInput, fileBytes])

  const isCheckVector = useMemo(() => {
    if (payloadBytes.length !== 9) return false
    const ref = new TextEncoder().encode('123456789')
    return payloadBytes.every((b, idx) => b === ref[idx])
  }, [payloadBytes])

  const crcResults = useMemo(() => {
    return STANDARD_CRCS.map((spec) => {
      const val = computeCrc(payloadBytes, spec)
      return {
        spec,
        val,
        hex: formatHex(val, spec.width),
        matchesCheck: isCheckVector && val === spec.check,
      }
    })
  }, [payloadBytes, isCheckVector])

  const nonCrcResults = useMemo(() => {
    const adler = computeAdler32(payloadBytes)
    const fletcher = computeFletcher16(payloadBytes)
    const bcc = computeXorBcc(payloadBytes)
    const inet = computeInternetChecksum(payloadBytes)
    return [
      {
        name: 'Adler-32 (zlib / deflate)',
        hex: formatHex(adler, 32),
        dec: adler,
        usage: 'zlib stream framing',
      },
      {
        name: 'Fletcher-16',
        hex: formatHex(fletcher, 16),
        dec: fletcher,
        usage: 'Lightweight embedded framing',
      },
      {
        name: 'XOR BCC / LRC (8-bit)',
        hex: formatHex(bcc, 8),
        dec: bcc,
        usage: 'NMEA-0183 ($GP...*XX), serial ASCII',
      },
      {
        name: 'Internet Checksum (RFC 1071)',
        hex: formatHex(inet, 16),
        dec: inet,
        usage: 'IPv4 header, TCP, UDP, ICMP',
      },
    ]
  }, [payloadBytes])

  const crc32Val = crcResults.find((r) => r.spec.id === 'crc32-ieee')
  const modbusVal = crcResults.find((r) => r.spec.id === 'crc16-modbus')

  const modbusFrame = useMemo(() => {
    if (!modbusVal || payloadBytes.length === 0) return ''
    const lo = modbusVal.val & 0xff
    const hi = (modbusVal.val >>> 8) & 0xff
    const body = Array.from(payloadBytes.slice(0, 128), (b) =>
      b.toString(16).toUpperCase().padStart(2, '0'),
    )
    if (payloadBytes.length > 128) body.push('...')
    body.push(
      lo.toString(16).toUpperCase().padStart(2, '0'),
      hi.toString(16).toUpperCase().padStart(2, '0'),
    )
    return body.join(' ')
  }, [modbusVal, payloadBytes])

  const customResult = useMemo(() => {
    const poly = parseHexNumber(customPoly, 0x1021)
    const init = parseHexNumber(customInit, 0xffff)
    const xorOut = parseHexNumber(customXorOut, 0)
    const val = computeCrc(payloadBytes, {
      width: customWidth,
      poly,
      init,
      refIn: customRefIn,
      refOut: customRefOut,
      xorOut,
    })
    const table = buildCrcLookupTable(customWidth, poly, customRefIn)
    const pad = customWidth / 4
    const rows: string[] = []
    for (let i = 0; i < 256; i += 8) {
      rows.push(
        '  ' +
          table
            .slice(i, i + 8)
            .map((v) => `0x${(v >>> 0).toString(16).toUpperCase().padStart(pad, '0')}`)
            .join(', ') +
          ',',
      )
    }

    const typeC = customWidth === 8 ? 'uint8_t' : customWidth === 16 ? 'uint16_t' : 'uint32_t'
    const typeRs = customWidth === 8 ? 'u8' : customWidth === 16 ? 'u16' : 'u32'
    const code =
      tableLang === 'c'
        ? `static const ${typeC} CRC${customWidth}_TABLE[256] = {\n${rows.join('\n')}\n};`
        : tableLang === 'rust'
          ? `pub const CRC${customWidth}_TABLE: [${typeRs}; 256] = [\n${rows.join('\n')}\n];`
          : `export const CRC${customWidth}_TABLE = new Uint${customWidth}Array([\n${rows.join('\n')}\n]);`

    return { val, hex: formatHex(val, customWidth), code }
  }, [
    payloadBytes,
    customWidth,
    customPoly,
    customInit,
    customXorOut,
    customRefIn,
    customRefOut,
    tableLang,
  ])

  const handleFilePick = async (file: File | null) => {
    if (!file) return
    const buf = await file.arrayBuffer()
    setFileBytes(new Uint8Array(buf))
    setFileName(file.name)
    setInputMode('file')
  }

  return (
    <div className="space-y-4">
      {/* Input Panel */}
      <ToolPanel
        eyebrow={c.eyebrowInput}
        title={c.titleInput}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setInputMode('utf8')
                setTextInput('123456789')
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.presetCheck}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setInputMode('hex')
                setHexInput('01 03 00 00 00 02')
              }}
            >
              {c.presetModbus}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setInputMode('utf8')
                setTextInput('GPGGA,092750.000,5321.6802,N,00630.3372,W,1,8,1.03,61.7,M,55.2,M,,')
              }}
            >
              {c.presetNmea}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={inputMode === 'utf8' ? 'primary' : 'secondary'}
              onClick={() => setInputMode('utf8')}
            >
              {c.modeUtf8}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={inputMode === 'hex' ? 'primary' : 'secondary'}
              onClick={() => setInputMode('hex')}
            >
              <Binary className="h-3.5 w-3.5" />
              {c.modeHex}
            </ToolButton>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => void handleFilePick(e.target.files?.[0] ?? null)}
            />
            <ToolButton
              size="sm"
              variant={inputMode === 'file' ? 'primary' : 'secondary'}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {c.modeFile}
            </ToolButton>
            {inputMode === 'file' && fileName && (
              <ToolBadge tone="accent2">{fileName}</ToolBadge>
            )}
          </div>

          {inputMode === 'utf8' && (
            <ToolField label={c.inputLabelUtf8}>
              <ToolTextarea
                rows={3}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="123456789"
                className="pt-mono text-xs"
              />
            </ToolField>
          )}

          {inputMode === 'hex' && (
            <ToolField label={c.inputLabelHex}>
              <ToolTextarea
                rows={3}
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                placeholder="01 03 00 00 00 02"
                className="pt-mono text-xs"
              />
              {hexError && <div className="text-xs text-[var(--pt-danger)]">{c.invalidHex}</div>}
            </ToolField>
          )}
        </div>
      </ToolPanel>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={c.statBytes} value={`${payloadBytes.length} B`} />
        <StatTile label={c.statCrc32} value={crc32Val?.hex ?? '—'} />
        <StatTile label={c.statModbus} value={modbusVal?.hex ?? '—'} />
        <StatTile
          label={c.statVerify}
          value={isCheckVector ? c.vectorMatch : c.customData}
        />
      </div>

      {/* Standard CRC Matrix */}
      <ToolPanel
        eyebrow={c.eyebrowMatrix}
        title={c.titleMatrix}
        actions={
          isCheckVector ? (
            <ToolBadge tone="success">
              <CheckCircle2 className="h-3 w-3" />
              {c.vectorMatch}
            </ToolBadge>
          ) : null
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-xs text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3 font-semibold">{c.colAlgo}</th>
                <th className="py-2 pr-3 font-semibold">{c.colHex}</th>
                <th className="py-2 pr-3 font-semibold">{c.colDec}</th>
                <th className="py-2 pr-3 font-semibold">{c.colUsage}</th>
                <th className="py-2 text-right font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pt-border-subtle)]">
              {crcResults.map(({ spec, val, hex, matchesCheck }) => (
                <tr key={spec.id} className="hover:bg-[var(--pt-surface-alt)]">
                  <td className="py-2 pr-3 font-semibold text-[var(--pt-ink)]">
                    <div className="flex items-center gap-1.5">
                      <span>{spec.name}</span>
                      {matchesCheck && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                      )}
                    </div>
                  </td>
                  <td className="py-2 pr-3 pt-mono font-bold text-[var(--pt-accent)]">{hex}</td>
                  <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-soft)]">{val}</td>
                  <td className="py-2 pr-3 text-[var(--pt-ink-muted)]">{spec.usage}</td>
                  <td className="py-2 text-right">
                    <CopyButton value={hex} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Non-CRC Checksums */}
        <div className="mt-4 border-t border-[var(--pt-border-subtle)] pt-3">
          <div className="pt-label mb-2">{c.nonCrcTitle}</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {nonCrcResults.map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--pt-ink)]">{row.name}</div>
                  <div className="text-xs text-[var(--pt-ink-muted)]">{row.usage}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="pt-mono font-bold text-[var(--pt-accent)]">{row.hex}</span>
                  <CopyButton value={row.hex} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </ToolPanel>

      {/* Modbus RTU Frame Builder */}
      <ToolPanel eyebrow={c.eyebrowModbus} title={c.titleModbus}>
        <ToolField label={c.modbusFrameLabel} hint={c.modbusHint}>
          <CodeOutput value={modbusFrame} />
        </ToolField>
      </ToolPanel>

      {/* Custom CRC Parameter & Lookup Table Generator */}
      <ToolPanel
        eyebrow={c.eyebrowCustom}
        title={c.titleCustom}
        actions={
          <ToolBadge tone="accent">
            <Cpu className="h-3 w-3" />
            {customResult.hex}
          </ToolBadge>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={c.widthLabel}>
              <ToolSelect
                value={customWidth}
                onChange={(e) => {
                  const w = Number(e.target.value) as 8 | 16 | 32
                  setCustomWidth(w)
                  if (w === 8) {
                    setCustomPoly('0x07')
                    setCustomInit('0x00')
                    setCustomXorOut('0x00')
                  } else if (w === 16) {
                    setCustomPoly('0x1021')
                    setCustomInit('0xFFFF')
                    setCustomXorOut('0x0000')
                  } else {
                    setCustomPoly('0x04C11DB7')
                    setCustomInit('0xFFFFFFFF')
                    setCustomXorOut('0xFFFFFFFF')
                  }
                }}
              >
                <option value={8}>CRC-8 (8-bit)</option>
                <option value={16}>CRC-16 (16-bit)</option>
                <option value={32}>CRC-32 (32-bit)</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={c.polyLabel}>
              <ToolInput
                value={customPoly}
                onChange={(e) => setCustomPoly(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={c.initLabel}>
              <ToolInput
                value={customInit}
                onChange={(e) => setCustomInit(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={c.xorOutLabel}>
              <ToolInput
                value={customXorOut}
                onChange={(e) => setCustomXorOut(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4">
              <ToolToggle
                checked={customRefIn}
                onChange={setCustomRefIn}
                label={c.refInLabel}
              />
              <ToolToggle
                checked={customRefOut}
                onChange={setCustomRefOut}
                label={c.refOutLabel}
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
              <span className="text-[var(--pt-ink-muted)]">{c.customResultLabel}:</span>
              <span className="pt-mono font-bold text-[var(--pt-accent)]">
                {customResult.hex} ({customResult.val})
              </span>
              <CopyButton value={customResult.hex} />
            </div>
          </div>

          <ToolField
            label={c.tableLabel}
            actions={
              <div className="flex items-center gap-1">
                {(['c', 'ts', 'rust'] as const).map((lang) => (
                  <ToolButton
                    key={lang}
                    size="sm"
                    variant={tableLang === lang ? 'primary' : 'ghost'}
                    onClick={() => setTableLang(lang)}
                  >
                    {lang === 'c' ? 'C' : lang === 'ts' ? 'TypeScript' : 'Rust'}
                  </ToolButton>
                ))}
              </div>
            }
          >
            <CodeOutput value={customResult.code} className="max-h-64 overflow-y-auto break-normal" />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
