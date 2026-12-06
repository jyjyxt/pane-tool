import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Parses and validates XML via the browser DOMParser, pretty-prints or minifies markup, and converts XML ↔ JSON while keeping @attributes and #text nodes intact.",
    "specs": [
      {
        "label": "Operations",
        "value": "Pretty format, single-line minify, XML → JSON & JSON → XML"
      },
      {
        "label": "Validation",
        "value": "Real-time well-formedness check with parse error diagnostics"
      },
      {
        "label": "Attributes",
        "value": "Preserves XML attributes via @attr and text via #text conventions"
      },
      {
        "label": "Use Cases",
        "value": "Sitemaps, RSS feeds, SOAP payloads & Android/Maven configs"
      }
    ]
  },
  "zh-CN": {
    "summary": "调用原生 XML 解析器实时校验标签闭合与语法错误，支持自定义缩进美化、压缩及 XML ↔ JSON 双向转换。",
    "specs": [
      {
        "label": "核心功能",
        "value": "XML 格式化、压缩、XML → JSON、JSON → XML"
      },
      {
        "label": "语法诊断",
        "value": "即时检查未闭合标签与非法字符并提示报错位置"
      },
      {
        "label": "属性保留",
        "value": "通过 @attr 与 #text 规范保留 XML 属性与节点内容"
      },
      {
        "label": "适用场景",
        "value": "Sitemap、RSS 订阅源、SOAP 报文与项目配置文件"
      }
    ]
  },
  "ja": {
    "summary": "ブラウザの DOMParser で XML の妥当性を検証し、インデント整形・圧縮および XML ⇔ JSON 変換を実行します。",
    "specs": [
      {
        "label": "操作",
        "value": "整形・圧縮・XML→JSON・JSON→XML の4モード"
      },
      {
        "label": "構文チェック",
        "value": "閉じタグ漏れなどのエラーを即時表示"
      },
      {
        "label": "属性保持",
        "value": "@attr 形式で XML 属性を JSON へマッピング"
      },
      {
        "label": "用途",
        "value": "サイトマップ、RSS、SOAP、各種設定ファイル"
      }
    ]
  }
}

export default guide
