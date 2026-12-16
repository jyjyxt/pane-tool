import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Construct OAuth 2.0 & OIDC authorization URLs with CSPRNG PKCE (RFC 7636 S256) secrets, generate matching token-exchange curl and fetch snippets, debug redirect callback errors, and verify code_verifier pairs 100% locally in your browser.',
    specs: [
      {
        label: 'Provider Presets & Live Auth URL Builder',
        value: 'One-click templates for GitHub, Google OIDC, Microsoft Entra, Discord, and Auth0 with custom scopes, response_type, and extra query parameters',
      },
      {
        label: 'RFC 7636 PKCE & CSRF Token Generator',
        value: 'Generates CSPRNG code_verifier, WebCrypto SHA-256 Base64URL code_challenge (S256/plain), CSRF state, and OIDC nonce without leaving your device',
      },
      {
        label: 'Token Exchange cURL & fetch() Snippets',
        value: 'Automatically wires your client_id, redirect_uri, token endpoint, and code_verifier into ready-to-run shell and JavaScript snippets',
      },
      {
        label: 'Callback Inspector & PKCE Verifier',
        value: 'Parses query and hash callback URLs, validates state match, explains RFC 6749 error codes, flags implicit/HTTP risks, and checks S256 pairs offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 OAuth 2.0 / OIDC 授权链接构造与回调调试工坊。内置加密随机 PKCE (RFC 7636 S256) 密钥对生成、主流平台端点预设、Token 换取 cURL/fetch 代码片段、回调报错诊断与独立 PKCE 离线校验。',
    specs: [
      {
        label: '主流登录平台预设与授权链接构造',
        value: '内置 GitHub、Google OIDC、Microsoft Entra、Discord、Auth0 模板，灵活编辑 scope、response_type 与附加参数',
      },
      {
        label: 'RFC 7636 PKCE 与防 CSRF 令牌生成',
        value: '本地使用 CSPRNG 与 WebCrypto SHA-256 实时派生 code_verifier、code_challenge、state 与 OIDC nonce，零密钥外泄风险',
      },
      {
        label: 'Token 换取 cURL 与 fetch 代码',
        value: '自动将 token_endpoint、client_id、redirect_uri 与 code_verifier 组装为可直接执行的换取令牌代码片段',
      },
      {
        label: '回调解析诊断与 S256 独立验算',
        value: '解析 Query/Hash 回调参数、核对 state 一致性、解读 RFC 6749 错误码并提示安全风险，支持离线核对 verifier 与 challenge',
      },
    ],
  },
  ja: {
    summary:
      'OAuth 2.0 / OIDC の認可 URL 生成、CSPRNG による PKCE（RFC 7636 S256）生成、トークン交換用 cURL/fetch コード生成、コールバック URL エラー診断をブラウザ内で完全ローカルに完結できる認証開発ラボです。',
    specs: [
      {
        label: '主要プロバイダプリセット＆認可 URL 生成',
        value: 'GitHub・Google OIDC・Microsoft Entra・Discord・Auth0 のテンプレートを備え、scope や追加パラメータを即座に組み立て可能',
      },
      {
        label: 'RFC 7636 PKCE＆State / Nonce 生成',
        value: 'WebCrypto SHA-256 で code_verifier・code_challenge（S256/plain）・state・nonce をローカル生成し秘密鍵を外部送信しません',
      },
      {
        label: 'トークン交換 cURL＆fetch() コード出力',
        value: '入力したエンドポイントと code_verifier を組み込んだ実行可能な cURL コマンドと JavaScript fetch スニペットを自動生成',
      },
      {
        label: 'コールバック解析＆PKCE オフライン検証',
        value: 'クエリ／フラグメント抽出、state 照合、RFC 6749 エラー解説、セキュリティ警告チェックおよび S256 ペア検証に対応',
      },
    ],
  },
}

export default guide
