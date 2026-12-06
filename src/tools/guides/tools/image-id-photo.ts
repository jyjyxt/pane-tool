import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Creates compliant 300 DPI ID and passport photos with head-alignment guides, optional AI or fast-key background swapping, and automatic 4×6\" (6-inch) print sheet layout.",
    "specs": [
      {
        "label": "Presets (300 DPI)",
        "value": "1-Inch CN, Small 2-Inch, 2-Inch, JP Resume (30×40mm), EU/JP/UK Passport (35×45mm), US Visa (2×2\")"
      },
      {
        "label": "Background Swap",
        "value": "White, ID Blue, ID Red, Light Gray, or custom color via local AI or corner key"
      },
      {
        "label": "Print Sheet",
        "value": "Auto-maximizes copies on a 1800×1200 px (4×6\") sheet with cut borders"
      }
    ],
    "steps": [
      "Upload a front-facing portrait photo and choose your target ID/Passport specification.",
      "Optionally click AI Auto Cutout or Fast Corner Key to swap to White, Blue, or Red background.",
      "Align the head inside the oval guide, then download the single 300 DPI photo or 4×6\" print sheet."
    ]
  },
  "zh-CN": {
    "summary": "纯本地 300 DPI 标准证件照工作台，覆盖国内外常见尺寸，支持人像构图参考线、AI 抠图或快速换底，并自动拼好可拿去冲印的 6 寸排版照。",
    "specs": [
      {
        "label": "标准规格（300 DPI）",
        "value": "一寸、小二寸、二寸、日本履历书 30×40mm、申根/英国/日本护照 35×45mm、美国护照 2×2\""
      },
      {
        "label": "底色替换",
        "value": "纯白底、证件蓝、证件红、浅灰底或自定义色（支持本地 AI 抠图与离线纯色换底）"
      },
      {
        "label": "六寸冲印版",
        "value": "自动计算横竖最优排布数量，输出 1800×1200 px（4×6 英寸）带裁切框成品"
      }
    ],
    "steps": [
      "上传正面人像照，选择需要的证件照规格。",
      "按需点击「AI 智能抠图换底」或「纯色背景快速换底」切换白/蓝/红底。",
      "配合椭圆参考线微调缩放和位置，一键下载单张电子版或 6 寸冲印排版照。"
    ]
  },
  "ja": {
    "summary": "履歴書・パスポート・ビザ用の300 DPI証明写真をブラウザ内で作成。AI背景変更と4×6インチ印刷面付けシートの自動生成に対応します。",
    "specs": [
      {
        "label": "対応規格",
        "value": "履歴書（30×40mm）・パスポート/マイナンバー（35×45mm）・米国ビザ（51×51mm）ほか"
      },
      {
        "label": "背景変更",
        "value": "白・証明青・証明赤・薄グレー（AI切り抜き／単色置換）"
      },
      {
        "label": "印刷シート",
        "value": "4×6インチ（1800×1200 px）へ最大枚数を自動配置"
      }
    ],
    "steps": [
      "正面の顔写真をアップロードし、サイズ規格を選びます。",
      "必要に応じてAI切り抜きで背景色を変更し、ガイドに合わせて位置調整します。",
      "単体データまたは4×6印刷シートを保存します。"
    ]
  }
}

export default guide
