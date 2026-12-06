import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Reconciles two line-separated lists (emails, IDs, SKUs, domains) into exact mathematical sets with case-insensitive matching and sorting options.",
    "specs": [
      {
        "label": "Set Views",
        "value": "Intersection (A∩B), Only A (A\\B), Only B (B\\A), Union (A∪B) & Symmetric Diff"
      },
      {
        "label": "Options",
        "value": "Case-insensitive matching, whitespace trim & natural sorting"
      },
      {
        "label": "Use Cases",
        "value": "Comparing subscriber lists, database IDs, inventory SKUs & allowlists"
      },
      {
        "label": "Privacy",
        "value": "100% browser-local — safe for customer emails and internal IDs"
      }
    ]
  },
  "zh-CN": {
    "summary": "将两份邮箱、订单号、用户名或 SKU 清单快速执行集合运算，精准定位共有项、新增项与遗漏项。",
    "specs": [
      {
        "label": "五种集合视图",
        "value": "交集 (A∩B)、仅 A 独有、仅 B 独有、并集去重 (A∪B)、对称差 (A△B)"
      },
      {
        "label": "匹配控制",
        "value": "支持忽略大小写、自动去空格与自然顺序排序"
      },
      {
        "label": "高频场景",
        "value": "活动报名核对、订单对账、白名单排查与关键词去重合并"
      },
      {
        "label": "隐私安全",
        "value": "100% 纯本地运算，客户名单与内部 ID 绝不上传"
      }
    ]
  },
  "ja": {
    "summary": "メールアドレス・ID・SKU などの2つのリストをローカルで突合し、一致項目や差分をワンクリックで抽出します。",
    "specs": [
      {
        "label": "演算種類",
        "value": "積集合 (A∩B)、Aのみ、Bのみ、和集合 (A∪B)、対称差 (A△B)"
      },
      {
        "label": "オプション",
        "value": "大小文字無視、前後トリム、自然順ソート"
      },
      {
        "label": "用途",
        "value": "顧客リスト突合、ID 差分確認、キーワード統合"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理で名簿データも安全"
      }
    ]
  }
}

export default guide
