import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'High-precision online chronograph driven by monotonic performance timestamps with split lap recording, fastest/slowest lap badges, fullscreen mode, and one-click CSV export.',
    specs: [
      { label: 'Precision', value: '1/100s or 1/1000s display backed by performance.now()' },
      { label: 'Lap Analysis', value: 'Split time, cumulative total, fastest, slowest & average lap' },
      { label: 'Export', value: 'Copy plain-text summary or download structured CSV file' },
      { label: 'Shortcuts', value: 'Space (Start/Pause), L (Lap), R (Reset), F (Fullscreen)' },
    ],
  },
  'zh-CN': {
    summary:
      '基于高精度单调时钟（performance.now）的在线秒表，支持百分秒/毫秒切换、分圈计次、最快/最慢圈高亮、全屏大字显示与 CSV 导出。',
    specs: [
      { label: '计时精度', value: '支持百分秒（0.01s）与毫秒（0.001s），切后台不漂移' },
      { label: '分圈分析', value: '自动计算单圈耗时、累计耗时、最快圈、最慢圈与均值' },
      { label: '数据导出', value: '支持一键复制纯文本汇总或导出标准 CSV 表格' },
      { label: '键盘操控', value: '空格开始/暂停、L 计圈、R 清零、F 全屏' },
    ],
  },
  ja: {
    summary:
      'performance.now() ベースの高精度ストップウォッチ。ラップ記録、最速／最遅ラップの自動判定、全画面モード、CSV ダウンロードに対応しています。',
    specs: [
      { label: '計測精度', value: '1/100秒・1/1000秒切替、バックグラウンドでも誤差なし' },
      { label: 'ラップ集計', value: 'スプリット、累計、最速・最遅・平均ラップを自動算出' },
      { label: '書き出し', value: 'テキストコピーおよび Excel 対応 CSV エクスポート' },
      { label: '操作キー', value: 'Space（開始/停止）・L（ラップ）・R（リセット）・F（全画面）' },
    ],
  },
}

export default guide
