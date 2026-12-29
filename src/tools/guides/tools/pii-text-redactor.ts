import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Privacy-first local PII redactor and reversible anonymizer for AI prompts, logs, tickets, and contracts. Detects emails, phone numbers, IP addresses, Luhn-verified credit cards, API keys/JWTs, national IDs, and custom blocklist terms with reversible [TAG_N] placeholders, partial masks, or solid blocks.',
    specs: [
      {
        label: 'Multi-Entity PII, Regional ID & Crypto Detectors',
        value:
          'Identifies emails, international & Nigerian (+234 / 0xxx) phones, IPv4/IPv6, Luhn cards, API keys/JWTs, SSN/CN IDs, labelled NIN/BVN & 10-digit NUBAN accounts, EVM 0x & Solana addresses, 64-hex private keys (with high-risk warning), and custom terms',
      },
      {
        label: '3 Redaction Styles',
        value: 'Choose deterministic reversible placeholders ([EMAIL_1]), partial asterisks (a***@acme.io), or solid redaction blocks (████████)',
      },
      {
        label: 'Reversible LLM Reply De-Anonymizer',
        value: 'Safely send [TAG_N]-sanitized prompts to external AI models, then paste the AI response back locally to restore original values',
      },
      {
        label: '100% In-Browser Memory Privacy',
        value: 'Zero network calls — sensitive customer records, API secrets, and replacement vaults never leave your browser tab',
      },
    ],
  },
  'zh-CN': {
    summary:
      '隐私优先的纯本地敏感信息脱敏与可逆还原工具：自动识别邮箱、手机号、IP 地址、通过 Luhn 校验的银行卡号、API Key / JWT、身份证/SSN 及自定义敏感词，支持可逆占位符（配合大模型提问后本地一键还原）、部分星号打码与实心色块遮盖。',
    specs: [
      {
        label: '多类型 PII、地区证件与钱包密钥检测',
        value:
          '内置邮箱、国际及尼日利亚 (+234 / 0xxx) 手机号、IPv4/IPv6、Luhn 银行卡、API Key/JWT、身份证/SSN、带标签 NIN/BVN 与 10 位 NUBAN 银行账号、EVM 0x / Solana 地址、64 位疑似私钥（含高危告警）及自定义敏感词检测',
      },
      {
        label: '三种脱敏风格自由切换',
        value: '支持确定性可逆标签 ([EMAIL_1])、保留首尾部分打码 (a***@acme.io) 以及实心遮盖块 (████████)',
      },
      {
        label: 'AI 回复可逆还原工作流',
        value: '把带占位符的脱敏文本安全发给大模型后，将模型回复粘贴回本地还原区即可把 [EMAIL_1] 一键还原为真实信息',
      },
      {
        label: '零上传纯内存本地运行',
        value: '所有检测、映射表与还原均在当前浏览器标签页内存中完成，敏感数据绝不触网',
      },
    ],
  },
  ja: {
    summary:
      'AI プロンプト・問い合わせログ・契約書向けの完全ローカル PII マスキング＆可逆復元ツール。メール・電話番号・IP・Luhn 検証済みカード番号・API キー／JWT・身分証番号・カスタム語句を検出し、[TAG_N] 可逆タグ・部分伏せ字・塗りつぶしで保護します。',
    specs: [
      {
        label: '個人情報・地域 ID・暗号資産キー検出',
        value:
          'メール・国際／ナイジェリア (+234 / 0xxx) 電話・IPv4/IPv6・Luhn カード・API キー／JWT・身分証／SSN・ラベル付き NIN/BVN および 10 桁 NUBAN 口座・EVM 0x／Solana アドレス・64 桁秘密鍵（警告付き）・カスタム語句を検出',
      },
      {
        label: '3種類のマスキング形式',
        value: '可逆タグ ([EMAIL_1])、部分伏せ字 (a***@acme.io)、塗りつぶしブロック (████████) を用途別に選択可能',
      },
      {
        label: 'AI 応答のローカル可逆復元',
        value: 'タグ置換した文面を外部 LLM へ送信し、返答をローカル復元欄へ貼り付けて元の値を安全に復元可能',
      },
      {
        label: '外部送信ゼロのブラウザ完結処理',
        value: '機密テキストも置換マップも一切サーバーへ送らず、ブラウザメモリ内だけで完結します',
      },
    ],
  },
}

export default guide
