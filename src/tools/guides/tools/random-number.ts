import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Cryptographically uniform random number generator supporting integers and decimals, uniform or Gaussian normal distributions, unique no-repeat sampling, live histograms, and CSV export.',
    specs: [
      { label: 'Distributions', value: 'Uniform flat range or Normal (Gaussian μ, σ) via Box-Muller transform' },
      { label: 'No-Repeat Mode', value: 'Floyd sampling generates unique integers cleanly even on huge ranges' },
      { label: 'Batch Scale', value: 'Generate 1 to 5,000 numbers with sorting, custom separators & CSV export' },
      { label: 'Diagnostics', value: 'Automatic mean/min/max tiles and 10-bucket distribution histogram' },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Crypto 真随机的随机数生成器，支持整数与小数、均匀分布与正态（高斯）分布、不重复抽样、排序、批量复制、分布直方图与 CSV 导出。',
    specs: [
      { label: '概率分布', value: '支持均匀分布区间与基于 Box-Muller 的正态分布（自定义均值与标准差）' },
      { label: '不重复采样', value: '采用 Floyd 算法高效生成大区间不重复整数，杜绝卡顿与偏差' },
      { label: '批量输出', value: '单次最多生成 5,000 个数值，支持排序、分隔符选择与 CSV 下载' },
      { label: '分布洞察', value: '自动计算均值/最值并渲染 10 桶频率直方图' },
    ],
  },
  ja: {
    summary:
      '一様分布・正規（ガウス）分布の両方に対応した CSPRNG 乱数ジェネレーター。整数／小数、重複なし抽出、ソート、ヒストグラム表示、CSV 出力を備えます。',
    specs: [
      { label: '確率分布', value: '一様分布または Box-Muller 法による正規分布（平均 μ・標準偏差 σ）' },
      { label: '重複禁止', value: 'Floyd アルゴリズムにより広い範囲でも高速にユニーク整数を抽出' },
      { label: '大量生成', value: '最大 5,000 件を一括生成し、区切り文字指定コピー・CSV 出力に対応' },
      { label: '統計可視化', value: '平均・最小・最大値と 10 階級ヒストグラムを自動描画' },
    ],
  },
}

export default guide
