import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Analyze A/B experiment statistical significance (two-proportion Z-test, p-value, confidence interval, observed power, and sampling curves) and plan pre-test sample sizes & test durations by Minimum Detectable Effect (MDE).',
    specs: [
      {
        label: 'Two-Proportion Z-Test & Exact p-value',
        value: 'Computes conversion rates, relative/absolute lift, Z-score, one- or two-tailed p-value, confidence interval, and observed power',
      },
      {
        label: 'Visual Sampling Distribution Curves',
        value: 'Plots overlapping Control A and Variant B normal distributions in SVG so separation and uncertainty are immediately visible',
      },
      {
        label: 'Pre-Test Sample Size & Duration Planner',
        value: 'Calculates required visitors per variant and estimated experiment days from Baseline CR, Relative MDE, α, Power, and Daily Traffic',
      },
      {
        label: 'MDE Sensitivity Table & Markdown Export',
        value: 'Compare sample sizes across +5% to +25% MDE at a glance and copy a formatted Markdown experiment verdict report',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为产品、增长与数据团队打造的 A/B 实验统计显著性与样本量规划器：支持双比例 Z 检验、单/双尾 p-value、置信区间、观测统计功效、抽样分布对比曲线，以及实验前按 MDE 与日均流量推算所需样本与测试天数。',
    specs: [
      {
        label: '双比例 Z 检验与精确 p-value',
        value: '自动计算对照组与实验组转化率、相对/绝对提升、Z 值、单双尾 p 值、置信区间与观测功效',
      },
      {
        label: '正态抽样分布可视化对比图',
        value: '用 SVG 绘制 A/B 两组转化率分布曲线，直观判断两组重叠区间与胜出置信度',
      },
      {
        label: '实验前样本量与测试周期规划',
        value: '输入基准转化率、相对 MDE、α、目标功效与每日总流量，精确算出单组样本量与预计天数',
      },
      {
        label: 'MDE 敏感度速查与 Markdown 结论',
        value: '一表对比 +5%~+25% MDE 样本需求，支持一键复制规范的 Markdown 实验复盘报告',
      },
    ],
  },
  ja: {
    summary:
      'A/B テストの統計的有意差検定（2標本比率 Z 検定・p 値・信頼区間・観測検出力・正規分布グラフ）と、ベースライン CVR・MDE・日次トラフィックからの必要サンプルサイズ＆実施日数シミュレーションをローカルで完結できます。',
    specs: [
      {
        label: '2標本比率 Z 検定＆正確な p 値',
        value: 'CVR、相対/絶対リフト、Z スコア、両側/片側 p 値、信頼区間、観測検出力を即算出',
      },
      {
        label: '標本分布カーブの可視化',
        value: 'コントロール群 A とテスト群 B の正規分布曲線を SVG で重ねて直感的に比較',
      },
      {
        label: '実験前サンプルサイズ＆期間プランナー',
        value: 'ベースライン CVR・相対 MDE・有意水準 α・検出力・日次訪問数から必要サンプルと日数を試算',
      },
      {
        label: 'MDE 感度表＆Markdown レポート出力',
        value: '+5%〜+25% の MDE 別サンプル表をクリック切替でき、結果サマリーを Markdown コピー可能',
      },
    ],
  },
}

export default guide
