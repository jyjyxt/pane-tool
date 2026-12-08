import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compress and decompress UTF-8 text using the native browser CompressionStream and DecompressionStream APIs. Supports Gzip (RFC 1952), Deflate (zlib), and Deflate-Raw (used by SAML and WebSockets) with Base64, Base64URL, and Hex encoding plus real-time compression ratio metrics.',
    specs: [
      {
        label: '3 Standard Stream Formats',
        value: 'Supports Gzip (RFC 1952), Deflate (zlib), and Deflate-Raw for debugging API payloads, SAML tokens, and compressed blobs',
      },
      {
        label: 'Base64 / Base64URL / Hex',
        value: 'Encode compressed binary output or decode pasted payloads in standard Base64, URL-safe Base64URL, or Hex',
      },
      {
        label: 'Instant Round-Trip Swap',
        value: 'Flip compressed output back into input and toggle Compress ↔ Decompress in one click to verify round-trips',
      },
      {
        label: 'Byte & Ratio Telemetry',
        value: 'Displays raw byte count, compressed size, compression ratio percentage, and space saved locally with zero dependencies',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 CompressionStream / DecompressionStream 的本地文本流压缩与解压工具。支持 Gzip (RFC 1952)、Deflate (zlib) 与 Deflate-Raw（常用于 SAML 令牌与协议调试），可输出或解析 Base64 / Base64URL / Hex，并实时统计压缩率与节省字节数。',
    specs: [
      {
        label: '三种标准压缩流算法',
        value: '完整支持 Gzip、Deflate (zlib) 与 Deflate-Raw，适合调试 HTTP 载荷、SAML 请求与压缩日志',
      },
      {
        label: '多二进制编码互转',
        value: '压缩结果支持导出为 Base64、URL 安全 Base64URL 或十六进制 Hex，解压时同样支持按所选编码还原',
      },
      {
        label: '一键互换往返验证',
        value: '点击互换按钮即可将输出送回输入并切换压缩/解压方向，快速验证数据无损还原',
      },
      {
        label: '字节与压缩率监控',
        value: '实时展示原始字节、压缩后体积、压缩比与空间节省比例，100% 浏览器原生零上传计算',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準の CompressionStream / DecompressionStream API を用いたローカル圧縮・展開ツール。Gzip (RFC 1952)・Deflate (zlib)・Deflate-Raw (SAML等) に対応し、Base64 / Base64URL / Hex との相互変換および圧縮率の計測を瞬時に行えます。',
    specs: [
      {
        label: '3種類の標準フォーマット',
        value: 'Gzip・Deflate (zlib)・Deflate-Raw に対応し、API ペイロードや SAML トークンのデバッグに最適',
      },
      {
        label: 'Base64 / Base64URL / Hex',
        value: 'バイナリ圧縮データを Base64・Base64URL・16進文字列として入出力可能',
      },
      {
        label: 'ワンクリック入替検証',
        value: '出力を入力へ戻して圧縮↔展開を切り替えることで、可逆性をその場で確認できます',
      },
      {
        label: 'サイズ・圧縮率の即時計測',
        value: '元のバイト数・圧縮後サイズ・圧縮比・削減率をゼロ依存のローカル実行で表示',
      },
    ],
  },
}

export default guide
