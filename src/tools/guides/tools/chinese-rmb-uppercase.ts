import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Strictly follows Chinese accounting and bank check writing rules for amounts up to 999 trillion with exact jiao (角) and fen (分) handling.",
    "specs": [
      {
        "label": "Range",
        "value": "Up to 999 trillion (兆) with 2 decimal places (角 / 分)"
      },
      {
        "label": "Compliance",
        "value": "Proper zero-bridging (零), 整 suffix & optional 人民币 prefix"
      },
      {
        "label": "Reference",
        "value": "Built-in 0–9 Chinese financial numeral lookup chart"
      },
      {
        "label": "Precision",
        "value": "Exact BigInt + integer-cent arithmetic with zero float rounding errors"
      }
    ]
  },
  "zh-CN": {
    "summary": "采用 BigInt 与整数分位运算杜绝浮点精度误差，严格遵循《正确填写票据和结算凭证的基本规定》处理零位、万亿段与角分整字。",
    "specs": [
      {
        "label": "金额范围",
        "value": "支持最高 999 兆元并精确到角、分两位小数"
      },
      {
        "label": "规范校验",
        "value": "正确处理中间连续零、整字结尾及可选“人民币”前缀"
      },
      {
        "label": "精度保障",
        "value": "纯整数与 BigInt 运算，无 JavaScript 浮点精度丢失"
      },
      {
        "label": "辅助对照",
        "value": "附带 0–9 标准财务大写汉字速查卡片与千分位格式化"
      }
    ]
  },
  "ja": {
    "summary": "浮動小数点誤差のない BigInt 演算で、中国の財務・小切手規定に準拠した正式な大字金額表記へ変換します。",
    "specs": [
      {
        "label": "対応範囲",
        "value": "最大999兆元・小数第2位（角・分）まで正確対応"
      },
      {
        "label": "表記規定",
        "value": "連続ゼロの省略、「整」の付与、「人民币」接頭辞切替"
      },
      {
        "label": "精度",
        "value": "BigInt 整数演算により丸め誤差ゼロ"
      },
      {
        "label": "早見表",
        "value": "0〜9 の大字対照表を併記"
      }
    ]
  }
}

export default guide
