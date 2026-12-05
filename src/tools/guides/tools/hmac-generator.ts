import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Generates HMAC-SHA256, HMAC-SHA512, and HMAC-SHA1 signatures locally for webhook verification and API request signing.",
    specs: [
      {
        label: "Algorithms",
        value: "HMAC-SHA256, HMAC-SHA512, HMAC-SHA1",
      },
      {
        label: "Output",
        value: "HEX and Base64 signature formats",
      },
      {
        label: "Engine",
        value: "Browser-native Web Crypto API",
      },
      {
        label: "Security",
        value: "Signing secrets never leave your browser tab",
      },
    ],
    steps: [
      "Paste the raw request body or webhook payload into the message input.",
      "Enter your secret key and select the matching HMAC algorithm.",
      "Compare or copy the resulting HEX or Base64 digest.",
    ],
  },
  'zh-CN': {
    summary: "本地计算 HMAC-SHA256、HMAC-SHA512、HMAC-SHA1 消息认证码，适用于 Webhook 验签与 API 调试。",
    specs: [
      {
        label: "支持算法",
        value: "HMAC-SHA256、HMAC-SHA512、HMAC-SHA1",
      },
      {
        label: "输出格式",
        value: "同时提供 HEX 与 Base64 签名结果",
      },
      {
        label: "计算引擎",
        value: "浏览器原生 Web Crypto API",
      },
      {
        label: "安全边界",
        value: "签名密钥绝不离开当前浏览器标签页",
      },
    ],
    steps: [
      "粘贴待签名的原始请求体或 Webhook 报文。",
      "输入签名密钥并选择对应的 HMAC 哈希算法。",
      "复制生成的 HEX 或 Base64 签名与服务端比对。",
    ],
  },
  ja: {
    summary: "Webhook検証やAPI署名向けにHMAC-SHA256・SHA-512・SHA-1署名をブラウザ内で計算します。",
    specs: [
      {
        label: "アルゴリズム",
        value: "HMAC-SHA256, HMAC-SHA512, HMAC-SHA1",
      },
      {
        label: "出力形式",
        value: "HEX および Base64 署名値",
      },
      {
        label: "エンジン",
        value: "ブラウザ標準 Web Crypto API",
      },
      {
        label: "安全性",
        value: "シークレットキーはタブ外へ一切送信されません",
      },
    ],
    steps: [
      "署名対象のメッセージまたは Webhook ペイロードを入力します。",
      "秘密鍵を入力し、使用する HMAC アルゴリズムを選択します。",
      "算出された HEX / Base64 署名をコピーして検証に利用します。",
    ],
  },
}

export default guide
