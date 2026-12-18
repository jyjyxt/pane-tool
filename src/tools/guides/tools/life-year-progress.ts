import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visualize the real-time passage of your Year, Quarter, Month, Week, Day, and entire Life in Weeks (Memento Mori) locally in your browser. Inspect every day on an interactive 365/366-day matrix, map personal milestones onto your lifespan grid, and export crisp 16:9 desktop wallpapers or 3:4 printable posters as PNG or SVG with zero data leaving your device.',
    specs: [
      {
        label: 'Live 5-Scale Calendar Progress Meters',
        value: 'Tracks Current Year, Quarter (Q1–Q4), Month, Week (ISO Mon–Sun or Sun–Sat), and Today (24h) every second with 4-decimal percentages, segmented bars, elapsed vs. remaining durations, and 1-click copyable text progress bars',
      },
      {
        label: 'Interactive 365/366-Day Annual Dot Matrix',
        value: 'Displays every calendar day of the year in a week-aligned matrix distinguishing elapsed days, today, upcoming days, and weekends—with hover readouts for date, day-of-year index, and cumulative year percentage',
      },
      {
        label: 'Memento Mori — Life in Weeks & Milestones',
        value: 'Renders all lifespan × 52 weeks (65–100 years, up to 5,200 weeks) on a crisp HiDPI canvas with optional Life Chapters color coding, hover age/week/date-range inspection, round-day milestone countdowns (e.g. 10,000th / 15,000th day), and custom dated milestones persisted locally',
      },
      {
        label: 'HD Wallpaper & Poster Exporter (PNG / SVG)',
        value: 'Exports either the Year Progress Card or Life in Weeks Poster in 16:9 (1920×1080) or 3:4 (1080×1440) across 4 curated themes—Obsidian Dark, Warm Paper Light, Blueprint Indigo, and Monochrome E-Ink',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的年度、季度、月度、周度、今日及完整「人生周历（Memento Mori）」时间进度可视化工具。提供实时每秒跳动的高精度日历仪表盘、全年 365/366 天矩阵、支持分阶段配色与自定义里程碑的人生周历网格，并可离线导出 16:9 桌面壁纸或 3:4 打印海报（PNG / SVG）。',
    specs: [
      {
        label: '五维实时日历进度与可复制文本条',
        value: '每秒刷新本年、本季度（Q1–Q4）、本月、本周（支持周一 ISO / 周日起始切换）与今日 24 小时进度，提供小数点后 4 位百分比、分段进度条、已过/剩余时长及一键复制字符进度条',
      },
      {
        label: '全年 365 / 366 天交互点阵图',
        value: '按周对齐展示全年每一天，清晰区分已度过、今天、未到来与周末标识，悬停任意方格即可查看准确日期、全年天次与年度累计百分比',
      },
      {
        label: '人生周历（Memento Mori）与个人里程碑',
        value: '在高清画布上完整绘制 65–100 岁（最多 5,200 周）的每周方格，支持童年/求学/大学/职业/黄金晚年五阶段分色、悬停查看年龄与日期区间、整千天/整十岁倒计时以及本地保存的自定义里程碑标记',
      },
      {
        label: '高清壁纸与海报本地导出（PNG / SVG）',
        value: '支持将「年度进度卡片」或「人生周历海报」以 16:9（1920×1080）或 3:4（1080×1440）规格导出为高清 PNG 或矢量 SVG，内置黑曜石深色、暖纸典藏、蓝图靛蓝与墨水屏单色 4 套视觉风格',
      },
    ],
  },
  ja: {
    summary:
      '今年・今四半期・今月・今週・今日、そして人生全体（Life in Weeks / Memento Mori）の時間経過をブラウザ内だけで可視化するツールです。毎秒更新の高精度メーター、365/366日マトリクス、ライフステージ色分け＆個人マイルストーン対応の人生週間グリッドを備え、16:9 壁紙や 3:4 ポスターを PNG・SVG 形式でオフライン書き出しできます。',
    specs: [
      {
        label: '5スケールのリアルタイム進捗メーター',
        value: '今年・四半期（Q1〜Q4）・今月・今週（月曜 ISO / 日曜始まり切替）・今日（24時間）を毎秒更新し、小数第4位までの進捗率、セグメントバー、経過/残り時間、ワンクリックでコピーできるテキスト進捗バーを提供',
      },
      {
        label: '365 / 366日 年間ドットマトリクス',
        value: '1年の全日程を週揃えでタイル表示し、経過済み・今日・未来・週末を視覚的に区別。ホバーで正確な日付・通算日数・年間進捗率を確認可能',
      },
      {
        label: 'メメント・モリ人生週間グリッド＆マイルストーン',
        value: '想定寿命 65〜100 歳（最大 5,200 週）を高精細キャンバスに描画。ライフステージ別カラー分け、ホバーでの年齢・通算週・期間表示、生後 10,000/15,000 日目などの節目計算、ローカル保存対応のカスタムマイルストーン機能を搭載',
      },
      {
        label: 'HD 壁紙＆ポスター書き出し（PNG / SVG）',
        value: '「年間進捗カード」または「人生週間ポスター」を 16:9（1920×1080）・3:4（1080×1440）で PNG / SVG 出力。オブシディアン・ウォームペーパー・ブループリント・モノクロ E-Ink の4スタイルを用意',
      },
    ],
  },
}

export default guide
