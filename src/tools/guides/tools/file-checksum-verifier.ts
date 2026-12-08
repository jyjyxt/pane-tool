import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compute cryptographic checksums (SHA-1, SHA-256, SHA-384, SHA-512) and CRC32 for any local file directly in your browser using Web Crypto—without uploading a single byte. Paste an expected digest or sha256sum line to verify integrity, or compare two local files for bit-for-bit equality.',
    specs: [
      {
        label: '5 Simultaneous Algorithms',
        value: 'Computes CRC32, SHA-1, SHA-256, SHA-384, and SHA-512 locally in one pass with hash duration telemetry',
      },
      {
        label: 'Auto-Detect Checksum Verifier',
        value: 'Paste a raw digest or full sha256sum line to automatically match against every computed algorithm',
      },
      {
        label: 'Two-File Equality Check',
        value: 'Drop a second local file to verify whether two downloads, backups, or builds are bit-for-bit identical',
      },
      {
        label: '100% Zero-Upload Privacy',
        value: 'All ArrayBuffer reading and SubtleCrypto hashing stay inside your device memory—ideal for private archives & ISOs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地浏览器大文件校验和计算与比对工具。拖入任意本地文件即可通过 Web Crypto 一次算出 CRC32、SHA-1、SHA-256、SHA-384 与 SHA-512 摘要，支持粘贴官方校验值或 sha256sum 整行自动核验真伪，并可对比两个本地文件是否逐字节一致。',
    specs: [
      {
        label: '五种算法一次算齐',
        value: '本地并行计算 CRC32、SHA-1、SHA-256、SHA-384 与 SHA-512，支持大小写切换与 sha256sum 行复制',
      },
      {
        label: '自动识别校验核对',
        value: '粘贴官方公布的任意长度哈希或 sha256sum 文本行，自动匹配对应算法并明确提示一致或篡改风险',
      },
      {
        label: '双文件字节级比对',
        value: '支持选择第二个本地文件进行快速哈希比对，瞬间确认两份备份、安装包或镜像是否完全相同',
      },
      {
        label: '文件绝不离开本机',
        value: '全部读取与摘要计算在浏览器内存本地完成，无需等待上传，保障私密文档与大文件安全',
      },
    ],
  },
  ja: {
    summary:
      'ローカルファイルの CRC32・SHA-1・SHA-256・SHA-384・SHA-512 チェックサムをブラウザ内の Web Crypto で一括計算・照合するツール。公式ハッシュ値や sha256sum 行の貼り付け検証、および2つのファイルの完全一致チェックをアップロード不要で行えます。',
    specs: [
      {
        label: '5アルゴリズム同時算出',
        value: 'CRC32 と SHA-1/256/384/512 を1回の読み込みで算出。大文字表示や sha256sum 形式コピーにも対応',
      },
      {
        label: '自動判別ハッシュ照合',
        value: 'ハッシュ値や sha256sum 行を貼り付けるだけで該当アルゴリズムを自動判定し一致・不一致を表示',
      },
      {
        label: '2ファイル完全一致比較',
        value: '2つ目のファイルを選択して SHA-256 / CRC32 によるバイナリ同一性を即座に確認可能',
      },
      {
        label: '完全オフライン計算',
        value: 'ファイルデータは一切外部へ送信されず、ローカルのメモリ内で安全にハッシュ化されます',
      },
    ],
  },
}

export default guide
