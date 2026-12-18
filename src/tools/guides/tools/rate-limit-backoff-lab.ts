import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive API rate-limiting and retry-storm workbench. Compare Token Bucket, Leaky Bucket / GCRA, Fixed Window, and Sliding Window Counter on identical traffic traces, visualize thundering-herd retries under 4 exponential backoff jitter strategies, parse IETF RateLimit headers, and export production Nginx, Redis Lua, and TypeScript snippets.',
    specs: [
      {
        label: '4-Algorithm Rate Limiter Simulator',
        value:
          'Simulate Token Bucket, Leaky Bucket / GCRA, Fixed Window, and Sliding Window Counter on Steady, Flash Sale, Boundary Double-Burst, and Thundering Herd traffic with stacked 200/429 timelines and quota curves',
      },
      {
        label: 'Side-by-Side Comparison & Boundary Safety Audit',
        value:
          'Evaluate Allowed count, HTTP 429 count, Rejection Rate %, Peak 1-Second Upstream Throughput, and rolling-window boundary-burst vulnerability across all four algorithms simultaneously',
      },
      {
        label: 'Exponential Backoff & Jitter Storm Lab',
        value:
          'Deterministic seeded PRNG scatter plot and collision density histogram comparing Pure Exponential, AWS Full Jitter, Equal Jitter, and Decorrelated Jitter across 5–50 concurrent clients',
      },
      {
        label: 'Production Snippets & IETF Header Explainer',
        value:
          'Auto-generate synced IETF RateLimit / Retry-After headers (with live parser), Nginx limit_req_zone configs, atomic Redis Lua token buckets, and TypeScript fetchWithRetry helpers',
      },
    ],
  },
  'zh-CN': {
    summary:
      '一站式 API 限流算法与指数退避抖动实验室。在同一流量波形下直观对比令牌桶、漏桶 / GCRA、固定窗口与滑动窗口计数器的放行与 429 限流表现；通过确定性随机种子可视化 5–50 并发客户端在 4 种退避抖动策略下的重试风暴；并同步生成 IETF HTTP 限流头（含实时解析）、Nginx 配置、Redis Lua 原子脚本与 TypeScript 重试封装。',
    specs: [
      {
        label: '四大经典限流算法交互仿真',
        value:
          '支持令牌桶、漏桶 / GCRA、固定窗口与滑动窗口计数器，内置平稳流量、秒杀突刺、窗口边界双倍突发攻击与定时任务惊群 4 种场景，SVG 堆叠柱状图实时展示 200/429 与剩余配额曲线',
      },
      {
        label: '同源流量四算法横向评测',
        value:
          '基于同一份请求序列并行计算通过数、429 拒绝数、拒绝率、峰值 1 秒上游吞吐与滚动窗口边界突发安全性结论，直观暴露固定窗口 2× 临界击穿缺陷',
      },
      {
        label: '指数退避与抖动惊群散点图',
        value:
          '基于可复现确定性伪随机种子，直观绘制 5–50 个并发客户端在无抖动、AWS Full Jitter、Equal Jitter 与 Decorrelated Jitter 下的重试时间散点与碰撞密度直方图',
      },
      {
        label: '生产级配置与 IETF 响应头解析器',
        value:
          '实时联动当前参数输出 IETF RateLimit-Policy / RateLimit / Retry-After 响应头（附带实时解析说明）、Nginx limit_req、Redis Lua 原子令牌桶及 TypeScript fetchWithRetry 代码',
      },
    ],
  },
  ja: {
    summary:
      'API レート制限と指数バックオフ・ジッターの動作をブラウザ上で検証できるインタラクティブ実験室。トークンバケット・リーキーバケット / GCRA・固定ウィンドウ・スライディングウィンドウを同一トラフィックで並列比較し、4種のジッター戦略によるリトライ集中（サンダリングハード）を可視化、IETF ヘッダー解析や Nginx・Redis Lua・TypeScript 実装も即座に生成します。',
    specs: [
      {
        label: '4大レート制限アルゴリズムの可視化シミュレーター',
        value:
          'Token Bucket・Leaky Bucket / GCRA・Fixed Window・Sliding Window Counter を定常／フラッシュバースト／境界2倍攻撃／Cron一斉集中波形で実行し、200/429 積み上げ棒と残クォータ曲線を描画',
      },
      {
        label: '同一トレース並列比較＆境界バースト安全性診断',
        value:
          '許可数・429 拒否数・拒否率・ピーク1秒アップストリーム処理量・境界ダブルバースト耐性を4方式同時に算出し、固定ウィンドウの 2× 突破リスクを明示',
      },
      {
        label: '指数バックオフ＆ジッター衝突密度ラボ',
        value:
          'シード固定 PRNG により 5〜50 同時クライアントのリトライ時刻散布図と衝突密度ヒストグラムを描画し、None / AWS Full / Equal / Decorrelated Jitter の負荷分散効果を比較',
      },
      {
        label: '本番設定ジェネレーター＆IETF ヘッダー解析',
        value:
          '現在の設定に同期した IETF RateLimit / Retry-After ヘッダー生成＆ライブパーサー、Nginx limit_req_zone、Redis Lua 原子トークンバケット、TypeScript fetchWithRetry を出力',
      },
    ],
  },
}

export default guide
