import { Download, FileUp, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'file' | 'mojibake'

interface CharsetInfo {
  id: string
  label: string
  region: string
}

const CHARSETS: CharsetInfo[] = [
  { id: 'utf-8', label: 'UTF-8', region: 'Unicode' },
  { id: 'gb18030', label: 'GB18030 / GBK', region: 'ZH-CN' },
  { id: 'big5', label: 'Big5', region: 'ZH-TW/HK' },
  { id: 'shift_jis', label: 'Shift_JIS', region: 'JA' },
  { id: 'euc-jp', label: 'EUC-JP', region: 'JA' },
  { id: 'euc-kr', label: 'EUC-KR', region: 'KO' },
  { id: 'windows-1252', label: 'Windows-1252 (Latin-1)', region: 'Western' },
  { id: 'utf-16le', label: 'UTF-16 LE', region: 'Unicode' },
  { id: 'utf-16be', label: 'UTF-16 BE', region: 'Unicode' },
]

// Reverse map for Windows-1252 characters 0x80..0x9F that differ from ISO-8859-1
const WIN1252_REVERSE: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84,
  0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88,
  0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c,
  0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93,
  0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b,
  0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
}

// Built-in realistic encoded byte samples so users can test immediately
const SAMPLE_FILES: Array<{
  id: string
  name: string
  actualEncoding: string
  bytes: Uint8Array
}> = [
  {
    id: 'gbk-sample',
    name: 'legacy-order-gbk.csv',
    actualEncoding: 'gb18030',
    // "订单号,商品名,备注\n1001,机械键盘,请尽快发货\n" in GBK
    bytes: new Uint8Array([
      0xb6, 0xa9, 0xb5, 0xa5, 0xba, 0xc5, 0x2c, 0xc9, 0xcc, 0xc6, 0xb7, 0xc3, 0xfb, 0x2c,
      0xb1, 0xb8, 0xd7, 0xa2, 0x0a, 0x31, 0x30, 0x30, 0x31, 0x2c, 0xbb, 0xfa, 0xd0, 0xb5,
      0xbc, 0xfc, 0xc5, 0xcc, 0x2c, 0xc7, 0xeb, 0xbe, 0xa1, 0xbf, 0xec, 0xb7, 0xa2, 0xbb,
      0xf5, 0x0a,
    ]),
  },
  {
    id: 'sjis-sample',
    name: 'subtitle-sjis.txt',
    actualEncoding: 'shift_jis',
    // "東京タワーへようこそ！文字化け修復テスト" in Shift_JIS
    bytes: new Uint8Array([
      0x93, 0x8c, 0x8b, 0x9e, 0x83, 0x5e, 0x83, 0x8f, 0x81, 0x5b, 0x82, 0xd6, 0x82, 0xe6,
      0x82, 0xa4, 0x82, 0xb1, 0x82, 0xbb, 0x81, 0x49, 0x95, 0xb6, 0x8e, 0x9a, 0x89, 0xbb,
      0x82, 0xaf, 0x8f, 0x43, 0x95, 0x9c, 0x83, 0x65, 0x83, 0x58, 0x83, 0x67,
    ]),
  },
  {
    id: 'big5-sample',
    name: 'readme-big5.txt',
    actualEncoding: 'big5',
    // "繁體中文測試：本地瀏覽器編碼轉換" in Big5
    bytes: new Uint8Array([
      0xc1, 0x63, 0xc5, 0xe9, 0xa4, 0xa4, 0xa4, 0xe5, 0xb4, 0xfa, 0xb8, 0xd5, 0xa1, 0x47,
      0xa5, 0xbb, 0xa6, 0x61, 0xc2, 0x73, 0xc4, 0xfd, 0xbe, 0xb9, 0xbd, 0x73, 0xbd, 0x58,
      0xc2, 0xe0, 0xb4, 0xab,
    ]),
  },
]

function encodeUtf8AsWin1252(text: string): string {
  return new TextDecoder('windows-1252').decode(new TextEncoder().encode(text))
}

const SAMPLE_MOJIBAKE_PRESETS = [
  {
    id: 'utf8-as-latin1-zh',
    label: 'UTF-8 → Latin-1 (中文)',
    text: encodeUtf8AsWin1252('中文乱码恢复测试：PaneTool 本地字符集转换'),
  },
  {
    id: 'utf8-as-latin1-ja',
    label: 'UTF-8 → Latin-1 (日本語)',
    text: encodeUtf8AsWin1252('日本語の文字化けをローカルで修復'),
  },
  {
    id: 'utf8-as-latin1-eu',
    label: 'UTF-8 → Latin-1 (Café / €)',
    text: encodeUtf8AsWin1252('Café crème — 4,50 € · Naïve résumé'),
  },
  {
    id: 'gbk-as-latin1',
    label: 'GBK → Latin-1',
    text: '¶©µ¥ºÅ,ÉÌÆ·Ãû,±¸×¢: »úÐµ¼üÅÌ',
  },
]

function detectBom(bytes: Uint8Array): { label: string; suggested: string | null } {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { label: 'UTF-8 BOM (EF BB BF)', suggested: 'utf-8' }
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { label: 'UTF-16 LE BOM (FF FE)', suggested: 'utf-16le' }
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { label: 'UTF-16 BE BOM (FE FF)', suggested: 'utf-16be' }
  }
  return { label: 'None', suggested: null }
}

function decodeBytes(bytes: Uint8Array, encoding: string): { text: string; fatalOk: boolean } {
  let fatalOk = false
  try {
    const strictDecoder = new TextDecoder(encoding, { fatal: true })
    const text = strictDecoder.decode(bytes)
    fatalOk = true
    return { text, fatalOk }
  } catch {
    try {
      const looseDecoder = new TextDecoder(encoding, { fatal: false })
      return { text: looseDecoder.decode(bytes), fatalOk: false }
    } catch {
      return { text: '', fatalOk: false }
    }
  }
}

// High-frequency Hanzi and Hangul syllables to distinguish real CJK text from
// cross-decoded byte collisions between GB18030, Big5, EUC-JP, and EUC-KR.
const COMMON_CJK = new Set(
  '的一是不了人我在有他这为之大来以个中上们到说国和地也子时道出而要于就下得可你年生自会那后能对着事其里所去行过家十用发天如然作方成者多日都三小军二无同么经法当起与好看学进种将还分此心前面又定见只主没公从名品单号数表项备注明书测试数据系统软件网页面文件记录信息管理服务用户订单价格时间金额地址电话邮箱公司产品快件发货键盘电脑手机图片视频音频编码字符文本内容语言中国日本韩国北京上海深圳广州香港台湾繁體中文測試本地瀏覽器編碼轉換檔案資料系統網路資訊'.split(
    '',
  ),
)
const COMMON_HANGUL = new Set(
  '이가는의에을를은는다하한할해했고로으로에서와과도만기지자정수시사서성세소신실안요여연영원위유인일임입장재전제조주중지진차천최출태통특하학한합행현형화확환회효후히글테스팀트프컴넷데터비녕세니습합되있없것등및또는그저무어누언어떻왜얼마하나둘셋넷다섯여섯일곱여덟아홉열백천만억원년월일시분초'.split(
    '',
  ),
)

function scoreDecodedText(text: string, fatalOk: boolean, encoding: string): number {
  if (!text) return -999
  let score = fatalOk ? 40 : 0
  let replacementCount = 0
  let controlCount = 0
  let puaCount = 0
  let halfwidthKanaCount = 0
  let cjkCount = 0
  let commonCjkCount = 0
  let kanaCount = 0
  let hangulCount = 0
  let commonHangulCount = 0
  let printableAscii = 0
  let latinExtCount = 0

  const sample = text.slice(0, 4000)
  for (let i = 0; i < sample.length; i++) {
    const cp = sample.charCodeAt(i)
    const ch = sample[i]
    if (cp === 0xfffd) {
      replacementCount++
    } else if (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) {
      controlCount++
    } else if (cp >= 0xe000 && cp <= 0xf8ff) {
      puaCount++
    } else if (cp >= 0xff61 && cp <= 0xff9f) {
      halfwidthKanaCount++
    } else if (cp >= 0x20 && cp <= 0x7e) {
      printableAscii++
    } else if (
      (cp >= 0x4e00 && cp <= 0x9fff) ||
      (cp >= 0x3000 && cp <= 0x303f) ||
      (cp >= 0xff01 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6)
    ) {
      cjkCount++
      if (COMMON_CJK.has(ch)) commonCjkCount++
    } else if (cp >= 0x3040 && cp <= 0x30ff) {
      kanaCount++
    } else if (cp >= 0xac00 && cp <= 0xd7af) {
      hangulCount++
      if (COMMON_HANGUL.has(ch)) commonHangulCount++
    } else if (cp >= 0x00a0 && cp <= 0x024f) {
      latinExtCount++
    }
  }

  const len = Math.max(1, sample.length)
  score -= (replacementCount / len) * 260
  score -= (controlCount / len) * 200
  score -= (puaCount / len) * 220
  score -= (halfwidthKanaCount / len) * 60
  score += ((cjkCount + kanaCount * 1.4 + hangulCount + printableAscii * 0.4) / len) * 60
  score += ((commonCjkCount + commonHangulCount) / len) * 35

  // Script-consistency heuristics for ambiguous legacy CJK byte ranges
  if (encoding === 'euc-kr' && hangulCount > 0 && cjkCount > 0) {
    score -= 15
  }
  if (encoding === 'euc-jp' && cjkCount > 0 && kanaCount === 0) {
    score -= 10
  }
  if (encoding === 'gb18030' && cjkCount > 0 && kanaCount > 0) {
    score -= 15
  }
  if (encoding === 'windows-1252' && latinExtCount > len * 0.25) {
    // High density of Ã/ä/Â/¶ etc. usually signals UTF-8 or GBK misread as Latin-1
    score -= 35
  }
  if (encoding === 'utf-8' && fatalOk) score += 12
  return Math.round(score)
}

function encodeSingleByte(text: string, mode: 'latin1' | 'win1252'): Uint8Array | null {
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i)
    if (cp <= 0xff) {
      out[i] = cp
    } else if (mode === 'win1252' && WIN1252_REVERSE[cp] !== undefined) {
      out[i] = WIN1252_REVERSE[cp]
    } else {
      return null
    }
  }
  return out
}

interface RescueCandidate {
  id: string
  pipeline: string
  text: string
  score: number
  strict: boolean
}

function rescueMojibake(garbled: string): RescueCandidate[] {
  if (!garbled.trim()) return []
  const candidates: RescueCandidate[] = []
  const seen = new Set<string>()

  const byteSources: Array<{ label: string; bytes: Uint8Array | null }> = [
    { label: 'Windows-1252', bytes: encodeSingleByte(garbled, 'win1252') },
    { label: 'ISO-8859-1', bytes: encodeSingleByte(garbled, 'latin1') },
  ]

  const targets = ['utf-8', 'gb18030', 'big5', 'shift_jis', 'euc-jp', 'euc-kr']

  for (const src of byteSources) {
    if (!src.bytes) continue
    for (const target of targets) {
      const { text, fatalOk } = decodeBytes(src.bytes, target)
      if (!text || text === garbled || seen.has(text)) continue
      seen.add(text)
      candidates.push({
        id: `${src.label}-${target}`,
        pipeline: `${src.label} bytes → ${target.toUpperCase()}`,
        text,
        score: scoreDecodedText(text, fatalOk, target),
        strict: fatalOk,
      })
    }
  }

  // Also test double-encoded UTF-8 (Latin-1 -> UTF-8 applied twice)
  const firstPass = candidates.find((c) => c.id === 'Windows-1252-utf-8' && c.strict)
  if (firstPass) {
    const secondBytes = encodeSingleByte(firstPass.text, 'win1252')
    if (secondBytes) {
      const second = decodeBytes(secondBytes, 'utf-8')
      if (second.text && second.fatalOk && !seen.has(second.text)) {
        seen.add(second.text)
        candidates.push({
          id: 'double-utf8',
          pipeline: 'Double-encoded UTF-8 → UTF-8',
          text: second.text,
          score: scoreDecodedText(second.text, true, 'utf-8') + 10,
          strict: true,
        })
      }
    }
  }

  return candidates.sort((a, b) => b.score - a.score)
}

interface Copy {
  modeFile: string
  modeMojibake: string
  fileEyebrow: string
  fileTitle: string
  uploadBtn: string
  samplesLabel: string
  fileHint: string
  encodingSelect: string
  addBom: string
  downloadUtf8: string
  byteSizeStat: string
  bomStat: string
  bestGuessStat: string
  charCountStat: string
  previewTitle: string
  compareEyebrow: string
  compareTitle: string
  compareHint: string
  useThis: string
  strictOk: string
  hasErrors: string
  mojibakeEyebrow: string
  mojibakeTitle: string
  mojibakePlaceholder: string
  rescueEyebrow: string
  rescueTitle: string
  rescueEmpty: string
  clear: string
  recommended: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    modeFile: 'File Encoding Converter',
    modeMojibake: 'Mojibake Text Rescue',
    fileEyebrow: 'LOCAL FILE DECODER',
    fileTitle: 'Load Garbled File or Try a Sample',
    uploadBtn: 'Open Text / CSV / SRT File',
    samplesLabel: 'Quick Samples',
    fileHint: 'Inspects raw bytes locally with native TextDecoder — zero uploads.',
    encodingSelect: 'Source Encoding',
    addBom: 'Include UTF-8 BOM (Excel CSV friendly)',
    downloadUtf8: 'Download Clean UTF-8',
    byteSizeStat: 'File Size',
    bomStat: 'Detected BOM',
    bestGuessStat: 'Best Match',
    charCountStat: 'Decoded Chars',
    previewTitle: 'Decoded UTF-8 Preview',
    compareEyebrow: 'SIDE-BY-SIDE COMPARISON',
    compareTitle: 'Compare All Character Sets',
    compareHint: 'Click any readable row to switch active decoding immediately.',
    useThis: 'Use',
    strictOk: 'Clean',
    hasErrors: 'Invalid bytes',
    mojibakeEyebrow: 'PASTE GARBLED TEXT',
    mojibakeTitle: 'Mojibake Recovery Lab',
    mojibakePlaceholder: 'Paste garbled text like "ä¸­æ–‡ä¹±ç " or "CafÃ©" to test byte re-interpretation...',
    rescueEyebrow: 'CANDIDATE RECOVERIES',
    rescueTitle: 'Ranked Decoding Hypotheses',
    rescueEmpty:
      'No single-byte mojibake candidates matched. If your text came from a file, switch to "File Encoding Converter" to inspect the original raw bytes.',
    clear: 'Clear',
    recommended: 'Best',
  },
  'zh-CN': {
    modeFile: '文件编码转换 (GBK / Shift-JIS → UTF-8)',
    modeMojibake: '乱码文本智能恢复',
    fileEyebrow: '本地文件字节解码',
    fileTitle: '载入乱码文件或点击示例体验',
    uploadBtn: '选择 TXT / CSV / SRT / LOG 文件',
    samplesLabel: '内置乱码样例',
    fileHint: '纯浏览器读取原始字节并调用 TextDecoder 解码，文件永不上传。',
    encodingSelect: '源字符集编码',
    addBom: '导出时附带 UTF-8 BOM（适配 Excel 打开中文 CSV）',
    downloadUtf8: '导出标准 UTF-8 文件',
    byteSizeStat: '原始字节',
    bomStat: 'BOM 签名',
    bestGuessStat: '推荐编码',
    charCountStat: '解码字符数',
    previewTitle: 'UTF-8 解码预览',
    compareEyebrow: '全编码横向对比',
    compareTitle: '多字符集解码对照表',
    compareHint: '一眼看出哪个编码没有乱码，点击即可应用并导出。',
    useThis: '采用此编码',
    strictOk: '无非法字节',
    hasErrors: '含错误字节',
    mojibakeEyebrow: '粘贴已乱码的字符串',
    mojibakeTitle: '乱码逆向恢复工坊',
    mojibakePlaceholder: '粘贴诸如 "ä¸­æ–‡ä¹±ç " 或 "CafÃ©" 等跨平台乱码文本，自动尝试逆向字节重解...',
    rescueEyebrow: '候选恢复结果',
    rescueTitle: '按可读性排序的修复方案',
    rescueEmpty:
      '未匹配到常见的单字节误解码模式。如果手头有原始文件，建议切到「文件编码转换」直接读取原始字节更精准。',
    clear: '清空',
    recommended: '推荐',
  },
  ja: {
    modeFile: 'ファイル文字コード変換',
    modeMojibake: '文字化けテキスト修復',
    fileEyebrow: 'ローカル文字コード解析',
    fileTitle: 'ファイル読込またはサンプルで試す',
    uploadBtn: 'TXT / CSV / SRT ファイルを開く',
    samplesLabel: 'サンプル',
    fileHint: 'ブラウザ内で生バイトを直接デコードします。ファイルは一切送信されません。',
    encodingSelect: '元の文字コード',
    addBom: 'UTF-8 BOM を付与（Excel CSV 対策）',
    downloadUtf8: 'UTF-8 で保存',
    byteSizeStat: 'サイズ',
    bomStat: 'BOM 検出',
    bestGuessStat: '最有力候補',
    charCountStat: '文字数',
    previewTitle: 'UTF-8 デコード結果',
    compareEyebrow: '文字コード一覧比較',
    compareTitle: '主要エンコーディング比較プレビュー',
    compareHint: '正しく読める行をクリックすると即座に適用されます。',
    useThis: '選択',
    strictOk: '正常',
    hasErrors: '不正バイトあり',
    mojibakeEyebrow: '文字化け文字列を貼り付け',
    mojibakeTitle: '文字化け逆変換ラボ',
    mojibakePlaceholder: '「æ—¥æœ¬èªž」や「CafÃ©」のような文字化けテキストを貼り付けてください...',
    rescueEyebrow: '修復候補',
    rescueTitle: 'スコア順の復元結果',
    rescueEmpty:
      '単一バイト誤解釈パターンに一致する候補が見つかりませんでした。元ファイルがある場合は「ファイル文字コード変換」をご利用ください。',
    clear: 'クリア',
    recommended: '最適',
  },
}

export function CharsetMojibakeFixerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [mode, setMode] = useState<Mode>('file')
  const [fileName, setFileName] = useState<string>(SAMPLE_FILES[0].name)
  const [rawBytes, setRawBytes] = useState<Uint8Array>(SAMPLE_FILES[0].bytes)
  const [selectedEncoding, setSelectedEncoding] = useState<string>('gb18030')
  const [includeBom, setIncludeBom] = useState<boolean>(false)

  const [mojibakeInput, setMojibakeInput] = useState<string>('')

  const bomInfo = useMemo(() => detectBom(rawBytes), [rawBytes])

  const allDecodings = useMemo(() => {
    return CHARSETS.map((cs) => {
      const { text, fatalOk } = decodeBytes(rawBytes, cs.id)
      const score = scoreDecodedText(text, fatalOk, cs.id) + (bomInfo.suggested === cs.id ? 60 : 0)
      return { ...cs, text, fatalOk, score }
    }).sort((a, b) => b.score - a.score)
  }, [rawBytes, bomInfo.suggested])

  const bestGuess = allDecodings[0]
  const activeDecoded = useMemo(() => {
    const found = allDecodings.find((d) => d.id === selectedEncoding)
    return found ?? bestGuess
  }, [allDecodings, selectedEncoding, bestGuess])

  const rescueResults = useMemo(() => rescueMojibake(mojibakeInput), [mojibakeInput])

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    const buffer = await file.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    setFileName(file.name)
    setRawBytes(bytes)
    const bom = detectBom(bytes)
    if (bom.suggested) {
      setSelectedEncoding(bom.suggested)
      return
    }
    // Auto-select top-scored encoding
    let bestId = 'utf-8'
    let bestScore = -Infinity
    for (const cs of CHARSETS) {
      const { text, fatalOk } = decodeBytes(bytes, cs.id)
      const s = scoreDecodedText(text, fatalOk, cs.id)
      if (s > bestScore) {
        bestScore = s
        bestId = cs.id
      }
    }
    setSelectedEncoding(bestId)
  }

  const handleDownloadUtf8 = () => {
    if (!activeDecoded) return
    const content = includeBom ? `\uFEFF${activeDecoded.text}` : activeDecoded.text
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const base = fileName.replace(/(\.[^.]+)?$/, '')
    const extMatch = fileName.match(/(\.[^.]+)$/)
    const ext = extMatch ? extMatch[1] : '.txt'
    a.href = url
    a.download = `${base}-utf8${ext}`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={mode === 'file' ? 'primary' : 'secondary'}
          onClick={() => setMode('file')}
        >
          <FileUp className="h-3.5 w-3.5" />
          <span>{copy.modeFile}</span>
        </ToolButton>
        <ToolButton
          variant={mode === 'mojibake' ? 'primary' : 'secondary'}
          onClick={() => setMode('mojibake')}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{copy.modeMojibake}</span>
        </ToolButton>
      </div>

      {mode === 'file' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label={copy.byteSizeStat} value={`${rawBytes.length.toLocaleString()} B`} sub={fileName} />
            <StatTile label={copy.bomStat} value={bomInfo.label} />
            <StatTile
              label={copy.bestGuessStat}
              value={bestGuess?.label ?? 'UTF-8'}
              sub={`Score ${bestGuess?.score ?? 0}`}
            />
            <StatTile
              label={copy.charCountStat}
              value={(activeDecoded?.text.length ?? 0).toLocaleString()}
            />
          </div>

          <ToolPanel
            eyebrow={copy.fileEyebrow}
            title={copy.fileTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{copy.uploadBtn}</span>
              </ToolButton>
            }
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.tsv,.srt,.vtt,.lrc,.log,.md,.html,.xml,.json,.ini,.sql,*/*"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pt-label">{copy.samplesLabel}:</span>
                {SAMPLE_FILES.map((sample) => (
                  <ToolButton
                    key={sample.id}
                    variant={fileName === sample.name ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => {
                      setFileName(sample.name)
                      setRawBytes(sample.bytes)
                      setSelectedEncoding(sample.actualEncoding)
                    }}
                  >
                    {sample.name}
                  </ToolButton>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
                <ToolField label={copy.encodingSelect} className="lg:col-span-4">
                  <ToolSelect
                    value={selectedEncoding}
                    onChange={(e) => setSelectedEncoding(e.target.value)}
                  >
                    {CHARSETS.map((cs) => (
                      <option key={cs.id} value={cs.id}>
                        {cs.label} ({cs.region})
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <div className="lg:col-span-5 pb-1">
                  <ToolToggle
                    checked={includeBom}
                    onChange={setIncludeBom}
                    label={copy.addBom}
                  />
                </div>

                <div className="lg:col-span-3 flex justify-end gap-2">
                  <CopyButton value={activeDecoded?.text ?? ''} size="md" />
                  <ToolButton variant="primary" onClick={handleDownloadUtf8}>
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadUtf8}</span>
                  </ToolButton>
                </div>
              </div>

              <ToolField label={copy.previewTitle} hint={copy.fileHint}>
                <ToolTextarea
                  rows={6}
                  readOnly
                  value={activeDecoded?.text ?? ''}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.compareEyebrow}
            title={copy.compareTitle}
          >
            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.compareHint}</p>
            <div className="space-y-2">
              {allDecodings.map((item, idx) => {
                const isSelected = item.id === selectedEncoding
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedEncoding(item.id)}
                    className={`flex cursor-pointer flex-col gap-1.5 border p-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isSelected
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                        : 'border-[var(--pt-border)] hover:bg-[var(--pt-surface-alt)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 shrink-0 sm:w-56">
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                        {item.label}
                      </span>
                      {idx === 0 && <ToolBadge tone="accent">{copy.recommended}</ToolBadge>}
                      <ToolBadge tone={item.fatalOk ? 'success' : 'danger'}>
                        {item.fatalOk ? copy.strictOk : copy.hasErrors}
                      </ToolBadge>
                    </div>
                    <div className="pt-mono min-w-0 flex-1 truncate text-xs text-[var(--pt-ink)]">
                      {item.text.slice(0, 140).replace(/\s+/g, ' ')}
                    </div>
                    <div className="shrink-0">
                      <ToolButton
                        variant={isSelected ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedEncoding(item.id)
                        }}
                      >
                        {copy.useThis}
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>
        </>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <ToolPanel
            eyebrow={copy.mojibakeEyebrow}
            title={copy.mojibakeTitle}
            className="lg:col-span-5"
            actions={
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMojibakeInput('')}
                disabled={!mojibakeInput}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            }
          >
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_MOJIBAKE_PRESETS.map((preset) => (
                  <ToolButton
                    key={preset.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => setMojibakeInput(preset.text)}
                  >
                    {preset.label}
                  </ToolButton>
                ))}
              </div>
              <ToolTextarea
                rows={7}
                value={mojibakeInput}
                onChange={(e) => setMojibakeInput(e.target.value)}
                placeholder={SAMPLE_MOJIBAKE_PRESETS[0].text}
                className="pt-mono text-xs"
              />
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.rescueEyebrow}
            title={copy.rescueTitle}
            className="lg:col-span-7"
          >
            {rescueResults.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.rescueEmpty}
              </p>
            ) : (
              <div className="space-y-2.5">
                {rescueResults.slice(0, 8).map((cand, idx) => (
                  <div
                    key={cand.id}
                    className={`border p-3 ${
                      idx === 0
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)]'
                        : 'border-[var(--pt-border)]'
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                          {cand.pipeline}
                        </span>
                        {idx === 0 && <ToolBadge tone="accent">{copy.recommended}</ToolBadge>}
                        <ToolBadge tone={cand.strict ? 'success' : 'neutral'}>
                          {cand.strict ? copy.strictOk : copy.hasErrors}
                        </ToolBadge>
                      </div>
                      <CopyButton value={cand.text} />
                    </div>
                    <div className="pt-mono whitespace-pre-wrap break-all text-xs text-[var(--pt-ink)]">
                      {cand.text}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
