import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Creates crisp meme macros and captioned visuals with classic outlined text, modern white top header bars, or dark cinema subtitle strips.",
    "specs": [
      {
        "label": "Layouts",
        "value": "Classic Top/Bottom, Modern White Header Bar, Cinema Subtitle"
      },
      {
        "label": "Typography",
        "value": "CJK & Latin smart line wrapping, custom fill/outline colors & thickness"
      },
      {
        "label": "Export",
        "value": "PNG, JPEG, or WebP with zero watermark"
      }
    ],
    "steps": [
      "Drop or paste any image to start captioning.",
      "Pick Classic Impact, Modern Header, or Subtitle style and type your text.",
      "Adjust font scale, outline thickness, and colors, then download."
    ],
    "faq": [
      {
        "question": "Does this meme caption generator add a watermark to downloaded images?",
        "answer": "Never. Every meme exports cleanly in PNG, JPEG, or WebP straight from your browser with zero watermarks and no account required."
      },
      {
        "question": "What caption layouts are supported besides classic top/bottom Impact text?",
        "answer": "You can switch between Classic Outlined Top/Bottom captions, a Modern White Top Header Bar (popular on X and Reddit), and a dark Cinema Subtitle strip."
      },
      {
        "question": "Does it handle Chinese, Japanese, and emoji meme captions cleanly?",
        "answer": "Yes. Smart CJK and Latin line wrapping keeps multi-language captions and emojis centered and legible without awkward mid-word splits."
      }
    ]
  },
  "zh-CN": {
    "summary": "快速为图片配上经典黑边白字、现代顶部白条或电影字幕配文，支持中英日智能换行，无站点水印。",
    "specs": [
      {
        "label": "配字模板",
        "value": "经典上下白字黑边、顶部留白热梗条、底部电影字幕条"
      },
      {
        "label": "排版控制",
        "value": "字号比例、描边粗细、文字/描边色与英文大写开关"
      },
      {
        "label": "纯净导出",
        "value": "无水印本地输出 PNG / JPEG / WebP"
      }
    ],
    "steps": [
      "上传或粘贴一张表情包底图。",
      "选择排版风格并输入顶部或底部文案。",
      "微调字号与描边后一键导出成品。"
    ],
    "faq": [
      {
        "question": "生成的表情包和梗图会带网站水印吗？",
        "answer": "完全不会。所有图片均在本地浏览器直接导出纯净 PNG / JPEG / WebP，无水印、免登录。"
      },
      {
        "question": "除了经典上下白字黑边，还支持哪些配字风格？",
        "answer": "还内置现代社交平台常用的顶部留白标题条（Modern Header）以及底部深色电影台词字幕条，一键切换。"
      },
      {
        "question": "中文、日文和 Emoji 混排会自动换行吗？",
        "answer": "会的。内置中英日智能断行排版，长句自动居中折行，字号与描边粗细均可自由微调。"
      }
    ]
  },
  "ja": {
    "summary": "定番の縁取りミーム文字・上部白帯キャプション・映画風字幕を透かしなしで素早く作成できます。",
    "specs": [
      {
        "label": "スタイル",
        "value": "クラシック上下文字・上部白帯・シネマ字幕"
      },
      {
        "label": "調整項目",
        "value": "フォントサイズ・縁取り幅・文字色・自動改行"
      },
      {
        "label": "出力",
        "value": "透かしなし PNG / JPEG / WebP"
      }
    ],
    "steps": [
      "画像をドロップまたは貼り付けます。",
      "レイアウトとテキストを入力します。",
      "サイズや色を調整して保存します。"
    ],
    "faq": [
      {
        "question": "作成したミーム画像に透かし（ウォーターマーク）は入りますか？",
        "answer": "入りません。アカウント登録不要で、透かしなしの PNG / JPEG / WebP としてローカル保存できます。"
      },
      {
        "question": "日本語のキャプションや上部白帯レイアウトにも対応していますか？",
        "answer": "はい。定番の上下縁取り文字のほか、SNS 向けの上部白帯ヘッダーや映画風字幕スタイル、日本語の自動改行に対応しています。"
      }
    ]
  }
}

export default guide
