import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Computes IPv4/CIDR network address, broadcast address, subnet mask, wildcard mask, usable host range, and binary octets.",
    "specs": [
      {
        "label": "Input",
        "value": "IPv4 address + CIDR prefix (/0 to /32)"
      },
      {
        "label": "Outputs",
        "value": "Network, broadcast, first/last host & usable count"
      },
      {
        "label": "Bit View",
        "value": "Subnet mask, wildcard mask & 32-bit binary breakdown"
      },
      {
        "label": "Runtime",
        "value": "Exact local bitwise calculation"
      }
    ],
    "steps": [
      "Enter an IPv4 address with CIDR prefix (e.g. 192.168.1.10/24) or adjust the prefix slider.",
      "Read the computed network ID, broadcast address, subnet mask, wildcard mask, and usable host range.",
      "Copy the subnet summary for firewall rules, VPC configs, or router setups."
    ],
    "faq": [
      {
        "question": "Why does a /24 subnet have 254 usable hosts instead of 256?",
        "answer": "Every standard IPv4 subnet reserves the first address as the Network ID (.0) and the last address as the Broadcast address (.255). The exceptions are /31 point-to-point links (RFC 3021, 2 hosts) and /32 single-host routes (1 host)."
      },
      {
        "question": "What is the difference between /32 and /0 in firewall or security group rules?",
        "answer": "/32 matches one exact IPv4 address (e.g. your office static IP), whereas 0.0.0.0/0 matches every IPv4 address on the internet."
      }
    ]
  },
  "zh-CN": {
    "summary": "计算 IPv4/CIDR 的网络地址、广播地址、子网掩码、通配符掩码、可用主机范围及二进制拆解。",
    "specs": [
      {
        "label": "输入格式",
        "value": "IPv4 地址 + CIDR 前缀长度（/0 至 /32）"
      },
      {
        "label": "核心结果",
        "value": "网络号、广播地址、首尾可用 IP 与主机容量"
      },
      {
        "label": "位运算视图",
        "value": "点分十进制掩码、反掩码与 32 位二进制分段"
      },
      {
        "label": "运行方式",
        "value": "本地精确位运算，离线可用"
      }
    ],
    "steps": [
      "输入 IPv4 地址与 CIDR 前缀（如 192.168.1.10/24），或拖动掩码滑块调整前缀长度。",
      "即时查看网络地址、广播地址、子网掩码、通配符掩码与可用主机范围。",
      "一键复制结果用于云安全组、VPC 划分或路由器配置。"
    ],
    "faq": [
      {
        "question": "为什么 /24 子网一共 256 个 IP，可用主机却只有 254 个？",
        "answer": "标准 IPv4 子网中第一个地址固定为网络号（.0），最后一个为广播地址（.255），均不可分配给普通主机；仅 /31 点对点链路（RFC 3021，2 个）和 /32 单主机路由（1 个）除外。"
      },
      {
        "question": "防火墙规则里的 /32 和 0.0.0.0/0 有什么区别？",
        "answer": "/32 仅精确放行单个 IPv4 主机（如公司固定出口 IP），而 0.0.0.0/0 代表匹配公网所有 IPv4 地址，生产环境应谨慎使用。"
      }
    ]
  },
  "ja": {
    "summary": "IPv4/CIDRからネットワークアドレス・ブロードキャスト・サブネットマスク・利用可能ホスト範囲・2進表記を算出します。",
    "specs": [
      {
        "label": "入力",
        "value": "IPv4アドレス + CIDR プレフィックス（/0〜/32）"
      },
      {
        "label": "算出項目",
        "value": "ネットワーク、ブロードキャスト、ホスト範囲・台数"
      },
      {
        "label": "ビット表示",
        "value": "サブネットマスク、ワイルドカード、32bit 2進表記"
      },
      {
        "label": "動作",
        "value": "正確なローカルビット演算"
      }
    ],
    "steps": [
      "IPv4 アドレスと CIDR プレフィックス（例: 192.168.1.10/24）を入力します。",
      "ネットワークアドレス・ブロードキャスト・サブネットマスク・利用可能ホスト範囲を確認します。",
      "VPC 設計やファイアウォール設定用に結果をコピーします。"
    ],
    "faq": [
      {
        "question": "/24 サブネットは 256 個の IP があるのに利用可能ホストが 254 個なのはなぜですか？",
        "answer": "先頭アドレス（.0）がネットワークアドレス、末尾（.255）がブロードキャスト用に予約されるためです。例外は /31（RFC 3021 の 2 ホスト）と /32（単一ホスト）です。"
      },
      {
        "question": "セキュリティグループの /32 と 0.0.0.0/0 の違いは何ですか？",
        "answer": "/32 は特定の 1 台の IPv4 アドレスのみを許可し、0.0.0.0/0 は全 IPv4 アドレスを許可します。"
      }
    ]
  }
}

export default guide
