import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      '100% local Google Authenticator otpauth-migration:// Protobuf decoder, QR scanner, live TOTP verifier, and migration backup builder. Extract Base32 secrets, individual otpauth:// URIs, and scannable per-account QR codes for migrating to Bitwarden, 1Password, Authy, or iCloud Keychain without secrets ever leaving your browser.',
    specs: [
      {
        label: 'Protobuf Decoder & QR Screenshot Scanner',
        value: 'Parses Google Authenticator otpauth-migration://offline?data=... URIs or locally scans dropped export QR screenshots via Canvas + jsQR',
      },
      {
        label: 'Per-Account QR Codes & Live TOTP Preview',
        value: 'Generates downloadable individual otpauth:// QR PNGs alongside real-time Web Crypto HMAC-SHA1/256/512 6- or 8-digit TOTP verification codes',
      },
      {
        label: 'Bulk Export & Migration Backup Packer',
        value: 'Copies all standard otpauth:// URIs, exports JSON/CSV, or composes and encodes custom accounts back into a scannable Google Authenticator migration QR',
      },
      {
        label: '100% Offline In-Browser Privacy',
        value: 'Pure TypeScript wire codec and Web Crypto execution with masked secrets by default and zero network requests',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地运行的 Google Authenticator（谷歌身份验证器）otpauth-migration:// 迁移协议解码器、二维码扫描器与备份打包工具。无需联网即可从导出截图或链接中提取每个账号的 Base32 密钥、标准 otpauth:// 链接、独立可扫二维码及实时 6/8 位 TOTP 验证码，方便迁移至 Bitwarden、1Password、Authy 或 iCloud 钥匙串。',
    specs: [
      {
        label: 'Protobuf 解码与导出截图本地扫码',
        value: '支持直接粘贴 otpauth-migration://offline?data=... 链接，或拖入 Google Authenticator 导出二维码截图通过 Canvas + jsQR 纯本地识别',
      },
      {
        label: '单账号独立二维码与实时 TOTP 校验',
        value: '为每个账号生成可下载 PNG 的标准 otpauth:// 二维码，并通过浏览器 Web Crypto 本地计算 HMAC-SHA1/256/512 实时动态验证码',
      },
      {
        label: '批量导出与迁移备份反向打包',
        value: '支持一键复制全部 otpauth:// 链接、导出 JSON / CSV，也可新增或编辑账号重新打包成可供 Google 身份验证器扫描导入的迁移二维码',
      },
      {
        label: '零上传纯本地内存安全运行',
        value: '纯 TypeScript Protobuf 编解码与本地加密计算，默认遮蔽密钥且全程零网络请求',
      },
    ],
  },
  ja: {
    summary:
      '完全ローカル動作の Google Authenticator（otpauth-migration://）Protobuf デコーダー、QR スキャナー、ライブ TOTP 検証および移行バックアップ生成ツール。エクスポート QR 画像や URI から Base32 シークレット・個別 otpauth:// URI・アカウント別 QR コードを抽出し、Bitwarden・1Password・Authy・iCloud キーチェーンへ安全に移行できます。',
    specs: [
      {
        label: 'Protobuf 解析＆QR スクリーンショット読取',
        value: 'otpauth-migration://offline?data=... URI の貼り付けや、ドロップしたエクスポート QR 画像の Canvas + jsQR ローカル解析に対応',
      },
      {
        label: 'アカウント別 QR 生成＆ライブ TOTP プレビュー',
        value: '個別インポート用の otpauth:// QR PNG 生成に加え、Web Crypto HMAC-SHA1/256/512 による 6/8 桁リアルタイム TOTP 検証を表示',
      },
      {
        label: '一括エクスポート＆移行 QR パッカー',
        value: '全 otpauth:// URI の一括コピーや JSON/CSV 出力、さらに任意アカウントを Google Authenticator 互換の移行 QR へ再パック可能',
      },
      {
        label: '外部通信ゼロのブラウザ完結セキュリティ',
        value: '純粋な TypeScript ワイヤーコーデックとデフォルト伏せ字表示により、2FA シークレットを一切外部送信せず処理',
      },
    ],
  },
}

export default guide
