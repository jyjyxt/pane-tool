import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compute W3C Subresource Integrity (SRI) SHA-256, SHA-384, and SHA-512 base64 digests locally via Web Crypto API for pasted scripts, stylesheets, or batch local files, generate ready-to-paste HTML tags, and verify existing integrity attributes.',
    specs: [
      {
        label: 'Simultaneous SHA-256 / 384 / 512',
        value: 'Uses native SubtleCrypto to compute all three W3C SRI hash formats offline with exact byte-size reporting',
      },
      {
        label: 'Ready-to-Paste HTML Tags',
        value: 'Generates properly formatted <script> and <link rel="stylesheet"> tags with integrity, crossorigin, and referrerpolicy attributes',
      },
      {
        label: 'Batch Local File Hashing',
        value: 'Select multiple local JS/CSS bundles at once and switch between files to inspect or copy each file’s SRI attributes',
      },
      {
        label: 'Built-in Integrity Verifier',
        value: 'Paste an expected integrity="..." attribute (including space-separated multi-hash tokens) to confirm exact cryptographic match',
      },
    ],
  },
  'zh-CN': {
    summary:
      'Subresource Integrity (SRI) 脚本与样式完整性哈希生成器。通过浏览器原生 Web Crypto API 离线同步计算 SHA-256/384/512 Base64 摘要，支持单文本与多文件批量处理、生成标准 HTML 标签及反向校验已有 integrity 属性。',
    specs: [
      {
        label: '三算法同步计算 (Web Crypto)',
        value: '纯本地离线一次输出 SHA-256、SHA-384（推荐）与 SHA-512 三种标准 SRI 哈希值',
      },
      {
        label: '开箱即用的 HTML 安全标签',
        value: '自动拼装带 integrity、crossorigin 与 referrerpolicy 属性的 <script> 和 <link rel="stylesheet"> 标签，支持组合双算法',
      },
      {
        label: '多文件本地批量计算',
        value: '支持一次选择多个本地构建产物（JS/CSS），点击列表即可切换查看与复制对应的 SRI 哈希',
      },
      {
        label: '内置完整性反向核验',
        value: '粘贴外部提供的 integrity 属性值（支持空格分隔多哈希），即时验证当前资源是否被篡改',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto API を使い、スクリプトや CSS テキスト・複数ローカルファイルの Subresource Integrity (SRI) ハッシュ（SHA-256 / SHA-384 / SHA-512）を完全オフライン生成。HTML タグ出力と既存 integrity 値の照合検証も備えています。',
    specs: [
      {
        label: '3アルゴリズム同時計算',
        value: 'ブラウザ標準の SubtleCrypto で SHA-256・SHA-384（推奨）・SHA-512 の Base64 ダイジェストを即時算出',
      },
      {
        label: 'そのまま貼れる HTML タグ生成',
        value: 'integrity・crossorigin・referrerpolicy を備えた <script> および <link rel="stylesheet"> タグを自動生成',
      },
      {
        label: '複数ファイル一括処理',
        value: 'ローカルの複数 JS/CSS ファイルをまとめて読み込み、切り替えて各 SRI ハッシュを確認・コピー可能',
      },
      {
        label: 'integrity 属性の照合検証',
        value: '期待される integrity 値（スペース区切り複数トークン対応）を入力して改ざんの有無を即座にチェック',
      },
    ],
  },
}

export default guide
