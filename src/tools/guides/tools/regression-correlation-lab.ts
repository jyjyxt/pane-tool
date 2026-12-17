import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Fit Linear, Quadratic, Cubic, Exponential, Logarithmic, and Power regression models simultaneously to pasted CSV/TSV (x, y) datasets inside your browser. Inspect Pearson r, Spearman ρ, R², RMSE, outliers, interactive scatter plots with ±1.96 RMSE bands, and export clean SVG/PNG charts.',
    specs: [
      {
        label: '6 Regression Models Ranked Automatically',
        value: 'Evaluates Linear, 2nd/3rd-degree Polynomial, Exponential, Logarithmic, and Power Law models side-by-side by Adjusted R² and RMSE',
      },
      {
        label: 'Pearson r, Spearman ρ & p-Value Inference',
        value: 'Computes linear and rank correlations, goodness-of-fit metrics, MAE, and two-tailed significance p-values locally with zero server calls',
      },
      {
        label: 'Interactive SVG Scatter Plot & Chart Export',
        value: 'Toggle ±1.96 RMSE bands and residual drop lines, inspect point errors on hover, and download crisp SVG or high-res PNG visuals',
      },
      {
        label: 'Live Predictor & Residual Outlier Table',
        value: 'Forecast Ŷ with approximate 95% intervals for any new X input and spot anomalous observations exceeding ±2×RMSE automatically',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地浏览器回归分析、相关性检验与散点拟合实验室。粘贴 CSV/TSV 或两列 (x, y) 数值即可同时拟合线性、二次/三次多项式、指数、对数与幂函数 6 种曲线，自动按调整 R² 排名，生成可导出 SVG/PNG 的交互式散点图与实时预测计算器。',
    specs: [
      {
        label: '6 种回归曲线同屏拟合与最优推荐',
        value: '一次算出线性、二次/三次多项式、指数、对数与幂函数公式、R²、调整 R²、RMSE 与 MAE，并自动标记最佳拟合模型',
      },
      {
        label: '皮尔逊 r、斯皮尔曼 ρ 与 p 值检验',
        value: '同时给出线性相关系数、等级相关系数及双尾显著性 p 值，辅助判断变量间是否存在稳定单调或线性关系',
      },
      {
        label: '交互式 SVG 散点图、区间带与导出',
        value: '支持一键开关 ±1.96 RMSE 区间带与逐点残差连线、悬停查看单点误差，并导出高清 SVG 矢量图或 PNG 图片',
      },
      {
        label: '实时 X → Ŷ 预测与离群点残差审计',
        value: '输入任意新 X 立即给出预测值与参考区间，并在残差表中自动高亮超过 2 倍 RMSE 的异常离群观测点',
      },
    ],
  },
  ja: {
    summary:
      'CSV / TSV の (x, y) データから線形・2次/3次多項式・指数・対数・累乗の 6 種の回帰モデルをブラウザ内で同時フィッティング。ピアソン r・スピアマン ρ・決定係数 R²・RMSE・外れ値検出・散布図 SVG/PNG 書き出しに対応します。',
    specs: [
      {
        label: '6 種類の回帰モデルを自動比較・順位付け',
        value: '線形・2次・3次多項式・指数・対数・累乗モデルを一括算出し、自由度調整済み R² と RMSE で最適モデルを提示',
      },
      {
        label: 'ピアソン r・スピアマン ρ・p 値を同時算出',
        value: '線形相関と順位相関に加え、両側 p 値・MAE・残差を完全ローカル演算で即時表示',
      },
      {
        label: '散布図＆近似曲線の SVG / PNG エクスポート',
        value: '±1.96 RMSE バンドや残差ラインの表示切替、ホバーによる誤差確認、SVG・高解像度 PNG 保存に対応',
      },
      {
        label: 'リアルタイム予測＆外れ値ハイライト表',
        value: '任意の X に対する予測値 Ŷ と目安 95% 範囲を即計算し、±2×RMSE を超える外れ値を残差表で自動強調',
      },
    ],
  },
}

export default guide
