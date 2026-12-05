import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Generates high-entropy random passwords and diceware-style passphrases with live Shannon entropy bit scoring.",
    specs: [
      {
        label: "Modes",
        value: "Character passwords & multi-word passphrases",
      },
      {
        label: "Controls",
        value: "Length, character sets & exclude ambiguous glyphs",
      },
      {
        label: "Metrics",
        value: "Live entropy bits and strength rating",
      },
      {
        label: "Security",
        value: "Client-side CSPRNG — never stored or transmitted",
      },
    ],
  },
  'zh-CN': {
    summary: "本地生成高熵随机密码与易记短语密码，实时计算香农信息熵位数与安全强度。",
    specs: [
      {
        label: "生成模式",
        value: "高强度随机字符密码与多词助记短语",
      },
      {
        label: "字符控制",
        value: "自定义长度、字符集与排除易混淆字符",
      },
      {
        label: "强度评估",
        value: "实时信息熵（bits）与安全等级指标",
      },
      {
        label: "安全边界",
        value: "本地 CSPRNG 生成，绝不存储或传输",
      },
    ],
  },
  ja: {
    summary: "高エントロピーなランダムパスワードと覚えやすいパスフレーズを、リアルタイムの強度計測付きで生成します。",
    specs: [
      {
        label: "モード",
        value: "ランダム文字パスワードおよび単語パスフレーズ",
      },
      {
        label: "文字制御",
        value: "長さ・文字種・紛らわしい文字の除外",
      },
      {
        label: "指標",
        value: "シャノンエントロピー（bit）と強度判定",
      },
      {
        label: "安全性",
        value: "ローカル CSPRNG 生成・保存や送信は一切なし",
      },
    ],
  },
}

export default guide
