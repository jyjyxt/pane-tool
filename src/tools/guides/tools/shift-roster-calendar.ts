import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Plan rotating shift work schedules (4-on-2-off, 2-day/2-night/4-off, 3-shift, DuPont 12h, or custom cycles), preview monthly calendars and estimated work hours, look up any future holiday date, and export directly to `.ics` calendar or CSV.',
    specs: [
      {
        label: 'Popular Presets & Custom Cycles',
        value: 'Includes 4-on-2-off, 2D-2N-4Off, 3-shift rotation, 2-on-2-off, and DuPont 28-day presets plus clickable custom cycles up to 35 days',
      },
      {
        label: 'Instant Future Date Lookup',
        value: 'Pick any future date to immediately check your assigned shift, time window, and exact day position in the rotation cycle',
      },
      {
        label: 'Color-Coded Monthly Calendar',
        value: 'Displays day/evening/night/rest/on-call badges for every day along with monthly work days, rest days, and estimated hours',
      },
      {
        label: '1–12 Month .ics & CSV Export',
        value: 'Export standard RFC 5545 `.ics` files to import directly into Apple Calendar, Google Calendar, or Outlook',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为倒班、值班与轮休人群打造的周期排班日历生成器。内置做四休二、两白两夜四休、三班倒与杜邦 12h 模板，支持自定义循环周期、任意未来节假日班次速查、月度工时统计，以及一键导出 `.ics` 导入手机系统日历。',
    specs: [
      {
        label: '常见倒班模板与自由编排',
        value: '内置做四休二、两白两夜四休、三班倒、做二休二、杜邦 28 天周期，并支持长达 35 天的自定义点击排班序列',
      },
      {
        label: '任意未来日期班次秒查',
        value: '选定未来任意一天（如春节/国庆/婚礼日），即刻反推当天是早班、中班、夜班还是休息日及周期位置',
      },
      {
        label: '彩色月历与月度工时汇总',
        value: '直观色块展示每日班次，实时统计当月上班天数、休息天数与预估总工时',
      },
      {
        label: '一键导出 .ics 日历与 CSV',
        value: '支持一次生成 1~12 个月标准 `.ics` 日历文件，直接导入苹果日历、Google 日历或 Outlook 提醒',
      },
    ],
  },
  ja: {
    summary:
      '4勤2休・日2夜2休4・3交代制・デュポン式などの交代勤務シフトを周期と基準日から自動計算。月間カラーカレンダーや未来の祝日シフト検索、月間労働時間集計、Apple / Google カレンダー対応の `.ics` 書き出しに対応します。',
    specs: [
      {
        label: '定番プリセット＆自由な周期編集',
        value: '4勤2休・3交代制・2勤2休・デュポン28日周期を内蔵し、最大35日サイクルまでクリックで自由にカスタム可能',
      },
      {
        label: '未来の特定日シフトを即検索',
        value: '祝日や予定日を指定するだけで、その日の勤務区分・時間帯・周期内の位置を瞬時に確認',
      },
      {
        label: '色分け月間カレンダー＆集計',
        value: '日勤・準夜・夜勤・休み・当直を色分け表示し、毎月の出勤日数・休日数・推定労働時間を自動集計',
      },
      {
        label: '1〜12ヶ月分 .ics / CSV 書き出し',
        value: '標準 `.ics` ファイルを生成し、iPhone・Google カレンダー・Outlook へ一括インポート可能',
      },
    ],
  },
}

export default guide
