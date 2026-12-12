import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Sniff the true format of any file directly from its binary magic bytes and container sub-headers (PNG, JPEG, WebP, HEIC, PDF, OOXML/ZIP, SQLite, WASM, ELF, Mach-O, WOFF2, and more) to catch missing or spoofed extensions.',
    specs: [
      {
        label: 'Binary Magic & Container Sniffing',
        value: 'Identifies 30+ binary signatures plus RIFF (WebP/WAV/AVI), ISO-BMFF (MP4/MOV/HEIC/AVIF), and ZIP sub-formats (DOCX/XLSX/APK/EPUB)',
      },
      {
        label: 'Extension Spoof & Mismatch Alert',
        value: 'Compares the filename extension against the detected true format and flags disguised or misnamed files immediately',
      },
      {
        label: 'Highlighted Hex + ASCII Inspector',
        value: 'Displays the first 96 header bytes in a classic hex dump with matched signature bytes visually highlighted',
      },
      {
        label: 'Raw Hex Paste & JSON Report',
        value: 'Inspect local files (reading only the first 64 KB) or paste raw hex strings directly and copy structured JSON results',
      },
    ],
  },
  'zh-CN': {
    summary:
      '忽略可能被篡改或丢失的扩展名，直接读取文件头部魔数字节（Magic Bytes）与容器子头（RIFF、ISO-BMFF、OOXML/ZIP 等）精准识别真实文件类型，自动预警伪装后缀并提供高亮 Hex + ASCII 字节检视。',
    specs: [
      {
        label: '30+ 二进制魔数与容器嗅探',
        value: '覆盖 PNG/JPEG/WebP/HEIC/AVIF/PDF/ZIP/GZIP/7z/SQLite/WASM/ELF/Mach-O/PE/WOFF2，并深入区分 DOCX/XLSX/APK/EPUB',
      },
      {
        label: '扩展名伪装与不符预警',
        value: '自动比对文件后缀与真实二进制格式，立即标红提示如 PNG 改名 .jpg 等伪装或误命名文件',
      },
      {
        label: '高亮文件头 Hex + ASCII 视图',
        value: '可视化展示前 96 字节十六进制与 ASCII 文本，高亮标出命中的魔数字节偏移位置',
      },
      {
        label: '支持文件抽样与 Hex 文本输入',
        value: '本地仅截取前 64 KB 头部（大文件秒开），也可直接粘贴十六进制头字节并复制 JSON 检测报告',
      },
    ],
  },
  ja: {
    summary:
      '拡張子に頼らずファイル先頭のマジックバイトとコンテナヘッダー（RIFF・ISO-BMFF・OOXML/ZIP など）を直接解析して真のフォーマットを特定。拡張子偽装の警告とハイライト付き Hex/ASCII ダンプを表示します。',
    specs: [
      {
        label: '30種以上の署名＆コンテナ解析',
        value: '画像・動画・音声・PDF・アーカイブ・SQLite・WASM・ELF/Mach-O/PE・フォントに加え DOCX/XLSX/APK/EPUB も判別',
      },
      {
        label: '拡張子不一致・偽装アラート',
        value: '宣言された拡張子と実体フォーマットを照合し、不一致ファイルを即座に警告表示',
      },
      {
        label: 'マジックバイト強調 Hex/ASCII 表示',
        value: '先頭 96 バイトの 16 進数と ASCII を並べ、一致した署名バイトをハイライト表示',
      },
      {
        label: '先頭 64KB の高速読込＆Hex 貼り付け',
        value: '大容量ファイルも先頭のみ瞬時に解析でき、生 Hex 入力や JSON レポート出力にも対応',
      },
    ],
  },
}

export default guide
