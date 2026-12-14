import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encrypt and decrypt any local file 100% offline using native Web Crypto AES-256-GCM and PBKDF2-SHA256 — with random 128-bit salt, 96-bit IV, AAD-authenticated binary header, and encrypted original filename metadata.',
    specs: [
      {
        label: 'Authenticated AES-256-GCM (AEAD)',
        value: 'Encrypts file bytes plus original filename and MIME type inside a tamper-evident GCM payload so even the filename stays private',
      },
      {
        label: 'PBKDF2-HMAC-SHA256 Key Derivation',
        value: 'Choose 100k, 250k, or OWASP-recommended 600k iterations with a fresh cryptographically random 16-byte salt per file',
      },
      {
        label: 'Self-Describing PTENC1 Container',
        value: 'Binds magic header, KDF iteration count, salt, and IV as GCM Additional Authenticated Data (AAD) and auto-detects .ptenc files on drop',
      },
      {
        label: 'Zero Servers & Built-in Round-Trip Test',
        value: 'Includes a passphrase entropy meter, random generator, header inspector, and one-click decrypt verification locally in browser memory',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 的纯离线文件加密与解密工具：采用 PBKDF2-SHA256 密钥派生与 AES-256-GCM 认证加密，随机盐值与 IV，连原始文件名也一并封装在密文中防泄露与防篡改。',
    specs: [
      {
        label: 'AES-256-GCM 认证加密（防篡改）',
        value: '将文件字节、原始文件名与 MIME 类型一起密文加密，解密时校验 128-bit GCM 认证标签，任何改动都会被立即拦截',
      },
      {
        label: '高强度 PBKDF2-SHA256 密钥派生',
        value: '支持 10 万 / 25 万 / 60 万（OWASP 推荐）迭代轮数，每次加密自动生成独立随机 16 字节盐值与 12 字节 IV',
      },
      {
        label: '自描述 PTENC1 密文容器',
        value: '38 字节二进制头通过 AAD 参与认证保护；拖入 .ptenc 文件自动识别切换解密模式并展示头信息',
      },
      {
        label: '零上传离线隐私与口令强度评估',
        value: '内置高熵随机口令生成器与熵值提示，合同、证件照、备份压缩包全程不离开本机内存',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準の Web Crypto API で任意のローカルファイルを完全オフライン暗号化・復号。AES-256-GCM と PBKDF2-SHA256 により改ざん検知に対応し、元ファイル名も暗号文内に保護します。',
    specs: [
      {
        label: 'AES-256-GCM 認証付き暗号化',
        value: 'ファイル本体だけでなく元ファイル名や MIME タイプも暗号化し、復号時に GCM 認証タグで改ざんを厳密検証',
      },
      {
        label: 'PBKDF2-HMAC-SHA256 鍵導出',
        value: '10万／25万／60万回の反復回数を選択でき、暗号化ごとに暗号学的乱数による16Bソルトと12B IVを生成',
      },
      {
        label: 'PTENC1 コンテナ＆ヘッダー解析',
        value: '38バイトヘッダーを AAD として認証保護。.ptenc ファイルをドロップすると自動で復号モードへ切替',
      },
      {
        label: '外部送信ゼロ＆強度チェック',
        value: '強力パスフレーズ生成とエントロピー計算を内蔵し、機密文書をサーバーに一切送らず処理',
      },
    ],
  },
}

export default guide
