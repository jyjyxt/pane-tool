import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert running pace and race finish times bidirectionally across kilometers and miles, plan negative/even/positive split pace bands, estimate 5 training pace zones, and project cross-distance race times via Riegel’s formula.',
    specs: [
      {
        label: 'Bidirectional Pace & Time Engine',
        value: 'Switch freely between Target Finish Time → Pace and Target Pace → Finish Time with instant min/km, min/mi, km/h, and mph outputs',
      },
      {
        label: 'Negative / Even / Positive Split Strategy',
        value: 'Adjust second-half pacing bias (-6% to +6%) to build realistic per-km or per-mile cumulative split tables',
      },
      {
        label: '5 Scientific Training Pace Zones',
        value: 'Derives Recovery, Aerobic Base, Marathon, Lactate Threshold, and VO2max Interval pace ranges from your equivalent 10K speed',
      },
      {
        label: 'Riegel Predictor & Wristband Export',
        value: 'Projects finish times from 1500m to 50K Ultra using T2 = T1 × (D2/D1)^1.06 and exports split tables to CSV or Markdown',
      },
    ],
  },
  'zh-CN': {
    summary:
      '全能跑步配速与马拉松分段手环计算器：支持目标完赛时间与配速双向换算、负配速/匀速/正配速策略排表、5 级科学训练配速区间推导、Riegel 跨距离完赛预测及 CSV / Markdown 导出。',
    specs: [
      {
        label: '配速与完赛时间双向精准换算',
        value: '内置 1500m、5K、10K、半马、全马、50K 预设与自定义距离，同步换算 分/公里、分/英里、km/h 与 mph',
      },
      {
        label: '负配速 / 匀速 / 正配速分段策略',
        value: '自由调节前后半程配速梯度（-6% 至 +6%），生成每公里或每英里的分段配速、累计时间与相对匀速差值',
      },
      {
        label: '5 级科学训练配速区间',
        value: '基于当前能力自动推算轻松跑 (E)、有氧耐力、马拉松配速 (M)、乳酸阈值 (T) 与最大摄氧量间歇 (I) 区间',
      },
      {
        label: 'Riegel 成绩预测与手环表导出',
        value: '利用经典 Riegel 幂律公式预测各距离等效完赛成绩，并支持一键导出 CSV 或 Markdown 赛前配速手环表',
      },
    ],
  },
  ja: {
    summary:
      'マラソン・ランニングのペース換算、ネガティブ／イーブン／ポジティブ戦略ラップ表、5 段階トレーニングゾーン、リーゲル式距離別タイム予測をローカルで即座に算出するツール。',
    specs: [
      {
        label: 'タイム ↔ ペース双方向計算',
        value: '1500m〜50km ウルトラまで対応し、分/km・分/mi・時速 (km/h・mph) をリアルタイム表示',
      },
      {
        label: '前後半スプリット戦略スライダー',
        value: '-6%（ネガティブ）〜+6%（ポジティブ）のペース配分で 1km／1mi 毎の通過タイム表を自動生成',
      },
      {
        label: '5 段階トレーニングペースゾーン',
        value: '等価 10km 閾値から E・ジョグ・M・T（閾値）・I（インターバル）ペース範囲を自動算出',
      },
      {
        label: 'Riegel 予測＆CSV / Markdown 書出し',
        value: 'T2 = T1 × (D2/D1)^1.06 による全距離予測表に加え、レース用ペースバンドを CSV / Markdown で出力',
      },
    ],
  },
}

export default guide
