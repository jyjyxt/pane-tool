import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Tokenizes and formats complex SELECT, JOIN, CTE (WITH), WHERE, GROUP BY, and subquery SQL statements with configurable indentation and keyword casing.",
    "specs": [
      {
        "label": "Modes",
        "value": "Pretty multi-line formatting & compact single-line minification"
      },
      {
        "label": "Keyword Case",
        "value": "UPPERCASE, lowercase, or preserve original casing"
      },
      {
        "label": "Syntax Safe",
        "value": "Preserves quoted strings, inline comments & block comments"
      },
      {
        "label": "Privacy",
        "value": "100% local — safe for production analytics queries"
      }
    ]
  },
  "zh-CN": {
    "summary": "内置 SQL 词法分析器，智能拆分 SELECT/JOIN/WHERE/WITH 子句与子查询缩进，同时完整保留字符串常量与注释内容。",
    "specs": [
      {
        "label": "处理模式",
        "value": "多行缩进美化排版 & 单行紧凑压缩"
      },
      {
        "label": "关键字风格",
        "value": "全大写（SELECT）、全小写（select）或保留原样"
      },
      {
        "label": "安全保护",
        "value": "严格跳过引号内字符串与注释，不破坏原始语义"
      },
      {
        "label": "隐私安全",
        "value": "纯浏览器运行，安全处理线上业务查询语句"
      }
    ]
  },
  "ja": {
    "summary": "複雑な SELECT / JOIN / WITH (CTE) クエリをトークン解析し、読みやすいインデント整形または1行圧縮を行います。",
    "specs": [
      {
        "label": "モード",
        "value": "マルチライン整形 ＆ 1行ミニファイ"
      },
      {
        "label": "キーワード表記",
        "value": "大文字・小文字・元の表記維持を選択可能"
      },
      {
        "label": "安全性",
        "value": "文字列リテラルやコメントを保護して整形"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理"
      }
    ]
  }
}

export default guide
