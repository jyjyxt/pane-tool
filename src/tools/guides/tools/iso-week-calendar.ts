import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Look up the ISO 8601 week number (W01–W53), Monday–Sunday week date range, day of year, and quarter for any date—or jump directly from an ISO week number—with an interactive 12-month full-year calendar and CSV export.',
    specs: [
      {
        label: 'Strict ISO 8601 Week Rules',
        value: 'Follows Monday-first weeks where Week 1 contains the year’s first Thursday (Jan 4), accurately handling 52- and 53-week years',
      },
      {
        label: 'Bidirectional Date ↔ Week Lookup',
        value: 'Pick any calendar date for its `YYYY-Www-D` string, or enter a week number (1–53) to jump straight to its Mon–Sun range',
      },
      {
        label: 'Full 12-Month Compact Year View',
        value: 'Displays all 12 months at a glance with clickable `W01`–`W53` week badges down every row and today highlight',
      },
      {
        label: 'Day-of-Year, Quarter & CSV Export',
        value: 'Shows exact day-of-year, remaining days, leap-year status, and exports the entire year’s ISO week ranges as CSV',
      },
    ],
  },
  'zh-CN': {
    summary:
      '遵循严格 ISO 8601 标准（周一为首日、含 1 月 4 日所在周为 W01）的周数互查与全年日历工具。即时查询任意日期所属周数（W01–W53）、本周起止、年中第几天与季度，提供 12 个月带周号一屏紧凑日历及全年周次 CSV 导出。',
    specs: [
      {
        label: '严格 ISO 8601 周数标准',
        value: '精准计算周一至周日归属与 52/53 周跨年边界，输出标准 `YYYY-Www-D` 格式代码',
      },
      {
        label: '日期与周数双向瞬时互查',
        value: '选日期立查所属 ISO 周与起止范围，或直接输入周号（1–53）定位该周起止日期',
      },
      {
        label: '全年 12 个月带周号一屏速览',
        value: '每月左侧标注 `W01`–`W53` 可点击周次徽章，高亮当前选中周与今日日期，方便排期规划',
      },
      {
        label: '年进度统计与全年周次 CSV',
        value: '同步显示年中第几天、剩余天数、季度与平闰年信息，一键导出整年所有 ISO 周起止 CSV 表格',
      },
    ],
  },
  ja: {
    summary:
      'ISO 8601 規格（月曜始まり・1月4日を含む週が第1週）に基づき、任意の日付の週番号（W01〜W53）・月〜日の期間・年間通算日・四半期を即座に照会。週番号からの逆引き、12ヶ月一覧カレンダー、年間 CSV 出力に対応します。',
    specs: [
      {
        label: '厳密な ISO 8601 週番号準拠',
        value: '月曜始まり・第1木曜ルールにより52週／53週の年またぎ境界まで正確に計算し `YYYY-Www-D` 表記を出力',
      },
      {
        label: '日付 ↔ ISO 週番号の双方向検索',
        value: 'カレンダー日付から週番号を調べるだけでなく、週番号（1〜53）指定で月曜〜日曜の日付範囲へ即ジャンプ',
      },
      {
        label: '12ヶ月一望コンパクト年間カレンダー',
        value: '各月の左端にクリック可能な `W01`〜`W53` 週番号バッジを表示し、選択週と今日をハイライト',
      },
      {
        label: '通算日・四半期＆年間 CSV 書き出し',
        value: '年間通算日・残り日数・うるう年判定を表示し、1年分の全 ISO 週一覧を CSV で保存可能',
      },
    ],
  },
}

export default guide
