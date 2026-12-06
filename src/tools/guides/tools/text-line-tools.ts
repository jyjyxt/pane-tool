import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "All-in-one line processing pipeline to clean, deduplicate, sort, filter, number, and wrap multi-line lists or logs in real time.",
    "specs": [
      {
        "label": "Cleanup",
        "value": "Deduplicate, trim whitespace, drop empty lines & case-insensitive mode"
      },
      {
        "label": "Sorting",
        "value": "A→Z, Z→A, natural numeric, line length & reverse order"
      },
      {
        "label": "Transform",
        "value": "Keyword keep/exclude filter, line numbers, prefix/suffix & custom joiner"
      },
      {
        "label": "Metrics",
        "value": "Live input, output & removed line counts"
      }
    ]
  },
  "zh-CN": {
    "summary": "多步骤实时流水线处理多行清单与日志，集去重、排序、过滤、编号与批量加引号/逗号拼接于一体。",
    "specs": [
      {
        "label": "清洗选项",
        "value": "去除重复行、删除空白行、首尾去空格及忽略大小写"
      },
      {
        "label": "排序算法",
        "value": "字典升/降序、自然数值排序、按长度排序与行序倒置"
      },
      {
        "label": "批处理",
        "value": "保留/剔除含关键词行、添加行号、统一前后缀与换行/逗号连接"
      },
      {
        "label": "统计对比",
        "value": "实时展示原始行数、输出行数与剔除数量"
      }
    ]
  },
  "ja": {
    "summary": "リストやログの行単位クリーニング・重複除去・並び替え・フィルタリング・一括装飾をリアルタイム実行します。",
    "specs": [
      {
        "label": "クリーニング",
        "value": "重複行削除、空行除去、前後空白トリム、大小文字無視"
      },
      {
        "label": "ソート",
        "value": "昇順・降順・自然数値順・文字数順・逆順"
      },
      {
        "label": "加工",
        "value": "キーワード抽出/除外、行番号付与、接頭辞・接尾辞、区切り結合"
      },
      {
        "label": "統計",
        "value": "入力行数・出力行数・削除件数をリアルタイム表示"
      }
    ]
  }
}

export default guide
