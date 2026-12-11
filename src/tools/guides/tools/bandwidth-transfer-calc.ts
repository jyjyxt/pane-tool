import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Calculate real-world file download and cloud backup transfer times with protocol overhead modeling, convert instantly between Mbps/Gbps/MB/s/MiB/s speed units, and estimate monthly CDN/hosting traffic and peak bandwidth requirements.',
    specs: [
      {
        label: 'Realistic File Transfer Timing',
        value: 'Computes exact duration from SI/IEC file sizes and connection speeds with adjustable TCP/TLS protocol overhead (0–40%)',
      },
      {
        label: 'Multi-Connection Benchmark Table',
        value: 'Compare how long the same file takes across 4G, 100M/300M fiber, 5G, 1GbE, 2.5GbE NAS, and 10GbE links at a glance',
      },
      {
        label: 'Bit / Byte Throughput Converter',
        value: 'Instantly convert between Kbps, Mbps, Gbps, KB/s, MB/s, GB/s, and binary MiB/s with one-click copy tiles',
      },
      {
        label: 'Monthly CDN & Egress Estimator',
        value: 'Estimate monthly/annual TB transfer, average & peak Mbps bandwidth, and reference egress costs from daily pageviews',
      },
    ],
  },
  'zh-CN': {
    summary:
      '集文件下载/备份传输耗时计算、Mbps/Gbps/MB/s 速率单位互转及月度 CDN 流量带宽估算于一体的离线网络计算器。支持设置 TCP/Wi-Fi 协议损耗比例，直观对比从 4G 到万兆光纤的传输耗时差异。',
    specs: [
      {
        label: '真实传输耗时与协议损耗模拟',
        value: '支持 MB/GB/TB 与 MiB/GiB/TiB 体积单位，结合可调协议开销（默认 10%）精准推算实际下载与迁移时间',
      },
      {
        label: '多档位宽带耗时同屏对比',
        value: '自动列出同一文件在 10M/50M/100M/300M/500M/1G/2.5G/10G 网络下的有效速率与预计耗时',
      },
      {
        label: '比特与字节速率全单位互转',
        value: '消除 Mbps 与 MB/s 换算混淆，实时同步输出 Kbps/Mbps/Gbps 与 KB/s、MB/s、GB/s、MiB/s',
      },
      {
        label: '月度 CDN 流量与峰值带宽估算',
        value: '按单次页面体积、日均访问量与高峰冗余系数，测算月/年总流量（GB/TB）、平均/峰值带宽及参考费用',
      },
    ],
  },
  ja: {
    summary:
      'プロトコル損失を考慮したファイル転送・ダウンロード所要時間の算出、Mbps / Gbps / MB/s / MiB/s の即時単位変換、日次アクセス数からの月間 CDN トラフィック＆ピーク帯域見積もりをブラウザ内で完結できます。',
    specs: [
      {
        label: 'オーバーヘッド考慮の転送時間計算',
        value: 'SI/IEC 容量単位と回線速度から、TCP/TLS 損失（0〜40%）を反映した実効転送時間を正確に算出',
      },
      {
        label: '主要回線の所要時間一覧比較',
        value: '4G LTE・光回線・1GbE・2.5GbE・10GbE での転送時間を同一画面で比較表示',
      },
      {
        label: 'ビット / バイト速度単位の一括変換',
        value: 'Kbps / Mbps / Gbps と KB/s / MB/s / GB/s / MiB/s をリアルタイム相互変換してワンクリックコピー',
      },
      {
        label: '月間 CDN 転送量＆帯域見積もり',
        value: '1リクエスト容量・日次 PV・ピーク倍率から月間/年間転送量・平均/ピーク帯域・参考転送料を試算',
      },
    ],
  },
}

export default guide
