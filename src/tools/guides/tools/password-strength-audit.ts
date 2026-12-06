import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Evaluates password resilience completely offline by computing effective entropy, checking weak patterns, and estimating crack times across four attacker tiers.",
    "specs": [
      {
        "label": "Metrics",
        "value": "Effective entropy (bits), charset pool size & character diversity"
      },
      {
        "label": "Pattern Checks",
        "value": "Common leaked passwords, keyboard walks, repeats & calendar years"
      },
      {
        "label": "Crack Scenarios",
        "value": "Online throttled, bcrypt slow hash, single GPU & GPU cluster"
      },
      {
        "label": "Privacy",
        "value": "Zero network requests — safe for real password auditing"
      }
    ]
  },
  "zh-CN": {
    "summary": "100% 离线检测密码安全性，计算有效熵比特数、识别弱口令与键盘规律，并给出四档攻击算力下的破解耗时参考。",
    "specs": [
      {
        "label": "量化指标",
        "value": "有效信息熵（bits）、字符集规模与字符去重多样性"
      },
      {
        "label": "风险排查",
        "value": "高频泄露弱口令、键盘顺位（qwerty/1234）、重复字符与年份"
      },
      {
        "label": "破解估算",
        "value": "在线限速、慢哈希 bcrypt、单卡 GPU 与大型集群四档对比"
      },
      {
        "label": "隐私安全",
        "value": "零联网零记录，放心检测常用密码规则"
      }
    ]
  },
  "ja": {
    "summary": "パスワードの実効エントロピーと脆弱パターンをオフラインで解析し、複数の攻撃シナリオにおける推定解読時間を算出します。",
    "specs": [
      {
        "label": "指標",
        "value": "実効エントロピー（bit）、文字種プール、多様性評価"
      },
      {
        "label": "パターン検出",
        "value": "漏洩定番語・キーボード配列・連続文字・西暦年"
      },
      {
        "label": "解読予測",
        "value": "オンライン制限・bcrypt・単体GPU・GPUクラスタの4段階"
      },
      {
        "label": "プライバシー",
        "value": "完全オフライン解析・サーバー送信一切なし"
      }
    ]
  }
}

export default guide
