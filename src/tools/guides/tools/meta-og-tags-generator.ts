import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Builds complete <head> metadata including title, description, canonical link, robots directive, Open Graph, and Twitter/X card tags with character counters and previews.",
    "specs": [
      {
        "label": "Tag Coverage",
        "value": "Primary SEO meta, Canonical, Robots, Open Graph & Twitter Card"
      },
      {
        "label": "Live Previews",
        "value": "Simulated Google search snippet & social share card preview"
      },
      {
        "label": "SEO Guidance",
        "value": "Real-time ideal character length indicators for title & description"
      },
      {
        "label": "Output",
        "value": "Clean, properly escaped HTML ready to paste into <head>"
      }
    ]
  },
  "zh-CN": {
    "summary": "一站式生成标准 HTML `<head>` SEO 与社媒分享元标签，附带标题/描述理想字数提示以及 Google 搜索和分享卡片实时预览。",
    "specs": [
      {
        "label": "生成范围",
        "value": "基础 Meta、Canonical 规范链、Robots、Open Graph 与 Twitter Card"
      },
      {
        "label": "效果预览",
        "value": "实时模拟 Google 搜索结果条目与社媒分享大图卡片"
      },
      {
        "label": "字数参考",
        "value": "自动提示标题（50–60 字）与摘要（120–160 字）推荐长度"
      },
      {
        "label": "输出安全",
        "value": "自动转义 HTML 属性特殊字符，复制即可粘贴上线"
      }
    ]
  },
  "ja": {
    "summary": "title・description・canonical・OGP・Twitter Card の HTML タグを一括生成し、検索結果と SNS カードの見え方を事前確認できます。",
    "specs": [
      {
        "label": "出力タグ",
        "value": "基本メタ、Canonical、Robots、Open Graph、Twitter Card"
      },
      {
        "label": "プレビュー",
        "value": "Google 検索スニペット ＆ SNS シェアカード表示"
      },
      {
        "label": "文字数目安",
        "value": "タイトル・説明文の推奨文字数をリアルタイム表示"
      },
      {
        "label": "コード品質",
        "value": "属性値を安全にエスケープした HTML を出力"
      }
    ]
  }
}

export default guide
