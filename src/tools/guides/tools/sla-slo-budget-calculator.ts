import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert SLA availability targets into exact daily, weekly, monthly, quarterly, and annual downtime budgets, model serial and active-active redundant composite architectures, track SLO error budget burn, and generate Google SRE multi-window Prometheus burn-rate alert YAML.',
    specs: [
      {
        label: 'Bi-Directional SLA ↔ Downtime Converter',
        value: 'Instantly computes exact downtime allowances across 24h, 7d, 30d, 90d, and 365d windows—or reverse-calculates required SLA from max monthly minutes',
      },
      {
        label: 'Composite Serial & Redundant SLA Modeler',
        value: 'Combine serial dependencies and multi-replica parallel nodes (1 − (1 − A)^N) to compute true end-to-end availability and pinpoint the #1 bottleneck',
      },
      {
        label: 'SLO Error Budget & Burn Tracker',
        value: 'Track consumed and remaining error budget by downtime minutes or failed 5xx requests across 7d, 28d, 30d, or 90d rolling windows',
      },
      {
        label: 'Google SRE Prometheus Burn-Rate YAML',
        value: 'Automatically generates copy-ready 14.4x fast-burn (1h/5m), 6x medium-burn (6h/30m), and 1x slow-burn (3d/6h) alerting rules',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向 SRE、后端架构师与 SaaS 团队的纯本地 SLA 可用性、复合架构建模与 SLO 错误预算实验室。支持多窗口停机时长双向换算、串联/多活冗余瓶颈定位、错误预算消耗追踪以及 Google SRE 多窗口燃烧率 Prometheus 告警 YAML 生成。',
    specs: [
      {
        label: 'SLA 可用性与停机时长双向精算',
        value: '输入任意“几个 9”可用性即刻换算日/周/月/季/年允许停机时长，也支持直接输入月最大停机分钟数反向推导所需 SLA',
      },
      {
        label: '分布式串联 × 多活并联复合 SLA 建模',
        value: '自由编排 CDN、网关、多活集群与数据库依赖，自动按串联乘法与并联冗余公式计算端到端可用性并标注首要瓶颈',
      },
      {
        label: 'SLO 错误预算双口径消耗追踪',
        value: '支持按停机分钟数或总请求/5xx 失败数两种口径实时核算 7/28/30/90 天周期的剩余错误预算与健康水位',
      },
      {
        label: 'Google SRE 多窗口燃烧率 Prometheus YAML',
        value: '按当前 SLO 目标自动生成 14.4x 急燃（1h/5m）、6x 中燃（6h/30m）与 1x 慢燃工单三档标准 Prometheus 告警规则',
      },
    ],
  },
  ja: {
    summary:
      'SLA 稼働率と日・週・月・四半期・年次の許容ダウンタイムを双方向換算。直列依存・冗長並列の複合システム SLA 試算、SLO エラーバジェット消費トラッカー、Google SRE 準拠の Prometheus マルチウィンドウ・バーンレート警告 YAML 生成までローカルで完結します。',
    specs: [
      {
        label: 'SLA 稼働率 ↔ 許容ダウンタイム双方向換算',
        value: '99%〜99.999% や任意数値の許容停止時間を 5 つの期間で同時算出し、月間許容分数からの SLA 逆算にも対応',
      },
      {
        label: '直列＆冗長並列の複合システム SLA モデル',
        value: '複数コンポーネントの直列積と並列冗長 (1−(1−A)^N) を組み合わせて全体稼働率と最大ボトルネックを特定',
      },
      {
        label: 'SLO エラーバジェット消費トラッカー',
        value: 'ダウンタイム分数ベース・失敗リクエスト数ベースの両方で 7/28/30/90 日ウィンドウの残バジェットと健全性を可視化',
      },
      {
        label: 'Google SRE 準拠 Prometheus 警告 YAML 生成',
        value: '14.4x 急速消費・6x 中速消費・1x 緩速チケット化のマルチウィンドウ・バーンレート設定を即コピー可能',
      },
    ],
  },
}

export default guide
