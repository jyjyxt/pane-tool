import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Safely escapes and unescapes raw text across seven common programming and data serialization syntaxes without manual backslash counting.",
    "specs": [
      {
        "label": "Languages",
        "value": "JSON, JavaScript/TS, SQL, RegExp, CSV (RFC 4180), Bash Shell, XML"
      },
      {
        "label": "Bidirectional",
        "value": "One-click Escape ↔ Unescape mode swap"
      },
      {
        "label": "Use Cases",
        "value": "Embedding multiline logs in JSON, literal regex searches & safe shell args"
      },
      {
        "label": "Privacy",
        "value": "100% local — safe for credentials and SQL snippets"
      }
    ]
  },
  "zh-CN": {
    "summary": "支持七种常见开发语法的字符串双向转义与反转义，快速处理换行、引号、反斜杠与正则元字符。",
    "specs": [
      {
        "label": "支持语法",
        "value": "JSON、JS/TS、SQL、RegExp 正则、CSV、POSIX Shell、XML"
      },
      {
        "label": "双向操作",
        "value": "支持转义与反转义一键互换方向"
      },
      {
        "label": "典型场景",
        "value": "多行日志塞入 JSON、字面量正则检索、安全命令行参数引用"
      },
      {
        "label": "隐私安全",
        "value": "纯浏览器本地处理，适合 SQL 与配置文件片段"
      }
    ]
  },
  "ja": {
    "summary": "7種類のプログラミング・データ形式に対応した文字列エスケープ／アンエスケープをリアルタイム実行します。",
    "specs": [
      {
        "label": "対応構文",
        "value": "JSON, JS/TS, SQL, RegExp, CSV, POSIX Shell, XML"
      },
      {
        "label": "双方向",
        "value": "ワンクリックで入力と出力を入れ替え可能"
      },
      {
        "label": "用途",
        "value": "複数行ログの JSON 化、正規表現リテラル化、安全なシェル引数化"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理"
      }
    ]
  }
}

export default guide
