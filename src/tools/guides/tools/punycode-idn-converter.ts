import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert Internationalized Domain Names (IDN) containing Chinese, Japanese, accented Latin, or Emoji characters to and from RFC 3492 Punycode (xn--) offline. Supports batch domain lists, full URLs, email addresses, and detects IDN homograph spoofing.',
    specs: [
      {
        label: 'RFC 3492 Bootstring Codec',
        value: 'Full client-side Punycode encoder and decoder supporting Unicode domains, emojis, and ACE xn-- labels',
      },
      {
        label: 'URL & Email Smart Parsing',
        value: 'Converts hostnames cleanly inside full https:// URLs and user@domain email addresses while preserving paths',
      },
      {
        label: 'Homograph Spoof Detection',
        value: 'Inspects decoded domains for mixed Latin + Cyrillic/Greek lookalike characters used in phishing attacks',
      },
      {
        label: 'Batch Multi-Line Workflow',
        value: 'Process dozens of domains at once with side-by-side Unicode/ASCII comparison and one-click round-trip swap',
      },
    ],
  },
  'zh-CN': {
    summary:
      '符合 RFC 3492 标准的本地 Punycode 与国际化域名（IDN）双向转换工具。支持批量转换中文、日文、重音拉丁及 Emoji 域名与 xn-- DNS 编码，自动保留完整 URL 路径与邮箱前缀，并检测 IDN 同形字钓鱼欺骗风险。',
    specs: [
      {
        label: '完整 RFC 3492 编解码',
        value: '纯前端实现 Bootstring/Punycode 算法，支持多语种字符与 Emoji 标签与 xn-- 双向精准互转',
      },
      {
        label: '智能兼容 URL 与邮箱',
        value: '粘贴完整 https:// 网址或电子邮箱时自动提取并仅转换主机域名，不破坏路径与用户名',
      },
      {
        label: 'IDN 同形字钓鱼预警',
        value: '自动识别混用拉丁字母与西里尔/希腊相似字形的视觉欺骗域名（如 xn--pple-43d.com）并高亮告警',
      },
      {
        label: '批量转换与对照明细',
        value: '支持多行批处理、一键输出回填互验及逐条 Unicode / ACE 域名对照表',
      },
    ],
  },
  ja: {
    summary:
      '日本語・中国語・アクセント文字・絵文字を含む国際化ドメイン名（IDN）と RFC 3492 Punycode（xn--）をオフライン相互変換。複数行のドメイン・URL・メールアドレス一括処理とホモグラフ攻撃警告に対応します。',
    specs: [
      {
        label: 'RFC 3492 完全準拠',
        value: 'Bootstring / Punycode アルゴリズムをブラウザ内で実装し、IDN と xn-- を双方向変換',
      },
      {
        label: 'URL・メール自動認識',
        value: 'https:// 付き URL やメールアドレスのホスト部分だけを安全に抽出して変換',
      },
      {
        label: 'IDN ホモグラフ偽装検出',
        value: 'ラテン文字とキリル・ギリシャ文字の混在によるなりすましドメインを自動警告',
      },
      {
        label: 'バッチ一括変換＆対照表',
        value: '複数ドメインをまとめて変換し、Unicode / ACE 対照表とワンクリック入替で即検証',
      },
    ],
  },
}

export default guide
