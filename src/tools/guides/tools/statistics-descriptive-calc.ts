import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Paste any numeric dataset to compute mean, median, mode, variance, standard deviation, quartiles (Q1/Q3/IQR), percentiles (P90/P95/P99), skewness, kurtosis, and Tukey outliers alongside an interactive histogram and box plot.',
    specs: [
      {
        label: 'Full Descriptive Metrics',
        value: 'Calculates N, Sum, Mean, Median, Mode(s), Min/Max, Range, Sample & Population Variance/StdDev, CV, Skewness, and Excess Kurtosis',
      },
      {
        label: 'Quartiles, Percentiles & Outliers',
        value: 'Computes Q1, Q3, IQR, P10/P90/P95/P99, and Tukey 1.5×IQR fences with explicit outlier tagging',
      },
      {
        label: 'Interactive Histogram & Box Plot',
        value: 'Auto-bins with Sturges rule or manual bin slider (1–24), overlays mean line, whiskers, and outlier markers, and exports PNG',
      },
      {
        label: 'Flexible Parsing & Markdown Export',
        value: 'Automatically extracts numbers from CSV, spreadsheet columns, or mixed text and generates copyable Markdown summary tables',
      },
    ],
  },
  'zh-CN': {
    summary:
      '粘贴任意逗号、空格、换行或表格列数字，一键算出均值、中位数、众数、样本/总体方差与标准差、四分位数（IQR）、P90/P95/P99 分位、偏度峰度与 Tukey 离群值，同步绘制直方图与箱线图并支持 PNG / Markdown 导出。',
    specs: [
      {
        label: '完整描述性统计指标',
        value: '一次性输出样本量、总和、均值、中位数、众数、极差、样本/总体方差与标准差、变异系数、偏度与超额峰度',
      },
      {
        label: '分位数与 Tukey 离群值检测',
        value: '精确计算 Q1/Q3、四分位距 IQR、P10/P90/P95/P99 及 1.5×IQR 异常值围栏并自动标出离群点',
      },
      {
        label: '频率直方图与箱线图联动',
        value: '支持 Sturges 自动分箱与手动滑块调节，叠加均值虚线、IQR 箱体与离群红点，一键导出高清 PNG',
      },
      {
        label: '宽松数据提取与报告复制',
        value: '兼容 CSV、Excel 粘贴列与混排文本自动提取数值，自动生成可直接粘贴至文档的 Markdown 统计表',
      },
    ],
  },
  ja: {
    summary:
      '数値データを貼り付けるだけで平均・中央値・最頻値・分散・標準偏差・四分位数（IQR）・P90/P95/P99・歪度・尖度・外れ値を一括計算し、ヒストグラムと箱ひげ図を描画・PNG 保存できます。',
    specs: [
      {
        label: '網羅的な記述統計指標',
        value: 'サンプル数・合計・平均・中央値・最頻値・範囲・標本/母分散・標準偏差・変動係数・歪度・尖度を算出',
      },
      {
        label: 'パーセンタイル＆Tukey 外れ値検出',
        value: 'Q1/Q3・IQR・P10/P90/P95/P99 と 1.5×IQR フェンスを計算し外れ値を自動抽出',
      },
      {
        label: 'ヒストグラム＆箱ひげ図描画',
        value: 'Sturges 自動階級数と手動調整スライダーに対応し、平均線・外れ値ドット付きチャートを PNG 出力',
      },
      {
        label: '柔軟な数値抽出＆Markdown 出力',
        value: 'CSV や表計算の列ペーストから自動抽出し、そのまま資料に貼れる Markdown サマリー表を生成',
      },
    ],
  },
}

export default guide
