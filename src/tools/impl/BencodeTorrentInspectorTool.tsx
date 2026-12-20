import {
  Binary,
  Download,
  FileCode2,
  FolderTree,
  Link2,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BencodeValue =
  | number
  | Uint8Array
  | BencodeValue[]
  | { [key: string]: BencodeValue }

interface DecodeResult {
  value: BencodeValue
  nextOffset: number
  infoRange?: { start: number; end: number }
}

interface TorrentFileItem {
  path: string
  length: number
}

interface ParsedTorrentSummary {
  name: string
  announce: string
  trackers: string[]
  comment: string
  createdBy: string
  creationDate: string
  pieceLength: number
  pieceCount: number
  isPrivate: boolean
  files: TorrentFileItem[]
  totalSize: number
  infoBytes: Uint8Array | null
}

const COPY: Record<
  LocaleId,
  {
    tabTorrent: string
    tabCodec: string
    eyebrowUpload: string
    titleUpload: string
    dropTitle: string
    dropSub: string
    chooseFile: string
    loadSample: string
    parseError: string
    statName: string
    statSize: string
    statFiles: string
    statPieces: string
    eyebrowMagnet: string
    titleMagnet: string
    infoHashV1: string
    infoHashBase32: string
    infoHashV2: string
    magnetLink: string
    eyebrowMeta: string
    titleMeta: string
    metaTrackers: string
    metaCreatedBy: string
    metaDate: string
    metaComment: string
    metaPrivacy: string
    privateYes: string
    privateNo: string
    eyebrowFiles: string
    titleFiles: string
    colPath: string
    colSize: string
    eyebrowCodec: string
    titleCodec: string
    bencodeLabel: string
    jsonLabel: string
    decodeBtn: string
    encodeBtn: string
    downloadTorrent: string
    codecError: string
    noInfoDict: string
  }
> = {
  en: {
    tabTorrent: '.torrent Inspector & Magnet',
    tabCodec: 'Bencode ↔ JSON Codec',
    eyebrowUpload: 'Local BitTorrent Parser',
    titleUpload: 'Inspect .torrent File or Raw Bencode',
    dropTitle: 'Drop any .torrent file here to inspect locally',
    dropSub: 'Computes exact SHA-1 / SHA-256 InfoHash & magnet URI in-browser — zero uploads',
    chooseFile: 'Select .torrent File',
    loadSample: 'Load Sample Torrent',
    parseError: 'Invalid Bencode or corrupted .torrent payload.',
    statName: 'Torrent Name',
    statSize: 'Total Payload',
    statFiles: 'Files',
    statPieces: 'Pieces',
    eyebrowMagnet: 'Cryptographic InfoHash & Magnet',
    titleMagnet: 'InfoHash (v1 / v2) & Magnet URI',
    infoHashV1: 'BitTorrent v1 InfoHash (SHA-1 Hex)',
    infoHashBase32: 'InfoHash (Base32)',
    infoHashV2: 'BitTorrent v2 InfoHash (SHA-256)',
    magnetLink: 'Generated Magnet URI',
    eyebrowMeta: 'Metadata & Trackers',
    titleMeta: 'Announce Tiers & Properties',
    metaTrackers: 'Trackers',
    metaCreatedBy: 'Created By',
    metaDate: 'Creation Date',
    metaComment: 'Comment',
    metaPrivacy: 'Visibility',
    privateYes: 'Private Torrent',
    privateNo: 'Public (DHT / PEX)',
    eyebrowFiles: 'Payload Tree',
    titleFiles: 'Contained Files',
    colPath: 'File Path',
    colSize: 'Size',
    eyebrowCodec: 'Bidirectional Bencode Converter',
    titleCodec: 'Bencode ↔ JSON Encoder & Decoder',
    bencodeLabel: 'Raw Bencode Text',
    jsonLabel: 'Decoded JSON Representation',
    decodeBtn: 'Bencode → JSON',
    encodeBtn: 'JSON → Bencode',
    downloadTorrent: 'Download .bencode',
    codecError: 'Syntax error while converting. Check Bencode or JSON formatting.',
    noInfoDict: 'Valid Bencode parsed, but no "info" dictionary was found for InfoHash calculation.',
  },
  'zh-CN': {
    tabTorrent: '.torrent 种子解析与磁力链',
    tabCodec: 'Bencode ↔ JSON 编解码',
    eyebrowUpload: '本地 BitTorrent 种子解析器',
    titleUpload: '拖入 .torrent 种子文件或加载示例',
    dropTitle: '将任意 .torrent 文件拖放到此处',
    dropSub: '纯浏览器本地按原始 info 字典字节计算 SHA-1 / SHA-256 InfoHash 与磁力链接，绝不上传',
    chooseFile: '选择 .torrent 文件',
    loadSample: '加载示例种子',
    parseError: '无效的 Bencode 格式或损坏的 .torrent 文件。',
    statName: '种子名称',
    statSize: '总文件大小',
    statFiles: '包含文件数',
    statPieces: '分片信息',
    eyebrowMagnet: 'InfoHash 与磁力链接生成',
    titleMagnet: 'BitTorrent v1 / v2 InfoHash 与 Magnet URI',
    infoHashV1: 'BitTorrent v1 InfoHash (SHA-1 Hex)',
    infoHashBase32: 'InfoHash (Base32 编码)',
    infoHashV2: 'BitTorrent v2 InfoHash (SHA-256)',
    magnetLink: '生成的磁力链接 (Magnet URI)',
    eyebrowMeta: '元数据与 Tracker 列表',
    titleMeta: 'Tracker 服务器与属性详情',
    metaTrackers: 'Tracker 列表',
    metaCreatedBy: '制作客户端',
    metaDate: '创建时间',
    metaComment: '备注信息',
    metaPrivacy: '私有标志',
    privateYes: '私有种子 (PT)',
    privateNo: '公开种子 (允许 DHT)',
    eyebrowFiles: '种子文件清单',
    titleFiles: '内部文件目录树',
    colPath: '文件路径',
    colSize: '体积',
    eyebrowCodec: 'Bencode 双向转换器',
    titleCodec: 'Bencode ↔ JSON 编码与解码',
    bencodeLabel: '原始 Bencode 文本',
    jsonLabel: 'JSON 结构化视图',
    decodeBtn: 'Bencode → JSON',
    encodeBtn: 'JSON → Bencode',
    downloadTorrent: '下载 .bencode',
    codecError: '转换失败，请检查 Bencode 或 JSON 语法是否正确。',
    noInfoDict: '已成功解析为 Bencode 结构，但未找到 BitTorrent "info" 字典，无法计算 InfoHash。',
  },
  ja: {
    tabTorrent: '.torrent 解析＆マグネット生成',
    tabCodec: 'Bencode ↔ JSON 変換',
    eyebrowUpload: 'ローカル BitTorrent 解析',
    titleUpload: '.torrent ファイル解析・Bencode 検査',
    dropTitle: '.torrent ファイルをここにドロップ',
    dropSub: 'ブラウザ内で生 info 辞書の SHA-1 / SHA-256 InfoHash とマグネットリンクを算出（送信なし）',
    chooseFile: '.torrent を選択',
    loadSample: 'サンプルを読み込む',
    parseError: '無効な Bencode または破損した .torrent ファイルです。',
    statName: 'トレント名',
    statSize: '合計サイズ',
    statFiles: 'ファイル数',
    statPieces: 'ピース構成',
    eyebrowMagnet: 'InfoHash ＆ マグネット URI',
    titleMagnet: 'v1 / v2 InfoHash とマグネットリンク',
    infoHashV1: 'BitTorrent v1 InfoHash (SHA-1 Hex)',
    infoHashBase32: 'InfoHash (Base32)',
    infoHashV2: 'BitTorrent v2 InfoHash (SHA-256)',
    magnetLink: '生成されたマグネット URI',
    eyebrowMeta: 'メタデータ＆トラッカー',
    titleMeta: 'アナウンス URL と属性情報',
    metaTrackers: 'トラッカー一覧',
    metaCreatedBy: '作成クライアント',
    metaDate: '作成日時',
    metaComment: 'コメント',
    metaPrivacy: 'プライベート設定',
    privateYes: 'プライベート (PT)',
    privateNo: 'パブリック (DHT可)',
    eyebrowFiles: '収録ファイル一覧',
    titleFiles: 'ファイルツリー',
    colPath: 'ファイルパス',
    colSize: 'サイズ',
    eyebrowCodec: '双方向 Bencode コンバーター',
    titleCodec: 'Bencode ↔ JSON エンコード＆デコード',
    bencodeLabel: 'Bencode 生テキスト',
    jsonLabel: 'JSON 表現',
    decodeBtn: 'Bencode → JSON',
    encodeBtn: 'JSON → Bencode',
    downloadTorrent: '.bencode 保存',
    codecError: '変換エラー: Bencode または JSON の構文を確認してください。',
    noInfoDict: 'Bencode として有効ですが、InfoHash 算出用の "info" 辞書が含まれていません。',
  },
}

const UTF8_DECODER = new TextDecoder('utf-8', { fatal: false })
const UTF8_ENCODER = new TextEncoder()

function decodeBencodeAt(bytes: Uint8Array, offset: number, captureTopInfo = false): DecodeResult {
  if (offset >= bytes.length) throw new Error('Unexpected EOF')
  const ch = bytes[offset]

  // Integer: i<num>e
  if (ch === 0x69) {
    const end = bytes.indexOf(0x65, offset + 1)
    if (end === -1) throw new Error('Unterminated integer')
    const numStr = UTF8_DECODER.decode(bytes.subarray(offset + 1, end))
    if (!/^-?\d+$/.test(numStr)) throw new Error('Invalid integer')
    return { value: Number(numStr), nextOffset: end + 1 }
  }

  // List: l...e
  if (ch === 0x6c) {
    const list: BencodeValue[] = []
    let pos = offset + 1
    while (pos < bytes.length && bytes[pos] !== 0x65) {
      const res = decodeBencodeAt(bytes, pos, false)
      list.push(res.value)
      pos = res.nextOffset
    }
    if (pos >= bytes.length) throw new Error('Unterminated list')
    return { value: list, nextOffset: pos + 1 }
  }

  // Dict: d...e
  if (ch === 0x64) {
    const dict: { [key: string]: BencodeValue } = {}
    let pos = offset + 1
    let infoRange: { start: number; end: number } | undefined
    while (pos < bytes.length && bytes[pos] !== 0x65) {
      const keyRes = decodeBencodeAt(bytes, pos, false)
      if (!(keyRes.value instanceof Uint8Array)) throw new Error('Dict key must be byte string')
      const key = UTF8_DECODER.decode(keyRes.value)
      const valStart = keyRes.nextOffset
      const valRes = decodeBencodeAt(bytes, valStart, false)
      dict[key] = valRes.value
      if (captureTopInfo && key === 'info') {
        infoRange = { start: valStart, end: valRes.nextOffset }
      }
      pos = valRes.nextOffset
    }
    if (pos >= bytes.length) throw new Error('Unterminated dict')
    return { value: dict, nextOffset: pos + 1, infoRange }
  }

  // Byte string: <len>:<bytes>
  if (ch >= 0x30 && ch <= 0x39) {
    const colon = bytes.indexOf(0x3a, offset)
    if (colon === -1) throw new Error('Missing colon in byte string')
    const lenStr = UTF8_DECODER.decode(bytes.subarray(offset, colon))
    if (!/^\d+$/.test(lenStr)) throw new Error('Invalid byte string length')
    const len = Number(lenStr)
    const start = colon + 1
    const end = start + len
    if (end > bytes.length) throw new Error('Byte string exceeds buffer')
    return { value: bytes.subarray(start, end), nextOffset: end }
  }

  throw new Error(`Unexpected byte 0x${ch.toString(16)} at offset ${offset}`)
}

function encodeBencodeValue(val: unknown): Uint8Array {
  const chunks: Uint8Array[] = []
  const push = (s: string) => chunks.push(UTF8_ENCODER.encode(s))

  const walk = (node: unknown) => {
    if (typeof node === 'number' && Number.isFinite(node)) {
      push(`i${Math.trunc(node)}e`)
    } else if (typeof node === 'boolean') {
      push(`i${node ? 1 : 0}e`)
    } else if (typeof node === 'string') {
      const b = UTF8_ENCODER.encode(node)
      push(`${b.length}:`)
      chunks.push(b)
    } else if (node instanceof Uint8Array) {
      push(`${node.length}:`)
      chunks.push(node)
    } else if (Array.isArray(node)) {
      push('l')
      for (const item of node) walk(item)
      push('e')
    } else if (node && typeof node === 'object') {
      push('d')
      const keys = Object.keys(node as Record<string, unknown>).sort((a, b) =>
        a < b ? -1 : a > b ? 1 : 0,
      )
      for (const k of keys) {
        const kb = UTF8_ENCODER.encode(k)
        push(`${kb.length}:`)
        chunks.push(kb)
        walk((node as Record<string, unknown>)[k])
      }
      push('e')
    } else {
      push('0:')
    }
  }

  walk(val)
  const total = chunks.reduce((s, c) => s + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function bencodeToJsonFriendly(val: BencodeValue, parentKey = ''): unknown {
  if (typeof val === 'number') return val
  if (val instanceof Uint8Array) {
    if (parentKey === 'pieces' || val.length > 512) {
      return `<binary ${val.length} bytes>`
    }
    const hasControl = val.some((b) => b < 9 || (b > 13 && b < 32))
    if (hasControl) return `<hex:${Array.from(val.slice(0, 32)).map((b) => b.toString(16).padStart(2, '0')).join('')}${val.length > 32 ? '…' : ''}>`
    return UTF8_DECODER.decode(val)
  }
  if (Array.isArray(val)) return val.map((item) => bencodeToJsonFriendly(item))
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(val)) {
    out[k] = bencodeToJsonFriendly(v, k)
  }
  return out
}

function asUtf8(v: BencodeValue | undefined): string {
  if (v instanceof Uint8Array) return UTF8_DECODER.decode(v)
  return ''
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let val = bytes / 1024
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx++
  }
  return `${val.toFixed(2)} ${units[idx]}`
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function bytesToBase32(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = 0
  let value = 0
  let output = ''
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]
    bits += 8
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31]
  return output
}

function buildSampleTorrentBytes(): Uint8Array {
  const fakePieces = new Uint8Array(60)
  for (let i = 0; i < fakePieces.length; i++) fakePieces[i] = (i * 37 + 11) & 0xff
  return encodeBencodeValue({
    announce: 'udp://tracker.opentrackr.org:1337/announce',
    'announce-list': [
      ['udp://tracker.opentrackr.org:1337/announce'],
      ['https://tracker.ubuntu.com:443/announce'],
    ],
    comment: 'Open-source Linux ISO sample torrent generated locally in PaneTool',
    'created by': 'PaneTool Bencode Lab/1.0',
    'creation date': 1765800000,
    info: {
      name: 'panetool-linux-26.04-amd64',
      'piece length': 262144,
      pieces: fakePieces,
      private: 0,
      files: [
        { length: 734003200, path: ['panetool-26.04-desktop.iso'] },
        { length: 2048, path: ['SHA256SUMS'] },
        { length: 4864, path: ['docs', 'RELEASE-NOTES.md'] },
      ],
    },
  })
}

function extractSummary(bytes: Uint8Array): ParsedTorrentSummary {
  const decoded = decodeBencodeAt(bytes, 0, true)
  const root = decoded.value
  if (typeof root !== 'object' || root === null || Array.isArray(root) || root instanceof Uint8Array) {
    throw new Error('Root must be a Bencode dictionary')
  }

  const announce = asUtf8(root.announce)
  const trackerSet = new Set<string>()
  if (announce) trackerSet.add(announce)
  if (Array.isArray(root['announce-list'])) {
    for (const tier of root['announce-list']) {
      if (Array.isArray(tier)) {
        for (const u of tier) {
          const s = asUtf8(u)
          if (s) trackerSet.add(s)
        }
      }
    }
  }

  const comment = asUtf8(root.comment)
  const createdBy = asUtf8(root['created by'])
  const rawDate = typeof root['creation date'] === 'number' ? root['creation date'] : 0
  const creationDate = rawDate > 0 ? new Date(rawDate * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '—'

  const info = root.info
  let name = 'Unnamed'
  let pieceLength = 0
  let pieceCount = 0
  let isPrivate = false
  const files: TorrentFileItem[] = []

  if (info && typeof info === 'object' && !Array.isArray(info) && !(info instanceof Uint8Array)) {
    name = asUtf8(info.name) || 'Unnamed'
    pieceLength = typeof info['piece length'] === 'number' ? info['piece length'] : 0
    if (info.pieces instanceof Uint8Array) {
      pieceCount = Math.floor(info.pieces.length / 20)
    }
    isPrivate = info.private === 1
    if (Array.isArray(info.files)) {
      for (const f of info.files) {
        if (f && typeof f === 'object' && !Array.isArray(f) && !(f instanceof Uint8Array)) {
          const length = typeof f.length === 'number' ? f.length : 0
          const pathParts = Array.isArray(f.path) ? f.path.map((p) => asUtf8(p)).filter(Boolean) : []
          files.push({ path: pathParts.join('/') || 'file', length })
        }
      }
    } else if (typeof info.length === 'number') {
      files.push({ path: name, length: info.length })
    }
  }

  const totalSize = files.reduce((s, f) => s + f.length, 0)
  const infoBytes = decoded.infoRange
    ? bytes.subarray(decoded.infoRange.start, decoded.infoRange.end)
    : null

  return {
    name,
    announce,
    trackers: Array.from(trackerSet),
    comment,
    createdBy,
    creationDate,
    pieceLength,
    pieceCount,
    isPrivate,
    files,
    totalSize,
    infoBytes,
  }
}

const SAMPLE_BENCODE_TEXT =
  'd8:announce36:udp://tracker.example.org:6969/ann10:created by8:PaneTool4:infod4:name10:readme.txt6:lengthi1024eee'

export function BencodeTorrentInspectorTool() {
  const t = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'torrent' | 'codec'>('torrent')
  const [summary, setSummary] = useState<ParsedTorrentSummary | null>(null)
  const [sha1Hex, setSha1Hex] = useState('')
  const [sha1Base32, setSha1Base32] = useState('')
  const [sha256Hex, setSha256Hex] = useState('')
  const [parseError, setParseError] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Codec tab
  const [bencodeText, setBencodeText] = useState('')
  const [jsonText, setJsonText] = useState('')
  const [codecError, setCodecError] = useState('')

  const inspectBytes = useCallback(
    async (bytes: Uint8Array) => {
      setParseError('')
      try {
        const parsed = extractSummary(bytes)
        setSummary(parsed)
        if (parsed.infoBytes && parsed.infoBytes.length > 0) {
          const copy = new Uint8Array(parsed.infoBytes)
          const [h1, h256] = await Promise.all([
            crypto.subtle.digest('SHA-1', copy),
            crypto.subtle.digest('SHA-256', copy),
          ])
          const b1 = new Uint8Array(h1)
          const b256 = new Uint8Array(h256)
          setSha1Hex(bytesToHex(b1))
          setSha1Base32(bytesToBase32(b1))
          setSha256Hex(bytesToHex(b256))
        } else {
          setSha1Hex('')
          setSha1Base32('')
          setSha256Hex('')
        }
      } catch {
        setSummary(null)
        setSha1Hex('')
        setSha1Base32('')
        setSha256Hex('')
        setParseError(t.parseError)
      }
    },
    [t.parseError],
  )

  useEffect(() => {
    void inspectBytes(buildSampleTorrentBytes())
  }, [inspectBytes])

  const magnetUri = useMemo(() => {
    if (!summary || !sha1Hex) return ''
    const params = [`xt=urn:btih:${sha1Hex}`]
    if (summary.name) params.push(`dn=${encodeURIComponent(summary.name)}`)
    for (const tr of summary.trackers.slice(0, 8)) {
      params.push(`tr=${encodeURIComponent(tr)}`)
    }
    return `magnet:?${params.join('&')}`
  }, [summary, sha1Hex])

  const handleFileUpload = async (file: File) => {
    const buf = new Uint8Array(await file.arrayBuffer())
    await inspectBytes(buf)
  }

  const decodeTextToJson = () => {
    setCodecError('')
    try {
      const bytes = UTF8_ENCODER.encode(bencodeText)
      const res = decodeBencodeAt(bytes, 0, false)
      setJsonText(JSON.stringify(bencodeToJsonFriendly(res.value), null, 2))
    } catch {
      setCodecError(t.codecError)
    }
  }

  const encodeJsonToBencode = () => {
    setCodecError('')
    try {
      const parsed = JSON.parse(jsonText)
      const encoded = encodeBencodeValue(parsed)
      setBencodeText(UTF8_DECODER.decode(encoded))
    } catch {
      setCodecError(t.codecError)
    }
  }

  const downloadBencode = () => {
    const bytes = UTF8_ENCODER.encode(bencodeText)
    const blob = new Blob([bytes], { type: 'application/x-bittorrent' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'encoded.bencode'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={tab === 'torrent' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('torrent')}
        >
          <FolderTree className="h-3.5 w-3.5" />
          <span>{t.tabTorrent}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'codec' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('codec')}
        >
          <Binary className="h-3.5 w-3.5" />
          <span>{t.tabCodec}</span>
        </ToolButton>
      </div>

      {tab === 'torrent' && (
        <div className="space-y-4">
          <ToolPanel
            eyebrow={t.eyebrowUpload}
            title={t.titleUpload}
            actions={
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => void inspectBytes(buildSampleTorrentBytes())}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.loadSample}</span>
              </ToolButton>
            }
          >
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files[0]
                if (f) void handleFileUpload(f)
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
            >
              <Upload className="h-6 w-6 text-[var(--pt-accent)]" />
              <div className="text-sm font-semibold text-[var(--pt-ink)]">{t.dropTitle}</div>
              <div className="text-xs text-[var(--pt-ink-muted)]">{t.dropSub}</div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".torrent,application/x-bittorrent"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void handleFileUpload(f)
                }}
              />
              <ToolButton
                variant="primary"
                size="sm"
                className="mt-1"
                onClick={() => fileInputRef.current?.click()}
              >
                {t.chooseFile}
              </ToolButton>
              {parseError && (
                <p className="mt-1 text-xs font-medium text-[var(--pt-danger)]">{parseError}</p>
              )}
            </div>
          </ToolPanel>

          {summary && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile label={t.statName} value={summary.name} />
                <StatTile label={t.statSize} value={formatBytes(summary.totalSize)} />
                <StatTile label={t.statFiles} value={summary.files.length} />
                <StatTile
                  label={t.statPieces}
                  value={summary.pieceCount}
                  sub={summary.pieceLength ? `${formatBytes(summary.pieceLength)} / piece` : undefined}
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <ToolPanel
                  eyebrow={t.eyebrowMagnet}
                  title={t.titleMagnet}
                  actions={
                    magnetUri ? (
                      <CopyButton value={magnetUri} label="Magnet" />
                    ) : undefined
                  }
                >
                  {sha1Hex ? (
                    <div className="space-y-3">
                      <ToolField label={t.infoHashV1}>
                        <CodeOutput value={sha1Hex} />
                      </ToolField>
                      <ToolField label={t.infoHashBase32}>
                        <CodeOutput value={sha1Base32} />
                      </ToolField>
                      <ToolField label={t.infoHashV2}>
                        <CodeOutput value={sha256Hex} />
                      </ToolField>
                      <ToolField label={t.magnetLink}>
                        <div className="flex items-start gap-2">
                          <Link2 className="mt-3 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                          <CodeOutput value={magnetUri} className="flex-1" />
                        </div>
                      </ToolField>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--pt-ink-muted)]">{t.noInfoDict}</p>
                  )}
                </ToolPanel>

                <ToolPanel
                  eyebrow={t.eyebrowMeta}
                  title={t.titleMeta}
                  actions={
                    <ToolBadge tone={summary.isPrivate ? 'accent' : 'success'}>
                      {summary.isPrivate ? t.privateYes : t.privateNo}
                    </ToolBadge>
                  }
                >
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
                      <span className="text-[var(--pt-ink-muted)]">{t.metaCreatedBy}</span>
                      <span className="pt-mono font-medium text-[var(--pt-ink)]">
                        {summary.createdBy || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
                      <span className="text-[var(--pt-ink-muted)]">{t.metaDate}</span>
                      <span className="pt-mono font-medium text-[var(--pt-ink)]">
                        {summary.creationDate}
                      </span>
                    </div>
                    <div className="border-b border-[var(--pt-border-subtle)] pb-2">
                      <div className="mb-1 text-[var(--pt-ink-muted)]">{t.metaComment}</div>
                      <div className="text-[var(--pt-ink)]">{summary.comment || '—'}</div>
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[var(--pt-ink-muted)]">
                          {t.metaTrackers} ({summary.trackers.length})
                        </span>
                        {summary.trackers.length > 0 && (
                          <CopyButton value={summary.trackers.join('\n')} size="sm" />
                        )}
                      </div>
                      <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2 pt-mono text-xs">
                        {summary.trackers.length > 0 ? (
                          summary.trackers.map((tr) => (
                            <div key={tr} className="break-all text-[var(--pt-ink)]">
                              {tr}
                            </div>
                          ))
                        ) : (
                          <span className="text-[var(--pt-ink-muted)]">—</span>
                        )}
                      </div>
                    </div>
                  </div>
                </ToolPanel>
              </div>

              <ToolPanel eyebrow={t.eyebrowFiles} title={`${t.titleFiles} (${summary.files.length})`}>
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                        <th className="py-2 pr-3 font-semibold">{t.colPath}</th>
                        <th className="py-2 text-right font-semibold">{t.colSize}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.files.map((f, idx) => (
                        <tr
                          key={`${f.path}-${idx}`}
                          className="border-b border-[var(--pt-border-subtle)] pt-mono"
                        >
                          <td className="py-1.5 pr-3 break-all text-[var(--pt-ink)]">{f.path}</td>
                          <td className="py-1.5 text-right whitespace-nowrap text-[var(--pt-ink-soft)]">
                            {formatBytes(f.length)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ToolPanel>
            </>
          )}
        </div>
      )}

      {tab === 'codec' && (
        <ToolPanel
          eyebrow={t.eyebrowCodec}
          title={t.titleCodec}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setBencodeText(SAMPLE_BENCODE_TEXT)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.loadSample}</span>
              </ToolButton>
              <ToolButton variant="primary" size="sm" onClick={decodeTextToJson}>
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{t.decodeBtn}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={encodeJsonToBencode}>
                <Binary className="h-3.5 w-3.5" />
                <span>{t.encodeBtn}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={downloadBencode}>
                <Download className="h-3.5 w-3.5" />
                <span>{t.downloadTorrent}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolField
              label={t.bencodeLabel}
              actions={<CopyButton value={bencodeText} size="sm" />}
            >
              <ToolTextarea
                rows={10}
                value={bencodeText}
                onChange={(e) => setBencodeText(e.target.value)}
                placeholder={SAMPLE_BENCODE_TEXT}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField
              label={t.jsonLabel}
              actions={<CopyButton value={jsonText} size="sm" />}
            >
              <ToolTextarea
                rows={10}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder='{"announce": "udp://...", "info": {"name": "demo.txt", "length": 1024}}'
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>
          {codecError && (
            <p className="mt-3 text-xs font-medium text-[var(--pt-danger)]">{codecError}</p>
          )}
        </ToolPanel>
      )}
    </div>
  )
}
