import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Computes time-based one-time passwords (TOTP) locally via Web Crypto HMAC-SHA1/256/512 with previous, current, and next window previews.",
    "specs": [
      {
        "label": "Standard",
        "value": "RFC 6238 TOTP (SHA-1, SHA-256, SHA-512)"
      },
      {
        "label": "Input Formats",
        "value": "Raw Base32 secret or full otpauth://totp/... URI"
      },
      {
        "label": "Controls",
        "value": "6 or 8 digits, custom refresh period & random secret generator"
      },
      {
        "label": "Privacy",
        "value": "Secrets stay strictly in volatile browser memory"
      }
    ]
  },
  "zh-CN": {
    "summary": "纯本地 Web Crypto 实现 RFC 6238 TOTP 动态口令计算，支持解析 otpauth:// 链接并同时展示上一周期与下一周期校验码。",
    "specs": [
      {
        "label": "协议标准",
        "value": "RFC 6238 TOTP（支持 SHA-1 / SHA-256 / SHA-512）"
      },
      {
        "label": "输入支持",
        "value": "Base32 密钥或直接粘贴 otpauth://totp/... 链接"
      },
      {
        "label": "实用功能",
        "value": "实时倒计时进度条、6/8 位切换与随机密钥生成"
      },
      {
        "label": "隐私安全",
        "value": "密钥仅驻留当前页面内存，绝不上传或落盘"
      }
    ]
  },
  "ja": {
    "summary": "Web Crypto HMAC により RFC 6238 準拠の TOTP 認証コードをリアルタイム生成し、前後ウィンドウのコードも確認できます。",
    "specs": [
      {
        "label": "規格",
        "value": "RFC 6238 TOTP（SHA-1 / SHA-256 / SHA-512）"
      },
      {
        "label": "入力形式",
        "value": "Base32 秘密鍵または otpauth://totp/... URI"
      },
      {
        "label": "機能",
        "value": "6桁・8桁切替、周期設定、ランダム鍵生成"
      },
      {
        "label": "プライバシー",
        "value": "秘密鍵はブラウザメモリ内のみで処理"
      }
    ]
  }
}

export default guide
