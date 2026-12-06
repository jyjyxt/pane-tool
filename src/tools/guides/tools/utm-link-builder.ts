import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Generates consistent Google Analytics / Plausible UTM campaign links with lowercase normalization, channel presets, and reverse URL parsing.",
    "specs": [
      {
        "label": "Parameters",
        "value": "utm_source, utm_medium, utm_campaign, utm_term & utm_content"
      },
      {
        "label": "Hygiene",
        "value": "Optional auto-lowercase & space-to-underscore normalization"
      },
      {
        "label": "Reverse Parse",
        "value": "Paste any tracked link to extract and edit existing UTM tags"
      },
      {
        "label": "Presets",
        "value": "One-click templates for Google Ads, Email, X, WeChat & social"
      }
    ]
  },
  "zh-CN": {
    "summary": "帮助运营与增长团队快速生成统一规范的 UTM 推广链接，自动小写与空格规范化以防数据报表分裂，并支持反向解析。",
    "specs": [
      {
        "label": "完整参数",
        "value": "支持 source、medium、campaign、term、content 全 5 项"
      },
      {
        "label": "命名规范",
        "value": "一键自动转小写与空格转下划线，避免 GA 数据拆分"
      },
      {
        "label": "反向解析",
        "value": "粘贴现成推广链接即可自动拆解并回填表单修改"
      },
      {
        "label": "渠道预设",
        "value": "内置 Google Ads、微信、小红书、X、邮件订阅快捷模板"
      }
    ]
  },
  "ja": {
    "summary": "小文字統一やアンダースコア置換で表記ゆれを防ぎながら UTM 計測 URL を作成・逆解析できるマーケティング向けツールです。",
    "specs": [
      {
        "label": "対応項目",
        "value": "utm_source / medium / campaign / term / content"
      },
      {
        "label": "正規化",
        "value": "自動小文字化・スペース置換で計測分断を防止"
      },
      {
        "label": "逆解析",
        "value": "既存の計測 URL を貼り付けて各パラメータを読み込み編集"
      },
      {
        "label": "プリセット",
        "value": "Google 広告・メルマガ・SNS 向けテンプレート内蔵"
      }
    ]
  }
}

export default guide
