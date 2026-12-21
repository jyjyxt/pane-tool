import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Generates crisp, scannable vector SVG and PNG QR codes with custom ink/paper colors and configurable error correction.",
    "specs": [
      {
        "label": "Export",
        "value": "Lossless vector SVG & high-resolution PNG"
      },
      {
        "label": "Error Correction",
        "value": "L (7%), M (15%), Q (25%), H (30%)"
      },
      {
        "label": "Styling",
        "value": "Custom foreground/background colors, margin & size"
      },
      {
        "label": "Privacy",
        "value": "Direct local QR encoding — no tracking URLs"
      }
    ],
    "steps": [
      "Enter a URL, Wi-Fi config, or text payload.",
      "Choose error-correction level (M or Q recommended for print) and custom colors.",
      "Download crisp vector SVG/PNG or copy inline SVG markup."
    ],
    "faq": [
      {
        "question": "Do QR codes generated here ever expire or track scans?",
        "answer": "Never. Every QR code encodes your exact static content directly—no short-link redirects, no scan limits, and no subscription expiry."
      },
      {
        "question": "Should I download SVG or PNG for printed posters and business cards?",
        "answer": "Always choose SVG for printing so the modules stay razor-sharp at any physical size or DPI. Use high-resolution PNG for slides, chat apps, or web pages."
      },
      {
        "question": "Which Error Correction Level (L, M, Q, H) should I pick?",
        "answer": "Use M (15%) for clean screens, or Q (25%) / H (30%) if you overlay a center logo or print on packaging that might get scratched or curved."
      }
    ]
  },
  "zh-CN": {
    "summary": "本地生成高清矢量 SVG 与 PNG 二维码，支持自定义前景色、背景色、边距与纠错等级。",
    "specs": [
      {
        "label": "导出格式",
        "value": "无损矢量 SVG 与高清位图 PNG"
      },
      {
        "label": "纠错等级",
        "value": "L（7%）、M（15%）、Q（25%）、H（30%）"
      },
      {
        "label": "外观定制",
        "value": "自定义墨色/纸色、静区边距与输出尺寸"
      },
      {
        "label": "隐私安全",
        "value": "本地直出原始内容，无短链劫持或追踪"
      }
    ],
    "steps": [
      "输入网址、Wi-Fi 配置串或任意文本内容。",
      "选择纠错等级（印刷建议 M 或 Q）并调整配色与边距。",
      "下载无损 SVG / PNG 文件，或直接复制内联 SVG 代码。"
    ],
    "faq": [
      {
        "question": "这里生成的二维码会过期或带有第三方跳转追踪吗？",
        "answer": "绝对不会。二维码直接编码你的原始静态内容，不经过任何短链中转服务器，永久有效且无扫码次数限制。"
      },
      {
        "question": "印刷名片或海报该导出 SVG 还是 PNG？",
        "answer": "印刷务必选 SVG 矢量格式，任意放大都边缘锐利不发虚；PPT、网页或社交分享直接用高清 PNG 即可。"
      },
      {
        "question": "容错等级 L / M / Q / H 怎么选？",
        "answer": "普通屏幕扫码选 M（15%）即可；若要在中间叠加 Logo 或印刷在易磨损的包装/曲面物体上，建议选 Q（25%）或 H（30%）。"
      }
    ]
  },
  "ja": {
    "summary": "カスタム配色・余白・誤り訂正レベル対応の鮮明なベクターSVGおよびPNG QRコードをローカル生成します。",
    "specs": [
      {
        "label": "出力形式",
        "value": "劣化しない SVG および高解像度 PNG"
      },
      {
        "label": "誤り訂正",
        "value": "L (7%), M (15%), Q (25%), H (30%)"
      },
      {
        "label": "デザイン",
        "value": "前景色・背景色・マージン・ピクセルサイズ調整"
      },
      {
        "label": "プライバシー",
        "value": "リダイレクトなしの直接ローカルエンコード"
      }
    ],
    "steps": [
      "URL、Wi-Fi情報、または任意のテキストを入力します。",
      "誤り訂正レベル（印刷用途は M または Q 推奨）と配色・余白を調整します。",
      "SVG / PNG を保存するかインライン SVG コードをコピーします。"
    ],
    "faq": [
      {
        "question": "作成した QR コードに有効期限やトラッキングはありますか？",
        "answer": "いいえ。入力した内容そのものを直接エンコードする静的 QR コードなので、リダイレクトや期限切れは一切ありません。"
      },
      {
        "question": "名刺やポスター印刷には SVG と PNG のどちらを使うべきですか？",
        "answer": "印刷物には拡大しても劣化しない SVG を推奨します。スライドや SNS 共有には高解像度 PNG が便利です。"
      },
      {
        "question": "誤り訂正レベル（L/M/Q/H）はどう選べばよいですか？",
        "answer": "通常の画面表示なら M（15%）で十分です。中央にロゴを載せる場合や屋外・曲面への印刷には Q（25%）または H（30%）を選んでください。"
      }
    ]
  }
}

export default guide
