import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Calculate exact working days between two dates or add/subtract business days to determine project deadlines and SLA delivery dates. Customize weekend schemes (Sat–Sun, Fri–Sat, Sun-only), exclude custom or regional public holidays, and view full weekday distributions.',
    specs: [
      {
        label: 'Date Range Working Days',
        value: 'Counts business days, 8-hour work-hour equivalents, calendar days, weekend days, and excluded holidays between dates',
      },
      {
        label: 'Add / Subtract Deadline Mode',
        value: 'Jump forward or backward by N business days from any start date while automatically skipping weekends and holidays',
      },
      {
        label: 'Flexible Weekend & Holiday Rules',
        value: 'Supports Sat–Sun, Fri–Sat, and Sun-only workweeks plus US/China/Japan presets or custom YYYY-MM-DD holiday lists',
      },
      {
        label: 'Weekday Breakdown & Summary',
        value: 'Displays Monday–Sunday counts across the selected interval and copies a formatted schedule summary in one click',
      },
    ],
  },
  'zh-CN': {
    summary:
      '项目排期、合同工期与 SLA 截止日计算专用的工作日天数计算器。支持计算任意两日期间的有效工作日与折合工时，或按增减 N 个工作日精准推算目标日期，自由配置周末规则与自定义排除节假日列表。',
    specs: [
      {
        label: '日期区间工作日统计',
        value: '精确统计起止日期间的有效工作日、8 小时制折合工时、自然日、周末天数与命中的节假日天数',
      },
      {
        label: '按工作日推算截止日',
        value: '输入基准日期与增减工作日数（支持正负），自动跳过周末与法定节假日定位精确目标工作日',
      },
      {
        label: '灵活周末与节假日规则',
        value: '支持双休（六日/五六）与单休模式，内置美/中/日节假日模板并支持自由粘贴 YYYY-MM-DD 列表',
      },
      {
        label: '星期分布与一键汇总',
        value: '直观统计区间内周一至周日各自包含的天数，并支持一键复制完整排期摘要文本',
      },
    ],
  },
  ja: {
    summary:
      '2つの日付間の営業日数カウントや、基準日から N 営業日前後の納期・締切日を算出できるローカル計算ツール。週末設定（土日・金土・日のみ）やカスタム祝日除外リスト、曜日別内訳の表示に対応します。',
    specs: [
      {
        label: '期間内の営業日数集計',
        value: '開始日〜終了日の営業日数・8時間換算工数・暦日数・週末数・除外祝日数を正確に算出',
      },
      {
        label: '営業日の加算・減算モード',
        value: '任意の基準日からプラス・マイナス N 営業日後の対象日と曜日を、週末と祝日を自動スキップして特定',
      },
      {
        label: '休日パターン＆祝日プリセット',
        value: '土日/金土/日曜のみの休日設定に加え、日米中サンプルや自由な YYYY-MM-DD 祝日リストに対応',
      },
      {
        label: '曜日別内訳＆サマリーコピー',
        value: '対象期間に含まれる月〜日の各曜日回数を一覧表示し、計算サマリーをワンクリックコピー可能',
      },
    ],
  },
}

export default guide
