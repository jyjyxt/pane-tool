import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Run instant SQL-free GROUP BY aggregations and 2D cross-tab pivot tables on local CSV, TSV, or JSON arrays directly in your browser. Computes Sum, Count, Average, Min, Max, Median, and Distinct counts with visual share bars and zero data uploads.',
    specs: [
      {
        label: 'Auto-Detect CSV, TSV & JSON Arrays',
        value: 'Paste or upload tabular files locally with automatic comma/tab/semicolon delimiter sniffing and numeric column detection',
      },
      {
        label: '1D Group-By & 2D Cross-Tab Matrix',
        value: 'Group rows by any dimension, optionally pivot a second dimension into columns, and inspect row totals, column totals, and grand total',
      },
      {
        label: 'Seven Statistical Aggregations & Filtering',
        value: 'Supports Sum, Count, Average, Min, Max, Median, and Distinct Count with quick substring filtering and custom sorting',
      },
      {
        label: 'Share Bars & Multi-Format Export',
        value: 'Renders proportional inline share bars for rapid comparison and exports clean summary tables as CSV, JSON, or GitHub Markdown',
      },
    ],
  },
  'zh-CN': {
    summary:
      '无需打开 Excel 或上传敏感业务数据，纯浏览器本地对 CSV、TSV 与 JSON 对象数组进行快速 GROUP BY 分组汇总与二维交叉数据透视。内置求和、计数、均值、中位数与去重计数，支持占比进度条与多格式一键导出。',
    specs: [
      {
        label: '自动识别 CSV / TSV / JSON 数据源',
        value: '支持本地文件上传或直接粘贴，自动嗅探逗号/制表符/分号分隔符并智能识别数值列',
      },
      {
        label: '一维分组与二维交叉透视矩阵',
        value: '任选行分组字段与可选列透视字段，实时计算行小计、列总计与全局总计',
      },
      {
        label: '七种聚合函数与快速行筛选',
        value: '内置求和、计数、平均值、最小值、最大值、中位数与去重计数，支持按列关键字过滤与升降序排列',
      },
      {
        label: '可视化占比条与一键导出',
        value: '内嵌分组占比可视化条形图，汇总透视结果可直接导出为 CSV、JSON 或标准 Markdown 表格',
      },
    ],
  },
  ja: {
    summary:
      '機密 CSV・TSV・JSON 配列を外部へ送信せず、ブラウザ内で即座に GROUP BY 集計と 2 次元クロス集計（ピボットテーブル）を実行できるローカル集計ラボ。合計・件数・平均・中央値・ユニーク件数と構成比バーに対応します。',
    specs: [
      {
        label: 'CSV / TSV / JSON 配列を自動判別',
        value: 'ローカルファイルの読込または貼付に対応し、区切り文字と数値列を自動で検出します',
      },
      {
        label: '1次元グループ集計＆2次元ピボット表',
        value: '行グループと任意の列ピボット軸を選び、行合計・列合計・総合計マトリクスをリアルタイム生成',
      },
      {
        label: '7 種の集計関数＆クイックフィルタ',
        value: '合計・件数・平均・最小・最大・中央値・ユニーク件数をサポートし、部分一致フィルタと並び替えも可能',
      },
      {
        label: '構成比バー＆多形式エクスポート',
        value: '各グループの比率をバーで可視化し、集計表を CSV・JSON・Markdown テーブルとして即座に書き出せます',
      },
    ],
  },
}

export default guide
