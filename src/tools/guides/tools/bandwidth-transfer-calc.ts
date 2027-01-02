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
    steps: [
      'Enter your file or backup size (MB, GB, TB, or binary MiB/GiB/TiB) and your link speed (Mbps, Gbps, or MB/s).',
      'Adjust TCP/TLS/Wi-Fi protocol overhead (default 10%) to calculate realistic transfer time across 4G, fiber, 1GbE, and 10GbE links.',
      'Switch tabs to convert bit/byte speed units or estimate monthly CDN egress traffic and peak bandwidth.',
    ],
    faq: [
      {
        question: 'Why does a 100 Mbps connection download at roughly 11 MB/s instead of 100 MB/s?',
        answer:
          'Network speeds are measured in megabits per second (Mbps), while file sizes use megabytes (MB, 1 byte = 8 bits). Dividing 100 Mbps by 8 gives 12.5 MB/s theoretical max, and after ~10% TCP/TLS overhead real throughput is around 11.25 MB/s.',
      },
      {
        question: 'How do I estimate cloud backup upload time accurately?',
        answer:
          'Enter your total backup size in GB or TB, set your ISP upload speed (often much lower than download speed), and keep 10–15% protocol overhead enabled for a realistic transfer window.',
      },
      {
        question: 'Can this calculator estimate monthly CDN egress bandwidth from daily traffic?',
        answer:
          'Yes. Enter average payload size per request, daily visits, and peak traffic multiplier to compute monthly/annual TB transfer plus average and peak Mbps bandwidth.',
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
    steps: [
      '输入文件或备份体积（支持 GB/TB 与 GiB/TiB）以及网络带宽速率（Mbps/Gbps/MB/s）。',
      '按需微调 TCP/TLS/Wi-Fi 协议损耗比例（默认 10%），即时查看多档位宽带的真实传输耗时对比。',
      '切换标签即可完成比特/字节速率换算，或按日均 PV 估算月度 CDN 流量与峰值带宽。',
    ],
    faq: [
      {
        question: '为什么 100 Mbps 宽带实际下载速度只有约 11 MB/s？',
        answer:
          '运营商宽带单位是兆比特每秒（Mbps），文件大小单位是兆字节（MB，1 字节 = 8 比特）。100 ÷ 8 = 12.5 MB/s 为理论上限，扣除约 10% 的 TCP/TLS 协议开销后实测约 11.25 MB/s。',
      },
      {
        question: '如何更准确估算云备份或大文件迁移耗时？',
        answer:
          '填入备份总容量（GB/TB），并将速率设为实际的上行带宽，保留 10%–15% 的协议损耗即可得到接近真实的完成时间。',
      },
      {
        question: '能否顺便估算网站月度 CDN 流量与高峰带宽？',
        answer:
          '可以。切换到 CDN 流量估算标签，输入单次平均请求体积、日均访问量与高峰倍数，即可算出月/年总流量（TB）及平均/峰值 Mbps。',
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
    steps: [
      'ファイルまたはバックアップ容量（MB/GB/TB・MiB/GiB/TiB）と回線速度を入力します。',
      'TCP/TLS オーバーヘッド（初期値 10%）を調整し、4G・光回線・1GbE・10GbE の実効所要時間を比較します。',
      'タブ切替で Mbps⇔MB/s の単位変換や月間 CDN 転送量・ピーク帯域も試算できます。',
    ],
    faq: [
      {
        question: '100 Mbps 回線なのにダウンロードが約 11 MB/s になるのはなぜですか？',
        answer:
          '回線速度はビット単位（Mbps）、ファイル容量はバイト単位（MB、1 バイト = 8 ビット）のためです。100 ÷ 8 = 12.5 MB/s から約 10% のプロトコル損失を差し引くと約 11.25 MB/s になります。',
      },
      {
        question: 'クラウドバックアップの所要時間や月間 CDN 転送量も計算できますか？',
        answer:
          'はい。上り回線速度とプロトコル損失を指定してバックアップ時間を見積もれるほか、日次 PV から月間 TB 転送量とピーク帯域も算出できます。',
      },
    ],
  },
}

export default guide
