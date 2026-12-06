import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Inspects every Unicode code point in a string—exposing grapheme counts, UTF-8 hex bytes, UTF-16 code units, and hidden zero-width characters with one-click stripping.",
    "specs": [
      {
        "label": "Metrics",
        "value": "Grapheme clusters, code points, UTF-8 bytes & UTF-16 units"
      },
      {
        "label": "Hidden Chars",
        "value": "Highlights & strips ZWSP, BOM, NBSP, LRM/RLM & bidi marks"
      },
      {
        "label": "Outputs",
        "value": "Per-character breakdown table, UTF-8 hex stream & ASCII JS escapes"
      },
      {
        "label": "Emoji Aware",
        "value": "Handles surrogate pairs, skin tones & ZWJ sequences accurately"
      }
    ]
  },
  "zh-CN": {
    "summary": "精确剖析字符串中的视觉字素、Unicode 码点、UTF-8/UTF-16 字节序列，高亮标出并一键清除导致 Bug 的零宽空格与 BOM 字符。",
    "specs": [
      {
        "label": "核心统计",
        "value": "视觉字素数、Unicode 码点数、UTF-8 字节数与 UTF-16 长度"
      },
      {
        "label": "隐形字符检测",
        "value": "高亮 ZWSP、BOM、NBSP、双向控制符并支持一键清理"
      },
      {
        "label": "开发者输出",
        "value": "逐字明细表、完整 UTF-8 十六进制流与 ASCII 安全 JS 转义串"
      },
      {
        "label": "复杂字符",
        "value": "完整支持 Emoji 代理对、肤色修饰符与 ZWJ 连字序列"
      }
    ]
  },
  "ja": {
    "summary": "文字列の書記素・コードポイント・UTF-8/UTF-16 バイト列を詳細に可視化し、ゼロ幅文字や BOM をワンクリックで除去できます。",
    "specs": [
      {
        "label": "計測項目",
        "value": "書記素数・コードポイント数・UTF-8 バイト数・UTF-16 単位数"
      },
      {
        "label": "不可視文字",
        "value": "ZWSP・BOM・NBSP などを強調表示し一括クリーンアップ"
      },
      {
        "label": "出力",
        "value": "文字別詳細テーブル・UTF-8 16進列・JS エスケープ文字列"
      },
      {
        "label": "絵文字対応",
        "value": "サロゲートペアや ZWJ 結合絵文字を正確に解析"
      }
    ]
  }
}

export default guide
