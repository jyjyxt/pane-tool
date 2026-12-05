import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Computes IPv4/CIDR network address, broadcast address, subnet mask, wildcard mask, usable host range, and binary octets.",
    specs: [
      {
        label: "Input",
        value: "IPv4 address + CIDR prefix (/0 to /32)",
      },
      {
        label: "Outputs",
        value: "Network, broadcast, first/last host & usable count",
      },
      {
        label: "Bit View",
        value: "Subnet mask, wildcard mask & 32-bit binary breakdown",
      },
      {
        label: "Runtime",
        value: "Exact local bitwise calculation",
      },
    ],
  },
  'zh-CN': {
    summary: "计算 IPv4/CIDR 的网络地址、广播地址、子网掩码、通配符掩码、可用主机范围及二进制拆解。",
    specs: [
      {
        label: "输入格式",
        value: "IPv4 地址 + CIDR 前缀长度（/0 至 /32）",
      },
      {
        label: "核心结果",
        value: "网络号、广播地址、首尾可用 IP 与主机容量",
      },
      {
        label: "位运算视图",
        value: "点分十进制掩码、反掩码与 32 位二进制分段",
      },
      {
        label: "运行方式",
        value: "本地精确位运算，离线可用",
      },
    ],
  },
  ja: {
    summary: "IPv4/CIDRからネットワークアドレス・ブロードキャスト・サブネットマスク・利用可能ホスト範囲・2進表記を算出します。",
    specs: [
      {
        label: "入力",
        value: "IPv4アドレス + CIDR プレフィックス（/0〜/32）",
      },
      {
        label: "算出項目",
        value: "ネットワーク、ブロードキャスト、ホスト範囲・台数",
      },
      {
        label: "ビット表示",
        value: "サブネットマスク、ワイルドカード、32bit 2進表記",
      },
      {
        label: "動作",
        value: "正確なローカルビット演算",
      },
    ],
  },
}

export default guide
