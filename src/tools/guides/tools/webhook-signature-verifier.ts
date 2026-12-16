import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local cryptographic webhook HMAC signature generator, debugger, and constant-time verifier for Stripe, GitHub, Slack, Shopify, Standard Webhooks (Svix), Linear, and custom schemes. Inspect canonical signed strings, detect JSON whitespace/CRLF traps, check replay drift, and copy ready-to-run cURL commands.',
    specs: [
      {
        label: 'Exact Production Provider Schemes',
        value: 'Implements Stripe (t=...,v1=...), GitHub (sha256=...), Slack (v0:ts:body), Shopify Base64, Standard Webhooks (whsec_ Base64), and Linear',
      },
      {
        label: 'Constant-Time Check & Trap Diagnostics',
        value: 'Compares received headers against Web Crypto HMAC digests and warns about CRLF endings or re-serialized JSON whitespace mismatches',
      },
      {
        label: 'Replay-Window Timestamp Audit',
        value: 'Measures drift between webhook timestamp and current clock against standard 5-minute replay tolerance windows',
      },
      {
        label: 'Ready-to-Run cURL Replay Builder',
        value: 'Generates properly signed curl --data-raw commands with exact provider headers for local endpoint debugging',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Webhook HMAC 签名生成、排障与常量时间验签实验室：原生内置 Stripe、GitHub、Slack、Shopify、Standard Webhooks (Svix)、Linear 及自定义算法规范，支持重放时间差检查、CRLF/JSON 重序列化陷阱诊断及一键生成可运行 cURL 测试命令。',
    specs: [
      {
        label: '精准还原主流平台签名规范',
        value: '完整支持 Stripe (t=...,v1=...)、GitHub (sha256=...)、Slack (v0:ts:body)、Shopify Base64、Svix whsec_ 及 Linear 规范',
      },
      {
        label: '常量时间验签与常见排障提示',
        value: '基于 Web Crypto SubtleCrypto 本地运算，自动检测 CRLF 换行差异与 JSON 空格重序列化导致的验签失败陷阱',
      },
      {
        label: '防重放时间戳容差审计',
        value: '实时计算请求时间戳与当前系统时钟的偏移秒数，标出是否超出常见的 5 分钟防重放窗口',
      },
      {
        label: '本地回调 cURL 命令生成',
        value: '自动组装包含完整签名 Header 与 --data-raw 原始字节流的 cURL 命令，方便直接向 localhost 端点重放调试',
      },
    ],
  },
  ja: {
    summary:
      'Stripe・GitHub・Slack・Shopify・Standard Webhooks (Svix)・Linear およびカスタム方式に対応したローカル Webhook HMAC 署名検証＆デバッグツール。定数時間比較、リプレイ時間差チェック、JSON 空白／CRLF 罠の診断、実行可能な cURL 生成に対応します。',
    specs: [
      {
        label: '主要プロバイダーの署名規約を忠実再現',
        value: 'Stripe (t=...,v1=...)・GitHub (sha256=...)・Slack (v0:ts:body)・Shopify Base64・Svix whsec_・Linear に標準対応',
      },
      {
        label: '定数時間検証＆よくある失敗の自動診断',
        value: 'Web Crypto でローカル計算し、CRLF 改行や JSON 再シリアライズによる署名不一致を自動ヒント表示',
      },
      {
        label: 'リプレイ攻撃対策の時間差チェック',
        value: 'タイムスタンプ付き方式で現在時刻とのドリフト秒数を算出し、一般的な5分許容枠を即座に判定',
      },
      {
        label: 'ローカル検証用 cURL コマンド生成',
        value: '署名ヘッダーと --data-raw を正確に組み立てた cURL をワンクリックコピーして localhost へ即テスト可能',
      },
    ],
  },
}

export default guide
