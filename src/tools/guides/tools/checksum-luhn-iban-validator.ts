import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      '100% offline checksum validator for payment cards (Luhn Mod-10), International Bank Account Numbers (IBAN ISO 13616 MOD-97), China 18-digit Resident IDs (GB 11643-1999 MOD 11-2), and ISBN-10/ISBN-13/EAN-13/UPC-A barcodes—plus a Luhn-valid test card generator.',
    specs: [
      {
        label: 'Luhn Mod-10 & Test Generator',
        value: 'Verifies card numbers and IMEIs, identifies Visa/Mastercard/Amex/UnionPay/JCB/Discover, and generates Luhn-valid test numbers',
      },
      {
        label: 'IBAN ISO 13616 MOD-97',
        value: 'Checks country-specific lengths across 50+ nations, computes exact MOD-97 check digits, and extracts BBAN payloads',
      },
      {
        label: 'China 18-Digit ID & Barcode Checks',
        value: 'Validates ISO 7064 MOD 11-2 check digits, birth dates, and region codes, plus ISBN-10 to ISBN-13 conversion and EAN/UPC checks',
      },
      {
        label: 'Zero-Upload Privacy',
        value: 'All validation math executes strictly in browser memory with zero network transmission',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器离线校验工具：支持银行卡号与 IMEI（Luhn Mod-10 算法与测试卡号生成）、国际银行账号 IBAN（ISO 13616 MOD-97）、中国居民身份证 18 位校验码（GB 11643-1999）以及 ISBN-10/13、EAN-13、UPC-A 条码合法性验证。',
    specs: [
      {
        label: '银行卡 Luhn 校验与测试生成',
        value: '自动识别 Visa/Mastercard/Amex/银联/JCB/Discover 卡组织，计算应有末位校验码并一键生成测试卡号',
      },
      {
        label: 'IBAN 国际账号 MOD-97 校验',
        value: '内置 50+ 国家标准长度表，实时验证 MOD-97 余数、提取 BBAN 并规范 4 位分组格式',
      },
      {
        label: '18 位身份证与书号条码校验',
        value: '校验中国身份证 ISO 7064 MOD 11-2 末位与出生日期合法性，支持 ISBN-10 自动换算 ISBN-13',
      },
      {
        label: '敏感数据零上传',
        value: '所有校验逻辑 100% 本地完成，不会向任何服务器发送或记录输入号码',
      },
    ],
  },
  ja: {
    summary:
      'クレジットカード（Luhn Mod-10）・国際銀行口座番号 IBAN（ISO 13616 MOD-97）・中国18桁身分証（MOD 11-2）・ISBN/EAN/UPC バーコードのチェックサムを完全オフラインで検証するツール。Luhn 有効なテストカード番号生成にも対応。',
    specs: [
      {
        label: 'Luhn 検証＆テスト番号生成',
        value: 'Visa / Mastercard / Amex / 銀聯 / JCB 等を自動判別し、チェックデジット算出とテスト番号生成に対応',
      },
      {
        label: 'IBAN MOD-97 チェック',
        value: '50カ国以上の規定桁数と ISO 13616 MOD-97 を検証し BBAN と正しいチェック桁を表示',
      },
      {
        label: 'ISBN / EAN / UPC＆ID 検証',
        value: 'ISBN-10 → ISBN-13 変換、EAN-13 / UPC-A 検証、中国 18 桁 ID の地域・生年月日・チェック桁判定に対応',
      },
      {
        label: 'ローカル完結プライバシー',
        value: '入力した番号は一切外部送信されず、ブラウザ内メモリのみで即時計算されます',
      },
    ],
  },
}

export default guide
