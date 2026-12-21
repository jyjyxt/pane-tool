import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Generates high-entropy random passwords and diceware-style passphrases with live Shannon entropy bit scoring.",
    "specs": [
      {
        "label": "Modes",
        "value": "Character passwords & multi-word passphrases"
      },
      {
        "label": "Controls",
        "value": "Length, character sets & exclude ambiguous glyphs"
      },
      {
        "label": "Metrics",
        "value": "Live entropy bits and strength rating"
      },
      {
        "label": "Security",
        "value": "Client-side CSPRNG — never stored or transmitted"
      }
    ],
    "steps": [
      "Select Random Characters or Diceware Passphrase mode.",
      "Set password length (16+ characters recommended) and toggle uppercase, lowercase, digits, symbols, or exclude ambiguous characters.",
      "Check the live Shannon entropy score and copy directly to your password manager."
    ],
    "faq": [
      {
        "question": "How long should a password be to resist modern GPU brute-force attacks?",
        "answer": "Aim for at least 16 random characters (or 5+ random Diceware words), which yields roughly 95–105 bits of entropy and remains practically uncrackable even against offline GPU clusters."
      },
      {
        "question": "Are these passwords truly random, or does it use Math.random()?",
        "answer": "Every character and word is drawn via the browser Web Crypto API (crypto.getRandomValues) with unbiased rejection sampling—never predictable Math.random()."
      },
      {
        "question": "When should I exclude ambiguous characters like O, 0, I, l, and 1?",
        "answer": "Turn on exclude-ambiguous when you will type the password manually on a TV, phone, or printed recovery sheet. The entropy trade-off is negligible at 16+ characters."
      }
    ]
  },
  "zh-CN": {
    "summary": "本地生成高熵随机密码与易记短语密码，实时计算香农信息熵位数与安全强度。",
    "specs": [
      {
        "label": "生成模式",
        "value": "高强度随机字符密码与多词助记短语"
      },
      {
        "label": "字符控制",
        "value": "自定义长度、字符集与排除易混淆字符"
      },
      {
        "label": "强度评估",
        "value": "实时信息熵（bits）与安全等级指标"
      },
      {
        "label": "安全边界",
        "value": "本地 CSPRNG 生成，绝不存储或传输"
      }
    ],
    "steps": [
      "选择「随机字符密码」或「多词短语密码」模式。",
      "设定长度（建议 16 位以上），按需勾选大小写、数字、符号及排除易混淆字符。",
      "查看实时信息熵（bits）评估后一键复制到密码管理器。"
    ],
    "faq": [
      {
        "question": "密码至少需要多少位才能抵御现代显卡暴力破解？",
        "answer": "建议至少 16 位混合随机字符（或 5 个以上随机词组），信息熵可达 95–105 bits 以上，即便面对离线 GPU 集群也无法暴力穷举。"
      },
      {
        "question": "生成的密码是真随机吗？会不会用不安全的 Math.random()？",
        "answer": "全部使用浏览器 Web Crypto API（crypto.getRandomValues）配合拒绝采样生成密码学安全随机数，绝不使用可预测的 Math.random()，且不联网不留存。"
      },
      {
        "question": "什么时候适合勾选「排除易混淆字符（O/0/I/l/1）」？",
        "answer": "当密码需要手动输入到手机、电视或打印在纸质备份上时建议开启；在 16 位以上长度下对整体熵值几乎没有影响。"
      }
    ]
  },
  "ja": {
    "summary": "高エントロピーなランダムパスワードと覚えやすいパスフレーズを、リアルタイムの強度計測付きで生成します。",
    "specs": [
      {
        "label": "モード",
        "value": "ランダム文字パスワードおよび単語パスフレーズ"
      },
      {
        "label": "文字制御",
        "value": "長さ・文字種・紛らわしい文字の除外"
      },
      {
        "label": "指標",
        "value": "シャノンエントロピー（bit）と強度判定"
      },
      {
        "label": "安全性",
        "value": "ローカル CSPRNG 生成・保存や送信は一切なし"
      }
    ],
    "steps": [
      "ランダム文字モードまたはパスフレーズモードを選択します。",
      "文字数（16文字以上を推奨）と文字種、紛らわしい文字の除外を設定します。",
      "リアルタイムのエントロピー（bit）を確認してパスワード管理ツールへコピーします。"
    ],
    "faq": [
      {
        "question": "最新の GPU 総当たり攻撃に耐えるには何文字必要ですか？",
        "answer": "ランダム文字なら 16 文字以上（パスフレーズなら 5 単語以上）が目安です。約 95〜105 bit のエントロピーとなり、オフライン総当たりでも実用上解読不可能です。"
      },
      {
        "question": "Math.random() ではなく暗号学的に安全な乱数を使っていますか？",
        "answer": "はい。ブラウザ標準の Web Crypto API（crypto.getRandomValues）と棄却サンプリングを使用しており、予測可能な Math.random() は一切使いません。"
      },
      {
        "question": "O・0・I・l・1 などの紛らわしい文字は除外すべきですか？",
        "answer": "スマホやテレビで手入力したり紙に控える場合は除外が便利です。16文字以上あれば強度の低下はごくわずかです。"
      }
    ]
  }
}

export default guide
