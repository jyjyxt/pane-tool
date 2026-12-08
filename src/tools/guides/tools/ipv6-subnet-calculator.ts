import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      '128-bit BigInt IPv6 CIDR subnet calculator, RFC 5952 compressor/expander, reverse DNS (ip6.arpa) builder, and RFC 4193 private ULA (/48) generator. Inspect network ranges, total /64 subnets, address scopes, and preview child subnet splits locally in your browser.',
    specs: [
      {
        label: 'Exact 128-Bit BigInt Math',
        value: 'Zero precision loss across all /0–/128 prefixes, including RFC 5952 canonical compression and full 32-hex expansion',
      },
      {
        label: 'Scope & Reverse DNS',
        value: 'Classifies Global Unicast, ULA, Link-Local, Loopback, Multicast, and IPv4-Mapped addresses and builds ip6.arpa PTR names',
      },
      {
        label: 'Subnet Splitter Preview',
        value: 'Split any parent block (e.g. /48 → /56 or /64) and copy the first child CIDR blocks immediately',
      },
      {
        label: 'RFC 4193 Random ULA Generator',
        value: 'Generates cryptographically random fd00::/8 /48 private IPv6 prefixes, first /64 LAN subnet, and sample gateway',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 128 位 BigInt 精确运算的 IPv6 CIDR 子网划分器、RFC 5952 缩写/全展开工具与 RFC 4193 私有 ULA (/48) 生成器。支持网段起止地址、可含 /64 子网数、ip6.arpa 反向解析域名、子网切分预览与随机内网 ULA 前缀生成。',
    specs: [
      {
        label: '128 位 BigInt 无损计算',
        value: '覆盖 /0–/128 全前缀，精确输出 RFC 5952 标准缩写、完整 32 位十六进制展开与网段掩码',
      },
      {
        label: '地址类型与 ip6.arpa 生成',
        value: '自动识别全球单播、ULA 内网、链路本地 (fe80::)、组播与 IPv4 映射地址，并生成反向 DNS PTR 域名',
      },
      {
        label: '子网切分直观预览',
        value: '选择目标子网前缀（如 /48 切分为 /56 或 /64），自动列出首批子网段供一键复制',
      },
      {
        label: 'RFC 4193 随机 ULA 前缀',
        value: '通过 Web Crypto 生成高随机 fd00::/8 内网 /48 站点前缀、首个 /64 子网与网关示例',
      },
    ],
  },
  ja: {
    summary:
      '128ビット BigInt による厳密な IPv6 CIDR サブネット計算・RFC 5952 正規化展開・ip6.arpa 逆引き生成・RFC 4193 ULA (/48) 生成ツール。ネットワーク範囲・/64 サブネット数・アドレス種別・子サブネット分割プレビューをローカル計算します。',
    specs: [
      {
        label: '128ビット厳密演算',
        value: '/0〜/128 の全プレフィックスで RFC 5952 省略表記・完全展開・開始/終了アドレスを正確に算出',
      },
      {
        label: 'スコープ判定＆ip6.arpa',
        value: 'グローバルユニキャスト・ULA・リンクローカル・マルチキャスト等を自動分類し逆引きドメインを生成',
      },
      {
        label: 'サブネット分割プレビュー',
        value: '親プレフィックス（例: /48 → /56 や /64）から分割された子サブネット一覧を即座に表示',
      },
      {
        label: 'RFC 4193 ULA 生成',
        value: 'Web Crypto 乱数でプライベート IPv6 向けのランダムな fd00::/8 /48 プレフィックスを生成',
      },
    ],
  },
}

export default guide
